import { afterEach, describe, expect, it, vi } from "vitest";
import { classificarFalha } from "../src/ia/falha.js";
import { dicaPages } from "../src/ia/rotas-pages.js";
import type { SessaoIA } from "../src/ia/seguranca-pages.js";

const sessaoAluno = async (): Promise<SessaoIA> => ({ usuarioId: "aluno-1", papel: "aluno" });
const pedido = () =>
  new Request("https://brasilatlas.org/v1/caderno/dica-teste", {
    method: "POST",
    body: JSON.stringify({ enunciado: "Resolva 2x = 4.", linhas: ["2x = 4", "x = 3"], linha: 2, tipoErro: "conta" }),
  });
const respostaJson = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json", "request-id": "req_teste" } });

afterEach(() => vi.restoreAllMocks());

describe("classificarFalha", () => {
  it("lê o status dos erros do cliente próprio sem guardar a mensagem", () => {
    expect(classificarFalha(new Error("modelo próprio respondeu 401"))).toBe("chave_recusada");
    expect(classificarFalha(new Error("modelo próprio respondeu 402"))).toBe("sem_credito");
    expect(classificarFalha(new Error("leitor respondeu 429"))).toBe("limite");
    expect(classificarFalha(new Error("leitor respondeu 404"))).toBe("modelo_inexistente");
    expect(classificarFalha(new Error("leitor respondeu 529"))).toBe("sobrecarga");
    expect(classificarFalha(Object.assign(new Error("x"), { name: "TimeoutError" }))).toBe("tempo_esgotado");
    expect(classificarFalha(new Error("leitura da página fora do formato"))).toBe("formato");
    expect(classificarFalha("qualquer coisa")).toBe("desconhecida");
  });
});

describe("dica: o motivo da falha aparece no log e no cabeçalho x-ia-falha", () => {
  async function falharCom(status: number, corpo: unknown) {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => respostaJson(status, corpo));
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(" ")));
    const r = await dicaPages(pedido(), { ANTHROPIC_API_KEY: "sk-ant-falsa", verificarSessao: sessaoAluno });
    return { r, corpo: (await r.json()) as { origem: string; recusa?: string }, logs: logs.join("\n") };
  }

  it("chave recusada pela Anthropic (401)", async () => {
    const { r, corpo, logs } = await falharCom(401, { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } });
    expect(corpo).toMatchObject({ origem: "pronta", recusa: "falhou" });
    expect(r.headers.get("x-ia-falha")).toBe("chave_recusada");
    expect(logs).toContain("claude-haiku-5-5=chave_recusada");
    expect(logs).not.toContain("sk-ant-falsa");
    expect(logs).not.toContain("2x = 4");
  });

  it("conta sem crédito (400 com 'credit balance')", async () => {
    const { r } = await falharCom(400, {
      type: "error",
      error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." },
    });
    expect(r.headers.get("x-ia-falha")).toBe("sem_credito");
  });

  it("modelo que não existe para a chave (404)", async () => {
    const { r } = await falharCom(404, { type: "error", error: { type: "not_found_error", message: "model: claude-x" } });
    expect(r.headers.get("x-ia-falha")).toBe("modelo_inexistente");
  });
});
