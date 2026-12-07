import { acharConceitos, type Conceito } from "../conceitos/conceitos";
import { PROBLEMAS, type Problema } from "../problemas";

/* Filtro do banco de problemas: busca por palavra, tema e nível. Usado na página pública e no editor de atividade. */

export type Nivel = "todos" | "basico" | "desafio";

export interface Filtro {
  busca: string;
  tema: string | null;
  nivel: Nivel;
}

export const FILTRO_VAZIO: Filtro = { busca: "", tema: null, nivel: "todos" };

/** Os temas, na ordem em que aparecem pela primeira vez, com quantos problemas cada um tem. */
export function temas(lista: Problema[] = PROBLEMAS): { tema: string; quantos: number }[] {
  const contagem = new Map<string, number>();
  for (const p of lista) contagem.set(p.tema, (contagem.get(p.tema) ?? 0) + 1);
  return [...contagem].map(([tema, quantos]) => ({ tema, quantos }));
}

/** Tira acentos e caixa, para "inflacao" achar "Inflação". */
const simples = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function filtrar(f: Filtro, lista: Problema[] = PROBLEMAS): Problema[] {
  const palavras = simples(f.busca).split(/\s+/).filter(Boolean);
  return lista.filter((p) => {
    if (f.tema && p.tema !== f.tema) return false;
    if (f.nivel === "desafio" && p.nivel !== "desafio") return false;
    if (f.nivel === "basico" && p.nivel === "desafio") return false;
    if (palavras.length === 0) return true;
    const texto = simples(`${p.tema} ${p.enunciado} ${conceitosDe(p).map((c) => c.titulo).join(" ")}`);
    return palavras.every((w) => texto.includes(w));
  });
}

/** Conceitos que aparecem no enunciado (para mostrar como etiquetas no cartão). */
export function conceitosDe(p: Problema): Conceito[] {
  return acharConceitos(p.enunciado)
    .map((x) => x.conceito)
    .filter((c): c is Conceito => !!c && c.id !== "porcentagem");
}
