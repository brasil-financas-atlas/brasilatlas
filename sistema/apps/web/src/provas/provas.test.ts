import { describe, expect, it, vi } from "vitest";
import { criarPreparador, executarNoTrabalhador, type CanalTrabalhador } from "./executarTrabalhador";
import type { MensagemTrabalhador, PedidoRevisao } from "./tipos";

const pedidoFake: PedidoRevisao = {
  gabarito: [],
  aluno: [],
  pontuacao: false,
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
