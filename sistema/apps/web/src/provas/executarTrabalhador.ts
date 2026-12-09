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
