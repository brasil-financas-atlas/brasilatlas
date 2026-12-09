/* Interface do verificador para as telas. Um só trabalhador para o aplicativo inteiro.
   Se uma conta travar (o SymPy pode demorar em expressões enormes), o trabalhador é
   reiniciado e a promessa falha com "demorou". */
import { aguardarServiceWorker, guardarRecursosDaPagina } from "../../swRegistro";
import type { Pedido, Resposta, Resultado } from "./tipos";

const LIMITE_MS = 15_000;
const LIMITE_PREPARO_MS = 120_000; // a primeira carga baixa alguns megabytes

interface Pendente {
  resolver(valor: Resultado | undefined): void;
  rejeitar(erro: Error): void;
  relogio: ReturnType<typeof setTimeout>;
}

type PedidoSemId = Pedido extends infer P ? (P extends { id: number } ? Omit<P, "id"> : never) : never;

let trabalhador: Worker | null = null;
let proximoId = 1;
const pendentes = new Map<number, Pendente>();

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
