import { describe, expect, it, vi } from "vitest";
import { modeloProvas, pedidoProvas, pedidoProvasClaude, traduzirStreamingClaude, validarPedidoProva } from "../src/ia/provas-pages.js";
import type { SessaoIA } from "../src/ia/seguranca-pages.js";

const sessaoProf = async (): Promise<SessaoIA> => ({ usuarioId: "prof-teste", papel: "professor" });

const PROMPT_RUBRICA =
  "Você prepara a rubrica de revisão de uma questão de olimpíada de física/astronomia a partir do enunciado " +
  "e da solução oficial. Seja fiel ao gabarito. Responda só com JSON.";

const PROMPT_SEPARAR =
  "Você organiza a transcrição da resolução manuscrita de um aluno por item da questão. Copie as linhas " +
  "exatamente como estão, sem corrigir nada. Responda só com JSON.";

const corpoValidoRubrica = (texto = "Questão 1: 2x = 4\nx = 2") => ({
  messages: [
    { role: "system", content: PROMPT_RUBRICA },
    { role: "user", content: texto },
  ],
});

const sse = (eventos: unknown[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      const t = eventos.map((e) => `event: x\ndata: ${JSON.stringify(e)}\n\n`).join("");
      // cortado no meio de uma linha, como chega pela rede
      const meio = Math.floor(t.length / 2);
      c.enqueue(new TextEncoder().encode(t.slice(0, meio)));
      c.enqueue(new TextEncoder().encode(t.slice(meio)));
      c.close();
    },
  });

