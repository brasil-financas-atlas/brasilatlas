import { describe, expect, it } from "vitest";
import {
  acumulada,
  aliquotaIR,
  aplicarVariacoes,
  compararAplicacoes,
  EQUACOES_BALANCA,
  jurosReal,
  montanteComposto,
  montanteSimples,
  regra72,
  rendimentoPoupanca,
  tempoDobrar,
} from "./financas-modelo";

describe("contas dos desenhos de finanças", () => {
  it("juros: R$ 1.000 a 10% por 10 períodos", () => {
    expect(montanteSimples(1000, 0.1, 10)).toBeCloseTo(2000, 6);
    expect(montanteComposto(1000, 0.1, 10)).toBeCloseTo(2593.74, 2);
    expect(montanteComposto(1000, 0.1, 30)).toBeCloseTo(17449.4, 1);
  });

  it("regra de 72 perto do tempo exato de dobrar", () => {
    expect(regra72(0.08)).toBe(9);
    expect(tempoDobrar(0.08)).toBeCloseTo(9.006, 3);
  });

  it("juro real pela equação de Fisher e inflação acumulada", () => {
    expect(jurosReal(0.12, 0.045) * 100).toBeCloseTo(7.177, 3);
    expect(jurosReal(0.03, 0.06)).toBeLessThan(0);
    expect(acumulada(0.005, 12) * 100).toBeCloseTo(6.168, 3);
  });

  it("porcentagens sucessivas multiplicam", () => {
    expect(aplicarVariacoes(100, [0.2, -0.2])).toBeCloseTo(96, 9);
    expect(100 - aplicarVariacoes(100, [-0.1, -0.1])).toBeCloseTo(19, 9);
  });

  it("imposto de renda regressivo e poupança pela regra de hoje", () => {
    expect([180, 181, 360, 361, 720, 721].map(aliquotaIR)).toEqual([0.225, 0.2, 0.2, 0.175, 0.175, 0.15]);
    expect(rendimentoPoupanca(0.1, 365)).toBeCloseTo(1.005 ** 12 - 1, 9);
    expect(rendimentoPoupanca(0.1, 29)).toBe(0);
    expect(rendimentoPoupanca(0.06, 360)).toBeCloseTo(0.042, 9);
  });

  it("com CDI de 10% em 1 ano: LCI 90% passa o CDB depois do imposto, poupança fica atrás", () => {
    const [poup, cdb, lci] = compararAplicacoes(0.1, 365);
    // 365 dias já passam de 360: alíquota de 17,5%.
    expect(cdb!.liquido).toBeCloseTo(0.1 * 0.825, 9);
    expect(lci!.liquido).toBeCloseTo(0.09, 9);
    expect(poup!.liquido).toBeLessThan(lci!.liquido);
  });

  it("toda equação da balança tem solução inteira", () => {
    for (const { a, b, c } of EQUACOES_BALANCA) expect(Number.isInteger((c - b) / a)).toBe(true);
  });
});
