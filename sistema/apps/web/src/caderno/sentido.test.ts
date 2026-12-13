import { describe, expect, it } from "vitest";
import { PROBLEMAS } from "../problemas";
import { avisoDeSentido, dadoEsquecido, numerosDe, valorFinal, valorGabarito } from "./sentido";

const problema = (id: string) => PROBLEMAS.find((p) => p.id === id)!;

describe("números em português", () => {
  it("lê milhar, vírgula, ponto decimal, porcentagem e unidade", () => {
    expect(numerosDe("R$ 2.000 a 10% por 2 anos, 0,1 e 1.1").map((n) => [n.valor, n.rotulo])).toEqual([
      [2000, "2.000"],
      [10, "10%"],
      [2, "2 anos"],
      [0.1, "0,1"],
      [1.1, "1.1"],
    ]);
  });
  it("valor final só quando a última linha tem um número", () => {
    expect(valorFinal(["M = 2000 * 1,21", "M = R$ 2.420,00"])).toBe(2420);
    expect(valorFinal(["x = 5"])).toBe(5);
    expect(valorFinal(["2400 - 2760", "= -360"])).toBe(-360);
    expect(valorFinal(["M = 2000 * 1,21"])).toBeNull();
    expect(valorFinal(["2x = 10"])).toBeNull();
    expect(valorGabarito("R$ 2.420,00")).toBe(2420);
    expect(valorGabarito("7,69%")).toBe(7.69);
  });
});

describe("armadilhas dos problemas prontos", () => {
  it("juros simples no lugar de compostos", () => {
    const p = problema("juros-compostos-1");
    const aviso = avisoDeSentido({ enunciado: p.enunciado, linhas: ["M = 2000 * (1 + 0,1 * 2)", "M = 2400"], final: "nao_confere", gabarito: p.gabarito, armadilhas: p.armadilhas });
    expect(aviso?.regra).toBe("armadilha");
    expect(aviso?.texto).toMatch(/juros simples/);
  });
  it("só os juros em vez do total, e desconto somado", () => {
    const p = problema("desconto-sucessivo");
    const aviso = avisoDeSentido({ enunciado: p.enunciado, linhas: ["250 * (1 - 0,15)", "= 212,50"], final: "nao_confere", gabarito: p.gabarito, armadilhas: p.armadilhas });
    expect(aviso?.texto).toMatch(/segundo desconto/);
  });
  it("nenhum aviso entrega a resposta do problema", () => {
    for (const p of PROBLEMAS) {
      const gab = valorGabarito(p.gabarito);
      for (const a of p.armadilhas ?? []) {
        const numeros = numerosDe(a.texto).map((n) => n.valor);
        if (gab !== null) expect(numeros, `${p.id}: ${a.texto}`).not.toContain(gab);
        expect(a.texto.trim().endsWith("?") || a.texto.trim().endsWith("."), p.id).toBe(true);
      }
    }
  });
  it("decimal no lugar de porcentagem", () => {
    const p = problema("juros-reais");
    const aviso = avisoDeSentido({ enunciado: p.enunciado, linhas: ["1,12 / 1,04 - 1", "= 0,0769"], final: "nao_confere", gabarito: p.gabarito, armadilhas: p.armadilhas });
    expect(aviso?.regra).toBe("escala");
  });
  it("com a resposta certa não diz nada", () => {
    const p = problema("juros-compostos-1");
    expect(avisoDeSentido({ enunciado: p.enunciado, linhas: ["M = 2000 * 1,1^2", "M = 2420"], final: "confere", gabarito: p.gabarito, armadilhas: p.armadilhas })).toBeNull();
  });
});

describe("dado esquecido", () => {
  const enunciado = "Quanto R$ 2.000 viram depois de 2 anos aplicados a juros compostos de 10% ao ano?";
  it("aponta o prazo que não entrou na conta", () => {
    expect(dadoEsquecido(enunciado, ["M = 2000 * 1,1", "M = 2200"])?.rotulo).toBe("2 anos");
    expect(avisoDeSentido({ enunciado, linhas: ["M = 2000 * 1,1", "M = 2200"], final: null })?.texto).toBe(
      "O enunciado fala em 2 anos. Onde esse dado entrou nas suas contas?",
    );
  });
  it("aceita as formas comuns de usar o dado", () => {
    expect(dadoEsquecido(enunciado, ["M = 2000 * (1 + 10%)^2"])).toBeNull();
    expect(dadoEsquecido(enunciado, ["2.000 * 1,1 * 1,1", "= 2.420"])).toBeNull();
    expect(dadoEsquecido("R$ 500 por 1 ano a 2% ao mês", ["500 * 1,02^12"])).toBeNull();
    expect(dadoEsquecido("Em 2024, R$ 100 renderam 5%.", ["100 * 0,05 = 5"])).toBeNull();
  });
  it("equações: os coeficientes passam de lado sem alarme", () => {
    expect(dadoEsquecido("Resolva: 5x - 2 = 3x + 8.", ["5x - 3x = 8 + 2", "2x = 10", "x = 5"])).toBeNull();
  });
});