describe("pré-correção de provas pelo Claude", () => {
  it("converte o pedido: system à parte, imagem em base64, pensamento só quando o pipeline pede", () => {
    const corpo = {
      max_tokens: 8000,
      temperature: 0.3,
      response_format: { type: "json_object" },
      reasoning: { enabled: true },
      messages: [
        { role: "system", content: "Você revisa provas." },
        { role: "user", content: [{ type: "image_url", image_url: { url: "data:image/png;base64,QUJD" } }, { type: "text", text: "Revise." }] },
      ],
    };
    const p = pedidoProvasClaude(corpo, "claude-haiku-5-5");
    expect(p).toEqual({
      model: "claude-haiku-5-5",
      system: "Você revisa provas.",
      messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/png", data: "QUJD" } }, { type: "text", text: "Revise." }] }],
      stream: true,
      max_tokens: 24_000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium" },
    });
    const curto = pedidoProvasClaude({ max_tokens: 400, reasoning: { enabled: false }, messages: [{ role: "user", content: "oi" }] }, "claude-haiku-5-5");
    expect(curto).toMatchObject({ max_tokens: 400, thinking: { type: "disabled" }, output_config: { effort: "low" } });
    expect(curto).not.toHaveProperty("system");
    expect(pedidoProvasClaude({ messages: [] }, "claude-sonnet-5-5").thinking).toEqual({ type: "between_tools" });
  });

  it("devolve o streaming no formato que a ponte lê: texto, raciocínio, fim e uso", async () => {
    const saida = traduzirStreamingClaude(
      sse([
        { type: "message_start", message: { usage: { input_tokens: 10, cache_read_input_tokens: 5 } } },
        { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking: "penso" } },
        { type: "content_block_delta", index: 1, delta: { type: "text_delta", text: '{"status":' } },
        { type: "content_block_delta", index: 1, delta: { type: "text_delta", text: '"sem_erros"}' } },
        { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 7 } },
        { type: "message_stop" },
      ]),
    );
    const texto = await new Response(saida).text();
    const eventos = texto.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim());
    expect(eventos.at(-1)).toBe("[DONE]");
    const objs = eventos.slice(0, -1).map((e) => JSON.parse(e));
    const conteudo = objs.map((o) => o.choices?.[0]?.delta?.content ?? "").join("");
    const raciocinio = objs.map((o) => o.choices?.[0]?.delta?.reasoning ?? "").join("");
    expect(conteudo).toBe('{"status":"sem_erros"}');
    expect(raciocinio).toBe("penso");
    expect(objs.at(-1)).toMatchObject({ choices: [{ finish_reason: "stop" }], usage: { prompt_tokens: 15, completion_tokens: 7 } });
  });

  it("um erro no meio do streaming chega à ponte sem vazar a mensagem do provedor", async () => {
    const texto = await new Response(
      traduzirStreamingClaude(sse([{ type: "error", error: { type: "overloaded_error", message: "Overloaded secret detail" } }])),
    ).text();
    expect(texto).toContain('"error":{"message":');
    expect(texto).not.toContain("Overloaded");
    expect(texto).not.toContain("secret detail");
  });

  it("Claude primeiro; se falhar antes de responder, a OpenRouter de reserva", async () => {
    const buscar = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(sse([{ type: "message_stop" }]), { status: 200 }))
      .mockResolvedValueOnce(new Response('{"type":"error"}', { status: 529 }))
      .mockResolvedValueOnce(new Response("data: {}\n\n", { status: 200 }));
    const pedido = () => new Request("https://x/v1/provas/modelo", { method: "POST", headers: { "x-senha": "certa" }, body: JSON.stringify(corpoValidoRubrica()) });
    const env = { ANTHROPIC_API_KEY: "a", OPENROUTER_KEY: "k", SENHA_PROVAS: "certa", IA_IMAGENS: "ligado", verificarSessao: sessaoProf };

    const primeiro = await modeloProvas(pedido(), env);
    expect(await primeiro.text()).toBe("data: [DONE]\n\n");
    expect(String(buscar.mock.calls[0]?.[0])).toBe("https://api.anthropic.com/v1/messages");
    const corpoClaude = JSON.parse(String(buscar.mock.calls[0]?.[1]?.body));
    expect(corpoClaude.model).toBe("claude-haiku-5-5");
    expect(corpoClaude.system).toBe(PROMPT_RUBRICA);
    expect(corpoClaude.max_tokens).toBe(28_000); // 12_000 da etapa + 16_000 de folga de pensamento

    const reserva = await modeloProvas(pedido(), env);
    expect(await reserva.text()).toBe("data: {}\n\n");
    expect(String(buscar.mock.calls[2]?.[0])).toContain("openrouter.ai");
    const corpoOR = JSON.parse(String(buscar.mock.calls[2]?.[1]?.body));
    expect(corpoOR.max_tokens).toBe(12_000);
    expect(corpoOR.messages[0]).toEqual({ role: "system", content: PROMPT_RUBRICA });
    buscar.mockRestore();
  });

  it("só com a chave do Claude: liga a rota, e falha vira 502", async () => {
    const buscar = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("{}", { status: 500 }));
    const pedido = new Request("https://x/v1/provas/modelo", { method: "POST", headers: { "x-senha": "certa" }, body: JSON.stringify(corpoValidoRubrica()) });
    expect((await modeloProvas(pedido, { ANTHROPIC_API_KEY: "a", SENHA_PROVAS: "certa", IA_IMAGENS: "ligado", verificarSessao: sessaoProf })).status).toBe(502);
    buscar.mockRestore();
  });
});

