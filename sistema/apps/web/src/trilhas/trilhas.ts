/*
 * Trilhas de aulas. O catálogo tem as aulas do site antigo (catalogo.gerado.ts) e as aulas OBECON
 * (catalogo-obecon.ts); cada trilha só escolhe módulos e a ordem. Uma aula pode estar em mais de uma trilha.
 * Cada trilha se divide em abas por matéria (Economia, Matemática, Finanças), na ordem em que aparecem nela.
 */
import { MODULOS } from "./catalogo.gerado";
import { MODULOS_OBECON } from "./catalogo-obecon";
import { MODULOS_OBJETIVOS } from "./catalogo-objetivos";
import type { AulaCatalogo, EstadoAula, Materia, Modulo, Trilha } from "./tipos";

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
 * fundamentos de finanças da trilha BRHSIC, porque a prova usa juros e mercado financeiro.
 */
export const TRILHA_OBECON: Trilha = {
  id: "obecon",
  titulo: "Trilha OBECON",
  descricao:
    "Economia para a Olimpíada Brasileira de Economia: mercados, falhas de mercado, comportamento, macroeconomia e finanças, com desenhos para mexer e questões no formato da prova.",
  modulos: ["eco-1", "eco-2", "eco-3", "eco-4", "eco-5", "eco-6", "eco-7", "eco-8", "eco-9", "mat-2", "fin-1"],
};

/* Trilhas por objetivo: juntam aulas da BRHSIC, da OBECON e as dos objetivos novos. */

export const TRILHA_MERCADO: Trilha = {
  id: "mercado",
  titulo: "Mercado financeiro e IB",
  descricao:
    "Para quem quer trabalhar em banco de investimento, gestora ou análise: a carreira, a matemática financeira, os investimentos, a análise de empresas e os vieses que o mercado explora.",
  modulos: ["car-1", "mat-2", "fin-1", "fin-2", "fin-3", "mat-4", "eco-5"],
};

export const TRILHA_INVESTIR: Trilha = {
  id: "investir",
  titulo: "Investir o seu dinheiro",
  descricao: "Juros compostos, renda fixa, ações e fundos, montar uma carteira e não cair em bolha nem em golpe.",
  modulos: ["mat-2", "fin-1", "fin-3", "eco-5", "eco-9"],
};

export const TRILHA_POLITICA: Trilha = {
  id: "politica",
  titulo: "Economia e política",
  descricao:
    "Inflação, juros, impostos, gasto público, desigualdade e comércio: o que está por trás das notícias e como avaliar uma proposta.",
  modulos: ["pol-1", "eco-6", "eco-7", "eco-2", "eco-4", "eco-8"],
};

export const TRILHA_EMPREENDER: Trilha = {
  id: "empreender",
  titulo: "Seu próprio negócio",
  descricao: "Preço, custo, margem, ponto de equilíbrio e caixa, com a base de porcentagem e de mercados.",
  modulos: ["emp-1", "mat-1", "eco-2", "eco-3", "fin-2"],
};

export const TRILHA_DINHEIRO: Trilha = {
  id: "dinheiro",
  titulo: "Cuidar do seu dinheiro",
  descricao: "Porcentagem, juros, cartão, inflação e os primeiros investimentos, sem pegadinha.",
  modulos: ["mat-1", "mat-2", "fin-1", "eco-5"],
};

export const TRILHA_BASE: Trilha = {
  id: "base",
  titulo: "Base para escola, ENEM e vestibular",
  descricao: "A matemática que mais cai (porcentagem, equações, juros) e a economia das questões de humanas do ENEM.",
  modulos: ["mat-1", "mat-2", "eco-6", "eco-2"],
};

export const TRILHAS: Trilha[] = [
  TRILHA_BRHSIC_COMPLETA,
  TRILHA_OBECON,
  TRILHA_MERCADO,
  TRILHA_INVESTIR,
  TRILHA_POLITICA,
  TRILHA_EMPREENDER,
  TRILHA_DINHEIRO,
  TRILHA_BASE,
];
/** Trilhas por objetivo (aparecem na aba Trilhas depois das de competição). */
export const TRILHAS_OBJETIVO: Trilha[] = [TRILHA_MERCADO, TRILHA_INVESTIR, TRILHA_POLITICA, TRILHA_EMPREENDER, TRILHA_DINHEIRO, TRILHA_BASE];
export const TODOS_MODULOS: Modulo[] = [...MODULOS, ...MODULOS_OBECON, ...MODULOS_OBJETIVOS];

