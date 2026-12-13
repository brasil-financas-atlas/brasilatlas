/*
 * Senso do caderno: avisos sobre o raciocínio quando as contas estão certas. Roda no aparelho, sem custo.
 *
 * O verificador prova conta e álgebra. Aqui ficam três regras para o que ele não vê:
 * - armadilha: a resposta final bate com um erro conhecido do problema (juros simples no lugar de compostos,
 *   só os juros em vez do montante...). Cada problema pronto traz as suas, com o valor que o erro produz;
 * - escala: a resposta é o gabarito ×100 ou ÷100 (decimal no lugar de porcentagem, ou o contrário);
 * - dado esquecido: um número do enunciado não aparece em nenhuma linha.
 * Os avisos são perguntas e nunca dizem a resposta. Na dúvida a regra fica calada: alarme falso desanima.
 */

export interface Armadilha {
  /** Resposta final que esse erro produz. */
  valor: number;
  /** Pergunta para o aluno perceber o erro, sem dar a resposta. */
  texto: string;
}

export interface AvisoSentido {
  regra: "armadilha" | "escala" | "dado_esquecido";
  texto: string;
}

interface Numero {
  valor: number;
  /** Como está escrito, com a palavra que vem depois quando é unidade ("2 anos", "10%"). */
  rotulo: string;
  porcento: boolean;
  /** Posição no texto, para ignorar anos como "2024". */
  bruto: string;
}

const NUMERO = /(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+,\d+|\d+\.\d+|\d+)(\s*%)?/g;
const UNIDADE = /^\s+(anos?|meses|m[eê]s|dias?|vezes|parcelas?|semanas?|horas?|minutos?)\b/i;

function paraNumero(t: string): number {
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(t)) return Number(t.replace(/\./g, "").replace(",", "."));
  return Number(t.replace(",", "."));
}

/** Números de um texto em português (2.000 é dois mil; 0,1 e 0.1 são um décimo). */
export function numerosDe(texto: string): Numero[] {
  const saida: Numero[] = [];
  for (const m of texto.matchAll(NUMERO)) {
    const bruto = m[1]!;
    const valor = paraNumero(bruto);
    if (!Number.isFinite(valor)) continue;
    const porcento = Boolean(m[2]);
    const depois = texto.slice((m.index ?? 0) + m[0].length);
    const unidade = porcento ? null : UNIDADE.exec(depois)?.[1];
    saida.push({ valor, porcento, bruto, rotulo: porcento ? `${bruto}%` : unidade ? `${bruto} ${unidade}` : bruto });
  }
  return saida;
}

const perto = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.011, Math.abs(b) * 0.002);

/** Valor da resposta final: o único número depois do último "=" da última linha preenchida. */
export function valorFinal(linhas: string[]): number | null {
  const ultima = [...linhas].reverse().find((l) => l.trim());
  if (!ultima) return null;
  const partes = ultima.split("=");
  const lado = partes[partes.length - 1]!;
  // "2x = 10" ainda é equação; "x = 5", "M = 2420" e "2400 - 2760 = -360" são respostas.
  const esquerda = (partes[partes.length - 2] ?? "").replace(/R\$/g, "").trim();
  if (/[a-z]/i.test(esquerda) && !/^[a-z]\w{0,15}$/i.test(esquerda)) return null;
  if (/[a-z]/i.test(lado.replace(/R\$|reais|anos?|meses|%/gi, ""))) return null; // ainda tem letra: não é um valor
  const nums = numerosDe(lado);
  if (nums.length !== 1) return null;
  const negativo = /-\s*(R\$\s*)?\d/.test(lado);
  return negativo ? -nums[0]!.valor : nums[0]!.valor;
}

/** Valor numérico do gabarito ("R$ 2.420,00", "7,69%", "x = 5"); null quando há mais de um. */
export function valorGabarito(gabarito: string): number | null {
  const nums = numerosDe(gabarito.replace(/^.*=/, ""));
  return nums.length === 1 ? nums[0]!.valor : null;
}

/** Formas em que um dado pode entrar na conta: 10% vira 0,1, 1,1 ou 0,9; 2 anos pode virar 24 meses. */
function formas(n: Numero): number[] {
  const v = n.valor;
  if (n.porcento) return [v, v / 100, 1 + v / 100, 1 - v / 100, 100 + v, 100 - v];
  return [v, v * 12, v / 12, v * 30, v * 360, v * 365];
}

function apareceNasLinhas(dado: Numero, linhas: string[]): boolean {
  const candidatos = formas(dado);
  const porLinha = linhas.map((l) => numerosDe(l).map((x) => x.valor));
  if (porLinha.some((ns) => ns.some((x) => candidatos.some((c) => perto(x, c))))) return true;
  // Expoente escrito como repetição: 1,1 · 1,1 usa o "2 anos" sem escrever o 2.
  const n = dado.valor;
  if (!dado.porcento && Number.isInteger(n) && n >= 2 && n <= 12) {
    return porLinha.some((ns) => ns.some((x) => ns.filter((y) => y === x).length >= n));
  }
  return false;
}

/** Primeiro número do enunciado que não entrou em nenhuma linha. Anos de calendário e números de item ficam de fora. */
export function dadoEsquecido(enunciado: string, linhas: string[]): Numero | null {
  const preenchidas = linhas.filter((l) => l.trim());
  if (preenchidas.length === 0) return null;
  for (const dado of numerosDe(enunciado)) {
    if (/^(19|20)\d\d$/.test(dado.bruto)) continue;
    if (dado.valor === 0 || (dado.valor === 1 && !dado.porcento)) continue;
    if (!apareceNasLinhas(dado, preenchidas)) return dado;
  }
  return null;
}

/**
 * O aviso mais específico que der, ou null. `final` diz o que o verificador achou da resposta final
 * (null no caderno livre, sem gabarito). Com a resposta certa, nada a dizer.
 */
export function avisoDeSentido(p: {
  enunciado: string;
  linhas: string[];
  final: "confere" | "nao_confere" | null;
  gabarito?: string | null;
  armadilhas?: Armadilha[];
}): AvisoSentido | null {
  if (p.final === "confere") return null;
  const resposta = valorFinal(p.linhas);
  if (p.final === "nao_confere" && resposta !== null) {
    const armadilha = p.armadilhas?.find((a) => perto(resposta, a.valor));
    if (armadilha) return { regra: "armadilha", texto: armadilha.texto };
    const gab = p.gabarito ? valorGabarito(p.gabarito) : null;
    if (gab !== null && gab !== 0 && (perto(resposta * 100, gab) || perto(resposta / 100, gab))) {
      return {
        regra: "escala",
        texto: "A sua resposta parece estar escrita em outra escala: decimal no lugar de porcentagem, ou o contrário. Como a pergunta pede a resposta?",
      };
    }
  }
  const esquecido = p.enunciado.trim() ? dadoEsquecido(p.enunciado, p.linhas) : null;
  if (esquecido) {
    return { regra: "dado_esquecido", texto: `O enunciado fala em ${esquecido.rotulo}. Onde esse dado entrou nas suas contas?` };
  }
  return null;
}
