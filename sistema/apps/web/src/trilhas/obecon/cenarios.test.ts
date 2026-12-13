import { describe, expect, it } from "vitest";
import { acaoValida, DIAGRAMAS } from "../../../../api/src/obecon/diagramas";
import { compararAplicacoes, montanteComposto, jurosReal, acumulada } from "../diagramas/financas-modelo";
import { CENARIOS } from "./cenarios";
import { estadoSaldo } from "../diagramas/Reta";
import { maxMultiplicador, mdc } from "../diagramas/Fracoes";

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

  it("reta e frações: as respostas batem com o desenho", () => {
    expect(-300 + 180).toBe(-120);
    expect(estadoSaldo(-300, 180)).toBe("dívida");
    expect(estadoSaldo(200, -350)).toBe("dívida");
    expect(estadoSaldo(-250, 250)).toBe("quitado");
    expect(estadoSaldo(-100, 250)).toBe("dinheiro seu");
    expect(mdc(30, 120)).toBe(30);
    expect(maxMultiplicador(5)).toBe(20);
    expect(maxMultiplicador(4)).toBeGreaterThanOrEqual(2);
    expect((3 * 20) / (5 * 20)).toBe(0.6);
    expect(5 / 4).toBe(1.25);
  });
});
