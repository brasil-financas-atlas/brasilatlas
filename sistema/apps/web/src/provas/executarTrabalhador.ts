import type { ItemRevisado, MensagemTrabalhador, PedidoRevisao, ResultadoRevisao } from "./tipos";

export interface CanalTrabalhador {
  onmessage: ((ev: MessageEvent<MensagemTrabalhador>) => void) | null;
  onerror: ((ev: ErrorEvent) => void) | null;
  onmessageerror: ((ev: MessageEvent) => void) | null;
  postMessage(data: PedidoRevisao): void;
  terminate(): void;
}

export interface RetornosTrabalhador {
  aoLog: (texto: string) => void;
  aoPrevia: (q: string, estagio: string, itens: ItemRevisado[]) => void;
  aoPronto: (resultado: ResultadoRevisao) => void;
  aoErro: (texto: string) => void;
  aoFalhaFatal: () => void;
}

/**
 * Executa uma revisão no Web Worker garantindo que erros de carregamento ou crash
 * (`onerror` / `onmessageerror`) sempre encerrem a espera e descartem o Worker quebrado.
 */
export function executarNoTrabalhador(
  w: CanalTrabalhador,
  pedido: PedidoRevisao,
  retornos: RetornosTrabalhador,
): Promise<void> {
  return new Promise<void>((ok) => {
    let encerrado = false;
    const finalizar = () => {
      if (encerrado) return false;
      encerrado = true;
      w.onmessage = null;
      w.onerror = null;
      w.onmessageerror = null;
      ok();
      return true;
    };

    const falharFatal = (mensagem: string) => {
      if (!finalizar()) return;
      w.terminate();
      retornos.aoFalhaFatal();
      retornos.aoErro(mensagem);
    };

    w.onmessage = ({ data }: MessageEvent<MensagemTrabalhador>) => {
      if (data.tipo === "log") retornos.aoLog(data.texto);
      else if (data.tipo === "previa") retornos.aoPrevia(data.q, data.estagio, data.itens);
      else if (data.tipo === "pronto") {
        if (finalizar()) retornos.aoPronto(data.resultado);
      } else {
        if (finalizar()) retornos.aoErro(data.texto);
      }
    };

    w.onerror = () => {
      falharFatal("Não foi possível carregar o corretor neste aparelho. Confira a conexão e tente de novo.");
    };

    w.onmessageerror = () => {
      falharFatal("A comunicação com o corretor falhou. Tente de novo.");
    };

    w.postMessage(pedido);
  });
}

/**
 * Guarda uma promessa de inicialização e a limpa em caso de erro para permitir nova tentativa.
 */
export function criarPreparador<T>(iniciar: () => Promise<T>): () => Promise<T> {
  let promessa: Promise<T> | null = null;
  return () => {
    if (!promessa) {
      promessa = iniciar().catch((erro) => {
        promessa = null;
        throw erro;
      });
    }
    return promessa;
  };
}

export const MENSAGEM_PROVAS_INDISPONIVEL = "A correção de provas não está disponível neste endereço agora.";

const STATUS_INDISPONIVEL = new Set([0, 404, 500, 502, 503]);

/**
 * Traduz respostas de erro de /v1/provas/modelo em mensagem clara para o professor.
 * Preserva o campo `title` vindo do servidor quando existir; sem servidor (404/500/502/503),
 * devolve mensagem explícita de indisponibilidade em vez de "erro 500".
 */
export function mensagemErroModelo(status: number, corpo: string): string {
  try {
    const titulo = (JSON.parse(corpo) as { title?: unknown }).title;
    if (typeof titulo === "string" && titulo.trim()) return titulo.trim();
  } catch {
    /* corpo sem JSON */
  }
  if (STATUS_INDISPONIVEL.has(status)) return MENSAGEM_PROVAS_INDISPONIVEL;
  return `erro ${status}`;
}

/**
 * Extrai a última linha útil do erro vindo do Pyodide/Worker e remove prefixos técnicos.
 */
export function extrairMensagemErroTrabalhador(texto: string): string {
  const linhas = texto
    .trim()
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const ultima = linhas[linhas.length - 1] ?? texto.trim();
  return ultima
    .replace(/^(?:(?:[A-Za-z_][A-Za-z0-9_]*\.)*(?:[A-Za-z0-9_]*(?:Error|Exception)):\s*)+/i, "")
    .slice(0, 300);
}
