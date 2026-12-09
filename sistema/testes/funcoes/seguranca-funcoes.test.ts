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
import {
  limparTentativasEntrar,
  onRequest as middlewareTesteIA,
} from "../../apps/teste-ia-pages/functions/_middleware.js";

const DIR = dirname(fileURLToPath(import.meta.url));
const RAIZ_REPO = resolve(DIR, "..", "..", "..");

afterEach(() => {
  limparTentativasEntrar();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("functions/_middleware.js (site institucional)", () => {
  it("CORRIGIDO (achado 22): dupla/quádrupla codificação %252e%252e sob /api/ e /img/ é recusada com 404 sem chamar next()", async () => {
    for (const caminho of [
      "/api/%252e%252e/.env",
      "/img/%252e%252e/sistema/package.json",
      "/api/%2525252e%2525252e/.env",
    ]) {
      const next = vi.fn(async () => new Response("ok", { status: 200 }));
      const r = await middlewareSite({
        request: new Request(`https://brasilatlas.org${caminho}`),
        next,
      });
      expect(r.status).toBe(404);
      expect(r.headers.get("x-content-type-options")).toBe("nosniff");
      expect(next).not.toHaveBeenCalled();
    }
  });
});

describe("functions/api/contato.js (formulário institucional)", () => {
  const env = {
    SUPABASE_URL: "https://supabase.exemplo",
    SUPABASE_SERVICE_KEY: "chave-servico-teste",
  };

  it("CORRIGIDO (achado 20): recusa POST de origem externa (403) e corpo acima do limite (413) sem chamar o Supabase", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", buscar);

    const corpo = new URLSearchParams({
      nome: "Robo 0",
      escola: "Escola Externa",
      email: "robo0@atacante.exemplo",
      mensagem: "A".repeat(5000),
    });
    const rOrigem = await contatoPost({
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
    expect(rOrigem.status).toBe(403);
    expect(rOrigem.headers.get("x-content-type-options")).toBe("nosniff");
    expect(rOrigem.headers.get("x-frame-options")).toBe("DENY");
    expect(rOrigem.headers.get("cache-control")).toBe("no-store");

    // Corpo acima de 32 KB (sem content-length) é rejeitado com 413 antes de formData().
    const grande = new URLSearchParams({
      nome: "Ana",
      escola: "Escola",
      email: "ana@escola.edu.br",
      mensagem: "B".repeat(40_000),
    });
    const rGrande = await contatoPost({
      request: new Request("https://brasilatlas.org/api/contato", {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          origin: "https://brasilatlas.org",
        },
        body: grande,
      }),
      env,
    });
    expect(rGrande.status).toBe(413);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("CORRIGIDO (achado 20): páginas de erro HTML do contato enviam X-Content-Type-Options, X-Frame-Options e Cache-Control", async () => {
    const r = await contatoPost({
      request: new Request("https://brasilatlas.org/api/contato", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ nome: "Ana" }),
      }),
      env,
    });
    expect(r.status).toBe(400);
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("x-frame-options")).toBe("DENY");
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
});

describe("sistema/apps/teste-ia-pages/functions/_middleware.ts (proteção por senha)", () => {
  it("CORRIGIDO (achado 21): limita tentativas em POST /entrar (429), gera cookie assinado único com expiração e envia headers de segurança", async () => {
    const env = { SENHA: "senha-teste-secreta" };
    const next = vi.fn(async () => new Response("ok", { status: 200 }));

    // 5 tentativas erradas retornam 401; da 6ª em diante bloqueia com 429.
    for (let i = 0; i < 10; i++) {
      const form = new URLSearchParams({ senha: `tentativa-${i}` });
      const r = await middlewareTesteIA({
        request: new Request("https://teste.brasilatlas.org/entrar", {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded",
            "cf-connecting-ip": "198.51.100.10",
          },
          body: form,
        }),
        env,
        next,
      });
      expect(r.status).toBe(i < 5 ? 401 : 429);
      expect(r.headers.get("x-content-type-options")).toBe("nosniff");
      expect(r.headers.get("x-frame-options")).toBe("DENY");
      expect(r.headers.get("cache-control")).toBe("no-store");
    }

    // Duas entradas válidas de outro IP geram cookies distintos (nonce + expiração assinada) que autorizam next().
    const entrar = async () =>
      middlewareTesteIA({
        request: new Request("https://teste.brasilatlas.org/entrar", {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded",
            "cf-connecting-ip": "198.51.100.20",
          },
          body: new URLSearchParams({ senha: "senha-teste-secreta" }),
        }),
        env,
        next,
      });

    const r1 = await entrar();
    const r2 = await entrar();
    expect(r1.status).toBe(302);
    expect(r2.status).toBe(302);
    const cookie1 = r1.headers.get("set-cookie") ?? "";
    const cookie2 = r2.headers.get("set-cookie") ?? "";
    expect(cookie1).not.toBe(cookie2);
    expect(r1.headers.get("x-content-type-options")).toBe("nosniff");

    // Cookie assinado gerado dá acesso à rota protegida e adiciona nosniff.
    const parCookie = cookie1.split(";")[0]!;
    const ok = await middlewareTesteIA({
      request: new Request("https://teste.brasilatlas.org/", { headers: { cookie: parCookie } }),
      env,
      next,
    });
    expect(ok.status).toBe(200);
    expect(ok.headers.get("x-content-type-options")).toBe("nosniff");
    expect(next).toHaveBeenCalledTimes(1);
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
