import { afterEach, describe, expect, it, vi } from "vitest";
import {
  criarPreparador,
  executarNoTrabalhador,
  extrairMensagemErroTrabalhador,
  MENSAGEM_PROVAS_INDISPONIVEL,
  mensagemErroModelo,
  type CanalTrabalhador,
} from "./executarTrabalhador";
import { carregarPdfJs, limparCachePdfJs, PDFJS_VERSAO, URL_PDFJS } from "./paginas";
import { nomeDaFonte, textoVolumeIA } from "./ProvasPage";
import type { MensagemTrabalhador, PedidoRevisao } from "./tipos";

const pedidoFake: PedidoRevisao = {
  gabarito: [],
  aluno: [],
  modo: "hibrido",
  senha: "teste",
};

function criarCanalFake() {
  const canal: CanalTrabalhador = {
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    postMessage: vi.fn(),
    terminate: vi.fn(),
  };
  return canal;
}

describe("executarNoTrabalhador (item 15)", () => {
  it("encerra com erro e descarta o Worker quando onerror dispara (não trava em Corrigindo...)", async () => {
    const canal = criarCanalFake();
    const erros: string[] = [];
    const descartado = vi.fn();

    const promessa = executarNoTrabalhador(canal, pedidoFake, {
      aoLog: () => {},
      aoPrevia: () => {},
      aoPronto: () => {},
      aoErro: (t) => erros.push(t),
      aoFalhaFatal: descartado,
    });

    canal.onerror?.({ message: "Failed to load module script" } as ErrorEvent);
    await promessa;

    expect(erros).toHaveLength(1);
    expect(erros[0]).toMatch(/não foi possível|falhou|carregar/i);
    expect(descartado).toHaveBeenCalledTimes(1);
    expect(canal.terminate).toHaveBeenCalledTimes(1);
  });

  it("encerra com erro quando onmessageerror dispara", async () => {
    const canal = criarCanalFake();
    const erros: string[] = [];
    const descartado = vi.fn();

    const promessa = executarNoTrabalhador(canal, pedidoFake, {
      aoLog: () => {},
      aoPrevia: () => {},
      aoPronto: () => {},
      aoErro: (t) => erros.push(t),
      aoFalhaFatal: descartado,
    });

    canal.onmessageerror?.({} as MessageEvent);
    await promessa;

    expect(erros).toHaveLength(1);
    expect(descartado).toHaveBeenCalledTimes(1);
  });

  it("entrega log, prévia e resultado normal sem descartar o Worker", async () => {
    const canal = criarCanalFake();
    const logs: string[] = [];
    let pronto = false;
    const descartado = vi.fn();

    const promessa = executarNoTrabalhador(canal, pedidoFake, {
      aoLog: (t) => logs.push(t),
      aoPrevia: () => {},
      aoPronto: () => {
        pronto = true;
      },
      aoErro: () => {},
      aoFalhaFatal: descartado,
    });

    canal.onmessage?.({ data: { tipo: "log", texto: "Carregando..." } } as MessageEvent<MensagemTrabalhador>);
    canal.onmessage?.({
      data: {
        tipo: "pronto",
        resultado: { results: {}, specs: {}, stats: { calls: {}, prompt_tokens: 0, completion_tokens: 0, seconds: 0, wall: 1 } },
      },
    } as MessageEvent<MensagemTrabalhador>);
    await promessa;

    expect(logs).toEqual(["Carregando..."]);
    expect(pronto).toBe(true);
    expect(descartado).not.toHaveBeenCalled();
  });

  it("limpa a promessa em caso de erro de preparo para permitir nova tentativa", async () => {
    const iniciar = vi.fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("sem rede"))
      .mockResolvedValueOnce("pronto");
    const obter = criarPreparador(iniciar);

    await expect(obter()).rejects.toThrow("sem rede");
    await expect(obter()).resolves.toBe("pronto");
    expect(iniciar).toHaveBeenCalledTimes(2);
  });
});

