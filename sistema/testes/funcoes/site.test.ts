import { afterEach, describe, expect, it, vi } from "vitest";
import { onRequest } from "../../../functions/_middleware.js";
import { onRequestPost } from "../../../functions/api/contato.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function pedidoFormulario(campos: Record<string, string>) {
  const corpo = new URLSearchParams(campos);
  return new Request("https://brasilatlas.com.br/api/contato", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: corpo,
  });
}

describe("functions/api/contato.js", () => {
  const env = {
    SUPABASE_URL: "https://supabase.exemplo",
    SUPABASE_SERVICE_KEY: "chave-teste-ficticia",
  };

  it("retorna 400 quando o corpo não é um formulário válido", async () => {
    const request = new Request("https://brasilatlas.com.br/api/contato", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"nome":"Ana"}',
    });

    const resposta = await onRequestPost({ request, env });
    expect(resposta.status).toBe(400);
    expect(await resposta.text()).toContain("Não conseguimos ler o formulário");
  });

  it("retorna 400 quando falta campo obrigatório ou o e-mail é inválido", async () => {
    const semEscola = await onRequestPost({
      request: pedidoFormulario({ nome: "Ana", email: "ana@escola.edu.br" }),
      env,
    });
    expect(semEscola.status).toBe(400);

    const emailInvalido = await onRequestPost({
      request: pedidoFormulario({ nome: "Ana", escola: "Escola Modelo", email: "invalido" }),
      env,
    });
    expect(emailInvalido.status).toBe(400);
  });

  it("retorna 503 quando as variáveis do Supabase não estão configuradas", async () => {
    const resposta = await onRequestPost({
      request: pedidoFormulario({ nome: "Ana", escola: "Escola Modelo", email: "ana@escola.edu.br" }),
      env: {},
    });
    expect(resposta.status).toBe(503);
  });

  it("ignora envio com armadilha de robô preenchida sem chamar o Supabase", async () => {
    const buscar = vi.fn();
    vi.stubGlobal("fetch", buscar);

    const resposta = await onRequestPost({
      request: pedidoFormulario({ "campo-robo": "bot" }),
      env,
    });

    expect(resposta.status).toBe(303);
    expect(resposta.headers.get("location")).toBe("https://brasilatlas.com.br/obrigado");
    expect(buscar).not.toHaveBeenCalled();
  });

  it("envia ao Supabase dublado e redireciona para /obrigado no sucesso", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", buscar);

    const resposta = await onRequestPost({
      request: pedidoFormulario({
        nome: "  Maria Silva  ",
        escola: "Colégio Central",
        cargo: "Coordenação",
        cidade: "Campinas",
        email: "maria@colegio.edu.br",
        telefone: "19999990000",
        mensagem: "Queremos conhecer o projeto.",
      }),
      env,
    });

    expect(resposta.status).toBe(303);
    expect(resposta.headers.get("location")).toBe("https://brasilatlas.com.br/obrigado");
    expect(buscar).toHaveBeenCalledTimes(1);

    const [url, init] = buscar.mock.calls[0]!;
    expect(url).toBe("https://supabase.exemplo/rest/v1/contatos_escolas");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      nome: "Maria Silva",
      escola: "Colégio Central",
      cargo: "Coordenação",
      cidade: "Campinas",
      email: "maria@colegio.edu.br",
      telefone: "19999990000",
      mensagem: "Queremos conhecer o projeto.",
    });
  });

  it("retorna 502 quando o Supabase responde com erro", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(new Response("erro", { status: 500 }));
    vi.stubGlobal("fetch", buscar);

    const resposta = await onRequestPost({
      request: pedidoFormulario({ nome: "Ana", escola: "Escola Modelo", email: "ana@escola.edu.br" }),
      env,
    });

    expect(resposta.status).toBe(502);
  });
});

describe("functions/_middleware.js", () => {
  it("devolve 404 para caminhos internos e tentativas de travessia", async () => {
    const caminhosInternos = [
      "/sistema/package.json",
      "/sistema/apps/api/src/servidor.ts",
      "/docs/interno.md",
      "/.env",
      "/.github/workflows/sistema.yml",
      "/supabase/migrations.sql",
      "/img/../.env",
      "/api/%2e%2e/.env",
      "/%E0%A4%A",
    ];

    for (const caminho of caminhosInternos) {
      const next = vi.fn(async () => new Response("ok", { status: 200 }));
      const resposta = await onRequest({
        request: new Request(`https://brasilatlas.com.br${caminho}`),
        next,
      });

      expect(resposta.status, `esperava 404 para ${caminho}`).toBe(404);
      expect(resposta.headers.get("cache-control")).toBe("no-store");
      expect(resposta.headers.get("x-robots-tag")).toBe("noindex");
      expect(next).not.toHaveBeenCalled();
    }
  });

  it("permite caminhos públicos e chama next()", async () => {
    const caminhosPublicos = ["/", "/index.html", "/obrigado", "/estilo.css", "/img/logo.svg", "/api/contato"];

    for (const caminho of caminhosPublicos) {
      const next = vi.fn(async () => new Response("ok", { status: 200 }));
      const resposta = await onRequest({
        request: new Request(`https://brasilatlas.com.br${caminho}`),
        next,
      });

      expect(resposta.status, `esperava 200 para ${caminho}`).toBe(200);
      expect(next).toHaveBeenCalledTimes(1);
    }
  });
});
