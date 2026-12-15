/* Transcrição dos vídeos das aulas: /legendas/<id>.json, gerada no computador e conferida nas siglas. */

/** s: segundo do início; e: fim (quando há); t: o que foi dito. */
export interface Fala {
  s: number;
  e?: number;
  t: string;
}

export const minutos = (seg: number) => `${Math.floor(seg / 60)}:${String(Math.floor(seg % 60)).padStart(2, "0")}`;

/** O que foi dito nos ~30 s antes do momento (e um pouco depois), para ir junto da pergunta. */
export function falaPerto(legenda: Fala[], seg: number): string {
  return legenda
    .filter((l) => l.s >= seg - 30 && l.s <= seg + 5)
    .map((l) => l.t.trim())
    .join(" ")
    .slice(-700);
}

const guardadas = new Map<string, Fala[]>();

/** Lista vazia quando a aula não tem transcrição ou a internet falhou (aí a próxima vez tenta de novo). */
export async function lerLegenda(aulaId: string, buscar: typeof fetch = fetch): Promise<Fala[]> {
  const guardada = guardadas.get(aulaId);
  if (guardada) return guardada;
  try {
    const r = await buscar(`/legendas/${encodeURIComponent(aulaId)}.json`);
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) return [];
    const falas = (await r.json()) as Fala[];
    if (!Array.isArray(falas)) return [];
    guardadas.set(aulaId, falas);
    return falas;
  } catch {
    return [];
  }
}
