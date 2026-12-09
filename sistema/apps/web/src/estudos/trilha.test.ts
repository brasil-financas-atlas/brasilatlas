import { describe, expect, it } from "vitest";
import { CONCEITOS } from "../conceitos/conceitos";
import { PROBLEMAS } from "../problemas";
import { resolvidosNaTrilha, TRILHA_BRHSIC } from "./trilha";

describe("trilha BRHSIC", () => {
  it("só usa problemas e conceitos que existem", () => {
    const problemas = new Set(PROBLEMAS.map((p) => p.id));
    const conceitos = new Set(CONCEITOS.map((c) => c.id));
    for (const e of TRILHA_BRHSIC) {
      expect(e.problemas.length, e.id).toBeGreaterThan(0);
      for (const p of e.problemas) expect(problemas.has(p), `${e.id}: problema ${p}`).toBe(true);
      for (const c of e.conceitos) expect(conceitos.has(c), `${e.id}: conceito ${c}`).toBe(true);
    }
  });

  it("não repete problema entre etapas", () => {
    const todos = TRILHA_BRHSIC.flatMap((e) => e.problemas);
    expect(new Set(todos).size).toBe(todos.length);
  });

  it("conta como resolvido só o que conferiu, e só da trilha", () => {
    const feitos = resolvidosNaTrilha([
      { problemaId: "juros-compostos-1", confere: true },
      { problemaId: "juros-compostos-2", confere: false },
      { problemaId: "equacao-1", confere: true },
      { problemaId: null, confere: true },
    ]);
    expect([...feitos]).toEqual(["juros-compostos-1"]);
  });
});
