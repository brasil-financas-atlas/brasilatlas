import { afterEach, describe, expect, it } from "vitest";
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
  afterEach(() => {
    limparTentativaServidor();
    registrarLeitor(null);
    sessionStorage.clear();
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
