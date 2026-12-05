// Peças da publicação na internet: repasse da Cloudflare Pages com segredo,
// limite de tentativas guardado no banco e verificação contra robôs (Turnstile).
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { repassar } from "../src/repasse-pages.js";
import { criarApp } from "../src/app.js";
import { criarAutenticacao, LIMITE_PEDIDOS_LINK } from "../src/autenticacao.js";
import { criarBanco } from "../src/banco.js";
import { criarEscola } from "../src/criar-escola.js";
import { criarRegistro } from "../src/registro.js";
import { CABECALHO_IP, CABECALHO_REPASSE } from "../src/repasse.js";
import { contaBetterAuth } from "../src/sessao.js";

const URL_APP = "https://app.exemplo";
const SEGREDO_REPASSE = "segredo-do-repasse-com-mais-de-32-caracteres";
const EMAIL = "direcao@delta.exemplo";

const banco = criarBanco(inject("urlApi"), 3);
const dono = new pg.Client({ connectionString: inject("urlAdmin") });
const enviados: string[] = [];

// Um verificador do Turnstile falso: aceita só a resposta "humano".
let verificador: Server;
let enderecoVerificador = "";

function montar(opcoes: { turnstile?: boolean } = {}) {
  const auth = criarAutenticacao({
    banco,
    segredo: "segredo-de-teste-com-mais-de-32-caracteres",
    urlAplicativo: URL_APP,
    enviarEmail: async (m) => {
      enviados.push(m.para);
    },
    cabecalhoIp: CABECALHO_IP,
    ...(opcoes.turnstile ? { turnstile: { segredo: "segredo-turnstile", enderecoVerificacao: enderecoVerificador } } : {}),
  });
  return criarApp({
    banco,
    registro: criarRegistro("silent"),
    buscarConta: contaBetterAuth(auth, banco),
    enviarEmail: async () => {},
    urlAplicativo: URL_APP,
    pimentaCodigos: "segredo-de-teste-com-mais-de-32-caracteres",
    auth,
    segredoRepasse: SEGREDO_REPASSE,
  });
}

beforeAll(async () => {
  await dono.connect();
  await criarEscola(dono, { escola: "Escola Delta (fictícia)", email: EMAIL, nome: "Diretor Davi" });
  verificador = createServer((req, res) => {
    let corpo = "";
    req.on("data", (p) => (corpo += p));
    req.on("end", () => {
      const { response, secret } = JSON.parse(corpo) as { response: string; secret: string };
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ success: secret === "segredo-turnstile" && response === "humano" }));
    });
  });
  await new Promise<void>((r) => verificador.listen(0, "127.0.0.1", r));
  enderecoVerificador = `http://127.0.0.1:${(verificador.address() as AddressInfo).port}/verificar`;
});
afterAll(async () => {
  verificador.close();
  await dono.end();
  await banco.destroy();
});

function pedirLink(app: ReturnType<typeof montar>, ip: string, extras: Record<string, string> = {}) {
  return app.request(`${URL_APP}/api/auth/sign-in/magic-link`, {
    method: "POST",
    headers: {
      origin: URL_APP,
      "content-type": "application/json",
      [CABECALHO_REPASSE]: SEGREDO_REPASSE,
      [CABECALHO_IP]: ip,
      ...extras,
    },
    body: JSON.stringify({ email: EMAIL, callbackURL: "/#/escola" }),
  });
}

describe("servidor atrás do repasse", () => {
  const app = montar();

  it("recusa quem chama o servidor direto, sem o segredo do repasse", async () => {
    expect((await app.request("/v1/eu")).status).toBe(403);
    expect((await app.request("/v1/eu", { headers: { [CABECALHO_REPASSE]: "errado" } })).status).toBe(403);
    expect((await pedirLink(app, "198.51.100.1", { [CABECALHO_REPASSE]: "x".repeat(44) })).status).toBe(403);
  });

  it("deixa a verificação de saúde aberta, para o monitor de queda", async () => {
    expect((await app.request("/saude")).status).toBe(200);
  });

  it("com o segredo, atende normalmente", async () => {
    expect((await app.request("/v1/eu", { headers: { [CABECALHO_REPASSE]: SEGREDO_REPASSE } })).status).toBe(401);
  });
});

