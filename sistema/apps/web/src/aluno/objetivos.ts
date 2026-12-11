import { tutorIAPermitido } from "../../../api/src/jornada";
import { OBJETIVOS, objetivosPorPalavras, resumoDaLeitura, type LeituraObjetivos, type Objetivo } from "../../../api/src/objetivos";
import { tutorLigado } from "./jornada";

/*
 * Objetivos escritos pelo aluno. A regra por palavras-chave responde na hora; do 1º ano do médio em diante,
 * com a IA ligada, a IA refina (POST /v1/trilha/objetivos). O que a IA devolve é conferido de novo aqui.
 */

export interface Leitura extends LeituraObjetivos {
  entendi: string;
  origem: "palavras" | "ia";
}

const RESPOSTAS_VALIDAS: Record<"area" | "tema" | "alvo", readonly string[]> = {
  area: ["ib", "gestao", "analise", "mesa", "nao_sei"],
  tema: ["inflacao", "impostos", "desigualdade", "comercio", "propostas"],
  alvo: ["obecon", "brhsic", "as_duas", "nao_sei"],
};

export function lerPorPalavras(texto: string): Leitura {
  const l = objetivosPorPalavras(texto);
  return { ...l, entendi: resumoDaLeitura(l), origem: "palavras" };
}

/** Lê a frase: palavras-chave sempre; IA por cima quando o ano permite e ela responde. */
export async function lerObjetivos(texto: string, perfil: Record<string, string | undefined>, buscar: typeof fetch = fetch): Promise<Leitura> {
  const porPalavras = lerPorPalavras(texto);
  if (!tutorIAPermitido(perfil) || !(await tutorLigado(buscar))) return porPalavras;
  try {
    const r = await buscar("/v1/trilha/objetivos", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ texto: texto.slice(0, 300) }),
    });
    if (!r.ok) return porPalavras;
    const d = (await r.json()) as { leitura?: { objetivos?: unknown; respostas?: Record<string, unknown>; entendi?: unknown } | null };
    const objetivos = Array.isArray(d.leitura?.objetivos)
      ? [...new Set(d.leitura!.objetivos.filter((o): o is Objetivo => (OBJETIVOS as readonly string[]).includes(o as string)))].slice(0, 3)
      : [];
    if (!objetivos.length) return porPalavras;
    const respostas: Leitura["respostas"] = {};
    for (const k of ["area", "tema", "alvo"] as const) {
      const v = d.leitura?.respostas?.[k];
      if (typeof v === "string" && RESPOSTAS_VALIDAS[k].includes(v)) respostas[k] = v;
    }
    const base = { objetivos, respostas };
    const entendi = typeof d.leitura?.entendi === "string" && d.leitura.entendi.startsWith("Entendi") ? d.leitura.entendi : resumoDaLeitura(base);
    return { ...base, entendi, origem: "ia" };
  } catch {
    return porPalavras;
  }
}
