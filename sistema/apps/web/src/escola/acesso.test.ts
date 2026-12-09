import { afterEach, describe, expect, it, vi } from "vitest";
import { destinoAlunoEntrar, destinoEscola } from "./acesso";
import { limparAparelho } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

function criarStorageFake(inicial: Record<string, string>) {
  const mapa = new Map(Object.entries(inicial));
  return new Proxy(
    {
      getItem: (k: string) => mapa.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mapa.set(k, v);
      },
      removeItem: (k: string) => {
        mapa.delete(k);
      },
    },
    {
      ownKeys: () => Array.from(mapa.keys()),
      getOwnPropertyDescriptor: (_alvo, k) =>
        typeof k === "string" && mapa.has(k) ? { enumerable: true, configurable: true, value: mapa.get(k) } : undefined,
    },
  );
}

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

describe("limparAparelho (achado 23)", () => {
  it("apaga rascunhos, histórico, perguntas e preferências do cronograma", () => {
    const local = criarStorageFake({
      "atlas-caderno:livre": "[]",
      "atlas.historico": "[]",
      "atlas.perguntas": "{}",
      "atlas.cronograma.minutos": "45",
      "atlas.boasVindas": "1",
    });
    const sessao = criarStorageFake({
      "atlas.cronograma.extra": "x",
      outra: "fica",
    });
    vi.stubGlobal("localStorage", local);
    vi.stubGlobal("sessionStorage", sessao);

    limparAparelho();

    expect(local.getItem("atlas-caderno:livre")).toBeNull();
    expect(local.getItem("atlas.historico")).toBeNull();
    expect(local.getItem("atlas.perguntas")).toBeNull();
    expect(local.getItem("atlas.cronograma.minutos")).toBeNull();
    expect(local.getItem("atlas.boasVindas")).toBe("1");
    expect(sessao.getItem("atlas.cronograma.extra")).toBeNull();
    expect(sessao.getItem("outra")).toBe("fica");
  });
});
