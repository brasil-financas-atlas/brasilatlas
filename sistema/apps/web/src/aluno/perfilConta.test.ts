import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const conta = vi.hoisted(() => ({ logado: true, email: "aluna@exemplo.com" as string | null }));
vi.mock("../conta/sessao", () => ({
  estaLogado: () => conta.logado,
  contaAtual: async () => (conta.email ? { email: conta.email } : null),
  comConta: async (init: RequestInit = {}) => ({ ...init, headers: { ...(init.headers as object), authorization: "Bearer t" } }),
}));

import { apagarPerfil, CHAVE_NA_CONTA, sincronizarPerfil } from "./perfilConta";
import { guardarAno, guardarRespostasLocais, lerRespostasLocais } from "./perguntas";

let mapa: Map<string, string>;
beforeEach(() => {
  mapa = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => mapa.get(k) ?? null,
    setItem: (k: string, v: string) => void mapa.set(k, v),
    removeItem: (k: string) => void mapa.delete(k),
  });
  conta.logado = true;
  conta.email = "aluna@exemplo.com";
});
afterEach(() => vi.unstubAllGlobals());

const responder = (dados: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(dados), { status }));

describe("perfil na conta", () => {
  it("quem já estava logado com respostas no aparelho: sobe uma vez e depois fica em dia", async () => {
    guardarRespostasLocais({ ano: "2em", objetivo: "competicao" }, []);
    const buscar = responder({ ok: true });
    expect(await sincronizarPerfil(buscar)).toBe("enviado");
    const [endereco, init] = buscar.mock.calls[0] as unknown as [string, RequestInit];
    expect(endereco).toBe("/v1/aluno/perfil");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body)).perfil).toMatchObject({ ano: "2em" });
    expect(mapa.get(CHAVE_NA_CONTA)).toBe("aluna@exemplo.com");

    expect(await sincronizarPerfil(buscar)).toBe("em_dia");
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it("responder de novo ou entrar em outra conta reenvia", async () => {
    guardarRespostasLocais({ ano: "2em", objetivo: "competicao" }, []);
    const buscar = responder({ ok: true });
    await sincronizarPerfil(buscar);
    guardarRespostasLocais({ ano: "3em", objetivo: "competicao" }, []);
    expect(await sincronizarPerfil(buscar)).toBe("enviado");
    conta.email = "outra@exemplo.com";
    expect(await sincronizarPerfil(buscar)).toBe("enviado");
    expect(buscar).toHaveBeenCalledTimes(3);
  });

  it("aparelho novo: traz da conta", async () => {
    const buscar = responder({ entrada: { versao: 5, perfil: { ano: "1em", objetivo: "competicao" }, diagnostico: [] } });
    expect(await sincronizarPerfil(buscar)).toBe("trazido");
    expect(lerRespostasLocais()?.entrada.perfil).toMatchObject({ ano: "1em" });
    expect(mapa.get(CHAVE_NA_CONTA)).toBe("aluna@exemplo.com");
  });

  it("só o ano no aparelho não apaga o diagnóstico da conta: junta os dois e reenvia", async () => {
    guardarAno("3em");
    const naConta = { versao: 5, perfil: { ano: "2em", objetivo: "competicao" }, diagnostico: [{ id: "d1", resposta: "12" }] };
    const buscar = responder({ entrada: naConta });
    expect(await sincronizarPerfil(buscar)).toBe("trazido");
    const chamadas = buscar.mock.calls as unknown as [string, RequestInit][];
    expect(chamadas.map(([, i]) => i.method)).toEqual(["GET", "PUT"]);
    const enviado = JSON.parse(String(chamadas[1]![1].body)) as typeof naConta;
    expect(enviado.perfil).toMatchObject({ ano: "3em", objetivo: "competicao" });
    expect(enviado.diagnostico.find((d) => d.id === "d1")?.resposta).toBe("12");
    expect(lerRespostasLocais()?.acertos).toBe(1);
    expect(await sincronizarPerfil(buscar)).toBe("em_dia");
  });

  it("só o ano no aparelho e nada na conta: sobe o ano", async () => {
    guardarAno("1em");
    const buscar = responder({ entrada: null });
    expect(await sincronizarPerfil(buscar)).toBe("enviado");
    expect(buscar).toHaveBeenCalledTimes(2);
  });

  it("sem login não chama a rede; falha deixa para a próxima", async () => {
    guardarRespostasLocais({ ano: "2em" }, []);
    conta.logado = false;
    const buscar = responder({ ok: true });
    expect(await sincronizarPerfil(buscar)).toBe("sem_conta");
    expect(buscar).not.toHaveBeenCalled();

    conta.logado = true;
    expect(await sincronizarPerfil(responder({ title: "x" }, 503))).toBe("falhou");
    expect(mapa.has(CHAVE_NA_CONTA)).toBe(false);
  });

  it("apagar tira da conta e do aparelho", async () => {
    guardarRespostasLocais({ ano: "2em" }, []);
    const buscar = responder({ ok: true });
    expect(await apagarPerfil(buscar)).toBe(true);
    expect((buscar.mock.calls[0] as unknown as [string, RequestInit])[1].method).toBe("DELETE");
    expect(lerRespostasLocais()).toBeNull();
  });
});
