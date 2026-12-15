import { afterEach, describe, expect, it, vi } from "vitest";
import { aulasParaIndicar, normalizarFotoQuestao } from "../src/ia/questao-foto.js";
import { estadoIA, fotoQuestaoPages, tutorPages } from "../src/ia/rotas-pages.js";
import type { SessaoIA } from "../src/ia/seguranca-pages.js";

const sessao = async (): Promise<SessaoIA> => ({ usuarioId: "aluno-1", papel: "aluno" });
const claude = (saida: unknown) =>
  new Response(
    JSON.stringify({
      id: "msg_t",
      type: "message",
      role: "assistant",
      model: "claude-haiku-5-5",
      content: [{ type: "text", text: typeof saida === "string" ? saida : JSON.stringify(saida) }],
      stop_reason: "end_turn",
      stop_sequence: null,
      usage: { input_tokens: 1500, output_tokens: 150 },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const foto = (ano?: string) =>
  new Request("https://brasilatlas.org/v1/aula/foto-questao", {
    method: "POST",
    headers: { "content-type": "image/jpeg", ...(ano ? { "x-atlas-ano": ano } : {}) },
    body: JPEG,
  });
const ENV = { ANTHROPIC_API_KEY: "sk-ant-falsa", IA_IMAGENS: "ligado", IA_FOTO_QUESTAO: "ligado", verificarSessao: sessao };

afterEach(() => vi.restoreAllMocks());

describe("foto de uma questão", () => {
  it("a lista de aulas tem as da BRHSIC com texto e as da OBECON", () => {
    const ids = aulasParaIndicar().map((a) => a.id);
    expect(ids).toContain("mat-2-02");
    expect(ids).toContain("eco-2-01");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("aula fora da lista vira null e pista com link some", () => {
    const ids = new Set(["mat-2-02"]);
    expect(normalizarFotoQuestao({ enunciado: "Quanto rende...", aula: "inventada-9", pista: "Que fórmula liga capital, taxa e tempo?" }, ids)).toMatchObject({
      aula: null,
      pista: "Que fórmula liga capital, taxa e tempo?",
    });
    expect(normalizarFotoQuestao({ enunciado: "x", aula: "mat-2-02", pista: "Veja em https://exemplo.com" }, ids)).toMatchObject({ pista: null, recusa: "link" });
  });

  it("do ensino médio: lê, indica a aula e dá a pista", async () => {
    const buscar = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      claude({ enunciado: "R$ 2.000 a 10% ao ano por 2 anos, juros compostos. Qual o montante?", aula: "mat-2-02", pista: "A questão é de juros compostos. O segundo ano rende sobre qual valor?" }),
    );
    const r = await fotoQuestaoPages(foto("2em"), ENV);
    expect(await r.json()).toEqual({
      enunciado: "R$ 2.000 a 10% ao ano por 2 anos, juros compostos. Qual o montante?",
      aula: "mat-2-02",
      pista: "A questão é de juros compostos. O segundo ano rende sobre qual valor?",
    });
    const corpo = JSON.parse(String(buscar.mock.calls[0]![1]!.body)) as { messages: { content: { type: string }[] }[] };
    expect(corpo.messages[0]!.content.some((c) => c.type === "image")).toBe(true);
  });

  it("do 6º ao 9º ano, sem ano ou com imagens desligadas: não chama a IA", async () => {
    const buscar = vi.spyOn(globalThis, "fetch");
    expect((await fotoQuestaoPages(foto("8ef"), ENV)).status).toBe(403);
    expect((await fotoQuestaoPages(foto(), ENV)).status).toBe(403);
    expect((await fotoQuestaoPages(foto("2em"), { ...ENV, IA_IMAGENS: "desligado" })).status).toBe(503);
    expect((await fotoQuestaoPages(foto("2em"), { ...ENV, IA_FOTO_QUESTAO: undefined })).status).toBe(503);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("o site só mostra o botão com as duas chaves ligadas", async () => {
    const estado = async (env: typeof ENV | object) => ((await estadoIA(env).json()) as { fotoQuestao: boolean }).fotoQuestao;
    expect(await estado(ENV)).toBe(true);
    expect(await estado({ ...ENV, IA_FOTO_QUESTAO: undefined })).toBe(false);
    expect(await estado({ ...ENV, IA_IMAGENS: undefined })).toBe(false);
  });

  it("arquivo que não é JPEG nem PNG é recusado", async () => {
    const r = await fotoQuestaoPages(
      new Request("https://brasilatlas.org/v1/aula/foto-questao", { method: "POST", headers: { "x-atlas-ano": "3em" }, body: new Uint8Array([1, 2, 3]) }),
      ENV,
    );
    expect(r.status).toBe(400);
  });
});

describe("pergunta sobre um trecho selecionado da aula", () => {
  const resumo = { perfil: { ano: "2em" }, diagnostico: [], erros: [], resolvidos: 0, temas: [], diasAtivos7: 0, checkin: null, candidatos: [] };
  it("o trecho vai junto da pergunta e não usa a resposta guardada", async () => {
    const buscar = vi.spyOn(globalThis, "fetch").mockImplementation(async () => claude("Pense assim: a taxa incide sobre o valor que já cresceu. O que muda no segundo ano?"));
    const r = await tutorPages(
      new Request("https://brasilatlas.org/v1/caderno/tutor", {
        method: "POST",
        body: JSON.stringify({ tipo: "pergunta", resumo, pergunta: "Explique de outro jeito", conversa: [], aula: "mat-2-02", trecho: "Nos juros compostos, os juros entram no capital." }),
      }),
      ENV,
    );
    expect(r.status).toBe(200);
    const enviado = String(buscar.mock.calls.at(-1)![1]!.body);
    expect(enviado).toContain("Trecho da aula que eu selecionei");
    expect(enviado).toContain("os juros entram no capital");
  });

  it("trecho longo demais é recusado", async () => {
    const r = await tutorPages(
      new Request("https://brasilatlas.org/v1/caderno/tutor", {
        method: "POST",
        body: JSON.stringify({ tipo: "pergunta", resumo, pergunta: "O que é isso?", conversa: [], trecho: "a".repeat(1201) }),
      }),
      ENV,
    );
    expect(r.status).toBe(400);
  });
});
