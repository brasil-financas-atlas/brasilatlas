import { describe, expect, it } from "vitest";
import {
  apagarEm,
  assinatura,
  inserirLinhaDepois,
  lerTintaGuardada,
  linhaDoTraco,
  linhasDaFolha,
  MIN_LINHAS,
  paraGuardarTinta,
  removerLinha,
  type Traco,
} from "./tinta";

const traco = (linha: number, x = 100, n = 3): Traco => ({
  pts: Array.from({ length: n }, (_, k) => ({ x: x + k * 5, y: linha + 0.3 + k * 0.1, p: 0.5 })),
});

describe("tinta", () => {
  it("põe o traço na linha da sua altura média, mesmo cruzando a pauta", () => {
    expect(linhaDoTraco(traco(2))).toBe(2);
    const alto: Traco = { pts: [{ x: 0, y: 1.8, p: 0.5 }, { x: 0, y: 2.6, p: 0.5 }] };
    expect(linhaDoTraco(alto)).toBe(2);
    expect(linhaDoTraco(traco(9), 5)).toBe(4);
  });

  it("a borracha tira o traço inteiro que toca", () => {
    const tracos = [traco(0, 100), traco(1, 300)];
    const sobrou = apagarEm(tracos, 100, 0.3 * 86, 86);
    expect(sobrou).toEqual([tracos[1]]);
    expect(apagarEm(tracos, 600, 10, 86)).toHaveLength(2);
  });

  it("mostra sempre duas linhas livres depois da última escrita", () => {
    expect(linhasDaFolha([], 0, 60)).toBe(MIN_LINHAS);
    expect(linhasDaFolha([traco(10)], 0, 60)).toBe(13);
    expect(linhasDaFolha([traco(59)], 0, 60)).toBe(60);
  });

  it("apagar ou inserir linha no teclado leva a tinta junto", () => {
    const tracos = [traco(0), traco(1), traco(2)];
    const sem1 = removerLinha(tracos, 1);
    expect(sem1.map((t) => linhaDoTraco(t))).toEqual([0, 1]);
    expect(inserirLinhaDepois(tracos, 0).map((t) => linhaDoTraco(t))).toEqual([0, 2, 3]);
  });

  it("a assinatura muda quando a linha muda", () => {
    expect(assinatura([traco(0)])).not.toBe(assinatura([traco(0), traco(0, 200)]));
    expect(assinatura([traco(0)])).toBe(assinatura([traco(0)]));
  });

  it("guarda e lê a tinta, recusando dados quebrados", () => {
    const tracos = [traco(0), traco(3)];
    const lidos = lerTintaGuardada(JSON.parse(JSON.stringify(paraGuardarTinta(tracos))));
    expect(lidos.map((t) => linhaDoTraco(t))).toEqual([0, 3]);
    expect(lerTintaGuardada("x")).toEqual([]);
    expect(lerTintaGuardada([[1, 2], ["a", 1, 1]])).toEqual([]);
  });
});
