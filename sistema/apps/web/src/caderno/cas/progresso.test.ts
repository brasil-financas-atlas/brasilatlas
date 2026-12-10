import { describe, expect, it } from "vitest";
import { calcularPorcentagemEtapa, textoProgressoVerificador } from "./progresso";

describe("progresso do verificador", () => {
  it("mantém a porcentagem crescente entre as etapas sem passar de 98%", () => {
    expect(calcularPorcentagemEtapa("motor", 0)).toBe(0);
    expect(calcularPorcentagemEtapa("motor", 0.5)).toBe(33);
    expect(calcularPorcentagemEtapa("motor", 1)).toBe(65);
    expect(calcularPorcentagemEtapa("pacotes", 0)).toBe(65);
    expect(calcularPorcentagemEtapa("pacotes", 1)).toBe(90);
    expect(calcularPorcentagemEtapa("iniciando", 0.5)).toBe(94);
    expect(calcularPorcentagemEtapa("iniciando", 1)).toBe(98);
    expect(calcularPorcentagemEtapa("motor", 2)).toBe(65);
    expect(calcularPorcentagemEtapa("motor", -1)).toBe(0);
  });

  it("formata o aviso discreto em texto com porcentagem", () => {
    expect(textoProgressoVerificador(null)).toBe("Preparando o verificador... 0%");
    expect(textoProgressoVerificador({ porcentagem: 42, etapa: "motor" })).toBe("Preparando o verificador... 42%");
    expect(textoProgressoVerificador({ porcentagem: 95, etapa: "iniciando" })).toBe(
      "Preparando o verificador... 95% (iniciando)",
    );
  });
});
