import { describe, expect, it } from "vitest";
import { limitesDePalavra, texLegivel } from "./trecho";

describe("palavras inteiras", () => {
  it("estica as pontas que caíram no meio de uma palavra, e só elas", () => {
    const t = "Taxas proporcionais: em juros";
    expect(t.slice(...limitesDePalavra(t, 8, 23))).toBe("proporcionais: em");
    expect(t.slice(...limitesDePalavra(t, 6, 19))).toBe("proporcionais");
    expect(t.slice(...limitesDePalavra(t, 19, 24))).toBe(": em ");
  });
});

describe("fórmula em texto legível", () => {
  it("fração, vírgula decimal e aproximação", () => {
    expect(texLegivel("\\frac{1.400}{1 - 0{,}60622} = \\frac{1.400}{0{,}39378} \\approx 3.555{,}33")).toBe("1.400/(1 - 0,60622) = 1.400/0,39378 ≈ 3.555,33");
  });
  it("potência, índice e porcentagem", () => {
    expect(texLegivel("11\\%(1-0{,}15)=9{,}35\\%")).toBe("11%(1-0,15)=9,35%");
    expect(texLegivel("M = C \\times (1+i)^{n}")).toBe("M = C × (1+i)^n");
    expect(texLegivel("(1{,}014)^{-36}")).toBe("(1,014)^(-36)");
    expect(texLegivel("VP=\\frac{VF_{real}}{1+I}")).toBe("VP=VF_real/(1+I)");
  });
  it("raiz com índice, índice composto e grupos separados por espaço", () => {
    expect(texLegivel("\\sqrt[3]{1{,}331} - 1")).toBe("raiz 3 de (1,331) - 1");
    expect(texLegivel("\\sqrt{25}")).toBe("√(25)");
    expect(texLegivel("P_{n-1}")).toBe("P_(n-1)");
    expect(texLegivel("\\frac{(1+a)}\n{(1+b)}")).toBe("((1+a))/((1+b))");
  });
  it("fração dentro de fração e texto", () => {
    expect(texLegivel("\\text{parte} = \\dfrac{\\frac{a}{b}}{100}")).toBe("parte = (a/b)/100");
    expect(texLegivel("a \\Rightarrow b \\qquad \\mathbf{c}")).toBe("a ⇒ b c");
  });
});
