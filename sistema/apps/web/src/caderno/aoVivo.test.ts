import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pareceCompleta } from "./aoVivo";
import { leitorDeLetra, leituraPedeEntrar, leitorDoServidor, limparTentativaServidor, registrarLeitor } from "./ia/leitura";

describe("conferência ao vivo enquanto digita", () => {
  it("só confere linha que parece completa", () => {
    expect(pareceCompleta("250 - 10% de 250 = 225")).toBe(true);
    expect(pareceCompleta("x = 5")).toBe(true);
    expect(pareceCompleta("2x + 3 =")).toBe(false);
    expect(pareceCompleta("2x + 3 = 7 +")).toBe(false);
    expect(pareceCompleta("250 - 10% de")).toBe(false);
    expect(pareceCompleta("= 225")).toBe(false);
    expect(pareceCompleta("")).toBe(false);
  });
});

describe("caneta sem conta", () => {
  // O Node LTS do CI não tem sessionStorage global: um de mentira, igual em qualquer versão.
  beforeEach(() => {
    const dados = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => dados.get(k) ?? null,
      setItem: (k: string, v: string) => void dados.set(k, v),
      removeItem: (k: string) => void dados.delete(k),
      clear: () => dados.clear(),
    });
  });

  afterEach(() => {
    limparTentativaServidor();
    registrarLeitor(null);
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it("401 na leitura desliga o leitor e marca que precisa entrar (vale para a visita)", async () => {
    const buscar = (async () => new Response(JSON.stringify({ title: "É preciso entrar." }), { status: 401 })) as unknown as typeof fetch;
    const leitor = leitorDoServidor(buscar);
    registrarLeitor(leitor);
    await expect(leitor.lerLinha({ imagem: new Blob(["x"], { type: "image/png" }), tracos: 3 } as never, new AbortController().signal)).rejects.toThrow();
    expect(leitorDeLetra()).toBeNull();
    expect(leituraPedeEntrar()).toBe(true);
    expect(sessionStorage.getItem("atlas.leitura.pedeEntrar")).toBe("1");
  });
});
