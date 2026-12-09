/*
 * Auditoria de segurança (Tarefa 18c) — testes das funções Cloudflare Pages
 * (site institucional, formulário de contato, middleware de teste IA e _headers).
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onRequest as middlewareSite } from "../../../functions/_middleware.js";
import { onRequestPost as contatoPost } from "../../../functions/api/contato.js";
import { onRequest as middlewareTesteIA } from "../../apps/teste-ia-pages/functions/_middleware.js";

const DIR = dirname(fileURLToPath(import.meta.url));
const RAIZ_REPO = resolve(DIR, "..", "..", "..");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("functions/_middleware.js (site institucional)", () => {
  it("PROVA VULNERABILIDADE: dupla codificação %252e%252e sob /api/ e /img/ passa pelo filtro e chama next()", async () => {
    for (const caminho of ["/api/%252e%252e/.env", "/img/%252e%252e/sistema/package.json"]) {
      const next = vi.fn(async () => new Response("ok", { status: 200 }));
      const r = await middlewareSite({
        request: new Request(`https://brasilatlas.org${caminho}`),
        next,
      });
      expect(r.status).toBe(200);
      expect(next).toHaveBeenCalledTimes(1);
    }
  });
});

describe("functions/api/contato.js (formulário institucional)", () => {
  const env = {
    SUPABASE_URL: "https://supabase.exemplo",
    SUPABASE_SERVICE_KEY: "chave-servico-teste",
  };

  it("PROVA VULNERABILIDADE: aceita POST de origem externa sem rate limit e sem limite de corpo (flood no Supabase)", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", buscar);

    for (let i = 0; i < 10; i++) {
      const corpo = new URLSearchParams({
        nome: `Robo ${i}`,
        escola: "Escola Externa",
        email: `robo${i}@atacante.exemplo`,
        mensagem: "A".repeat(5000),
      });
      const r = await contatoPost({
        request: new Request("https://brasilatlas.org/api/contato", {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded",
            origin: "https://atacante.exemplo",
          },
          body: corpo,
        }),
        env,
      });
      expect(r.status).toBe(303);
    }
    expect(buscar).toHaveBeenCalledTimes(10);
  });

  it("PROVA VULNERABILIDADE: páginas de erro HTML do contato não enviam X-Content-Type-Options, X-Frame-Options nem Cache-Control", async () => {
    const r = await contatoPost({
      request: new Request("https://brasilatlas.org/api/contato", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ nome: "Ana" }),
      }),
      env,
    });
    expect(r.status).toBe(400);
    expect(r.headers.get("x-content-type-options")).toBeNull();
    expect(r.headers.get("x-frame-options")).toBeNull();
    expect(r.headers.get("cache-control")).toBeNull();
  });
});

describe("sistema/apps/teste-ia-pages/functions/_middleware.ts (proteção por senha)", () => {
  it("PROVA VULNERABILIDADE: permite força bruta ilimitada em POST /entrar sem 429, gera cookie estático e omite headers de segurança", async () => {
    const env = { SENHA: "senha-teste-secreta" };
    const next = vi.fn(async () => new Response("ok", { status: 200 }));

    // 20 tentativas erradas seguidas sem nenhum bloqueio ou 429.
    for (let i = 0; i < 20; i++) {
      const form = new URLSearchParams({ senha: `tentativa-${i}` });
      const r = await middlewareTesteIA({
        request: new Request("https://teste.brasilatlas.org/entrar", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: form,
        }),
        env,
        next,
      });
      expect(r.status).toBe(401);
      expect(r.headers.get("x-content-type-options")).toBeNull();
      expect(r.headers.get("x-frame-options")).toBeNull();
    }

    // Duas entradas válidas produzem exatamente o mesmo valor de cookie (sem nonce nem expiração assinada).
    const entrar = async () =>
      middlewareTesteIA({
        request: new Request("https://teste.brasilatlas.org/entrar", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ senha: "senha-teste-secreta" }),
        }),
        env,
        next,
      });

    const r1 = await entrar();
    const r2 = await entrar();
    expect(r1.status).toBe(302);
    expect(r1.headers.get("set-cookie")).toBe(r2.headers.get("set-cookie"));
    expect(r1.headers.get("set-cookie")).toContain("Max-Age=2592000");
  });
});

describe("Cabeçalhos estáticos (_headers)", () => {
  it("PROVA VULNERABILIDADE: _headers da raiz não tem Strict-Transport-Security e _headers do app web não tem CSP", () => {
    const raizHeaders = readFileSync(resolve(RAIZ_REPO, "_headers"), "utf8");
    const webHeaders = readFileSync(resolve(RAIZ_REPO, "sistema", "apps", "web", "public", "_headers"), "utf8");

    expect(raizHeaders).not.toMatch(/Strict-Transport-Security/i);
    expect(webHeaders).not.toMatch(/Content-Security-Policy/i);
  });
});
