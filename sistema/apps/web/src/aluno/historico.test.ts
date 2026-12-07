import { describe, expect, it } from "vitest";
import { resumir, type Registro } from "./historico";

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
