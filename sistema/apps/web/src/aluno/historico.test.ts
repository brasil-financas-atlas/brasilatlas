import { describe, expect, it } from "vitest";
import { resumir, revisoes, type Registro } from "./historico";

const r = (x: Partial<Registro>): Registro => ({ em: 0, problemaId: null, tema: null, tipoErro: null, confere: false, ...x });

describe("resumo do histórico", () => {
  it("vazio não quebra", () => {
    expect(resumir([])).toMatchObject({ conferencias: 0, erros: [], praticar: [] });
  });
  it("ordena os erros do mais comum ao menos comum", () => {
    const s = resumir([r({ tipoErro: "conta" }), r({ tipoErro: "sinal" }), r({ tipoErro: "sinal" })]);
    expect(s.erros.map((e) => e.tipo)).toEqual(["sinal", "conta"]);
  });
  it("sugere de novo o problema que ainda não fechou certo, e não o que já fechou", () => {
    const s = resumir([
      r({ problemaId: "parcela-price", tipoErro: "arredondamento" }),
      r({ problemaId: "juros-compostos-1", tipoErro: "conta" }),
      r({ problemaId: "juros-compostos-1", confere: true }),
    ]);
    const ids = s.praticar.map((p) => p.problema.id);
    expect(ids[0]).toBe("parcela-price");
    expect(ids).not.toContain("juros-compostos-1");
  });
  it("erro de sinal leva a um problema de equação", () => {
    const s = resumir([r({ tipoErro: "sinal" })]);
    expect(s.praticar[0]?.problema.tema).toMatch(/equa/i);
  });
});

describe("revisão no tempo certo", () => {
  const dia = 24 * 60 * 60 * 1000;
  const base = new Date(2026, 11, 1, 10).getTime();
  const erro = r({ em: base, problemaId: "equacao-1", tema: "Equações", tipoErro: "sinal" });
  const acerto = (dias: number) => r({ em: base + dias * dia, problemaId: "equacao-raiz", tema: "Equações", confere: true });

  it("depois de errar, a primeira revisão é no dia seguinte, com outro problema do mesmo assunto", () => {
    const hoje = revisoes([erro], base + 2 * 60 * 60 * 1000).pendentes[0]!;
    expect(hoje).toMatchObject({ tipo: "sinal", etapa: 1, paraHoje: false });
    expect(hoje.problema?.tema).toMatch(/equa/i);
    expect(hoje.problema?.id).not.toBe("equacao-1");
    expect(revisoes([erro], base + dia).pendentes[0]!.paraHoje).toBe(true);
  });
  it("acertar no mesmo dia do erro não conta como revisão", () => {
    expect(revisoes([erro, acerto(0.2)], base + dia).pendentes[0]!.etapa).toBe(1);
  });
  it("acertos em 1, 3 e 7 dias concluem a revisão", () => {
    const lista = [erro, acerto(1), acerto(4)];
    expect(revisoes(lista, base + 5 * dia).pendentes[0]).toMatchObject({ etapa: 3, paraHoje: false });
    expect(revisoes([...lista, acerto(11)], base + 12 * dia)).toEqual({ pendentes: [], concluidas: ["sinal"] });
  });
  it("errar de novo recomeça a contagem", () => {
    const lista = [erro, acerto(1), r({ em: base + 2 * dia, tema: "Equações", tipoErro: "sinal" })];
    expect(revisoes(lista, base + 2 * dia).pendentes[0]!.etapa).toBe(1);
  });
});
