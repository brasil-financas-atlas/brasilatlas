import { describe, expect, it } from "vitest";
import { voltaSegura } from "./ContaPage";

describe("voltar depois de entrar", () => {
  it("só volta para rotas do próprio site", () => {
    expect(voltaSegura("#/caderno?problema=equacao-1")).toBe("#/caderno?problema=equacao-1");
    expect(voltaSegura("#/trilhas/aula?id=eco-2-01&t=obecon")).toBe("#/trilhas/aula?id=eco-2-01&t=obecon");
    expect(voltaSegura("https://golpe.exemplo.com")).toBe("#/trilhas");
    expect(voltaSegura("//golpe.exemplo.com")).toBe("#/trilhas");
    expect(voltaSegura("#/x\"><script>")).toBe("#/trilhas");
    expect(voltaSegura(null)).toBe("#/trilhas");
  });
});
