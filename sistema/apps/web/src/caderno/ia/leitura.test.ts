import { afterEach, describe, expect, it, vi } from "vitest";
import {
  leitorDeLetra,
  leitorDoServidor,
  leituraSuspeita,
  ligarLeituraDoServidor,
  limparTentativaServidor,
  registrarLeitor,
} from "./leitura";

const resposta = (status: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status });
const pedido = { linha: 0, imagem: new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" }), tracos: 4 };

afterEach(() => {
  registrarLeitor(null);
  limparTentativaServidor();
  vi.unstubAllGlobals();
});

describe("leitura de letra pelo servidor", () => {
  it("fica desligada quando o servidor não tem leitor ou não responde", async () => {
    expect(await ligarLeituraDoServidor(vi.fn(async () => resposta(200, { leitura: false, dicaGerada: false })))).toBe(false);
    expect(await ligarLeituraDoServidor(vi.fn(async () => resposta(404, {})))).toBe(false);
    expect(await ligarLeituraDoServidor(vi.fn(async () => Promise.reject(new TypeError("sem rede"))))).toBe(false);
    expect(leitorDeLetra()).toBeNull();
  });

  it("liga quando o servidor diz que a leitura está ligada", async () => {
    expect(await ligarLeituraDoServidor(vi.fn(async () => resposta(200, { leitura: true, dicaGerada: false })))).toBe(true);
    expect(leitorDeLetra()).not.toBeNull();
  });

  it("manda a imagem com o número de traços e devolve o LaTeX", async () => {
    const buscar = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => resposta(200, { latex: "2x+3=11" }));
    const latex = await leitorDoServidor(buscar as typeof fetch).lerLinha(pedido, new AbortController().signal);
    expect(latex).toBe("2x+3=11");
    const [url, init] = buscar.mock.calls[0]!;
    expect(url).toBe("/v1/caderno/leitura?tracos=4");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(pedido.imagem);
  });

  it("manda enunciado e até 6 linhas anteriores em JSON quando há contexto", async () => {
    const buscar = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => resposta(200, { latex: "x = 4" }));
    const comContexto = {
      ...pedido,
      enunciado: "Resolva 2x + 3 = 11.",
      linhasAnteriores: ["a", "b", "c", "d", "e", "f", "g"],
    };
    const latex = await leitorDoServidor(buscar as typeof fetch).lerLinha(comContexto, new AbortController().signal);
    expect(latex).toBe("x = 4");
    const [url, init] = buscar.mock.calls[0]!;
    expect(url).toBe("/v1/caderno/leitura?tracos=4");
    expect((init?.headers as Record<string, string>)["content-type"]).toBe("application/json");
    const corpo = JSON.parse(String(init?.body)) as { imagem: string; enunciado: string; linhasAnteriores: string[] };
    expect(corpo.enunciado).toBe("Resolva 2x + 3 = 11.");
    expect(corpo.linhasAnteriores).toEqual(["b", "c", "d", "e", "f", "g"]);
    expect(corpo.imagem.length).toBeGreaterThan(0);
  });

  it("sem sessão, para de ler neste aparelho", async () => {
    const leitor = leitorDoServidor(vi.fn(async () => resposta(401, {})) as typeof fetch);
    registrarLeitor(leitor);
    await expect(leitor.lerLinha(pedido, new AbortController().signal)).rejects.toThrow("401");
    expect(leitorDeLetra()).toBeNull();
  });

  it("limite por hora não desliga: só esta linha fica sem leitura", async () => {
    const leitor = leitorDoServidor(vi.fn(async () => resposta(429, {})) as typeof fetch);
    registrarLeitor(leitor);
    await expect(leitor.lerLinha(pedido, new AbortController().signal)).rejects.toThrow("429");
    expect(leitorDeLetra()).toBe(leitor);
  });

  it("teto global (503) desliga a leitura neste aparelho", async () => {
    const leitor = leitorDoServidor(vi.fn(async () => resposta(503, {})) as typeof fetch);
    registrarLeitor(leitor);
    await expect(leitor.lerLinha(pedido, new AbortController().signal)).rejects.toThrow("503");
    expect(leitorDeLetra()).toBeNull();
  });

  it("sem backend, faz uma única tentativa silenciosa com o fetch global (achado 19)", async () => {
    const buscar = vi.fn(async () => new Response("not found", { status: 404 }));
    vi.stubGlobal("fetch", buscar);

    expect(await ligarLeituraDoServidor()).toBe(false);
    expect(await ligarLeituraDoServidor()).toBe(false);
    expect(await ligarLeituraDoServidor()).toBe(false);
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(leitorDeLetra()).toBeNull();
  });

  it("propaga suspeita do servidor e detecta leituraSuspeita por poucos traços", async () => {
    expect(leituraSuspeita("\\frac{1}{1024}", 1)).toBe(true);
    expect(leituraSuspeita("8", 1)).toBe(false);

    const doServidor = leitorDoServidor(vi.fn(async () => resposta(200, { latex: "8", suspeita: true })) as typeof fetch);
    const r1 = await doServidor.lerLinhaDetalhada!({ ...pedido, tracos: 1 }, new AbortController().signal);
    expect(r1).toEqual({ latex: "8", suspeita: true });

    const local = leitorDoServidor(vi.fn(async () => resposta(200, { latex: "225 - 5% = 212,50" })) as typeof fetch);
    const r2 = await local.lerLinhaDetalhada!({ ...pedido, tracos: 1 }, new AbortController().signal);
    expect(r2.suspeita).toBe(true);
  });
});
