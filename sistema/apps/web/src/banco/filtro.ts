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

/**
 * Famílias de tema para o filtro. O cartão mostra o tema do problema ("Logaritmo e juros"), mas o botão "Juros"
 * precisa achar todos os problemas de juros, como a busca acha. A primeira família que casa vence.
 */
const FAMILIAS: { nome: string; casa: RegExp }[] = [
  { nome: "Crédito e parcelas", casa: /financiamento|parcelad|cart[aã]o|cr[eé]dito|price/i },
  { nome: "Juros", casa: /juros|taxa/i },
  { nome: "Inflação", casa: /infla/i },
  { nome: "Porcentagem", casa: /porcent|desconto/i },
  { nome: "Equações", casa: /equa/i },
];

/** A família do tema do problema; tema que não casa com nenhuma vira a própria família. */
export function familiaDe(p: Pick<Problema, "tema">): string {
  return FAMILIAS.find((f) => f.casa.test(p.tema))?.nome ?? p.tema;
}

/** As famílias de tema, na ordem em que aparecem pela primeira vez, com quantos problemas cada uma tem. */
export function temas(lista: Problema[] = PROBLEMAS): { tema: string; quantos: number }[] {
  const contagem = new Map<string, number>();
  for (const p of lista) contagem.set(familiaDe(p), (contagem.get(familiaDe(p)) ?? 0) + 1);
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
    if (f.tema && familiaDe(p) !== f.tema) return false;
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
