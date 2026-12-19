import { describe, expect, it } from "vitest";
import { agendaPadrao, arquivoIcs, linkGoogleAgenda, primeiraSessao, resumoDoDia } from "./rotina";

// Quarta-feira, 2 de dezembro de 2026, 20h.
const quarta20h = new Date(2026, 11, 2, 20, 0);
const agenda = { dias: [1, 3, 5], hora: "19:00", minutos: 30 };

describe("agenda de estudos", () => {
  it("divide o tempo da semana em três sessões de pelo menos 15 minutos", () => {
    expect(agendaPadrao("60").minutos).toBe(20);
    expect(agendaPadrao("15").minutos).toBe(15);
    expect(agendaPadrao(undefined).dias).toEqual([1, 3, 5]);
  });

  it("a primeira sessão é o próximo dia escolhido com o horário ainda pela frente", () => {
    const d = primeiraSessao(agenda, quarta20h);
    expect([d.getDay(), d.getDate(), d.getHours()]).toEqual([5, 4, 19]);
    expect(primeiraSessao(agenda, new Date(2026, 11, 2, 18)).getDate()).toBe(2);
  });

  it("o link do Google Agenda traz o evento semanal preenchido", () => {
    const u = new URL(linkGoogleAgenda(agenda, "Abra a Jornada", quarta20h, "America/Sao_Paulo"));
    expect(u.hostname).toBe("calendar.google.com");
    expect(u.searchParams.get("dates")).toBe("20261204T190000/20261204T193000");
    expect(u.searchParams.get("recur")).toBe("RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR");
    expect(u.searchParams.get("ctz")).toBe("America/Sao_Paulo");
  });

  it("o .ics tem repetição semanal e lembrete 10 minutos antes", () => {
    const ics = arquivoIcs(agenda, "Texto, com vírgula", quarta20h);
    expect(ics).toContain("DTSTART:20261204T190000");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR");
    expect(ics).toContain("TRIGGER:-PT10M");
    expect(ics).toContain("Texto\\, com vírgula");
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });
});

describe("resumo do dia", () => {
  const agora = new Date(2026, 11, 2, 21).getTime();
  const hoje = agora - 3600_000;

  it("sem estudo hoje: um empurrão e o próximo passo", () => {
    const r = resumoDoDia({ errosAula: [], historico: [], revisarHoje: 0, revisarAmanha: 2, proximaAula: "Juros simples e compostos", agora });
    expect(r[0]).toMatch(/ainda não estudou/);
    expect(r.join(" ")).toMatch(/voltam 2 questões/);
    expect(r.join(" ")).toMatch(/próxima aula é Juros simples e compostos/);
  });

  it("conta só o que foi feito hoje e lembra o erro que mais apareceu", () => {
    const r = resumoDoDia({
      errosAula: [
        { em: hoje, aula: "mat-2-02", exercicio: "mat-2-02-x1", numero: 1, escolhida: "A", acertou: true },
        { em: hoje, aula: "mat-2-02", exercicio: "mat-2-02-x2", numero: 2, escolhida: "B", acertou: false },
        { em: hoje - 3 * 86_400_000, aula: "mat-2-02", exercicio: "mat-2-02-x3", numero: 3, escolhida: "B", acertou: false },
      ],
      historico: [
        { em: hoje, problemaId: "p1", tema: "Porcentagem", tipoErro: "porcentagem", confere: false },
        { em: hoje, problemaId: "p1", tema: "Porcentagem", tipoErro: null, confere: true },
      ],
      revisarHoje: 1,
      revisarAmanha: 0,
      proximaAula: null,
      agora,
    });
    expect(r[0]).toBe("Hoje você respondeu 2 questões das aulas e acertou 1 e fechou 1 problema no caderno. Mandou bem.");
    expect(r[1]).toMatch(/^O erro que mais apareceu foi /);
    expect(r.join(" ")).toMatch(/revisar 1 questão hoje/);
  });
});
