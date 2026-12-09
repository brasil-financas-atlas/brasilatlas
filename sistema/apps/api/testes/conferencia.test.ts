import { describe, expect, it } from "vitest";
import { conferirFinal } from "../src/conferencia.js";

describe("conferirFinal", () => {
  it("aceita formatos brasileiros de moeda, decimal e sinais", () => {
    expect(conferirFinal("M = R$ 2.420,00", "R$ 2.420,00")).toBe("confere");
    expect(conferirFinal("2420", "R$ 2.420,00")).toBe("confere");
    expect(conferirFinal("R$ 2.420", "R$ 2.420,00")).toBe("confere");
    expect(conferirFinal("R$ 24.200,00", "R$ 2.420,00")).toBe("nao_confere");
    expect(conferirFinal("1269,73", "R$ 1.269,73")).toBe("confere");
    expect(conferirFinal("1269,7", "R$ 1.269,73")).toBe("nao_confere");
    expect(conferirFinal("x = −3", "x = -3")).toBe("confere");
    expect(conferirFinal("x = 3", "x = -3")).toBe("nao_confere");
    expect(conferirFinal("x = 3 ou x = 2", "x = 2 ou x = 3")).toBe("confere");
    expect(conferirFinal("x = 2", "x = 2 ou x = 3")).toBe("nao_confere");
    expect(conferirFinal("não sei", "x = 5")).toBe("nao_confere");
  });

  it("item 4: gabarito inteiro exige igualdade e não arredonda para 0 casas", () => {
    expect(conferirFinal("x = 5", "x = 5")).toBe("confere");
    expect(conferirFinal("x = 5,0", "x = 5")).toBe("confere");
    expect(conferirFinal("x = 5,4", "x = 5")).toBe("nao_confere");
    expect(conferirFinal("x = 1,5", "x = 2")).toBe("nao_confere");
    expect(conferirFinal("x = 0,49", "x = 0")).toBe("nao_confere");
    expect(conferirFinal("5,4%", "5%")).toBe("nao_confere");
  });

  it("item 5: símbolo % divide o valor por 100 e compara com a forma decimal", () => {
    expect(conferirFinal("7,6923%", "7,69%")).toBe("confere");
    expect(conferirFinal("7,69 %", "7,69%")).toBe("confere");
    expect(conferirFinal("7,7%", "7,69%")).toBe("nao_confere");
    expect(conferirFinal("0,0769", "7,69%")).toBe("confere");
    expect(conferirFinal("7,69%", "0,0769")).toBe("confere");
    expect(conferirFinal("7,69%", "7,69")).toBe("nao_confere");
    expect(conferirFinal("7,69", "7,69%")).toBe("nao_confere");
    expect(conferirFinal("0,05", "5%")).toBe("confere");
  });

  it("item 9: decimal com ponto (0.125, 1.025) não é confundido com separador de milhar", () => {
    expect(conferirFinal("0.125", "0,125")).toBe("confere");
    expect(conferirFinal("-0.125", "-0,125")).toBe("confere");
    expect(conferirFinal("0.125", "125")).toBe("nao_confere");
    expect(conferirFinal("1050.625", "1050,625")).toBe("confere");
    expect(conferirFinal("x = 1.025 ou x = 0.5", "x = 1,025 ou x = 0,5")).toBe("confere");
    expect(conferirFinal("R$ 2.420", "R$ 2.420,00")).toBe("confere");
  });

  it("item 13: aceita frações em LaTeX (\\frac{a}{b})", () => {
    expect(conferirFinal("\\frac{3}{4}", "0,75")).toBe("confere");
    expect(conferirFinal("x = \\frac{3}{4}", "x = 0,75")).toBe("confere");
    expect(conferirFinal("x = -\\frac{3}{4}", "x = -0,75")).toBe("confere");
    expect(conferirFinal("x = \\frac{-3}{4}", "x = -0,75")).toBe("confere");
    expect(conferirFinal("x = \\dfrac{1}{2}", "x = 0,5")).toBe("confere");
    expect(conferirFinal("0,75", "\\frac{3}{4}")).toBe("confere");
    expect(conferirFinal("\\frac{3}{5}", "0,75")).toBe("nao_confere");
  });
});
