import { AULAS_OBECON } from "../../../api/src/obecon/aulas";
import type { AulaObecon, Exercicio, Letra } from "../../../api/src/obecon/tipos";
import { lerErrosAula, type ErroAula } from "../aluno/memoria";

/*
 * Modo prova (#/simulado): questões de múltipla escolha das aulas (as mesmas do formato OBECON),
 * com tempo correndo e o resultado só no fim, como na prova de verdade. Tudo neste aparelho, sem IA.
 * Também é onde a revisão no tempo certo refaz as questões das aulas que ficaram para trás.
 */

export type Area = "tudo" | "matematica" | "economia";

export const AREAS: Record<Area, string> = {
  tudo: "Tudo",
  matematica: "Matemática e finanças",
  economia: "Economia",
};

export const QUANTIDADES = [5, 10, 15] as const;

/** Tempo da OBECON e de vestibulares: uns 2 minutos e meio por questão de múltipla escolha. */
export const SEGUNDOS_POR_QUESTAO = 150;

export interface QuestaoSimulado {
  aula: AulaObecon;
  ex: Exercicio;
  /** Número da questão dentro da aula (1, 2, 3...), o mesmo que a aula mostra. */
  numero: number;
}

const daArea = (aula: AulaObecon, area: Area) =>
  area === "tudo" ? true : area === "matematica" ? aula.id.startsWith("mat-") : !aula.id.startsWith("mat-");

export function todasQuestoes(aulas: readonly AulaObecon[] = AULAS_OBECON): QuestaoSimulado[] {
  return aulas.flatMap((aula) => aula.exercicios.map((ex, i) => ({ aula, ex, numero: i + 1 })));
}

/** Embaralha sempre do mesmo jeito para a mesma semente (dá para refazer a mesma prova). */
export function embaralhar<T>(lista: readonly T[], semente: number): T[] {
  const copia = [...lista];
  let s = semente >>> 0 || 1;
  const aleatorio = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

export function montarSimulado(area: Area, quantidade: number, semente: number, aulas: readonly AulaObecon[] = AULAS_OBECON): QuestaoSimulado[] {
  return embaralhar(todasQuestoes(aulas.filter((a) => daArea(a, area))), semente).slice(0, quantidade);
}

export interface Correcao {
  acertos: number;
  total: number;
  emBranco: number;
  porAula: { aula: AulaObecon; acertos: number; total: number }[];
}

export function corrigir(questoes: readonly QuestaoSimulado[], respostas: Readonly<Record<string, Letra>>): Correcao {
  const porAula = new Map<string, { aula: AulaObecon; acertos: number; total: number }>();
  let acertos = 0;
  let emBranco = 0;
  for (const q of questoes) {
    const r = respostas[q.ex.id];
    const certa = r === q.ex.correta;
    if (!r) emBranco++;
    if (certa) acertos++;
    const p = porAula.get(q.aula.id) ?? { aula: q.aula, acertos: 0, total: 0 };
    p.total++;
    if (certa) p.acertos++;
    porAula.set(q.aula.id, p);
  }
  return {
    acertos,
    total: questoes.length,
    emBranco,
    porAula: [...porAula.values()].sort((a, b) => a.acertos / a.total - b.acertos / b.total),
  };
}

export const formatarTempo = (segundos: number) => {
  const s = Math.max(0, Math.round(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/* ---------- Revisão no tempo certo das questões das aulas ---------- */

export const INTERVALOS_REVISAO = [1, 3, 7] as const;
const DIA = 86_400_000;
const diaDe = (ms: number) => {
  const d = new Date(ms);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DIA);
};

export interface RevisaoQuestao {
  questao: QuestaoSimulado;
  /** Qual revisão é a próxima (1, 2 ou 3). */
  etapa: number;
  paraHoje: boolean;
  /** Dias até poder revisar (0 quando é para hoje). */
  emDias: number;
}

/**
 * Cada questão errada volta 1, 3 e 7 dias depois. Errou de novo: começa outra vez do 1.
 * Acertou nas três datas: sai da lista.
 */
export function revisoesDasAulas(
  erros: readonly ErroAula[] = lerErrosAula(),
  agora = Date.now(),
  questoes: readonly QuestaoSimulado[] = todasQuestoes(),
): RevisaoQuestao[] {
  const porId = new Map(questoes.map((q) => [q.ex.id, q]));
  const porQuestao = new Map<string, ErroAula[]>();
  for (const e of erros) porQuestao.set(e.exercicio, [...(porQuestao.get(e.exercicio) ?? []), e]);
  const lista: RevisaoQuestao[] = [];
  for (const [id, tentativas] of porQuestao) {
    const questao = porId.get(id);
    if (!questao) continue;
    const ordem = [...tentativas].sort((a, b) => a.em - b.em);
    const ultimoErro = ordem.reduce((m, t) => (t.acertou ? m : t.em), 0);
    if (!ultimoErro) continue;
    let etapa = 0;
    let marco = diaDe(ultimoErro);
    for (const t of ordem) {
      if (t.em <= ultimoErro || !t.acertou || etapa >= INTERVALOS_REVISAO.length) continue;
      if (diaDe(t.em) >= marco + INTERVALOS_REVISAO[etapa]!) {
        etapa++;
        marco = diaDe(t.em);
      }
    }
    if (etapa >= INTERVALOS_REVISAO.length) continue;
    const vence = marco + INTERVALOS_REVISAO[etapa]!;
    const emDias = Math.max(0, vence - diaDe(agora));
    lista.push({ questao, etapa: etapa + 1, paraHoje: emDias === 0, emDias });
  }
  return lista.sort((a, b) => a.emDias - b.emDias || a.questao.ex.id.localeCompare(b.questao.ex.id));
}