describe("limite de tentativas no banco", () => {
  it(`recusa o pedido de link número ${LIMITE_PEDIDOS_LINK.max + 1} do mesmo endereço, e conta no banco`, async () => {
    // Duas cópias do servidor, como no Cloud Run com mais de uma instância: contam juntas.
    const copias = [montar(), montar()];
    const ip = "203.0.113.7";
    for (let i = 0; i < LIMITE_PEDIDOS_LINK.max; i++) {
      expect((await pedirLink(copias[i % 2]!, ip)).status).toBe(200);
    }
    expect((await pedirLink(copias[0]!, ip)).status).toBe(429);
    expect((await pedirLink(copias[1]!, ip)).status).toBe(429);
    // Outro endereço não é afetado.
    expect((await pedirLink(copias[0]!, "203.0.113.8")).status).toBe(200);

    const r = await dono.query<{ contagem: number }>(
      "select contagem from auth.limite_tentativas where chave like '%203.0.113.7%'",
    );
    expect(r.rows[0]?.contagem).toBe(LIMITE_PEDIDOS_LINK.max);
  });
});

describe("verificação contra robôs (Turnstile)", () => {
  // Montado depois que o verificador falso já tem endereço.
  let app: ReturnType<typeof montar>;
  beforeAll(() => {
    app = montar({ turnstile: true });
  });

  it("sem a resposta da verificação, nenhum link é enviado", async () => {
    const antes = enviados.length;
    expect((await pedirLink(app, "192.0.2.10")).status).toBe(400);
    expect(enviados.length).toBe(antes);
  });

  it("com resposta recusada pelo verificador, nenhum link é enviado", async () => {
    const antes = enviados.length;
    expect((await pedirLink(app, "192.0.2.11", { "x-captcha-response": "robo" })).status).toBe(403);
    expect(enviados.length).toBe(antes);
  });

  it("com resposta aceita, o link sai", async () => {
    const antes = enviados.length;
    expect((await pedirLink(app, "192.0.2.12", { "x-captcha-response": "humano" })).status).toBe(200);
    expect(enviados.length).toBe(antes + 1);
  });
});

describe("repasse da Cloudflare Pages", () => {
  const ambiente = { API_ORIGEM: "https://api.exemplo", SEGREDO_REPASSE };

  it("sem configuração, responde que o acesso ainda não existe", async () => {
    const r = await repassar(new Request("https://app.exemplo/v1/eu"), {});
    expect(r.status).toBe(503);
    expect((await r.json()).title).toMatch(/ainda não está disponível/);
  });

  it("não repassa por conexão sem cadeado", async () => {
    const r = await repassar(new Request("https://app.exemplo/v1/eu"), { ...ambiente, API_ORIGEM: "http://api.exemplo" });
    expect(r.status).toBe(503);
  });

  it("troca o endereço inventado pelo navegador pelo endereço que a Cloudflare viu", async () => {
    let recebido: Request | undefined;
    const pedido = new Request("https://app.exemplo/v1/eu?x=1", {
      headers: { [CABECALHO_IP]: "1.1.1.1", [CABECALHO_REPASSE]: "inventado", "cf-connecting-ip": "198.51.100.20" },
    });
    await repassar(pedido, ambiente, async (url, init) => {
      recebido = new Request(url, init);
      return new Response("{}", { headers: { "content-type": "application/json" } });
    });
    expect(recebido!.url).toBe("https://api.exemplo/v1/eu?x=1");
    expect(recebido!.headers.get(CABECALHO_IP)).toBe("198.51.100.20");
    expect(recebido!.headers.get(CABECALHO_REPASSE)).toBe(SEGREDO_REPASSE);
  });

  it("de ponta a ponta: navegador, repasse e servidor; o cookie de login volta ao navegador", async () => {
    const app = montar();
    const servidor: typeof fetch = async (url, init) => app.request(String(url), init as RequestInit);
    const r = await repassar(
      new Request("https://app.exemplo/api/auth/sign-in/magic-link", {
        method: "POST",
        headers: { origin: URL_APP, "content-type": "application/json", "cf-connecting-ip": "198.51.100.30" },
        body: JSON.stringify({ email: EMAIL, callbackURL: "/#/escola" }),
      }),
      ambiente,
      servidor,
    );
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
});
