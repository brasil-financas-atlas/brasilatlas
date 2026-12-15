import { describe, expect, it } from "vitest";
import { lembretesDaAula, type ErroAula } from "./memoria";
import type { Registro } from "./historico";

const agora = Date.UTC(2026, 11, 13);
const tentativa = (exercicio: string, numero: number, acertou: boolean, em: number, escolhida = "C"): ErroAula => ({ aula: "mat-2-02", exercicio, numero, escolhida, acertou, em });
const reg = (tipoErro: Registro["tipoErro"], diasAtras: number): Registro => ({ em: agora - diasAtras * 86400000, problemaId: "p", tema: "Juros", tipoErro, confere: false });

describe("memória dos erros", () => {
  const aula = { id: "mat-2-02", titulo: "Juros compostos" };

  it("lembra a questão que ficou errada e esquece a que depois foi acertada", () => {
    const l = lembretesDaAula(aula, [tentativa("x1", 1, false, 1), tentativa("x2", 2, false, 2), tentativa("x1", 1, true, 3)], [], agora);
    expect(l).toEqual([{ tipo: "questao", exercicio: "x2", texto: "Da outra vez, a questão 2 ficou para trás (você marcou a C). Vale tentar de novo." }]);
  });

  it("junta várias questões numa frase", () => {
    const l = lembretesDaAula(aula, [tentativa("x3", 3, false, 1), tentativa("x1", 1, false, 2), tentativa("x5", 5, false, 3)], [], agora);
    expect(l[0]!.texto).toContain("as questões 1, 3 e 5");
  });

  it("traz o erro do caderno que combina com a aula, só do último mês e com pelo menos 2 vezes", () => {
    expect(lembretesDaAula(aula, [], [reg("porcentagem", 2), reg("porcentagem", 3), reg("sinal", 1), reg("sinal", 1), reg("sinal", 1)], agora)).toEqual([
      expect.objectContaining({ tipo: "caderno", texto: expect.stringContaining("porcentagem (2 vezes)") }),
    ]);
    expect(lembretesDaAula(aula, [], [reg("porcentagem", 40), reg("porcentagem", 41)], agora)).toEqual([]);
    expect(lembretesDaAula({ id: "eco-2-01", titulo: "Oferta e demanda" }, [], [reg("porcentagem", 1), reg("porcentagem", 1)], agora)).toEqual([]);
  });
});
