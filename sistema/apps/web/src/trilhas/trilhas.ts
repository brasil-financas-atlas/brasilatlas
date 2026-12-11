/*
 * Trilhas de aulas. O catálogo tem as aulas do site antigo (catalogo.gerado.ts) e as aulas OBECON
 * (catalogo-obecon.ts); cada trilha só escolhe módulos e a ordem. Uma aula pode estar em mais de uma trilha.
 */
import { MODULOS } from "./catalogo.gerado";
import { MODULOS_OBECON } from "./catalogo-obecon";
import type { AulaCatalogo, EstadoAula, Modulo, Trilha } from "./tipos";

/**
 * Tudo o que temos para a BRHSIC, na ordem de pré-requisito: base de álgebra, matemática financeira,
 * fundamentos de mercado, análise de empresas e, por fim, a matemática e a estatística que a teoria de
 * carteiras usa. É a trilha "além da sugerida pelo IAguará".
 */
export const TRILHA_BRHSIC_COMPLETA: Trilha = {
  id: "brhsic",
  titulo: "Trilha BRHSIC completa",
  descricao:
    "Todas as aulas de matemática e finanças que servem para a BRHSIC (Brazilian High School Investment Competition), em ordem. Siga do começo ou pule para o que precisar.",
  modulos: ["mat-1", "mat-2", "fin-1", "fin-2", "mat-3", "mat-4", "fin-3"],
};

/**
 * OBECON (Olimpíada Brasileira de Economia): economia na ordem do syllabus, com a matemática financeira e os
 * fundamentos de finanças da trilha BRHSIC no fim, porque a prova usa juros e mercado financeiro.
 */
export const TRILHA_OBECON: Trilha = {
  id: "obecon",
  titulo: "Trilha OBECON",
  descricao:
    "Economia para a Olimpíada Brasileira de Economia: mercados, falhas de mercado, comportamento, macroeconomia e finanças, com desenhos para mexer e questões no formato da prova.",
  modulos: ["eco-1", "eco-2", "eco-3", "eco-4", "eco-5", "eco-6", "eco-7", "eco-8", "eco-9", "mat-2", "fin-1"],
};

export const TRILHAS: Trilha[] = [TRILHA_BRHSIC_COMPLETA, TRILHA_OBECON];
export const TODOS_MODULOS: Modulo[] = [...MODULOS, ...MODULOS_OBECON];

export const trilhaPorId = (id: string | null | undefined): Trilha | undefined => TRILHAS.find((t) => t.id === id);

export const ROTA_TRILHAS = "#/trilhas";
export const rotaTrilha = (t: Trilha | string) => `#/trilhas/${typeof t === "string" ? t : t.id}`;
/** Rota antiga da trilha BRHSIC, mantida para links já compartilhados. */
export const ROTA_TRILHA = rotaTrilha(TRILHA_BRHSIC_COMPLETA);
export const rotaAula = (id: string, trilha: Trilha | string = TRILHA_BRHSIC_COMPLETA) =>
  `#/trilhas/aula?id=${encodeURIComponent(id)}&t=${encodeURIComponent(typeof trilha === "string" ? trilha : trilha.id)}`;

const MODULO_POR_ID = new Map(TODOS_MODULOS.map((m) => [m.id, m]));

export function moduloPorId(id: string): Modulo | undefined {
  return MODULO_POR_ID.get(id);
}

export function modulosDaTrilha(trilha: Trilha): Modulo[] {
  return trilha.modulos.map((id) => MODULO_POR_ID.get(id)).filter((m): m is Modulo => m !== undefined);
}

/** Aula tem página própria quando tem texto pronto ou ao menos o vídeo. */
export const temPagina = (aula: AulaCatalogo) => aula.estado === "pronta" || aula.estado === "so-video";

export function aulaPorId(id: string): { aula: AulaCatalogo; modulo: Modulo } | undefined {
  for (const modulo of TODOS_MODULOS) {
    const aula = modulo.aulas.find((a) => a.id === id);
    if (aula) return { aula, modulo };
  }
  return undefined;
}

/** Trilha em que a aula aparece, preferindo a pedida (a BRHSIC, se nenhuma servir). */
export function trilhaDaAula(aulaId: string, pedida?: string | null): Trilha {
  const t = trilhaPorId(pedida);
  const contem = (tr: Trilha) => modulosDaTrilha(tr).some((m) => m.aulas.some((a) => a.id === aulaId));
  if (t && contem(t)) return t;
  return TRILHAS.find(contem) ?? TRILHA_BRHSIC_COMPLETA;
}

/** Aulas com página, na ordem da trilha: base para "anterior" e "próxima". */
export function aulasAbertas(trilha: Trilha): AulaCatalogo[] {
  return modulosDaTrilha(trilha).flatMap((m) => m.aulas.filter(temPagina));
}

export function vizinhas(trilha: Trilha, id: string): { anterior?: AulaCatalogo; proxima?: AulaCatalogo } {
  const lista = aulasAbertas(trilha);
  const i = lista.findIndex((a) => a.id === id);
  if (i === -1) return {};
  return { anterior: lista[i - 1], proxima: lista[i + 1] };
}

export const NOME_MATERIA = { matematica: "Matemática", financas: "Finanças", economia: "Economia" } as const;

export const ROTULO_ESTADO: Record<EstadoAula, string> = {
  pronta: "Pronta",
  "so-video": "Vídeo pronto, texto em produção",
  "em-producao": "Em produção",
  "em-breve": "Em breve",
};
