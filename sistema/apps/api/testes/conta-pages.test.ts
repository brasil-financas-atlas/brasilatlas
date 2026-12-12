import { describe, expect, it, vi } from "vitest";
import { contaPages, cookieDoSite, MAX_ENTRADAS_POR_IP } from "../src/conta-pages.js";
import { armazenamentoEmMemoria } from "../src/ia/seguranca-pages.js";

const SITE = "https://brasilatlas.org";
const NEON = "https://neon.exemplo/neondb/auth";
const env = { NEON_AUTH_BASE_URL: NEON };
const pedir = (op: string, init: RequestInit & { ip?: string | undefined } = {}) =>
  new Request(`${SITE}/v1/conta/auth${op}`, {
    ...init,
    headers: { "cf-connecting-ip": init.ip ?? "203.0.113.1", ...(init.headers as Record<string, string>) },
  });
const entrar = (ip?: string, origin = SITE) =>
  pedir("/sign-in/email", { method: "POST", ip, headers: { origin }, body: JSON.stringify({ email: "a@example.com", password: "x" }) });
const neon = (cookies: string[] = []) =>
  vi.fn<typeof fetch>(async () => {
    const h = new Headers({ "content-type": "application/json", "access-control-allow-origin": "https://mau.exemplo" });
    for (const c of cookies) h.append("set-cookie", c);
    return new Response('{"ok":true}', { headers: h });
  });

describe("login pelo próprio site", () => {
  it("troca o cookie da Neon por um cookie só deste site e deste caminho", async () => {
    const buscar = neon([
      "__Secure-neon-auth.session_token=abc%2Bd.e%3D; Max-Age=604800; Domain=neon.tech; Path=/; HttpOnly; Secure; SameSite=None; Partitioned",
      "rastreador=1; Path=/",
    ]);
    const r = await contaPages(entrar("203.0.113.2"), env, buscar);
    expect(r.headers.getSetCookie()).toEqual([
      "__Secure-neon-auth.session_token=abc%2Bd.e%3D; Max-Age=604800; Path=/v1/conta/auth; HttpOnly; Secure; SameSite=Strict",
    ]);
    expect(r.headers.get("access-control-allow-origin")).toBeNull();
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(cookieDoSite("__Secure-neon-auth.session_token=; Max-Age=0; Path=/; SameSite=None")).toContain("Max-Age=0");
  });

  it("manda para a Neon só os cookies do login e nenhum outro cabeçalho do navegador", async () => {
    const buscar = neon();
    await contaPages(pedir("/token", { headers: { cookie: "atlas=segredo; __Secure-neon-auth.session_token=s.t", authorization: "Bearer x", "x-forwarded-for": "1.1.1.1" } }), env, buscar);
    const [alvo, init] = buscar.mock.calls[0]!;
    expect(alvo).toBe(`${NEON}/token`);
    expect(Object.fromEntries(new Headers(init!.headers))).toEqual({ origin: SITE, cookie: "__Secure-neon-auth.session_token=s.t" });
  });

  it("recusa outro site, inclusive subdomínio, sem chamar a Neon", async () => {
    const buscar = neon();
    const recusados = [
      entrar(undefined, "https://mau.exemplo"),
      entrar(undefined, "https://outro.brasilatlas.org"),
      entrar(undefined, "null"),
      pedir("/sign-out", { method: "POST", body: "{}" }),
      pedir("/token", { headers: { "sec-fetch-site": "cross-site" } }),
      pedir("/get-session", { headers: { origin: "https://mau.exemplo" } }),
    ];
    for (const p of recusados) expect((await contaPages(p, env, buscar)).status).toBe(403);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("só aceita as operações da lista, com o método certo e corpo pequeno", async () => {
    const buscar = neon();
    for (const op of ["/admin/list-users", "/sign-up/email", "/toString", "/../x", "/token/anonymous", "//token", "/%2e%2e/token"])
      expect((await contaPages(pedir(op), env, buscar)).status, op).toBe(404);
    expect((await contaPages(pedir("/sign-in/email"), env, buscar)).status).toBe(405);
    const grande = pedir("/sign-in/email", { method: "POST", headers: { origin: SITE }, body: "x".repeat(5000) });
    expect((await contaPages(grande, env, buscar)).status).toBe(413);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("limita tentativas por IP sem gravar o IP, e um IP não trava o outro", async () => {
    const gravadas: string[] = [];
    const kv = armazenamentoEmMemoria();
    const IA_COTAS = { get: kv.get, put: (k: string, v: string) => (gravadas.push(k), kv.put(k, v)) };
    const comKv = { ...env, SAL_COTA: "sal", IA_COTAS };
    const buscar = neon();
    for (let i = 0; i < MAX_ENTRADAS_POR_IP; i++) expect((await contaPages(entrar("198.51.100.7"), comKv, buscar)).status).toBe(200);
    expect((await contaPages(entrar("198.51.100.7"), comKv, buscar)).status).toBe(429);
    expect((await contaPages(entrar("198.51.100.8"), comKv, buscar)).status).toBe(200);
    expect(gravadas.join()).not.toContain("198.51");
  });

  it("Neon fora do ar vira 502, sem detalhe interno", async () => {
    const r = await contaPages(pedir("/get-session"), env, async () => {
      throw new Error("ECONNREFUSED 10.0.0.1");
    });
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain("10.0.0.1");
  });

  it("leitura tenta de novo enquanto o banco acorda; entrar não repete", async () => {
    const cai = () => {
      let n = 0;
      return vi.fn<typeof fetch>(async () => {
        if (n++ === 0) throw new Error("acordando");
        return new Response("null");
      });
    };
    const leitura = cai();
    expect((await contaPages(pedir("/get-session"), env, leitura)).status).toBe(200);
    expect(leitura).toHaveBeenCalledTimes(2);
    const entrada = cai();
    expect((await contaPages(entrar("203.0.113.9"), env, entrada)).status).toBe(502);
    expect(entrada).toHaveBeenCalledTimes(1);
  });
});