describe("mensagemErroModelo e extrairMensagemErroTrabalhador", () => {
  it("traduz 404, 500, 502 e 503 sem servidor para mensagem clara de indisponibilidade", () => {
    for (const status of [0, 404, 500, 502, 503]) {
      expect(mensagemErroModelo(status, "")).toBe(MENSAGEM_PROVAS_INDISPONIVEL);
      expect(mensagemErroModelo(status, "<html>Bad Gateway</html>")).toBe(MENSAGEM_PROVAS_INDISPONIVEL);
      expect(mensagemErroModelo(status, JSON.stringify({ error: "proxy" }))).toBe(MENSAGEM_PROVAS_INDISPONIVEL);
    }
    expect(MENSAGEM_PROVAS_INDISPONIVEL).toBe("A correção de provas não está disponível neste endereço agora.");
  });

  it("preserva o título devolvido pelo servidor quando existe JSON com title", () => {
    expect(mensagemErroModelo(401, JSON.stringify({ title: "Senha errada." }))).toBe("Senha errada.");
    expect(mensagemErroModelo(503, JSON.stringify({ title: "A correção de provas ainda não foi ligada neste site." }))).toBe(
      "A correção de provas ainda não foi ligada neste site.",
    );
  });

  it("limpa prefixos do Pyodide/JsException ao mostrar o erro ao professor", () => {
    const trace = `Traceback (most recent call last):\n  File "ponte.py", line 231\npyodide.ffi.JsException: Error: ${MENSAGEM_PROVAS_INDISPONIVEL}`;
    expect(extrairMensagemErroTrabalhador(trace)).toBe(MENSAGEM_PROVAS_INDISPONIVEL);
  });
});

describe("carregarPdfJs (achado 9)", () => {
  afterEach(() => limparCachePdfJs());

  it("limpa a promessa em cache quando o import falha e permite nova tentativa", async () => {
    const modulo = { GlobalWorkerOptions: { workerSrc: "" }, getDocument: vi.fn() };
    const importar = vi
      .fn<() => Promise<typeof modulo>>()
      .mockRejectedValueOnce(new Error("sem rede"))
      .mockResolvedValueOnce(modulo);

    await expect(carregarPdfJs(importar)).rejects.toThrow("sem rede");
    await expect(carregarPdfJs(importar)).resolves.toBe(modulo);
    await expect(carregarPdfJs(importar)).resolves.toBe(modulo);
    expect(importar).toHaveBeenCalledTimes(2);
    expect(modulo.GlobalWorkerOptions.workerSrc).toBe(`${URL_PDFJS}pdf.worker.min.mjs`);
  });

  it("carrega pdf.js apenas do próprio site (/pdfjs/<versao>/), sem CDN externa", () => {
    expect(PDFJS_VERSAO).toMatch(/^\d+\.\d+\.\d+$/);
    expect(URL_PDFJS).toBe(`/pdfjs/${PDFJS_VERSAO}/`);
    expect(URL_PDFJS).not.toMatch(/https?:|cdn|jsdelivr|unpkg/i);
  });
});

describe("ProvasPage textos simples (achado 21)", () => {
  it("traduz r.source para português claro", () => {
    expect(nomeDaFonte("CAS")).toBe("verificador matemático");
    expect(nomeDaFonte("IA")).toBe("inteligência artificial");
    expect(nomeDaFonte("IA rápida")).toBe("inteligência artificial (leitura rápida)");
    expect(nomeDaFonte("estrutura")).toBe("estrutura da prova");
    expect(nomeDaFonte(null)).toBe("inteligência artificial");
  });

  it("descreve volume da IA sem o termo técnico tokens", () => {
    expect(textoVolumeIA(0)).toBe("sem texto gerado pela IA");
    expect(textoVolumeIA(400)).not.toMatch(/token/i);
    expect(textoVolumeIA(400)).toContain("300 palavras geradas");
  });
});
