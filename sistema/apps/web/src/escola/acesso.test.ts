import { describe, expect, it } from "vitest";
import { destinoAlunoEntrar, destinoEscola } from "./acesso";

describe("destinos da área da escola e do aluno (item 25)", () => {
  it("sem servidor (COM_ESCOLAS=false), leva à demonstração", () => {
    expect(destinoEscola(false)).toBe("#/demonstracao");
    expect(destinoAlunoEntrar(false)).toBe("#/demonstracao");
  });

  it("com servidor (COM_ESCOLAS=true), leva às rotas reais", () => {
    expect(destinoEscola(true)).toBe("#/escola");
    expect(destinoAlunoEntrar(true)).toBe("#/aluno/entrar");
  });
});
