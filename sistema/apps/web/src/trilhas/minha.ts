/*
 * "Minha trilha": montada no fim das perguntas de Começar.
 *
 * 1. A regra (montarPorRegra) monta a trilha na hora, sem rede, a partir do perfil e do diagnóstico.
 * 2. Se a IA estiver ligada e o ano permitir, a escolha da IA (POST /v1/trilha/personalizar) ajusta ênfase,
 *    revisões e a fala do IAguará (aplicarEscolha). Ids fora da lista são ignorados.
 * A ordem final sempre respeita os pré-requisitos. Fica só neste aparelho (localStorage).
 *
 * Guarda módulos, não aulas: aula nova que fica pronta entra na trilha sozinha.
 */
import { tutorIAPermitido } from "../../../api/src/jornada";
import type { ResultadoQuestao } from "../../../api/src/perguntas-iniciais";
import { moduloPorId, temPagina, TRILHA_BRHSIC_COMPLETA, TRILHA_OBECON } from "./trilhas";
import type { AulaCatalogo, Modulo, Trilha } from "./tipos";

export type Competicao = "brhsic" | "obecon";
export type Motivo = "diagnostico" | "enfase" | "comeco" | "competicao" | "revisao";

export interface ModuloMinha {
  id: string;
  modo: "estudar" | "revisar";
  motivo: Motivo;
}

export interface MinhaTrilha {
  versao: 1;
  criadaEm: string;
  origem: "regra" | "ia";
  competicoes: Competicao[];
  modulos: ModuloMinha[];
  fala: string;
}

export interface EscolhaIA {
  competicoes: Competicao[];
  comecarPor: string | null;
  enfase: string[];
  revisar: string[];
  fala: string;
}

const CHAVE = "atlas.trilha.minha.v1";

/** Pré-requisitos entre módulos: a trilha nunca põe um módulo antes destes. */
export const PRE_REQUISITOS: Record<string, string[]> = {
  "mat-2": ["mat-1"],
  "mat-3": ["mat-1"],
  "mat-4": ["mat-3"],
  "fin-1": ["mat-2"],
  "fin-2": ["fin-1"],
  "fin-3": ["fin-2", "mat-4"],
  "eco-2": [],
  "eco-3": ["eco-2"],
  "eco-4": ["eco-2"],
  "eco-7": ["eco-6"],
  "eco-8": ["eco-6"],
  "eco-9": ["mat-2"],
};

const TRILHA_DE: Record<Competicao, Trilha> = { brhsic: TRILHA_BRHSIC_COMPLETA, obecon: TRILHA_OBECON };
const NOME_COMPETICAO: Record<Competicao, string> = { brhsic: "BRHSIC", obecon: "OBECON" };

export function competicoesDoPerfil(perfil: Record<string, string | undefined>): Competicao[] {
  if (perfil.objetivo === "competicao") {
    if (perfil.alvo === "obecon") return ["obecon"];
    if (perfil.alvo === "brhsic") return ["brhsic"];
    return ["obecon", "brhsic"];
  }
  if (perfil.objetivo === "curiosidade") return ["obecon", "brhsic"];
  return ["brhsic", "obecon"];
}

/**
 * Ordem com prioridade, sem furar pré-requisito: segue a fila de prioridade e, quando um módulo depende de outro
 * que ainda não entrou, coloca o pré-requisito logo antes dele.
 */
export function ordenar(ids: string[], prioridade: string[]): string[] {
  const conjunto = new Set(ids);
  const fila = [...new Set([...prioridade.filter((id) => conjunto.has(id)), ...ids])];
  const feitos: string[] = [];
  const visitando = new Set<string>();
  const colocar = (id: string) => {
    if (feitos.includes(id) || visitando.has(id)) return;
    visitando.add(id);
    for (const p of PRE_REQUISITOS[id] ?? []) if (conjunto.has(p)) colocar(p);
    visitando.delete(id);
    feitos.push(id);
  };
  for (const id of fila) colocar(id);
  return feitos;
}

/** Respondeu e errou. Questão pulada não conta como tropeço (não sabemos o motivo do pulo). */
const errou = (resultado: readonly ResultadoQuestao[], ...habilidades: string[]) =>
  resultado.some((r) => habilidades.includes(r.habilidade) && r.resposta.trim() !== "" && !r.confere);