describe("rota de modelo da pré-correção de provas", () => {
  it("valida messages pela lista branca SHA-256 do protótipo e escolhe max_tokens e pensar por etapa", async () => {
    const okRubrica = await validarPedidoProva(corpoValidoRubrica());
    expect(okRubrica).not.toBeNull();
    expect(okRubrica?.etapa).toEqual({
      origem: "review_exam.py:RUBRIC_SYSTEM",
      maxTokens: 12_000,
      pensar: true,
    });

    const okSeparar = await validarPedidoProva({
      messages: [
        { role: "system", content: PROMPT_SEPARAR },
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: {
                url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
              },
            },
            { type: "text", text: "Transcrição do aluno" },
          ],
        },
      ],
    });
    expect(okSeparar?.etapa).toEqual({
      origem: "review_exam.py:SPLIT_SYSTEM",
      maxTokens: 8_000,
      pensar: false,
    });

    // Um caractere diferente no prompt de sistema é recusado.
    expect(await validarPedidoProva({
      messages: [
        { role: "system", content: PROMPT_RUBRICA.slice(0, -1) + "!" },
        { role: "user", content: "Questão 1" },
      ],
    })).toBeNull();

    // Mensagem system no meio é recusada.
    expect(await validarPedidoProva({
      messages: [
        { role: "system", content: PROMPT_RUBRICA },
        { role: "user", content: "oi" },
        { role: "system", content: PROMPT_RUBRICA },
      ],
    })).toBeNull();

    // tools e outros campos do cliente são recusados.
    expect(await validarPedidoProva({ ...corpoValidoRubrica(), tools: [] })).toBeNull();
    expect(await validarPedidoProva({ ...corpoValidoRubrica(), model: "claude-opus-5-5" })).toBeNull();
    expect(await validarPedidoProva({ ...corpoValidoRubrica(), max_tokens: 99_999 })).toBeNull();
    expect(await validarPedidoProva({ ...corpoValidoRubrica(), reasoning: { enabled: true } })).toBeNull();
    expect(await validarPedidoProva({ ...corpoValidoRubrica(), provider: { data_collection: "allow" } })).toBeNull();
  });

  it("força o modelo pago, o provedor que não guarda dados, usage no stream e o streaming; limita os tokens", () => {
    const p = pedidoProvas(
      { model: "qualquer:free", provider: { order: ["x"] }, chat_template_kwargs: { enable_thinking: true }, max_tokens: 99_999, messages: [], reasoning: { enabled: true } },
      "qwen/qwen3.6-35b-a3b",
    );
    expect(p).toEqual({
      model: "qwen/qwen3.6-35b-a3b",
      provider: { data_collection: "deny" },
      stream: true,
      usage: { include: true },
      max_tokens: 16_000,
      messages: [],
      reasoning: { enabled: true },
    });
  });

  it("sem configuração fica desligada; senha errada é recusada antes de chamar o modelo", async () => {
    const buscar = vi.spyOn(globalThis, "fetch");
    const pedido = () => new Request("https://x/v1/provas/modelo", { method: "POST", headers: { "x-senha": "errada" }, body: JSON.stringify(corpoValidoRubrica()) });
    expect((await modeloProvas(pedido(), { verificarSessao: sessaoProf })).status).toBe(503);
    expect((await modeloProvas(pedido(), { OPENROUTER_KEY: "k", SENHA_PROVAS: "certa", IA_IMAGENS: "ligado", verificarSessao: sessaoProf })).status).toBe(401);
    // Sem IA_IMAGENS=ligado, as páginas de prova não saem do site, mesmo com chave e senha.
    expect((await modeloProvas(pedido(), { ANTHROPIC_API_KEY: "a", SENHA_PROVAS: "certa", verificarSessao: sessaoProf })).status).toBe(503);
    expect(buscar).not.toHaveBeenCalled();
    buscar.mockRestore();
  });

  it("repassa o streaming, oculta erro do provedor, protege falha de rede (502) e usa mensagem neutra no 402", async () => {
    const buscar = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("data: {}\n\n", { status: 200 }))
      .mockResolvedValueOnce(new Response("{}", { status: 402 }))
      .mockRejectedValueOnce(new TypeError("network down"))
      .mockResolvedValueOnce(
        new Response('data: {"error":{"message":"Provider OpenRouter internal error"}}\n\ndata: [DONE]\n\n', { status: 200 }),
      );
    const pedido = () => new Request("https://x/v1/provas/modelo", { method: "POST", headers: { "x-senha": "certa" }, body: JSON.stringify(corpoValidoRubrica()) });
    const env = { OPENROUTER_KEY: "k", SENHA_PROVAS: "certa", IA_IMAGENS: "ligado", verificarSessao: sessaoProf };
    const ok = await modeloProvas(pedido(), env);
    expect(ok.headers.get("content-type")).toContain("text/event-stream");
    expect(await ok.text()).toBe("data: {}\n\n");

    const r402 = await modeloProvas(pedido(), env);
    expect(r402.status).toBe(402);
    expect(await r402.json()).toEqual({ title: "A correção de provas está indisponível agora.", status: 402 });

    const r502 = await modeloProvas(pedido(), env);
    expect(r502.status).toBe(502);

    const rErroStream = await modeloProvas(pedido(), env);
    const textoErro = await rErroStream.text();
    expect(textoErro).toContain('"error":{"message":');
    expect(textoErro).not.toContain("OpenRouter");
    expect(textoErro).not.toContain("internal error");

    const corpo = JSON.parse(String(buscar.mock.calls[0]?.[1]?.body));
    expect(corpo.provider).toEqual({ data_collection: "deny" });
    buscar.mockRestore();
  });
});
