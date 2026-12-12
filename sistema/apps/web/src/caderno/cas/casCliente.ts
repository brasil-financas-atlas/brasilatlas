/* Interface do verificador para as telas. Um só trabalhador para o aplicativo inteiro.
   Se uma conta travar (o SymPy pode demorar em expressões enormes), o trabalhador é
   reiniciado e a promessa falha com "demorou". */
import { aguardarServiceWorker, guardarRecursosDaPagina } from "../../swRegistro";
import type { Pedido, ProgressoVerificador, Resposta, Resultado } from "./tipos";

const LIMITE_MS = 15_000;
const LIMITE_PREPARO_MS = 120_000; // a primeira carga baixa alguns megabytes

interface Pendente {
  resolver(valor: Resultado | undefined): void;
  rejeitar(erro: Error): void;
  relogio: ReturnType<typeof setTimeout>;
}

type PedidoSemId = Pedido extends infer P ? (P extends { id: number } ? Omit<P, "id"> : never) : never;
type OuvinteProgresso = (progresso: ProgressoVerificador) => void;

let trabalhador: Worker | null = null;
let proximoId = 1;
const pendentes = new Map<number, Pendente>();
const ouvintesProgresso = new Set<OuvinteProgresso>();
let ultimoProgresso: ProgressoVerificador | null = null;

function notificarProgresso(progresso: ProgressoVerificador) {
  ultimoProgresso = progresso;
  for (const ouvir of ouvintesProgresso) ouvir(progresso);
}

/** Acompanha o progresso do carregamento do verificador em texto (devolve função para cancelar). */
export function observarProgressoVerificador(ouvinte: OuvinteProgresso): () => void {
  ouvintesProgresso.add(ouvinte);
  if (ultimoProgresso) ouvinte(ultimoProgresso);
  return () => {
    ouvintesProgresso.delete(ouvinte);
  };
}

function reiniciar(motivo: Error) {
  trabalhador?.terminate();
  trabalhador = null;
  for (const p of pendentes.values()) {
    clearTimeout(p.relogio);
    p.rejeitar(motivo);
  }
  pendentes.clear();
}

function criar(): Worker {
  const novo = new Worker(new URL("./casWorker.ts", import.meta.url), { type: "module" });
  novo.onmessage = ({ data }: MessageEvent<Resposta>) => {
    if ("tipo" in data) {
      notificarProgresso(data.progresso);
      return;
    }
    const p = pendentes.get(data.id);
    if (!p) return;
    pendentes.delete(data.id);
    clearTimeout(p.relogio);
    if (data.ok) p.resolver(data.resultado);
    else p.rejeitar(new Error(data.erro || "falha no verificador"));
  };
  novo.onerror = (evento) => {
    evento.preventDefault();
    reiniciar(new Error("o verificador parou"));
  };
  return novo;
}

function enviar(pedido: PedidoSemId, limite: number): Promise<Resultado | undefined> {
  trabalhador = trabalhador ?? criar();
  const alvo = trabalhador;
  const id = proximoId++;
  return new Promise((resolver, rejeitar) => {
    const relogio = setTimeout(() => reiniciar(new Error("demorou")), limite);
    pendentes.set(id, { resolver, rejeitar, relogio });
    alvo.postMessage({ id, ...pedido } as Pedido);
  });
}

let preparo: Promise<unknown> | null = null;

/** Baixa e liga o verificador. Chame ao abrir o caderno para a primeira conferência ser rápida. */
export function prepararVerificador(): Promise<unknown> {
  preparo =
    preparo ??
    aguardarServiceWorker()
      .then(() => {
        guardarRecursosDaPagina();
        return enviar({ tipo: "preparar" }, LIMITE_PREPARO_MS);
      })
      .catch((erro: unknown) => {
        preparo = null;
        ultimoProgresso = null;
        throw erro;
      });
  return preparo;
}

export async function verificarLinhas(
  linhas: string[],
  gabarito: string | null,
  enunciado: string | null = null,
): Promise<Resultado> {
  await prepararVerificador();
  const resultado = await enviar({ tipo: "verificar", linhas, gabarito, enunciado }, LIMITE_MS);
  if (!resultado) throw new Error("resposta vazia do verificador");
  return resultado;
}

/**
 * Liga o verificador em segundo plano antes de o aluno abrir o caderno (na trilha, numa aula, na lista de
 * problemas). No celular, importar o SymPy leva dezenas de segundos; feito antes, o caderno já abre pronto.
 * Não aquece com economia de dados ligada, em rede 2G ou com a aba escondida.
 */
export function aquecerVerificador(): void {
  if (preparo || typeof Worker === "undefined") return;
  const conexao = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conexao?.saveData || /(^|-)2g$/.test(conexao?.effectiveType ?? "")) return;
  if (document.visibilityState === "hidden") return;
  const ligar = () => void prepararVerificador().catch(() => undefined);
  const ocioso = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (ocioso) ocioso(ligar, { timeout: 4000 });
  else setTimeout(ligar, 1500);
}
