import { lerRespostasLocais } from "../aluno/perguntas";
import { comConta } from "../conta/sessao";
import { paraFala } from "../voz";

/*
 * Aula em podcast: pede ao servidor o roteiro (conversa entre Bia e Téo, ver apps/api/src/ia/podcast.ts)
 * e prepara os trechos para a voz do aparelho. Sem roteiro, a aula é lida em voz alta do jeito que está.
 */

export type Apresentador = "Bia" | "Téo";

export interface FalaPodcast {
  quem: Apresentador | "Aula";
  texto: string;
}

export interface RoteiroPodcast {
  titulo: string;
  falas: FalaPodcast[];
}

/** O aluno disse na primeira visita que prefere estudar ouvindo? */
export function prefereOuvir(): boolean {
  const formato = lerRespostasLocais()?.entrada.perfil.formato ?? "";
  return formato.split(" ").includes("ouvir");
}

function ehRoteiro(d: unknown): d is RoteiroPodcast {
  if (!d || typeof d !== "object") return false;
  const r = d as Record<string, unknown>;
  return (
    typeof r.titulo === "string" &&
    Array.isArray(r.falas) &&
    r.falas.length > 0 &&
    r.falas.every((f) => {
      const x = f as Record<string, unknown>;
      return (x?.quem === "Bia" || x?.quem === "Téo") && typeof x.texto === "string";
    })
  );
}

/** Devolve null quando não há roteiro (IA desligada, ano, limite, falha): a tela lê a aula como está. */
export async function pedirPodcast(aulaId: string, buscar: typeof fetch = fetch): Promise<RoteiroPodcast | null> {
  try {
    const r = await buscar(
      "/v1/aula/podcast",
      await comConta({
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        // O servidor confere o ano de novo (Resolução CNE/CP 1/2026).
        body: JSON.stringify({ aula: aulaId, ano: lerRespostasLocais()?.entrada.perfil.ano ?? "" }),
      }),
    );
    if (!r.ok) return null;
    const d = (await r.json()) as { roteiro?: unknown };
    return ehRoteiro(d.roteiro) ? d.roteiro : null;
  } catch {
    return null;
  }
}

/** A aula lida como está: um trecho por parágrafo, para dar para pular e voltar. */
export function roteiroDaLeitura(titulo: string, texto: string): RoteiroPodcast {
  const paragrafos = texto
    .split(/\n+/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 1);
  return { titulo, falas: paragrafos.map((p) => ({ quem: "Aula" as const, texto: p })) };
}

/**
 * Corta uma fala em pedaços de até ~220 caracteres, nas pontuações: no Chrome, uma fala longa demais
 * para no meio sem aviso. Cada pedaço já sai no jeito de falar (contas e símbolos por extenso).
 */
export function pedacosParaFala(texto: string, maximo = 220): string[] {
  const frases = paraFala(texto).match(/[^.!?;]+[.!?;]*\s*/g) ?? [];
  const saida: string[] = [];
  let atual = "";
  for (const bruta of frases) {
    const frase = bruta.trim();
    if (!frase) continue;
    if (frase.length > maximo) {
      if (atual) saida.push(atual);
      atual = "";
      for (let i = 0; i < frase.length; i += maximo) saida.push(frase.slice(i, i + maximo));
      continue;
    }
    if (atual && atual.length + frase.length + 1 > maximo) {
      saida.push(atual);
      atual = frase;
    } else atual = atual ? `${atual} ${frase}` : frase;
  }
  if (atual) saida.push(atual);
  return saida;
}

export interface VozFala {
  voz: SpeechSynthesisVoice | null;
  tom: number;
}

/** Duas vozes brasileiras quando o aparelho tem; senão a mesma voz com tons diferentes. */
export function vozesDoPodcast(vozes: readonly SpeechSynthesisVoice[]): Record<FalaPodcast["quem"], VozFala> {
  const br = vozes.filter((v) => v.lang.toLowerCase().replace("_", "-") === "pt-br");
  const pt = br.length ? br : vozes.filter((v) => v.lang.toLowerCase().startsWith("pt"));
  const primeira = pt[0] ?? null;
  const segunda = pt.find((v) => v !== primeira) ?? null;
  return {
    Bia: { voz: primeira, tom: segunda ? 1 : 1.15 },
    Téo: { voz: segunda ?? primeira, tom: segunda ? 1 : 0.85 },
    Aula: { voz: primeira, tom: 1 },
  };
}
