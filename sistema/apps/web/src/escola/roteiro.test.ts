import { describe, expect, it } from "vitest";
import { DICAS_PRONTAS } from "../../../api/src/dicas-prontas";
import { PASSOS } from "./RoteiroDemonstracao";

describe("roteiro guiado e textos (itens 32 e 33)", () => {
  it("contagem de passos no texto do roteiro bate com PASSOS.length (item 32)", () => {
    expect(PASSOS.length).toBeGreaterThan(0);
    expect(PASSOS[0]?.texto).toContain(`${PASSOS.length} passos`);
  });

  it("explicação do erro virgula não cita fator 100 (classificado como porcentagem) (item 33)", () => {
    expect(DICAS_PRONTAS.virgula.explicacao).toContain("10");
    expect(DICAS_PRONTAS.virgula.explicacao).toContain("1000");
    expect(DICAS_PRONTAS.virgula.explicacao).not.toMatch(/\b100\b/);
  });
});