const acertouTudo = (resultado: readonly ResultadoQuestao[], ...habilidades: string[]) => {
  const daqui = resultado.filter((r) => habilidades.includes(r.habilidade));
  return daqui.length > 0 && daqui.every((r) => r.confere);
};

interface Ajustes {
  competicoes: Competicao[];
  primeiro: string | null;
  enfase: Map<string, Motivo>;
  revisar: Set<string>;
}

function montar(a: Ajustes): ModuloMinha[] {
  const base = [...new Set(a.competicoes.flatMap((c) => TRILHA_DE[c].modulos))];
  const prioridade = [...(a.primeiro ? [a.primeiro] : []), ...a.enfase.keys()];
  return ordenar(base, prioridade).map((id) => {
    if (a.revisar.has(id) && !a.enfase.has(id)) return { id, modo: "revisar", motivo: "revisao" };
    // O tropeço no diagnóstico é o motivo mais útil para o aluno, mesmo quando o módulo também é o começo.
    const motivo = a.enfase.get(id) === "diagnostico" ? "diagnostico" : id === a.primeiro ? "comeco" : (a.enfase.get(id) ?? "competicao");
    return { id, modo: "estudar", motivo };
  });
}

function ajustesDaRegra(perfil: Record<string, string | undefined>, resultado: readonly ResultadoQuestao[]): Ajustes {
  const enfase = new Map<string, Motivo>();
  const revisar = new Set<string>();
  const competicoes = competicoesDoPerfil(perfil);
  const tropecosMatematica: string[] = [];
  const tropecosEconomia: string[] = [];
  if (errou(resultado, "porcentagem", "desconto", "comparar_precos")) tropecosMatematica.push("mat-1");
  if (errou(resultado, "juros_simples", "juros_compostos")) tropecosMatematica.push("mat-2");
  if (errou(resultado, "custo_oportunidade")) tropecosEconomia.push("eco-1");
  if (errou(resultado, "oferta_demanda")) tropecosEconomia.push("eco-2");
  if (errou(resultado, "politica_monetaria")) tropecosEconomia.push("eco-7");
  // Na trilha que começa pela OBECON, o tropeço de economia vem antes do de matemática.
  const tropecos = competicoes[0] === "obecon" ? [...tropecosEconomia, ...tropecosMatematica] : [...tropecosMatematica, ...tropecosEconomia];
  for (const id of tropecos) enfase.set(id, "diagnostico");
  if (perfil.interesse === "juros" || perfil.interesse === "cartao") if (!enfase.has("mat-2")) enfase.set("mat-2", "enfase");
  if (perfil.interesse === "poupar" && !enfase.has("fin-1")) enfase.set("fin-1", "enfase");
  if (acertouTudo(resultado, "porcentagem", "desconto", "comparar_precos")) revisar.add("mat-1");
  if (acertouTudo(resultado, "juros_simples", "juros_compostos")) revisar.add("mat-2");
  return { competicoes, primeiro: null, enfase, revisar };
}

const nomeModulo = (id: string) => moduloPorId(id)?.titulo ?? id;

export function falaDaRegra(t: Pick<MinhaTrilha, "competicoes" | "modulos">): string {
  const nomes = t.competicoes.map((c) => NOME_COMPETICAO[c]).join(" e ");
  const primeiro = t.modulos.find((m) => m.modo === "estudar");
  if (!primeiro) return `Montei sua trilha para a ${nomes}. Você foi bem no diagnóstico: comece pelas revisões rápidas.`;
  const porque: Record<Motivo, string> = {
    diagnostico: "porque foi onde você tropeçou no diagnóstico",
    enfase: "porque é o que você disse que quer aprender primeiro",
    comeco: "porque é a base do resto",
    competicao: t.competicoes[0] === "obecon" ? "porque é a base da prova" : "porque é a base do que vem depois",
    revisao: "",
  };
  const revisoes = t.modulos.filter((m) => m.modo === "revisar").length;
  return `Montei sua trilha para a ${nomes}. Começamos por ${nomeModulo(primeiro.id)}, ${porque[primeiro.motivo]}.${
    revisoes ? ` O que você já domina ficou como revisão rápida.` : ""
  }`;
}

