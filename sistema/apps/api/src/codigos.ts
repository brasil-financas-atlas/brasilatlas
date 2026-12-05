import { createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/*
 * Códigos dos alunos.
 *
 * Código pessoal: 8 caracteres, mostrado como K4P9-7RXH. Os 4 primeiros são o "seletor"
 * (acham o registro no banco); os 4 últimos, o "verificador", que só existe como resumo.
 * O alfabeto não tem letras e números que se confundem (0 e O, 1, I e L, 5 e S, 2 e Z, 8 e B).
 * São 25 símbolos: 8 caracteres dão cerca de 37 bits, mais de 150 bilhões de combinações.
 *
 * O resumo usa scrypt (algoritmo feito para resumir segredos, que gasta memória de propósito,
 * e vem no próprio Node.js) com sal próprio de cada código e uma "pimenta": uma chave do
 * servidor que não fica no banco. Quem copiar o banco sem a chave não consegue testar códigos.
 * A defesa principal continua sendo o bloqueio após erros seguidos (rotas de login do aluno).
 */

export const ALFABETO = "34679ACDEFGHJKMNPQRTUVWXY";
// Conferência: nenhum caractere ambíguo.
if (/[0125BILOSZ8]/.test(ALFABETO)) throw new Error("Alfabeto com caractere ambíguo");

const scryptAsync = promisify(scrypt) as (senha: Buffer, sal: Buffer, tamanho: number, opcoes: object) => Promise<Buffer>;
const OPCOES_SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function sortear(tamanho: number): string {
  let s = "";
  for (let i = 0; i < tamanho; i++) s += ALFABETO[randomInt(ALFABETO.length)];
  return s;
}

/** Tira hífen, espaços e pontos, e passa para maiúsculas (o aluno pode digitar de qualquer jeito). */
export function normalizar(digitado: string): string {
  return digitado.toUpperCase().replace(/[\s\-_.]/g, "");
}

export interface CodigoNovo {
  /** Para mostrar e imprimir: K4P9-7RXH. Nunca é guardado. */
  codigo: string;
  seletor: string;
  sal: Buffer;
  resumo: Buffer;
}

async function resumir(verificador: string, sal: Buffer, pimenta: string): Promise<Buffer> {
  const comPimenta = createHmac("sha256", pimenta).update(verificador).digest();
  return scryptAsync(comPimenta, sal, 32, OPCOES_SCRYPT);
}

export async function gerarCodigoAluno(pimenta: string): Promise<CodigoNovo> {
  const seletor = sortear(4);
  const verificador = sortear(4);
  const sal = randomBytes(16);
  return { codigo: `${seletor}-${verificador}`, seletor, sal, resumo: await resumir(verificador, sal, pimenta) };
}

/** Separa o código digitado em seletor e verificador. Devolve null se o formato não serve. */
export function separarCodigo(digitado: string): { seletor: string; verificador: string } | null {
  const n = normalizar(digitado);
  if (n.length !== 8 || [...n].some((ch) => !ALFABETO.includes(ch))) return null;
  return { seletor: n.slice(0, 4), verificador: n.slice(4) };
}

export async function conferirVerificador(verificador: string, sal: Buffer, resumo: Buffer, pimenta: string) {
  const calculado = await resumir(verificador, sal, pimenta);
  return calculado.length === resumo.length && timingSafeEqual(calculado, resumo);
}

/** Resumo de mentira, para o tempo de resposta não revelar se o seletor existe. */
export async function gastarTempoIgual(pimenta: string) {
  await resumir("XXXX", Buffer.alloc(16), pimenta);
}

/** Código da turma: 6 caracteres do mesmo alfabeto (cerca de 28 bits). Guardado como está. */
export function gerarCodigoTurma(): string {
  return sortear(6);
}

export function normalizarCodigoTurma(digitado: string): string | null {
  const n = normalizar(digitado);
  return n.length === 6 && [...n].every((ch) => ALFABETO.includes(ch)) ? n : null;
}
