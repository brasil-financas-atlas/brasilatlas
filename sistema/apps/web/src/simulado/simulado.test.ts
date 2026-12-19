import { describe, expect, it } from "vitest";
import { corrigir, embaralhar, formatarTempo, montarSimulado, revisoesDasAulas, todasQuestoes } from "./simulado";

const DIA = 86_400_000;
const base = new Date(2026, 11, 1, 10).getTime();

describe("modo prova", () => {
  it("monta a quantidade pedida, só da área, sem repetir, e igual para a mesma semente", () => {
    const a = montarSimulado("matematica", 10, 42);
    expect(a).toHaveLength(10);
    expect(new Set(a.map((q) => q.ex.id)).size).toBe(10);
    expect(a.every((q) => q.aula.id.startsWith("mat-"))).toBe(true);
    expect(montarSimulado("matematica", 10, 42).map((q) => q.ex.id)).toEqual(a.map((q) => q.ex.id));
    expect(montarSimulado("economia", 5, 7).every((q) => !q.aula.id.startsWith("mat-"))).toBe(true);
  });

  it("embaralhar não perde nem inventa itens", () => {
    expect([...embaralhar([1, 2, 3, 4, 5], 9)].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("corrige, conta em branco e põe a aula mais fraca primeiro", () => {
    const qs = montarSimulado("tudo", 4, 1);
    const [q1, q2, q3] = qs;
    const errada = q2!.ex.alternativas.find((a) => a.letra !== q2!.ex.correta)!.letra;
    const c = corrigir(qs, { [q1!.ex.id]: q1!.ex.correta, [q2!.ex.id]: errada, [q3!.ex.id]: q3!.ex.correta });
    expect(c).toMatchObject({ acertos: 2, total: 4, emBranco: 1 });
    expect(c.porAula[0]!.acertos / c.porAula[0]!.total).toBeLessThan(1);
  });

  it("formata o relógio", () => {
    expect(formatarTempo(605)).toBe("10:05");
    expect(formatarTempo(-3)).toBe("0:00");
  });
});

describe("revisão no tempo certo das questões", () => {
  const q = todasQuestoes()[0]!;
  const t = (dias: number, acertou: boolean) => ({ em: base + dias * DIA, aula: q.aula.id, exercicio: q.ex.id, numero: 1, escolhida: "A", acertou });

  it("errou: volta no dia seguinte, não no mesmo dia", () => {
    expect(revisoesDasAulas([t(0, false)], base + 2 * 3600_000)[0]).toMatchObject({ etapa: 1, paraHoje: false, emDias: 1 });
    expect(revisoesDasAulas([t(0, false)], base + DIA)[0]).toMatchObject({ etapa: 1, paraHoje: true });
  });

  it("acertou na data: passa para 3 e depois 7 dias; nas três, sai da lista", () => {
    expect(revisoesDasAulas([t(0, false), t(1, true)], base + DIA)[0]).toMatchObject({ etapa: 2, emDias: 3 });
    expect(revisoesDasAulas([t(0, false), t(1, true), t(4, true)], base + 4 * DIA)[0]).toMatchObject({ etapa: 3, emDias: 7 });
    expect(revisoesDasAulas([t(0, false), t(1, true), t(4, true), t(11, true)], base + 11 * DIA)).toEqual([]);
  });

  it("errou de novo: recomeça do 1; acertou de primeira: nem entra", () => {
    expect(revisoesDasAulas([t(0, false), t(1, true), t(4, false)], base + 4 * DIA)[0]).toMatchObject({ etapa: 1, emDias: 1 });
    expect(revisoesDasAulas([t(0, true)], base)).toEqual([]);
  });
});
