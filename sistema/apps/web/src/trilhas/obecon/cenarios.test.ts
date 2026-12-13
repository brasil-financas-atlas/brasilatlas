import { describe, expect, it } from "vitest";
import { acaoValida, DIAGRAMAS } from "../../../../api/src/obecon/diagramas";
import { compararAplicacoes, montanteComposto, jurosReal, acumulada } from "../diagramas/financas-modelo";
import { CENARIOS } from "./cenarios";

describe("E se...? dos desenhos", () => {
  it("cada cenário usa uma ação que o desenho conhece", () => {
    for (const d of DIAGRAMAS) for (const c of CENARIOS[d]) expect(acaoValida(d, c.acao), `${d}: ${c.acao}`).toBe(true);
  });

  it("os números das respostas batem com as contas", () => {
    expect(montanteComposto(1000, 0.1, 10)).toBeCloseTo(2593.74, 2);
    expect(montanteComposto(1000, 0.1, 30) / 1000).toBeGreaterThan(17);
    expect(jurosReal(0.03, 0.06)).toBeCloseTo(-0.028, 3);
    expect(jurosReal(0.12, 0.045)).toBeCloseTo(0.072, 3);
    expect(acumulada(0.005, 12)).toBeCloseTo(0.0617, 4);
    const [poupanca, cdb, lci] = compararAplicacoes(0.1, 365);
    expect(poupanca!.liquido).toBeCloseTo(0.062, 3);
    expect(cdb!.liquido).toBeCloseTo(0.0825, 4);
    expect(lci!.liquido).toBeCloseTo(0.09, 4);
  });
});
