import {
  aulaDoFoco,
  lerResumo,
  perfilValido,
  planoBase,
  tutorIAPermitido,
  type Candidato,
  type Checkin,
  type PlanoTutor,
  type ResumoJornada,
} from "../../../api/src/jornada";
import { objetivosDe } from "../../../api/src/perguntas-iniciais";
import type { TipoErro } from "../caderno/cas/tipos";
import { TRILHA_BRHSIC } from "../estudos/trilha";
import { PROBLEMAS } from "../problemas";
import { comConta } from "../conta/sessao";
import type { CadernoNaTela } from "../ia/contexto";
import { MAXIMO_TRECHO } from "../ia/trecho";
import { aulaPorId } from "../trilhas/trilhas";
import { lerHistorico, problemasQueTreinam, type Registro } from "./historico";
import { lerRespostasLocais, sugerirProblemas } from "./perguntas";

/*
 * A jornada do aluno neste aparelho: o resumo que o tutor recebe, o plano guardado e o check-in.
 * O resumo leva só códigos e contagens (ver apps/api/src/jornada.ts). A conversa com o tutor fica
 * só na memória da aba (sessionStorage) e some quando a aba fecha.
 */

const CHAVE_CHECKIN = "atlas.tutor.checkin";
const CHAVE_PLANO = "atlas.tutor.plano";
const CHAVE_CONVERSA = "atlas.tutor.conversa";
const DIA = 86_400_000;

export function lerCheckin(): Checkin | null {
  try {
    const v = localStorage.getItem(CHAVE_CHECKIN);
    return v === "facil" || v === "ok" || v === "dificil" ? v : null;
  } catch {
    return null;
  }
}

export function guardarCheckin(c: Checkin): void {
  try {
    localStorage.setItem(CHAVE_CHECKIN, c);
  } catch {
    // Sem armazenamento: o plano usa o check-in só nesta visita.
  }
}

const diaDe = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Monta o resumo com o que está no aparelho. Exportado com parâmetros para o teste. */
export function montarResumo(
  historico: Registro[] = lerHistorico(),
  local = lerRespostasLocais(),
  checkin: Checkin | null = lerCheckin(),
  agora = Date.now(),
): ResumoJornada {
  const perfil = perfilValido(local?.entrada.perfil ?? {});
  // Sem nenhuma conta respondida não há diagnóstico: "não fez" não pode virar "errou tudo" para o tutor.
  const fezContas = local?.resultado.some((r) => r.resposta !== "") ?? false;
  const diagnostico = (fezContas ? local!.resultado : []).map((r) => ({ habilidade: r.habilidade, confere: r.confere }));

  const contagem = new Map<TipoErro, number>();
  for (const r of historico) {
    if (r.tipoErro && agora - r.em <= 30 * DIA) contagem.set(r.tipoErro, (contagem.get(r.tipoErro) ?? 0) + 1);
  }
  const erros = [...contagem.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tipo, vezes]) => ({ tipo, vezes }));

  const resolvidos = new Set(historico.filter((r) => r.confere && r.problemaId).map((r) => r.problemaId as string));
  const porId = new Map(PROBLEMAS.map((p) => [p.id, p]));
  const temas = [...new Set([...resolvidos].map((id) => porId.get(id)?.tema).filter((t): t is string => Boolean(t)))].slice(0, 30);
  const diasAtivos7 = new Set(historico.filter((r) => agora - r.em <= 7 * DIA).map((r) => diaDe(r.em))).size;

  // Candidatos: o que treina o erro que mais se repete, a trilha (para quem vai competir),
  // o que o diagnóstico sugeriu e, por fim, o resto do banco. Nada já resolvido.
  const ordem: string[] = [];
  const topo = erros[0];
  if (topo && topo.vezes >= 2) ordem.push(...problemasQueTreinam(topo.tipo).map((p) => p.id));
  if (objetivosDe(perfil).includes("competicao")) ordem.push(...TRILHA_BRHSIC.flatMap((e) => e.problemas));
  if (local) ordem.push(...sugerirProblemas(fezContas ? local.resultado : [], perfil).map((p) => p.id));
  ordem.push(...PROBLEMAS.map((p) => p.id));
  const candidatos: Candidato[] = [];
  for (const id of ordem) {
    const p = porId.get(id);
    if (!p || resolvidos.has(id) || candidatos.some((c) => c.id === id)) continue;
    candidatos.push({ id, tema: p.tema.slice(0, 40), desafio: p.nivel === "desafio" });
    if (candidatos.length >= 6) break;
  }

  return { perfil, diagnostico, erros, resolvidos: resolvidos.size, temas, diasAtivos7, checkin, candidatos };
}

/** A aula da trilha BRHSIC que o IAguará sugere para o foco de agora (regra fixa, sem IA). */
export const aulaSugerida = (r: ResumoJornada) => aulaPorId(aulaDoFoco(r));

/** Pode haver tutor escrito por IA para este perfil (a IA também precisa estar ligada no servidor). */
export const podeTutorIA = (r: ResumoJornada) => tutorIAPermitido(r.perfil);

