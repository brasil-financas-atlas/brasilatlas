import { describe, expect, it, vi } from "vitest";
import { modeloProvas, pedidoProvas } from "../src/ia/provas-pages.js";

describe("rota de modelo da pré-correção de provas", () => {
  it("força o modelo pago, o provedor que não guarda dados e o streaming; limita os tokens", () => {
    const p = pedidoProvas(
      { model: "qualquer:free", provider: { order: ["x"] }, chat_template_kwargs: { enable_thinking: true }, max_tokens: 99_999, messages: [], reasoning: { enabled: true } },
      "qwen/qwen3.6-35b-a3b",
    );
    expect(p).toEqual({ model: "qwen/qwen3.6-35b-a3b", provider: { data_collection: "deny" }, stream: true, max_tokens: 16_000, messages: [], reasoning: { enabled: true } });
  });

  it("sem configuração fica desligada; senha errada é recusada antes de chamar o modelo", async () => {
    const buscar = vi.spyOn(globalThis, "fetch");
    const pedido = () => new Request("https://x/v1/provas/modelo", { method: "POST", headers: { "x-senha": "errada" }, body: '{"messages":[]}' });
    expect((await modeloProvas(pedido(), {})).status).toBe(503);
    expect((await modeloProvas(pedido(), { OPENROUTER_KEY: "k", SENHA_PROVAS: "certa" })).status).toBe(401);
    expect(buscar).not.toHaveBeenCalled();
    buscar.mockRestore();
  });

  it("repassa o streaming e traduz falta de crédito", async () => {
    const buscar = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("data: {}\n\n", { status: 200 })).mockResolvedValueOnce(new Response("{}", { status: 402 }));
    const pedido = () => new Request("https://x/v1/provas/modelo", { method: "POST", headers: { "x-senha": "certa" }, body: '{"messages":[{"role":"user","content":"oi"}]}' });
    const env = { OPENROUTER_KEY: "k", SENHA_PROVAS: "certa" };
    const ok = await modeloProvas(pedido(), env);
    expect(ok.headers.get("content-type")).toContain("text/event-stream");
    expect(await ok.text()).toBe("data: {}\n\n");
    expect((await modeloProvas(pedido(), env)).status).toBe(402);
    const corpo = JSON.parse(String(buscar.mock.calls[0]?.[1]?.body));
    expect(corpo.provider).toEqual({ data_collection: "deny" });
    buscar.mockRestore();
  });
});
