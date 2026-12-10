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

  it("achado 3: separa atribuições por 'e' e vírgula, compara por variável em sistemas e preserva vírgula decimal", () => {
    expect(conferirFinal("x = 999 e y = 4", "x = 6 e y = 4")).toBe("nao_confere");
    expect(conferirFinal("x = 4 e y = 6", "x = 6 e y = 4")).toBe("nao_confere");
    expect(conferirFinal("y = 4 e x = 6", "x = 6 e y = 4")).toBe("confere");
    expect(conferirFinal("x = 6, y = 4", "x = 6 e y = 4")).toBe("confere");
    expect(conferirFinal("Logo, x = 6 e y = 4", "x = 6 e y = 4")).toBe("confere");
    expect(conferirFinal("x = 2,5 e y = 3,5", "x = 2,5 e y = 3,5")).toBe("confere");
    expect(conferirFinal("x = 2,5, y = 3,5", "x = 2,5 e y = 3,5")).toBe("confere");
    expect(conferirFinal("x = 2,5", "x = 2 ou x = 5")).toBe("nao_confere");
    expect(conferirFinal("x = 2,5", "x = 2,5")).toBe("confere");
    expect(conferirFinal("x = 2 e x = 3", "x = 2 ou x = 3")).toBe("confere");
    expect(conferirFinal("x = 2, x = 3", "x = 2 ou x = 3")).toBe("confere");
    expect(conferirFinal("x = 3, x = 2", "x = 2 ou x = 3")).toBe("confere");
    expect(conferirFinal("x1 = 2 e x2 = 3", "x = 2 ou x = 3")).toBe("confere");
    expect(conferirFinal("x = 2 e y = 3", "x = 2 ou x = 3")).toBe("nao_confere");
    expect(conferirFinal("x = 6", "x = 6 e y = 4")).toBe("nao_confere");
  });

  it("achado 12: para valores em R$, aceita diferença de até 1 centavo por arredondamento", () => {
    expect(conferirFinal("R$ 214,24", "R$ 214,23")).toBe("confere");
    expect(conferirFinal("R$ 214,22", "R$ 214,23")).toBe("confere");
    expect(conferirFinal("214,24", "R$ 214,23")).toBe("confere");
    expect(conferirFinal("R$ 2.420,01", "R$ 2.420,00")).toBe("confere");
    expect(conferirFinal("R$ 214,25", "R$ 214,23")).toBe("nao_confere");
    expect(conferirFinal("R$ 1.269,70", "R$ 1.269,73")).toBe("nao_confere");
    expect(conferirFinal("1269,7", "R$ 1.269,73")).toBe("nao_confere");
    expect(conferirFinal("R$ 0,01", "R$ 0,00")).toBe("nao_confere");
    // Sem R$ no gabarito, não aplica tolerância de 1 centavo
    expect(conferirFinal("214,24", "214,23")).toBe("nao_confere");
    expect(conferirFinal("R$ 5,01", "x = 5")).toBe("nao_confere");
  });

  it("21a achado 7: unidades da mesma grandeza convertem; grandezas diferentes nunca conferem", () => {
    expect(conferirFinal("50 m/s", "50 km/h")).toBe("nao_confere");
    expect(conferirFinal("50 kg", "50 km")).toBe("nao_confere");
    expect(conferirFinal("v = 5 m/s²", "v = 5 m/s")).toBe("nao_confere");
    expect(conferirFinal("c = 10 m", "c = 10 cm")).toBe("nao_confere");
    expect(conferirFinal("d = 144 m", "d = 144 km")).toBe("nao_confere");
    expect(conferirFinal("20 m/s", "72 km/h")).toBe("confere");
    expect(conferirFinal("d = 144000 m", "d = 144 km")).toBe("confere");
    expect(conferirFinal("t = 150 min", "t = 2,5 h")).toBe("confere");
    expect(conferirFinal("1500 cm³", "1,5 L")).toBe("confere");
    expect(conferirFinal("2 kWh", "7200000 J")).toBe("confere");
    expect(conferirFinal("P = 1100 W", "P = 1,1 kW")).toBe("confere");
    // Sem unidade de um dos lados, compara só o número (como antes).
    expect(conferirFinal("c = 10", "c = 10 cm")).toBe("confere");
    // Palavra que começa como unidade não é unidade.
    expect(conferirFinal("3 mas 4", "3")).toBe("nao_confere");
  });

  it("21a achado 7: π, raízes e potência de 10", () => {
    expect(conferirFinal("x = 3√2", "x = 2√3")).toBe("nao_confere");
    expect(conferirFinal("x = √12", "x = 2√3")).toBe("confere");
    expect(conferirFinal("4", "4π")).toBe("nao_confere");
    expect(conferirFinal("A = 36π cm²", "A = 36π cm²")).toBe("confere");
    expect(conferirFinal("A = 113,04 cm²", "A = 36π cm²")).toBe("confere");
    expect(conferirFinal("A = 113,1 cm²", "A = 36π cm²")).toBe("confere");
    expect(conferirFinal("A = 113 cm²", "A = 36π cm²")).toBe("nao_confere");
    expect(conferirFinal("A = 120 cm²", "A = 36π cm²")).toBe("nao_confere");
    expect(conferirFinal("x = 2√2", "x = 2,83")).toBe("confere");
    expect(conferirFinal("x = 2√2", "x = 2,82")).toBe("nao_confere");
    expect(conferirFinal("2 * 10^3", "2000")).toBe("confere");
    expect(conferirFinal("6,02 x 10^23", "6,02 × 10^23")).toBe("confere");
    expect(conferirFinal("6,02 x 10^22", "6,02 × 10^23")).toBe("nao_confere");
  });
});
