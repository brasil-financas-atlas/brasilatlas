import pino from "pino";
import { describe, expect, it } from "vitest";
import { criarApp } from "../src/app.js";
import type { Banco } from "../src/banco.js";

function appDeTeste() {
  const banco = {} as unknown as Banco;
  return criarApp({
    banco,
    registro: pino({ level: "silent" }),
    buscarConta: async () => ({
      sessaoId: "00000000-0000-0000-0000-000000000002",
      usuarioId: "00000000-0000-0000-0000-000000000001",
      email: "teste@escola.exemplo",
      pessoaId: null,
      escolaId: null,
    }),
    enviarEmail: async () => {},
    urlAplicativo: "http://localhost:5173",
    pimentaCodigos: "pimenta-teste",
  });
}

describe("tratamento de JSON malformado (item 22)", () => {
  it("devolve 400 em vez de 500 quando o corpo JSON está quebrado", async () => {
    const app = appDeTeste();
    const resposta = await app.request("/v1/eu/escola", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad",
    });
    expect(resposta.status).toBe(400);
    const corpo = (await resposta.json()) as { title: string; status: number };
    expect(corpo.title).toBe("Pedido inválido");
    expect(corpo.status).toBe(400);
  });

  it("continua devolvendo 400 para corpo JSON válido mas fora do esquema", async () => {
    const app = appDeTeste();
    const resposta = await app.request("/v1/eu/escola", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ escolaId: "nao-e-uuid" }),
    });
    expect(resposta.status).toBe(400);
  });
});
