import { afterEach, describe, expect, it, vi } from "vitest";
import { aulaIaPages } from "../src/ia/rotas-pages.js";

/* Aluno avulso que entrou pela Neon Auth: token EdDSA (Ed25519) conferido pelo JWKS do projeto. */

const BASE = "https://ep-teste.neonauth.c-2.sa-east-1.aws.neon.tech/neondb/auth";
const JWKS = `${BASE}/.well-known/jwks.json`;

const b64url = (bytes: Uint8Array | string) =>
  Buffer.from(typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function chaves() {
  const par = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const publica = (await crypto.subtle.exportKey("jwk", par.publicKey)) as JsonWebKey;
  return { par, jwk: { ...publica, kid: "k1", alg: "EdDSA", use: "sig" } };
}

async function token(chave: CryptoKey, carga: Record<string, unknown>) {
  const cab = b64url(JSON.stringify({ alg: "EdDSA", kid: "k1", typ: "JWT" }));
  const corpo = b64url(JSON.stringify(carga));
  const ass = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, chave, new TextEncoder().encode(`${cab}.${corpo}`)));
  return `${cab}.${corpo}.${b64url(ass)}`;
}

const pedido = (t: string) =>
  new Request("https://brasilatlas.org/v1/aula/ia", {
    method: "POST",
    headers: { authorization: `Bearer ${t}`, origin: "https://brasilatlas.org", "content-type": "application/json" },
    body: JSON.stringify({ tipo: "no-dia", aulaId: "eco-2-01", texto: "o ovo subiu" }),
  });

afterEach(() => vi.restoreAllMocks());

describe("login de aluno avulso pela Neon Auth", () => {
  it("aceita token válido, recusa emissor de fora, token vencido e assinatura de outra chave", async () => {
    const { par, jwk } = await chaves();
    const outra = await chaves();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (String(url) === JWKS) return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "content-type": "application/json" } });
      throw new Error(`fetch inesperado: ${String(url)}`);
    });
    const env = { NEON_AUTH_JWKS_URL: JWKS, NEON_AUTH_BASE_URL: BASE };
    const agora = Math.floor(Date.now() / 1000);
    const valido = await token(par.privateKey, { sub: "u1", iss: new URL(BASE).origin, exp: agora + 600, iat: agora });

    // Válido: passa da sessão e para em "sem chave da IA" (200), não em 401.
    const ok = await aulaIaPages(pedido(valido), env);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ resposta: null, motivo: "desligada" });

    const deFora = await token(par.privateKey, { sub: "u1", iss: "https://outro.exemplo.com", exp: agora + 600 });
    expect((await aulaIaPages(pedido(deFora), env)).status).toBe(401);

    const vencido = await token(par.privateKey, { sub: "u1", iss: new URL(BASE).origin, exp: agora - 10 });
    expect((await aulaIaPages(pedido(vencido), env)).status).toBe(401);

    const falsificado = await token(outra.par.privateKey, { sub: "u1", iss: new URL(BASE).origin, exp: agora + 600 });
    expect((await aulaIaPages(pedido(falsificado), env)).status).toBe(401);

    // Emissor igual à URL base completa também vale.
    const comCaminho = await token(par.privateKey, { sub: "u2", iss: BASE, exp: agora + 600 });
    expect((await aulaIaPages(pedido(comCaminho), env)).status).toBe(200);
  });
});