export function montarPorRegra(perfil: Record<string, string | undefined>, resultado: readonly ResultadoQuestao[], agora = new Date()): MinhaTrilha {
  const a = ajustesDaRegra(perfil, resultado);
  const modulos = montar(a);
  return { versao: 1, criadaEm: agora.toISOString(), origem: "regra", competicoes: a.competicoes, modulos, fala: falaDaRegra({ competicoes: a.competicoes, modulos }) };
}

/** Ajusta a trilha da regra com a escolha da IA. O diagnóstico continua valendo: a IA não apaga um tropeço. */
export function aplicarEscolha(
  perfil: Record<string, string | undefined>,
  resultado: readonly ResultadoQuestao[],
  escolha: EscolhaIA,
  agora = new Date(),
): MinhaTrilha {
  const a = ajustesDaRegra(perfil, resultado);
  const competicoes = escolha.competicoes.filter((c): c is Competicao => c === "brhsic" || c === "obecon");
  if (competicoes.length) a.competicoes = [...new Set(competicoes)];
  const validos = new Set(a.competicoes.flatMap((c) => TRILHA_DE[c].modulos));
  if (escolha.comecarPor && validos.has(escolha.comecarPor)) a.primeiro = escolha.comecarPor;
  for (const id of escolha.enfase) if (validos.has(id) && !a.enfase.has(id)) a.enfase.set(id, "enfase");
  for (const id of escolha.revisar) if (validos.has(id) && !a.enfase.has(id) && id !== a.primeiro) a.revisar.add(id);
  const modulos = montar(a);
  const fala = escolha.fala.trim() || falaDaRegra({ competicoes: a.competicoes, modulos });
  return { versao: 1, criadaEm: agora.toISOString(), origem: "ia", competicoes: a.competicoes, modulos, fala };
}

/* ---------- Aparelho ---------- */

export function lerMinhaTrilha(): MinhaTrilha | null {
  try {
    const d = JSON.parse(localStorage.getItem(CHAVE) ?? "null") as MinhaTrilha | null;
    if (!d || d.versao !== 1 || !Array.isArray(d.modulos) || typeof d.fala !== "string") return null;
    return { ...d, modulos: d.modulos.filter((m) => moduloPorId(m.id)) };
  } catch {
    return null;
  }
}

export function guardarMinhaTrilha(t: MinhaTrilha): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(t));
  } catch {
    /* modo privado: segue sem guardar */
  }
}

export function apagarMinhaTrilha(): void {
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    /* nada */
  }
}

/** A trilha pessoal como Trilha comum, para "anterior" e "próxima" na página da aula. */
export function minhaComoTrilha(t: MinhaTrilha | null = lerMinhaTrilha()): Trilha | undefined {
  if (!t) return undefined;
  return { id: "minha", titulo: "Minha trilha", descricao: t.fala, modulos: t.modulos.map((m) => m.id) };
}

/** Aulas abertas da trilha pessoal, com o modo do módulo. */
export function aulasDaMinha(t: MinhaTrilha): { modulo: Modulo; info: ModuloMinha; aulas: AulaCatalogo[] }[] {
  return t.modulos.flatMap((info) => {
    const modulo = moduloPorId(info.id);
    return modulo ? [{ modulo, info, aulas: modulo.aulas.filter(temPagina) }] : [];
  });
}

/**
 * Pede à IA o ajuste da trilha. Só para quem pode usar IA pelo ano (CNE/CP 1/2026).
 * Devolve null quando a IA não respondeu; o aparelho fica com a trilha da regra.
 */
export async function pedirEscolhaIA(
  perfil: Record<string, string>,
  resultado: readonly ResultadoQuestao[],
  texto: string,
  buscar: typeof fetch = fetch,
): Promise<EscolhaIA | null> {
  if (!tutorIAPermitido(perfil)) return null;
  try {
    const r = await buscar("/v1/trilha/personalizar", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        perfil,
        diagnostico: resultado.map((q) => ({ habilidade: q.habilidade, confere: q.confere })),
        texto: texto.slice(0, 300),
      }),
    });
    if (!r.ok) return null;
    const d = (await r.json()) as { escolha?: EscolhaIA | null };
    const e = d.escolha;
    if (!e || !Array.isArray(e.competicoes) || !Array.isArray(e.enfase) || !Array.isArray(e.revisar) || typeof e.fala !== "string") return null;
    return e;
  } catch {
    return null;
  }
}
