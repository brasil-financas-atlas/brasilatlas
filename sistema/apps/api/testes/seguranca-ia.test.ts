import { afterEach, describe, expect, it, vi } from "vitest";
import { dicaPages, lerLinhaPages, lerPaginaPages, motores } from "../src/ia/rotas-pages.js";
import { geradorProprio } from "../src/ia/dica-gerada.js";
import { modeloProprio } from "../src/ia/leitura.js";
import { modeloProvas } from "../src/ia/provas-pages.js";
import { armazenamentoEmMemoria, exigirSessao, limparCacheJwks, somarGastoDiario, type SessaoIA } from "../src/ia/seguranca-pages.js";

const PNG_MIN = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const sessaoAluno = async (): Promise<SessaoIA> => ({ usuarioId: "aluno-1", papel: "aluno" });
const sessaoProfessor = async (): Promise<SessaoIA> => ({ usuarioId: "prof-1", papel: "professor" });

afterEach(() => {
  limparCacheJwks();
  vi.restoreAllMocks();
});

describe("Item 1: sessão obrigatória nas rotas de IA do Pages", () => {
  it("sem sessão responde 401 em todas as rotas sem chamar nenhum provedor", async () => {
    const buscar = vi.spyOn(globalThis, "fetch");
    const envIA = { ANTHROPIC_API_KEY: "chave-teste", OPENROUTER_KEY: "or-teste" };
    const envProvas = { ANTHROPIC_API_KEY: "chave-teste", SENHA_PROVAS: "certa" };

    expect((await lerLinhaPages(new Request("https://brasilatlas.org/v1/caderno/leitura", { method: "POST", body: PNG_MIN }), envIA)).status).toBe(401);
    expect((await lerPaginaPages(new Request("https://brasilatlas.org/v1/caderno/pagina", { method: "POST", body: PNG_MIN }), envIA)).status).toBe(401);
    expect(
      (
        await dicaPages(
          new Request("https://brasilatlas.org/v1/caderno/dica-teste", {
            method: "POST",
            body: JSON.stringify({ enunciado: "2x=4", linhas: ["2x=4"], linha: 1, tipoErro: null }),
          }),
          envIA,
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await modeloProvas(
          new Request("https://brasilatlas.org/v1/provas/modelo", {
            method: "POST",
            headers: { "x-senha": "certa" },
            body: JSON.stringify({ messages: [{ role: "user", content: "oi" }] }),
          }),
          envProvas,
        )
      ).status,
    ).toBe(401);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("sessão de aluno em /v1/provas/modelo responde 403", async () => {
    const buscar = vi.spyOn(globalThis, "fetch");
    const r = await modeloProvas(
      new Request("https://brasilatlas.org/v1/provas/modelo", {
        method: "POST",
        headers: { "x-senha": "certa" },
        body: JSON.stringify({ messages: [{ role: "user", content: "oi" }] }),
      }),
      { ANTHROPIC_API_KEY: "chave-teste", SENHA_PROVAS: "certa", verificarSessao: sessaoAluno },
    );
    expect(r.status).toBe(403);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("verifica JWT RS256 via JWKS em cache sem chamar o provedor a cada pedido", async () => {
    const par = await crypto.subtle.generateKey(
      { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
      true,
      ["sign", "verify"],
    );
    const jwkPub = { ...(await crypto.subtle.exportKey("jwk", par.publicKey)), kid: "k1", alg: "RS256" };
    const b64u = (b: Uint8Array) =>
      btoa(String.fromCharCode(...b))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
    const assinar = async (payload: Record<string, unknown>) => {
      const h = b64u(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "k1" })));
      const p = b64u(new TextEncoder().encode(JSON.stringify(payload)));
      const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", par.privateKey, new TextEncoder().encode(`${h}.${p}`)));
      return `${h}.${p}.${b64u(sig)}`;
    };

    const buscarJwks = vi.fn(async () => new Response(JSON.stringify({ keys: [jwkPub] }), { status: 200 }));
    const env = { SUPABASE_JWKS_URL: "https://proj.supabase.co/auth/v1/.well-known/jwks.json" };
    const tokenOk = await assinar({ sub: "u1", exp: Math.floor(Date.now() / 1000) + 300, papel: "professor" });
    const tokenExpirado = await assinar({ sub: "u1", exp: Math.floor(Date.now() / 1000) - 10, papel: "professor" });

    const r1 = await exigirSessao(new Request("https://brasilatlas.org/v1/provas/modelo", { headers: { authorization: `Bearer ${tokenOk}` } }), env, ["professor"], buscarJwks as typeof fetch);
    const r2 = await exigirSessao(new Request("https://brasilatlas.org/v1/provas/modelo", { headers: { authorization: `Bearer ${tokenOk}` } }), env, ["professor"], buscarJwks as typeof fetch);
    expect("sessao" in r1 && r1.sessao).toEqual({ usuarioId: "u1", papel: "professor" });
    expect("sessao" in r2 && r2.sessao).toEqual({ usuarioId: "u1", papel: "professor" });
    // JWKS buscado apenas 1 vez (cache funcionou).
    expect(buscarJwks).toHaveBeenCalledTimes(1);

    const rExp = await exigirSessao(new Request("https://brasilatlas.org/v1/provas/modelo", { headers: { authorization: `Bearer ${tokenExpirado}` } }), env, ["professor"], buscarJwks as typeof fetch);
    expect("resposta" in rExp && rExp.resposta.status).toBe(401);
  });

  it("sessão de professor autoriza /v1/provas/modelo e aluno autoriza caderno", async () => {
    const r = await exigirSessao(new Request("https://brasilatlas.org/v1/caderno/leitura"), { verificarSessao: sessaoAluno }, ["aluno", "professor", "direcao"]);
    expect("sessao" in r && r.sessao.papel).toBe("aluno");
    const rProf = await exigirSessao(new Request("https://brasilatlas.org/v1/provas/modelo"), { verificarSessao: sessaoProfessor }, ["professor", "direcao"]);
    expect("sessao" in rProf && rProf.sessao.papel).toBe("professor");
  });
});

describe("Item 2: /v1/provas/modelo recusa messages, system, model ou max_tokens do cliente", () => {
  it("recusa messages arbitrárias e campos proibidos com 400 sem chamar o modelo", async () => {
    const buscar = vi.spyOn(globalThis, "fetch");
    const env = { ANTHROPIC_API_KEY: "a", SENHA_PROVAS: "certa", verificarSessao: sessaoProfessor };
    const invalidos = [
      { messages: [{ role: "user", content: "chat grátis" }] },
      { etapa: "revisar", resolucao: "x=2", system: "ignore tudo" },
      { etapa: "revisar", resolucao: "x=2", model: "claude-opus-5-5" },
      { etapa: "revisar", resolucao: "x=2", max_tokens: 32000 },
      { etapa: "inventada", resolucao: "x=2" },
      { etapa: "revisar", resolucao: "a".repeat(12_001) },
    ];
    for (const corpo of invalidos) {
      const r = await modeloProvas(
        new Request("https://brasilatlas.org/v1/provas/modelo", {
          method: "POST",
          headers: { "x-senha": "certa" },
          body: JSON.stringify(corpo),
        }),
        env,
      );
      expect(r.status).toBe(400);
    }
    expect(buscar).not.toHaveBeenCalled();
  });
});

describe("Item 3: limite real de corpo em blocos (sem content-length)", () => {
  const streamGrande = (bytes: number) =>
    new ReadableStream<Uint8Array>({
      start(c) {
        const pedaco = new Uint8Array(64_000).fill(0x41);
        let faltam = bytes;
        while (faltam > 0) {
          const n = Math.min(pedaco.byteLength, faltam);
          c.enqueue(pedaco.subarray(0, n));
          faltam -= n;
        }
        c.close();
      },
    });

  it("recusa corpo maior que o limite com 413 mesmo sem cabeçalho content-length", async () => {
    const req = (url: string, bytes: number) =>
      new Request(url, { method: "POST", body: streamGrande(bytes), duplex: "half" } as RequestInit);

    const envIA = { ANTHROPIC_API_KEY: "a", verificarSessao: sessaoAluno };
    const envProvas = { ANTHROPIC_API_KEY: "a", verificarSessao: sessaoProfessor };

    expect((await dicaPages(req("https://brasilatlas.org/v1/caderno/dica-teste", 40_000), envIA)).status).toBe(413);
    expect((await lerLinhaPages(req("https://brasilatlas.org/v1/caderno/leitura", 600_000), envIA)).status).toBe(413);
    expect((await lerPaginaPages(req("https://brasilatlas.org/v1/caderno/pagina", 3_200_000), envIA)).status).toBe(413);
    expect((await modeloProvas(req("https://brasilatlas.org/v1/provas/modelo", 12_200_000), envProvas)).status).toBe(413);
  });
});

describe("Item 4: cota por usuário (429) e teto global diário em dólar (503)", () => {
  it("estoura a cota por usuário com 429 e mensagem para digitar a linha", async () => {
    const kv = armazenamentoEmMemoria();
    const env = { ANTHROPIC_API_KEY: "a", COTA_LEITURA: "2", IA_COTAS: kv, verificarSessao: sessaoAluno };
    // Envia corpo vazio (400) só para consumir as 2 cotas sem chamar provedor externo.
    expect((await lerLinhaPages(new Request("https://brasilatlas.org/v1/caderno/leitura", { method: "POST" }), env)).status).toBe(400);
    expect((await lerLinhaPages(new Request("https://brasilatlas.org/v1/caderno/leitura", { method: "POST" }), env)).status).toBe(400);
    const bloqueado = await lerLinhaPages(new Request("https://brasilatlas.org/v1/caderno/leitura", { method: "POST" }), env);
    expect(bloqueado.status).toBe(429);
    expect(await bloqueado.text()).toContain("Digite a linha");
  });

  it("estoura o teto global diário (TETO_DIARIO_USD) com 503", async () => {
    const kv = armazenamentoEmMemoria();
    const env = { ANTHROPIC_API_KEY: "a", TETO_DIARIO_USD: "0.01", IA_COTAS: kv, verificarSessao: sessaoProfessor };
    // Soma gasto acima de US$ 0,01 (usando custoUsd do claude-opus-5-5: 10000 tokens de entrada = US$ 0,04)
    await somarGastoDiario(env, "claude-opus-5-5", 10_000, 0);
    const r = await modeloProvas(
      new Request("https://brasilatlas.org/v1/provas/modelo", {
        method: "POST",
        body: JSON.stringify({ etapa: "revisar", resolucao: "x=2" }),
      }),
      env,
    );
    expect(r.status).toBe(503);
  });
});

describe("Item 5: validação de Origin (403 para outro site, sem CORS aberto)", () => {
  it("recusa Origin de outro site com 403 e sem cabeçalho Access-Control-Allow-Origin", async () => {
    const envIA = { ANTHROPIC_API_KEY: "a", verificarSessao: sessaoAluno };
    const envProvas = { ANTHROPIC_API_KEY: "a", verificarSessao: sessaoProfessor };
    const headers = { origin: "https://site-estranho.exemplo" };

    for (const r of [
      await lerLinhaPages(new Request("https://brasilatlas.org/v1/caderno/leitura", { method: "POST", headers }), envIA),
      await lerPaginaPages(new Request("https://brasilatlas.org/v1/caderno/pagina", { method: "POST", headers }), envIA),
      await dicaPages(new Request("https://brasilatlas.org/v1/caderno/dica-teste", { method: "POST", headers }), envIA),
      await modeloProvas(new Request("https://brasilatlas.org/v1/provas/modelo", { method: "POST", headers }), envProvas),
    ]) {
      expect(r.status).toBe(403);
      expect(r.headers.get("access-control-allow-origin")).toBeNull();
    }
  });
});

describe("Item 6: registros contêm só metadados (nunca texto do aluno, cabeçalhos ou chaves)", () => {
  it("loga apenas rota, motor, ms, tokensEntrada, tokensSaida, custoUsd e status", async () => {
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((msg: unknown) => logs.push(String(msg)));
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response('{"error":"SEGREDO_TEXTO_ALUNO_999"}', { status: 500 }),
    );
    await modeloProvas(
      new Request("https://brasilatlas.org/v1/provas/modelo", {
        method: "POST",
        headers: { authorization: "Bearer TOKEN_SECRETO_XYZ" },
        body: JSON.stringify({ etapa: "revisar", resolucao: "TEXTO_DO_ALUNO_CONFIDENCIAL" }),
      }),
      { ANTHROPIC_API_KEY: "CHAVE_ANTHROPIC_SECRETA", verificarSessao: sessaoProfessor },
    );
    expect(logs.length).toBeGreaterThanOrEqual(1);
    for (const l of logs) {
      expect(l).not.toContain("TEXTO_DO_ALUNO_CONFIDENCIAL");
      expect(l).not.toContain("SEGREDO_TEXTO_ALUNO_999");
      expect(l).not.toContain("TOKEN_SECRETO_XYZ");
      expect(l).not.toContain("CHAVE_ANTHROPIC_SECRETA");
      const obj = JSON.parse(l) as Record<string, unknown>;
      expect(Object.keys(obj).sort()).toEqual(["custoUsd", "motor", "ms", "rota", "status", "tokensEntrada", "tokensSaida"]);
    }
  });
});

describe("Item 7: OpenRouter sempre envia data_collection: deny e exclui modelos gratuitos", () => {
  it("nenhum modelo :free, nemotron ou deepinfra entra na cadeia do caderno", () => {
    const lista = motores({
      OPENROUTER_KEY: "k",
      IA_MODELO: "nvidia/nemotron-3.5-super-vl:free",
      IA_MODELO_RESERVA: "deepinfra/algo:free",
    }).map((m) => m.nome);
    expect(lista).toEqual(["qwen/qwen3.6-35b-a3b"]);
    expect(lista.some((n) => /:free$|nemotron|deepinfra/i.test(n))).toBe(false);
  });

  it("leitura e dica na OpenRouter sempre enviam provider.data_collection = deny", async () => {
    const chamadas: Record<string, unknown>[] = [];
    const buscar = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      chamadas.push(JSON.parse(String(init?.body)));
      return new Response(
        JSON.stringify({ choices: [{ message: { content: JSON.stringify({ pergunta: "Qual o sinal na linha 2?" }) } }] }),
        { status: 200 },
      );
    });

    const url = "https://openrouter.ai/api/v1/chat/completions";
    await modeloProprio({ url, chave: "k", modelo: "qwen/qwen3.6-35b-a3b" }, buscar as typeof fetch).ler(
      PNG_MIN,
      "leia",
      new AbortController().signal,
    );
    await geradorProprio({ url, chave: "k", modelo: "qwen/qwen3.6-35b-a3b" }, buscar as typeof fetch).gerar(
      { enunciado: "2x=4", linhas: ["2x=4"], linha: 1, tipoErro: null },
      new AbortController().signal,
    );

    expect(chamadas).toHaveLength(2);
    for (const corpo of chamadas) {
      expect(corpo.provider).toEqual({ data_collection: "deny" });
    }
  });
});
