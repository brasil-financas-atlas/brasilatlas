import { beforeEach, describe, expect, it, vi } from "vitest";
import { corrigirDiagnostico, limparPerfil } from "../../../api/src/perguntas-iniciais";
import { resumoQualitativo } from "./PerguntasPage";
import {
  guardarRespostasLocais,
  jaViuBoasVindas,
  lerRespostasLocais,
  marcarBoasVindas,
  sugerirProblemas,
} from "./perguntas";

function criarStorage(): Storage {
  const mapa = new Map<string, string>();
  return {
    get length() {
      return mapa.size;
    },
    clear: () => mapa.clear(),
    getItem: (k: string) => mapa.get(k) ?? null,
    key: (i: number) => [...mapa.keys()][i] ?? null,
    removeItem: (k: string) => {
      mapa.delete(k);
    },
    setItem: (k: string, v: string) => {
      mapa.set(k, v);
    },
  };
}

describe("perguntas iniciais", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", criarStorage());
  });

  it("limpa o perfil e descarta texto livre ou campos desconhecidos", () => {
    expect(limparPerfil({ ano: "8ef", matematica: "gosto", nome: "Lia", interesse: "invalido" })).toEqual({
      ano: "8ef",
      matematica: "gosto",
    });
  });

  it("corrige o diagnóstico aceitando formato brasileiro e pulos", () => {
    const r = corrigirDiagnostico([
      { id: "d1", resposta: "R$ 12,00" },
      { id: "d2", resposta: "180" },
      { id: "d3", resposta: "30,00" },
      { id: "d4", resposta: "1.210" },
      { id: "d5", resposta: "cinco" },
    ]);
    expect(r.every((q) => q.confere)).toBe(true);

    const parcial = corrigirDiagnostico([
      { id: "d1", resposta: "12" },
      { id: "d3", resposta: "15" },
      { id: "d5", resposta: "tres" },
    ]);
    expect(parcial.map((q) => q.confere)).toEqual([true, false, false, false, false]);
  });

  it("sugere problemas ligados ao que o aluno errou e ao interesse", () => {
    const resultado = corrigirDiagnostico([
      { id: "d1", resposta: "12" },
      { id: "d2", resposta: "180" },
      { id: "d3", resposta: "30" },
      { id: "d4", resposta: "1200" },
      { id: "d5", resposta: "cinco" },
    ]);
    const sugeridos = sugerirProblemas(resultado, { interesse: "cartao" });
    expect(sugeridos).toHaveLength(4);
    expect(sugeridos[0]?.id).toBe("juros-compostos-1");
    expect(sugeridos.some((p) => p.id === "parcelado-no-cartao")).toBe(true);
  });

  it("marca boas-vindas e guarda respostas no aparelho", () => {
    expect(jaViuBoasVindas()).toBe(false);
    marcarBoasVindas();
    expect(jaViuBoasVindas()).toBe(true);

    const salvo = guardarRespostasLocais({ ano: "9ef" }, [{ id: "d1", resposta: "12" }]);
    expect(salvo.acertos).toBe(1);
    expect(salvo.enviada).toBe(false);
    expect(lerRespostasLocais()?.acertos).toBe(1);
  });

  it("resumoQualitativo não mostra placar numérico de acertos (CNE/CP 1/2026)", () => {
    const casos = [
      [{ confere: true }, { confere: true }, { confere: true }],
      [{ confere: true }, { confere: false }, { confere: false }],
      [{ confere: false }, { confere: false }],
    ];
    for (const c of casos) {
      const r = resumoQualitativo(c);
      expect(r.titulo).not.toMatch(/\d/);
      expect(r.titulo).not.toMatch(/acertou/i);
      expect(r.texto).not.toMatch(/\d/);
    }
  });
});
