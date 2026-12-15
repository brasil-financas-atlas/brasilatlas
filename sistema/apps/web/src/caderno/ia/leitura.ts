import { pedirComConta } from "../../conta/sessao";
/* Encaixe da leitura de letra no caderno com caneta. Desligado até o servidor ligar (LEITURA_IA).

   Contrato: a imagem de uma linha pautada (PNG, tinta preta em fundo branco, recortada na tinta)
   e o número de traços de caneta entram; o LaTeX da linha sai ("" quando não há nada escrito).
   Quem lê é o trabalhador de correção (sistema/trabalhadores/correcao/ia.py), chamado pelo nosso
   servidor; o aplicativo nunca fala com um provedor de fora.

   Enquanto nenhum leitor estiver registrado, nenhuma imagem é gerada nem enviada: o aluno escreve
   com a caneta e digita (ou corrige) o que escreveu em cada linha. `ligarLeituraDoServidor` pergunta
   ao servidor (GET /v1/caderno/ia) e, se a leitura estiver ligada lá, registra o leitor que chama
   POST /v1/caderno/leitura. Ligar no servidor exige decisão do dono (docs/backend/00-decisoes.md, item 8). */

export interface PedidoLeitura {
  /** Linha da pauta (0 = primeira). */
  linha: number;
  imagem: Blob;
  tracos: number;
  /** Contexto opcional para desfazer ambiguidade na leitura (enunciado e até 6 linhas anteriores). */
  enunciado?: string;
  linhasAnteriores?: string[];
}

export interface ResultadoLeituraLinha {
  latex: string;
  suspeita: boolean;
}

export interface LeitorDeLetra {
  /** LaTeX da linha. Deve respeitar o sinal para cancelar leituras que ficaram velhas. */
  lerLinha(pedido: PedidoLeitura, sinal: AbortSignal): Promise<string>;
  /** Versão que devolve também o sinal de dúvida (releitura por poucos traços). */
  lerLinhaDetalhada?(pedido: PedidoLeitura, sinal: AbortSignal): Promise<ResultadoLeituraLinha>;
}

/** Quantos símbolos escritos a leitura afirma (espelha ia.py e apps/api/src/ia/leitura.ts). */
export function simbolosDaTinta(latex: string): number {
  let s = latex.replace(/\\text\{[^}]*\}/g, "");
  s = s.replace(/\\d?frac/g, "/");
  s = s.replace(/\\[A-Za-z]+/g, "#");
  return (s.match(/[0-9A-Za-z#+\-*/=<>^().,]/g) ?? []).length;
}

/** Uma linha com poucos traços não pode virar uma conta longa: entra como sinal de dúvida. */
export function leituraSuspeita(latex: string, tracos: number): boolean {
  return tracos > 0 && simbolosDaTinta(latex) > 2 * tracos + 2;
}

let leitor: LeitorDeLetra | null = null;
let teste = false;
let foto = false;
let fotoQuestao = false;

/** O servidor lê a foto de uma página inteira (POST /v1/caderno/pagina). */
export function fotoDisponivel(): boolean {
  return foto;
}

/** O IAguará aceita a foto de qualquer questão (POST /v1/aula/foto-questao). */
export function fotoQuestaoDisponivel(): boolean {
  return fotoQuestao;
}

/** O servidor é o de teste da IA (apps/api/src/servidor-teste-ia.ts, só em desenvolvimento). */
export function iaDeTeste(): boolean {
  return teste;
}

/*
 * A leitura de letra exige conta (o servidor responde 401 a quem não entrou). Quando isso acontece, o caderno
 * para de prometer a leitura nesta visita e explica como conferir digitando.
 */
const CHAVE_PEDE_ENTRAR = "atlas.leitura.pedeEntrar";
let pedeEntrar = (() => {
  try {
    return sessionStorage.getItem(CHAVE_PEDE_ENTRAR) === "1";
  } catch {
    return false;
  }
})();

/** O servidor recusou a leitura por falta de conta nesta visita. */
export const leituraPedeEntrar = () => pedeEntrar;

function marcarPedeEntrar() {
  pedeEntrar = true;
  try {
    sessionStorage.setItem(CHAVE_PEDE_ENTRAR, "1");
  } catch {
    /* modo privado: vale só até recarregar */
  }
}

/** Depois de entrar com a conta: esquece o "precisa entrar" desta visita e deixa o caderno consultar a leitura de novo. */
export function liberarLeituraAposEntrar() {
  pedeEntrar = false;
  tentativaServidor = null;
  try {
    sessionStorage.removeItem(CHAVE_PEDE_ENTRAR);
  } catch {
    /* modo privado */
  }
}

/** O leitor em uso, ou null (desligado, o padrão). */
export function leitorDeLetra(): LeitorDeLetra | null {
  return leitor;
}

/** Liga um leitor (para os testes e, no futuro, a rota do servidor). Passe null para desligar. */
export function registrarLeitor(novo: LeitorDeLetra | null) {
  leitor = novo;
}

/** Formato da revisão lógica que o trabalhador de correção devolve (o mesmo do protótipo Atlas Ink).
    O verificador manda na conta: o trabalhador já tirou acusações de conta em linhas que ele provou certas. */
export interface RevisaoLogica {
  first_error_line: number | null;
  kind: "algebrico" | "logico" | "montagem" | "nenhum";
  /** Pergunta curta para o aluno, sem a resposta. */
  hint: string;
  /** Para o professor. */
  explanation: string;
  steps: { line: number; ok: boolean; note: string }[];
}

async function blobParaBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}

/** Leitor que manda a imagem da linha ao nosso servidor. Precisa de sessão (aluno ou adulto da escola). */
export function leitorDoServidor(buscar: typeof fetch = fetch): LeitorDeLetra {
  const lerLinhaDetalhada = async (
    { imagem, tracos, enunciado, linhasAnteriores }: PedidoLeitura,
    sinal: AbortSignal,
  ): Promise<ResultadoLeituraLinha> => {
    const anteriores = (linhasAnteriores ?? []).filter((l) => l.trim()).slice(-6);
    const temContexto = Boolean(enunciado?.trim() || anteriores.length > 0);
    const r = await pedirComConta(
      buscar,
      `/v1/caderno/leitura?tracos=${tracos}`,
      temContexto
        ? {
            method: "POST",
            credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              imagem: await blobParaBase64(imagem),
              ...(enunciado?.trim() ? { enunciado: enunciado.trim().slice(0, 1000) } : {}),
              ...(anteriores.length > 0 ? { linhasAnteriores: anteriores.map((l) => l.slice(0, 300)) } : {}),
            }),
            signal: sinal,
          }
        : {
            method: "POST",
            credentials: "same-origin",
            headers: { "content-type": "image/png" },
            body: imagem,
            signal: sinal,
          },
    );
    // Sem sessão ou leitura desligada no servidor: para de ler neste aparelho (o aluno digita).
    if (r.status === 401) marcarPedeEntrar();
    if (r.status === 401 || r.status === 503) registrarLeitor(null);
    if (!r.ok) throw new Error(`leitura: ${r.status}`);
    const { latex, suspeita } = (await r.json()) as { latex: string; suspeita?: boolean };
    return { latex, suspeita: suspeita === true || leituraSuspeita(latex, tracos) };
  };
  return {
    lerLinhaDetalhada,
    async lerLinha(pedido, sinal) {
      return (await lerLinhaDetalhada(pedido, sinal)).latex;
    },
  };
}

