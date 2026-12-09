import { describe, expect, it } from "vitest";
import { criarProvedor, custo, normalizarLeitura } from "../src/bench/rodar.js";

describe("Atlas Bench: comparação da leitura pelo sentido", () => {
  it.each([
    ["x^{2} - 5x + 6 = 0", "x^2 - 5x + 6 = 0"],
    ["\\frac{3}{4} + \\frac{1}{2} = \\frac{5}{4}", "3/4 + 1/2 = 5/4"],
    ["\\sqrt{x + 2} = x", "sqrt(x + 2) = x"],
    ["M = 1000 \\cdot 1{,}01^{24}", "M = 1000 * 1,01^24"],
    ["250 \\times 0.9 = 225", "250 * 0,9 = 225"],
    ["x² = 9", "x^2 = 9"],
    ["\\text{10\\% de } 80 = 8", "10% de 80 = 8"],
  ])("%s vale %s", (lido, certo) => {
    expect(normalizarLeitura(lido.replace("\\%", "%"))).toBe(normalizarLeitura(certo));
  });

  it("um número diferente não passa", () => {
    expect(normalizarLeitura("x = 3")).not.toBe(normalizarLeitura("x = 8"));
  });
});

describe("Atlas Bench: custo e provedores", () => {
  it("custo pelo preço do modelo; gratuitos custam zero; desconhecido não inventa", () => {
    expect(custo("claude-haiku-5-5", { entrada: 1_000_000, saida: 1_000_000 })).toBeCloseTo(0.6);
    expect(custo("qwen/qwen3.6-35b-a3b", { entrada: 10_000, saida: 1_000 })).toBeCloseTo(0.0019);
    expect(custo("x/y:free", { entrada: 99, saida: 99 })).toBe(0);
    expect(custo("modelo/novo", { entrada: 1, saida: 1 })).toBeNull();
  });

  it("monta o provedor certo e recusa o que não conhece", () => {
    expect(criarProvedor("claude:claude-haiku-5-5").modelo).toBe("claude-haiku-5-5");
    expect(criarProvedor("openrouter:qwen/qwen3.6-35b-a3b", "k").modelo).toBe("qwen/qwen3.6-35b-a3b");
    expect(() => criarProvedor("openrouter:qwen/qwen3.6-35b-a3b")).toThrow("chave");
    expect(() => criarProvedor("outro:x")).toThrow("desconhecido");
  });
});

import { motores } from "../src/ia/rotas-pages.js";

describe("motores de IA do site", () => {
  it("sem chave, nenhum; com a OpenRouter, o Qwen primeiro; com a Anthropic, o Haiku 5.5 na frente de todos", () => {
    expect(motores({})).toEqual([]);
    expect(motores({ OPENROUTER_KEY: "k" }).map((m) => m.nome)).toEqual(["qwen/qwen3.6-35b-a3b"]);
    expect(motores({ OPENROUTER_KEY: "k", IA_MODELO_RESERVA: "meta/muse-ember-1.1:free" }).map((m) => m.nome)).toEqual([
      "qwen/qwen3.6-35b-a3b",
    ]);
    expect(motores({ OPENROUTER_KEY: "k", ANTHROPIC_API_KEY: "a" }).map((m) => m.nome).slice(0, 2)).toEqual(["claude-haiku-5-5", "qwen/qwen3.6-35b-a3b"]);
    expect(motores({ ANTHROPIC_API_KEY: "a", IA_CLAUDE_MODELO: "claude-sonnet-5-5" }).map((m) => m.nome)).toEqual(["claude-sonnet-5-5"]);
  });
});
