import { describe, expect, it } from "vitest";
import { paraFala } from "./voz";

describe("leitura em voz alta", () => {
  it("fala reais, porcentagem e potência", () => {
    expect(paraFala("Quanto R$ 2.000 viram a 10% ao ano?")).toBe("Quanto 2.000 reais viram a 10 por cento ao ano?");
    expect(paraFala("M = 1000 * 1,01^24")).toBe("M igual a 1000 vezes 1,01 elevado a 24");
    expect(paraFala("x^2 - 9 = 0")).toBe("x ao quadrado menos 9 igual a 0");
  });
});