export const trilhaPorId = (id: string | null | undefined): Trilha | undefined => TRILHAS.find((t) => t.id === id);

const MODULO_POR_ID = new Map(TODOS_MODULOS.map((m) => [m.id, m]));

export function moduloPorId(id: string): Modulo | undefined {
  return MODULO_POR_ID.get(id);
}

export function modulosDaTrilha(trilha: Trilha): Modulo[] {
  return trilha.modulos.map((id) => MODULO_POR_ID.get(id)).filter((m): m is Modulo => m !== undefined);
}

/** Matérias da trilha, na ordem em que aparecem (BRHSIC: Matemática, Finanças; OBECON: Economia primeiro). */
export function materiasDaTrilha(trilha: Trilha): Materia[] {
  return [...new Set(modulosDaTrilha(trilha).map((m) => m.materia))];
}

/** Matérias da trilha BRHSIC (abas da aba BRHSIC). */
export const MATERIAS: Materia[] = materiasDaTrilha(TRILHA_BRHSIC_COMPLETA);

/* ---------- Rotas ---------- */

export const ROTA_TRILHAS = "#/trilhas";
/** Rota antiga da trilha BRHSIC, mantida para links já compartilhados. */
export const ROTA_TRILHA = "#/trilha-brhsic";

const idDe = (t: Trilha | string) => (typeof t === "string" ? t : t.id);

/** A trilha inteira (sem escolher matéria). */
export const rotaDaTrilha = (t: Trilha | string) => {
  const id = idDe(t);
  return id === "brhsic" ? ROTA_TRILHA : `#/trilhas/${id}`;
};

/** Uma aba de matéria de uma trilha. */
export const rotaTrilha = (materia: Materia, t: Trilha | string = TRILHA_BRHSIC_COMPLETA) => `${rotaDaTrilha(t)}?materia=${materia}`;

export const rotaAula = (id: string, t: Trilha | string = TRILHA_BRHSIC_COMPLETA) => {
  const trilha = idDe(t);
  return trilha === "brhsic"
    ? `#/trilha-brhsic/aula?id=${encodeURIComponent(id)}`
    : `#/trilhas/aula?id=${encodeURIComponent(id)}&t=${encodeURIComponent(trilha)}`;
};

/** Matéria pedida na rota, se a trilha tiver essa matéria; senão a primeira da trilha. */
export function materiaDaRota(valor: string | null, trilha: Trilha = TRILHA_BRHSIC_COMPLETA): Materia {
  const lista = materiasDaTrilha(trilha);
  return (lista as string[]).includes(valor ?? "") ? (valor as Materia) : lista[0] ?? "matematica";
}

/* ---------- Aulas ---------- */

/** Módulos de uma matéria, na ordem da trilha. */
export function modulosDaMateria(trilha: Trilha, materia: Materia): Modulo[] {
  return modulosDaTrilha(trilha).filter((m) => m.materia === materia);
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

/** Aulas com página, na ordem da trilha (ou só de uma matéria): base para "anterior" e "próxima". */
export function aulasAbertas(trilha: Trilha, materia?: Materia): AulaCatalogo[] {
  const modulos = materia ? modulosDaMateria(trilha, materia) : modulosDaTrilha(trilha);
  return modulos.flatMap((m) => m.aulas.filter(temPagina));
}

/**
 * Anterior e próxima andam dentro da mesma matéria, como as abas da trilha.
 * Na trilha pessoal ("minha"), seguem a ordem montada para o aluno, passando de uma matéria para outra.
 */
export function vizinhas(trilha: Trilha, id: string): { anterior?: AulaCatalogo; proxima?: AulaCatalogo } {
  const achada = aulaPorId(id);
  if (!achada) return {};
  const lista = trilha.id === "minha" ? aulasAbertas(trilha) : aulasAbertas(trilha, achada.modulo.materia);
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
