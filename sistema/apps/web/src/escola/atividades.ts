/* Nomes e formatos usados nas telas de atividades (professor, painel e aluno). */
import type { SituacaoAtividade, SituacaoQuestao } from "./api";

/** Datas e horas no horário de Brasília, onde a escola está (não no fuso do aparelho). */
export const FUSO = { timeZone: "America/Sao_Paulo" } as const;

export const NOMES_SITUACAO_ATIVIDADE: Record<SituacaoAtividade, string> = {
  rascunho: "Rascunho",
  publicada: "Publicada",
  encerrada: "Encerrada",
};

export const NOMES_SITUACAO_QUESTAO: Record<SituacaoQuestao, string> = {
  nao_comecou: "Não começou",
  fazendo: "Fazendo",
  travou: "Travou num erro",
  nao_confere: "Resposta não confere",
  conferida: "Conferida",
};

export function dataCurta(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", ...FUSO });
}

export function horario(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", ...FUSO });
}

/** "vence hoje às 18:00", "vence em 3 dias", "venceu". */
export function prazo(iso: string | null): string | null {
  if (!iso) return null;
  const fim = new Date(iso);
  const falta = fim.getTime() - Date.now();
  if (falta <= 0) return "Prazo encerrado";
  const dia = (d: Date) => d.toLocaleDateString("pt-BR", FUSO);
  if (dia(fim) === dia(new Date())) return `Vence hoje às ${horario(iso)}`;
  if (dia(fim) === dia(new Date(Date.now() + 86_400_000))) return `Vence amanhã às ${horario(iso)}`;
  const dias = Math.ceil(falta / 86_400_000);
  return `Vence em ${dias} dias (${dataCurta(iso)})`;
}
