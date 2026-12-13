import { afterEach, describe, expect, it, vi } from "vitest";
import { REVISAO_PRONTA } from "../src/ia/dica-gerada.js";
import { dicaPages } from "../src/ia/rotas-pages.js";
import type { SessaoIA } from "../src/ia/seguranca-pages.js";

/* Revisão do raciocínio sob pedido: o aluno pede, a IA olha a montagem e pode não ter nada a apontar. */

const sessaoAluno = async (): Promise<SessaoIA> => ({ usuarioId: "aluno-1", papel: "aluno" });
const corpo = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    enunciado: "Quanto R$ 2.000 viram depois de 2 anos a juros compostos de 10% ao ano?",
    linhas: ["M = 2000 * (1 + 0,1 * 2)", "M = 2400"],
    linha: 2,
    tipoErro: null,
    revisao: true,
    ...extra,
  });
const pedir = (b: string) => new Request("https://brasilatlas.org/v1/caderno/dica-teste", { method: "POST", body: b });
const respostaClaude = (pergunta: string) =>
  new Response(
    JSON.stringify({
      id: "msg_1",
      type: "message",
      role: "assistant",
      model: "claude-haiku-5-5",
      content: [{ type: "text", text: JSON.stringify({ pergunta }) }],
      stop_reason: "end_turn",
      usage: { input_tokens: 900, output_tokens: 40 },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );

afterEach(() => vi.restoreAllMocks());

describe("revisão do raciocínio", () => {
  it("a IA aponta a montagem: a pergunta chega ao aluno e o pedido diz que é revisão", async () => {
    const buscar = vi.spyOn(globalThis, "fetch").mockImplementation(async () => respostaClaude("Nos juros compostos, o segundo ano rende sobre qual valor?"));
    vi.spyOn(console, "log").mockImplementation(() => {});
    const r = await dicaPages(pedir(corpo()), { ANTHROPIC_API_KEY: "sk-ant-falsa", verificarSessao: sessaoAluno });
    expect(await r.json()).toEqual({ texto: "Nos juros compostos, o segundo ano rende sobre qual valor?", origem: "gerada" });
    const enviado = JSON.parse(String((buscar.mock.calls[0]![1] as RequestInit).body)) as { messages: { content: string }[] };
    expect(enviado.messages[0]!.content).toContain("Revisão: o verificador não achou erro de conta");
  });

  it("nada a apontar: responde semProblema, sem texto", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => respostaClaude("SEM_PROBLEMA"));
    vi.spyOn(console, "log").mockImplementation(() => {});
    const r = await dicaPages(pedir(corpo()), { ANTHROPIC_API_KEY: "sk-ant-falsa", verificarSessao: sessaoAluno });
    expect(await r.json()).toEqual({ texto: null, origem: "gerada", semProblema: true });
  });

  it("sem IA ligada: a pergunta pronta da revisão", async () => {
    const r = await dicaPages(pedir(corpo()), { verificarSessao: sessaoAluno });
    expect(await r.json()).toEqual({ texto: REVISAO_PRONTA, origem: "pronta" });
  });

  it("revisão com tipo de erro é pedido inválido", async () => {
    const r = await dicaPages(pedir(corpo({ tipoErro: "conta" })), { ANTHROPIC_API_KEY: "sk-ant-falsa", verificarSessao: sessaoAluno });
    expect(r.status).toBe(400);
  });
});