let tentativaServidor: Promise<boolean> | null = null;

/** Limpa a memória da tentativa anterior de consulta ao servidor (usado em testes). */
export function limparTentativaServidor() {
  tentativaServidor = null;
  pedeEntrar = false;
}

async function consultarLeituraDoServidor(buscar: typeof fetch): Promise<boolean> {
  try {
    const r = await buscar("/v1/caderno/ia", { credentials: "same-origin" });
    if (!r.ok) return false;
    const tipo = r.headers.get("content-type") ?? "";
    if (tipo.includes("html")) return false;
    const estado = (await r.json()) as { leitura?: boolean; teste?: boolean; foto?: boolean; fotoQuestao?: boolean };
    teste = estado.teste === true;
    foto = estado.foto === true;
    fotoQuestao = estado.fotoQuestao === true;
    if (estado.leitura !== true || pedeEntrar) return false;
    registrarLeitor(leitorDoServidor(buscar));
    return true;
  } catch {
    return false;
  }
}

/** Liga o leitor do servidor se ele disser que a leitura está ligada. Sem servidor, tenta uma vez e falha silenciosamente. */
export async function ligarLeituraDoServidor(buscar?: typeof fetch): Promise<boolean> {
  if (buscar) return consultarLeituraDoServidor(buscar);
  if (!tentativaServidor) {
    tentativaServidor = consultarLeituraDoServidor(fetch);
  }
  return tentativaServidor;
}

/** O que a foto de uma página trouxe: o enunciado (se estava na foto) e as linhas, em LaTeX. */
export interface PaginaLida {
  enunciado: string;
  linhas: string[];
}

/** Reduz a foto (no máximo 1600 px no lado maior) e devolve em JPEG. */
export async function reduzirFoto(arquivo: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo);
  const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(bitmap.width * k);
  tela.height = Math.round(bitmap.height * k);
  const ctx = tela.getContext("2d");
  if (!ctx) throw new Error("Este aparelho não conseguiu preparar a foto.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, tela.width, tela.height);
  ctx.drawImage(bitmap, 0, 0, tela.width, tela.height);
  bitmap.close();
  return new Promise<Blob>((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error("foto vazia"))), "image/jpeg", 0.85));
}

/** Reduz a foto e manda ao servidor, como no protótipo Atlas Ink. */
export async function lerFotoDaPagina(arquivo: Blob, buscar: typeof fetch = fetch): Promise<PaginaLida> {
  const jpeg = await reduzirFoto(arquivo);
  const r = await pedirComConta(buscar, "/v1/caderno/pagina", { method: "POST", credentials: "same-origin", headers: { "content-type": "image/jpeg" }, body: jpeg });
  if (!r.ok) {
    const corpo = (await r.json().catch(() => ({}))) as { title?: string };
    throw new Error(corpo.title || "Não deu para ler a foto agora. Tente de novo.");
  }
  return (await r.json()) as PaginaLida;
}
