import { describe, expect, it } from "vitest";
import { instrucaoCaneta } from "./textos";

describe("instrução do modo caneta em #/caderno", () => {
  it("não diz que 'ainda não lê a letra' quando a leitura por IA está ligada", () => {
    const texto = instrucaoCaneta(true);
    expect(texto).not.toMatch(/ainda não lê a letra/i);
    expect(texto).toMatch(/inteligência artificial/i);
  });

  it("avisa que ainda não lê a letra quando a leitura por IA está desligada", () => {
    const texto = instrucaoCaneta(false);
    expect(texto).toMatch(/ainda não lê a letra/i);
  });
});
