import { DICAS_PRONTAS } from "../../../api/src/dicas-prontas";
import type { TipoErro } from "../caderno/cas/tipos";
import type { Registro } from "./historico";
import type { ErroAula } from "./memoria";

/*
 * A rotina do aluno, fora da tela: a agenda de estudos (Google Agenda ou o calendário do celular) e o
 * resumo do dia em áudio, lido pela voz do aparelho. Nada sai deste aparelho: o link do Google Agenda
 * só leva o título e o horário que o próprio aluno escolheu.
 */

/* ---------- Agenda ---------- */

/** 0 = domingo ... 6 = sábado, como Date.getDay(). */
export const DIAS_SEMANA = [
  { n: 0, curto: "Dom", rrule: "SU" },
  { n: 1, curto: "Seg", rrule: "MO" },
  { n: 2, curto: "Ter", rrule: "TU" },
  { n: 3, curto: "Qua", rrule: "WE" },
  { n: 4, curto: "Qui", rrule: "TH" },
  { n: 5, curto: "Sex", rrule: "FR" },
  { n: 6, curto: "Sáb", rrule: "SA" },
] as const;

export interface Agenda {
  dias: number[];
  /** "19:00" */
  hora: string;
  minutos: number;
}

const CHAVE_AGENDA = "atlas.agenda.v1";

/** Três sessões por semana com o tempo que o aluno escolheu nas perguntas de começo (mínimo de 15 minutos). */
export function agendaPadrao(tempoSemana: string | undefined): Agenda {
  const semana = Number(tempoSemana) || 60;
  const minutos = Math.max(15, Math.round(semana / 3 / 5) * 5);
  return { dias: [1, 3, 5], hora: "19:00", minutos: Math.min(minutos, 90) };
}

export function lerAgenda(tempoSemana?: string): Agenda {
  try {
    const a = JSON.parse(localStorage.getItem(CHAVE_AGENDA) ?? "null") as Agenda | null;
    if (a && Array.isArray(a.dias) && /^\d{2}:\d{2}$/.test(a.hora) && a.minutos > 0) return a;
  } catch {
    /* segue com o padrão */
  }
  return agendaPadrao(tempoSemana);
}

export function guardarAgenda(a: Agenda): void {
  try {
    localStorage.setItem(CHAVE_AGENDA, JSON.stringify(a));
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
}

const dois = (n: number) => String(n).padStart(2, "0");
const carimbo = (d: Date) => `${d.getFullYear()}${dois(d.getMonth() + 1)}${dois(d.getDate())}T${dois(d.getHours())}${dois(d.getMinutes())}00`;

/** O primeiro dia escolhido a partir de agora (hoje, se o horário ainda não passou). */
export function primeiraSessao(a: Agenda, agora = new Date()): Date {
  const [h, m] = a.hora.split(":").map(Number) as [number, number];
  for (let i = 0; i < 8; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i, h, m);
    if (a.dias.includes(d.getDay()) && d.getTime() > agora.getTime()) return d;
  }
  return new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1, h, m);
}

const regra = (a: Agenda) =>
  `RRULE:FREQ=WEEKLY;BYDAY=${DIAS_SEMANA.filter((d) => a.dias.includes(d.n))
    .map((d) => d.rrule)
    .join(",")}`;

export const TITULO_AGENDA = "Estudar no Brasil Atlas";

/** Link que abre o Google Agenda com o evento semanal já preenchido (o aluno só confirma). */
export function linkGoogleAgenda(a: Agenda, detalhe: string, agora = new Date(), fuso = Intl.DateTimeFormat().resolvedOptions().timeZone): string {
  const inicio = primeiraSessao(a, agora);
  const fim = new Date(inicio.getTime() + a.minutos * 60_000);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: TITULO_AGENDA,
    details: detalhe,
    dates: `${carimbo(inicio)}/${carimbo(fim)}`,
    recur: regra(a),
  });
  if (fuso) p.set("ctz", fuso);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

const escaparIcs = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

/** Arquivo .ics para o calendário do celular (iPhone, Android, Outlook), com lembrete 10 minutos antes. */
export function arquivoIcs(a: Agenda, detalhe: string, agora = new Date()): string {
  const inicio = primeiraSessao(a, agora);
  const fim = new Date(inicio.getTime() + a.minutos * 60_000);
  const utc = agora.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Brasil Atlas//Agenda de estudos//PT-BR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:agenda-${utc}@brasilatlas.org`,
    `DTSTAMP:${utc}`,
    `DTSTART:${carimbo(inicio)}`,
    `DTEND:${carimbo(fim)}`,
    regra(a),
    `SUMMARY:${escaparIcs(TITULO_AGENDA)}`,
    `DESCRIPTION:${escaparIcs(detalhe)}`,
    "URL:https://brasilatlas.org/#/jornada",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escaparIcs(TITULO_AGENDA)}`,
    "TRIGGER:-PT10M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/* ---------- Resumo do dia ---------- */

export interface DadosDoDia {
  errosAula: readonly ErroAula[];
  historico: readonly Registro[];
  /** Questões das aulas para revisar hoje e amanhã. */
  revisarHoje: number;
  revisarAmanha: number;
  proximaAula: string | null;
  agora?: number;
}

const mesmoDia = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Um texto curto, para ouvir em uns 30 segundos: o que foi feito hoje, o que revisar e o próximo passo. */
export function resumoDoDia(d: DadosDoDia): string[] {
  const agora = d.agora ?? Date.now();
  const questoes = d.errosAula.filter((e) => mesmoDia(e.em, agora));
  const contas = d.historico.filter((r) => mesmoDia(r.em, agora));
  const partes: string[] = [];

  if (questoes.length === 0 && contas.length === 0) {
    partes.push("Hoje você ainda não estudou por aqui. Tudo bem: dez minutos já contam.");
  } else {
    const fez: string[] = [];
    if (questoes.length) {
      const certas = questoes.filter((e) => e.acertou).length;
      fez.push(`respondeu ${plural(questoes.length, "questão", "questões")} das aulas e acertou ${certas}`);
    }
    const conferidas = new Set(contas.filter((r) => r.confere && r.problemaId).map((r) => r.problemaId)).size;
    if (contas.length) fez.push(conferidas ? `fechou ${plural(conferidas, "problema", "problemas")} no caderno` : "treinou contas no caderno");
    partes.push(`Hoje você ${fez.join(" e ")}. Mandou bem.`);
    const tipos = new Map<TipoErro, number>();
    for (const r of contas) if (r.tipoErro) tipos.set(r.tipoErro, (tipos.get(r.tipoErro) ?? 0) + 1);
    const maior = [...tipos].sort((a, b) => b[1] - a[1])[0];
    if (maior) {
      const dica = DICAS_PRONTAS[maior[0]];
      partes.push(`O erro que mais apareceu foi ${dica.nome.toLowerCase()}. Lembrete: ${dica.dica}`);
    }
  }

  if (d.revisarHoje) partes.push(`Ainda dá tempo de revisar ${plural(d.revisarHoje, "questão", "questões")} hoje, no modo prova.`);
  else if (d.revisarAmanha) partes.push(`Amanhã ${d.revisarAmanha === 1 ? "volta 1 questão" : `voltam ${d.revisarAmanha} questões`} para revisar. É isso que faz lembrar por mais tempo.`);
  if (d.proximaAula) partes.push(`Sua próxima aula é ${d.proximaAula}.`);
  partes.push("Até amanhã!");
  return partes;
}
