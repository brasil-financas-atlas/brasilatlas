import { describe, expect, it, vi } from "vitest";
import { repassar } from "../src/repasse-pages.js";

describe("repasse-pages (item 34)", () => {
  const ambiente = { API_ORIGEM: "https://api.exemplo", SEGREDO_REPASSE: "segredo-teste" };

  it("não derruba quando API_ORIGEM é inválida e devolve 503", async () => {
    const buscar = vi.fn();
    for (const invalida of ["nao-e-url", "://quebrada", "https://"]) {
      const r = await repassar(
        new Request("https://app.exemplo/v1/eu"),
        { ...ambiente, API_ORIGEM: invalida },
        buscar,
      );
      expect(r.status).toBe(503);
    }
    expect(buscar).not.toHaveBeenCalled();
  });

  it("recusa com 413 corpo maior que o limite antes de repassar", async () => {
    const buscar = vi.fn();
    const pedidoComHeader = new Request("https://app.exemplo/v1/eu/escola", {
      method: "POST",
      headers: { "content-type": "application/json", "content-length": String(20_000_000) },
      body: "x",
    });
    const r1 = await repassar(pedidoComHeader, ambiente, buscar);
    expect(r1.status).toBe(413);
    expect(buscar).not.toHaveBeenCalled();

    // Sem content-length confiável, com stream excedendo o limite explícito.
    const grande = new Uint8Array(128).fill(65);
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(grande);
        c.enqueue(grande);
        c.close();
      },
    });
    const pedidoStream = new Request("https://app.exemplo/v1/eu/escola", {
      method: "POST",
      body: stream,
      // @ts-expect-error duplex exigido pelo Undici no Node para Request com ReadableStream
      duplex: "half",
    });
    const r2 = await repassar(pedidoStream, ambiente, buscar, 100);
    expect(r2.status).toBe(413);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("repassa normalmente corpo dentro do limite", async () => {
    let corpoRecebido = "";
    const buscar: typeof fetch = async (_url, init) => {
      corpoRecebido = new TextDecoder().decode(init?.body as ArrayBuffer);
      return new Response('{"ok":true}', { status: 200, headers: { "content-type": "application/json" } });
    };
    const r = await repassar(
      new Request("https://app.exemplo/v1/eu/escola", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: '{"a":1}',
      }),
      ambiente,
      buscar,
      100,
    );
    expect(r.status).toBe(200);
    expect(corpoRecebido).toBe('{"a":1}');
  });
});
