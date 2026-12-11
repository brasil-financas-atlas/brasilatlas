/*
 * Trilhas de aulas. O catálogo (catalogo.gerado.ts) tem todas as aulas do site antigo; cada trilha só
 * escolhe módulos e a ordem. Uma aula pode estar em mais de uma trilha (BRHSIC, outras competições).
 */
import { MODULOS } from "./catalogo.gerado";
import type { AulaCatalogo, EstadoAula, Materia, Modulo, Trilha } from "./tipos";

/**
 * Tudo o que temos para a BRHSIC, na ordem de pré-requisito: base de álgebra, matemática financeira,
 * fundamentos de mercado, análise de empresas e, por fim, a matemática e a estatística que a teoria de
 * carteiras usa. É a trilha "além da sugerida pelo IAguará".
 */
export const TRILHA_BRHSIC_COMPLETA: Trilha = {
  id: "brhsic-completa",
  titulo: "Trilha BRHSIC completa",
  descricao:
    "Todas as aulas de matemática e finanças que servem para a BRHSIC (Brazilian High School Investment Competition), em ordem. Siga do começo ou pule para o que precisar.",
  modulos: ["mat-1", "mat-2", "fin-1", "fin-2", "mat-3", "mat-4", "fin-3"],
};

export const TRILHAS: Trilha[] = [TRILHA_BRHSIC_COMPLETA];

export const ROTA_TRILHA = "#/trilha-brhsic";
export const MATERIAS: Materia[] = ["matematica", "financas"];
export const rotaTrilha = (materia: Materia) => `${ROTA_TRILHA}?materia=${materia}`;
/** Matéria pedida na rota; qualquer outra coisa vira matemática. */
export const materiaDaRota = (valor: string | null): Materia => (valor === "financas" ? "financas" : "matematica");
export const rotaAula = (id: string) => `#/trilha-brhsic/aula?id=${encodeURIComponent(id)}`;

const MODULO_POR_ID = new Map(MODULOS.map((m) => [m.id, m]));

export function moduloPorId(id: string): Modulo | undefined {
  return MODULO_POR_ID.get(id);
}

export function modulosDaTrilha(trilha: Trilha): Modulo[] {
  return trilha.modulos.map((id) => MODULO_POR_ID.get(id)).filter((m): m is Modulo => m !== undefined);
}

/** Aula tem página própria quando tem texto pronto ou ao menos o vídeo. */
export const temPagina = (aula: AulaCatalogo) => aula.estado === "pronta" || aula.estado === "so-video";

export function aulaPorId(id: string): { aula: AulaCatalogo; modulo: Modulo } | undefined {
  for (const modulo of MODULOS) {
    const aula = modulo.aulas.find((a) => a.id === id);
    if (aula) return { aula, modulo };
  }
  return undefined;
}

/** Módulos de uma matéria, na ordem da trilha (dentro da matéria, módulo 1, 2, 3...). */
export function modulosDaMateria(trilha: Trilha, materia: Materia): Modulo[] {
  return modulosDaTrilha(trilha).filter((m) => m.materia === materia);
}

/** Aulas com página, na ordem da trilha (ou só de uma matéria): base para "anterior" e "próxima". */
export function aulasAbertas(trilha: Trilha, materia?: Materia): AulaCatalogo[] {
  const modulos = materia ? modulosDaMateria(trilha, materia) : modulosDaTrilha(trilha);
  return modulos.flatMap((m) => m.aulas.filter(temPagina));
}

/** Anterior e próxima andam dentro da mesma matéria, como as abas da trilha. */
export function vizinhas(trilha: Trilha, id: string): { anterior?: AulaCatalogo; proxima?: AulaCatalogo } {
  const achada = aulaPorId(id);
  if (!achada) return {};
  const lista = aulasAbertas(trilha, achada.modulo.materia);
  const i = lista.findIndex((a) => a.id === id);
  if (i === -1) return {};
  return { anterior: lista[i - 1], proxima: lista[i + 1] };
}

export const NOME_MATERIA = { matematica: "Matemática", financas: "Finanças" } as const;

export const ROTULO_ESTADO: Record<EstadoAula, string> = {
  pronta: "Pronta",
  "so-video": "Vídeo pronto, texto em produção",
  "em-producao": "Em produção",
  "em-breve": "Em breve",
};