let tutorNoServidor: Promise<boolean> | null = null;

/** O servidor tem o tutor ligado (GET /v1/caderno/ia). Uma consulta por visita. */
export function tutorLigado(buscar: typeof fetch = fetch): Promise<boolean> {
  tutorNoServidor ??= buscar("/v1/caderno/ia", { credentials: "same-origin" })
    .then((r) => (r.ok ? (r.json() as Promise<{ tutor?: boolean }>) : {}))
    .then((d) => (d as { tutor?: boolean }).tutor === true)
    .catch(() => false);
  return tutorNoServidor;
}

export function limparTutorNoServidor() {
  tutorNoServidor = null;
}

const chaveDoResumo = (r: ResumoJornada) => JSON.stringify(r);

function planoGuardado(r: ResumoJornada): PlanoTutor | null {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_PLANO) ?? "null") as { chave: string; plano: PlanoTutor } | null;
    return salvo && salvo.chave === chaveDoResumo(r) ? salvo.plano : null;
  } catch {
    return null;
  }
}

/**
 * O plano da semana. Com o tutor ligado e o perfil permitido, pede ao servidor (e guarda até o
 * resumo mudar: o mesmo resumo não gera outra chamada). Em qualquer outro caso, plano automático.
 */
export async function pedirPlano(r: ResumoJornada, usarIA: boolean, buscar: typeof fetch = fetch): Promise<PlanoTutor> {
  if (!usarIA || !podeTutorIA(r)) return planoBase(r);
  const guardado = planoGuardado(r);
  if (guardado) return guardado;
  try {
    const resp = await buscar("/v1/caderno/tutor", await comConta({
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tipo: "plano", resumo: r }),
    }));
    if (!resp.ok) return planoBase(r);
    const { plano } = (await resp.json()) as { plano?: PlanoTutor };
    if (!plano || typeof plano.mensagem !== "string") return planoBase(r);
    if (plano.origem === "ia") {
      try {
        localStorage.setItem(CHAVE_PLANO, JSON.stringify({ chave: chaveDoResumo(r), plano }));
      } catch {
        // Sem armazenamento: o plano vale só nesta visita.
      }
    }
    return plano;
  } catch {
    return planoBase(r);
  }
}

export interface Troca {
  de: "aluno" | "tutor";
  texto: string;
}

export function lerConversa(): Troca[] {
  try {
    const lista = JSON.parse(sessionStorage.getItem(CHAVE_CONVERSA) ?? "[]") as Troca[];
    return Array.isArray(lista) ? lista.slice(-20) : [];
  } catch {
    return [];
  }
}

export function guardarConversa(lista: Troca[]): void {
  try {
    sessionStorage.setItem(CHAVE_CONVERSA, JSON.stringify(lista.slice(-20)));
  } catch {
    // Só na memória da tela.
  }
}

/**
 * Pergunta ao tutor. null quando não deu (o aplicativo sugere o guia de conceitos).
 * Com "aula" (id da trilha), o servidor manda junto o texto da aula. Com "caderno", vai o que está
 * na tela do caderno (enunciado, linhas e o erro que o verificador achou), nunca o gabarito.
 */
export async function perguntarTutor(
  r: ResumoJornada,
  pergunta: string,
  conversa: Troca[],
  { aula, caderno, trecho, buscar = fetch }: { aula?: string; caderno?: CadernoNaTela | null; trecho?: string; buscar?: typeof fetch } = {},
): Promise<string | null> {
  try {
    const resp = await buscar("/v1/caderno/tutor", await comConta({
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tipo: "pergunta",
        resumo: r,
        pergunta: pergunta.slice(0, 300),
        conversa: conversa.slice(-4).map((t) => ({ de: t.de, texto: t.texto.slice(0, 900) })),
        ...(aula ? { aula } : {}),
        ...(caderno ? { caderno: cadernoParaEnviar(caderno) } : {}),
        ...(trecho ? { trecho: trecho.slice(0, MAXIMO_TRECHO) } : {}),
      }),
    }));
    if (!resp.ok) return null;
    const { resposta } = (await resp.json()) as { resposta?: string | null };
    return typeof resposta === "string" && resposta ? resposta : null;
  } catch {
    return null;
  }
}

/** Corta o caderno nos limites do servidor (apps/api/src/ia/tutor.ts: lerContextoCaderno). */
export function cadernoParaEnviar(c: CadernoNaTela): CadernoNaTela {
  const linhas = c.linhas.slice(0, 14).map((l) => l.slice(0, 160));
  while (linhas.length > 1 && !linhas.at(-1)?.trim()) linhas.pop();
  const linhaErro = c.linhaErro && c.linhaErro <= linhas.length ? c.linhaErro : null;
  return { enunciado: c.enunciado.slice(0, 700), linhas, linhaErro, erro: linhaErro ? c.erro : null };
}

/** O resumo passa no mesmo conferidor do servidor (usado no teste, para não mandar algo que volta 400). */
export const resumoValido = (r: ResumoJornada) => lerResumo(JSON.parse(JSON.stringify(r))) !== null;
