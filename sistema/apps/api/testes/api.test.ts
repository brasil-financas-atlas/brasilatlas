// Testes da rota de exemplo protegida, com sessões falsas no lugar do login (que chega na fase 1).
import { readFileSync } from "node:fs";
import { afterAll, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.js";
import { criarBanco } from "../src/banco.js";
import { criarRegistro } from "../src/registro.js";
import type { Conta } from "../src/sessao.js";

const ids = inject("ids");
const banco = criarBanco(inject("urlApi"), 2);
afterAll(() => banco.destroy());

// A sessão falsa vem de um cabeçalho só nos testes; o servidor real usa a Better Auth.
const conta = (pessoaId: string, escolaId: string): Conta => ({
  usuarioId: "01900000-0000-7000-8000-0000000000ff",
  sessaoId: "01900000-0000-7000-8000-0000000000fe",
  email: "teste@exemplo.invalid",
  pessoaId,
  escolaId,
});
const sessoes: Record<string, Conta> = {
  professorA: conta(ids.professorA, ids.escolaA),
  alunoA: conta(ids.alunoA, ids.escolaA),
  professorBnaEscolaA: conta(ids.professorB, ids.escolaA),
  diretoraNaB: conta(ids.diretoraAB, ids.escolaB),
};

const app = criarApp({
  banco,
  registro: criarRegistro("silent"),
  buscarConta: async (c) => sessoes[c.req.header("x-teste-sessao") ?? ""] ?? null,
  enviarEmail: async () => {},
  urlAplicativo: "http://localhost:5173",
  pimentaCodigos: "pimenta-de-teste",
});

const pedir = (caminho: string, sessao?: string) =>
  app.request(caminho, sessao ? { headers: { "x-teste-sessao": sessao } } : {});

describe("operação", () => {
  it("saúde responde com o banco no ar", async () => {
    const r = await pedir("/saude");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ estado: "ok", banco: "ok" });
  });

  it("caminho desconhecido devolve 404 no formato padrão", async () => {
    const r = await pedir("/nao-existe");
    expect(r.status).toBe(404);
    expect(r.headers.get("content-type")).toContain("application/problem+json");
  });

  it("manda os cabeçalhos de segurança", async () => {
    const r = await pedir("/saude");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("x-request-id")).toBeTruthy();
  });

  it("o openapi.json guardado está igual ao gerado pelas rotas", async () => {
    const gerado = await (await pedir("/openapi.json")).json();
    const guardado = JSON.parse(readFileSync(new URL("../openapi.json", import.meta.url), "utf8"));
    expect(gerado, "rode: pnpm --filter @atlas/api openapi").toEqual(guardado);
  });
});

describe("rota protegida /v1/escola/membros", () => {
  it("sem sessão: 401", async () => {
    const r = await pedir("/v1/escola/membros");
    expect(r.status).toBe(401);
  });

  it("professor da escola A vê só membros da escola A", async () => {
    const r = await pedir("/v1/escola/membros", "professorA");
    expect(r.status).toBe(200);
    const { membros } = (await r.json()) as { membros: { pessoaId: string; papel: string }[] };
    expect(membros.map((m) => m.pessoaId).sort()).toEqual([ids.professorA, ids.alunoA, ids.diretoraAB].sort());
  });

  it("a diretora das duas escolas vê só a escola da sessão", async () => {
    const r = await pedir("/v1/escola/membros", "diretoraNaB");
    const { membros } = (await r.json()) as { membros: { pessoaId: string }[] };
    expect(membros.map((m) => m.pessoaId).sort()).toEqual([ids.professorB, ids.alunoB, ids.diretoraAB].sort());
  });

  it("aluno não tem permissão: 403", async () => {
    expect((await pedir("/v1/escola/membros", "alunoA")).status).toBe(403);
  });

  it("pessoa de outra escola com sessão apontando para a escola A: 403", async () => {
    expect((await pedir("/v1/escola/membros", "professorBnaEscolaA")).status).toBe(403);
  });

  it("limite fora da faixa: 400", async () => {
    expect((await pedir("/v1/escola/membros?limite=5000", "professorA")).status).toBe(400);
  });
});
