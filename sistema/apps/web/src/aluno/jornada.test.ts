import { describe, expect, it } from "vitest";
import type { RespostasLocais } from "./perguntas";
import type { Registro } from "./historico";
import { montarResumo, resumoValido } from "./jornada";

const DIA = 86_400_000;
const agora = Date.UTC(2026, 11, 9, 12);

const local: RespostasLocais = {
  entrada: { versao: 2, perfil: { ano: "1em", objetivo: "competicao", tempo: "30" }, diagnostico: [] },
  resultado: [
    { id: "d1", habilidade: "porcentagem", resposta: "12", confere: true },
    { id: "d4", habilidade: "juros_compostos", resposta: "1200", confere: false },
  ],
  acertos: 1,
  total: 5,
  enviada: false,
};

const reg = (dias: number, r: Partial<Registro>): Registro => ({
  em: agora - dias * DIA,
  problemaId: null,
  tema: null,
  tipoErro: null,
  confere: false,
  ...r,
});

describe("resumo da jornada no aparelho", () => {
  it("conta erros dos últimos 30 dias, resolvidos e dias ativos, e passa no conferidor do servidor", () => {
    const historico = [
      reg(1, { tipoErro: "porcentagem" }),
      reg(2, { tipoErro: "porcentagem" }),
      reg(40, { tipoErro: "sinal" }),
      reg(1, { problemaId: "desconto-sucessivo", confere: true }),
      reg(3, { problemaId: "desconto-sucessivo", confere: true }),
    ];
    const r = montarResumo(historico, local, "ok", agora);
    expect(r.erros).toEqual([{ tipo: "porcentagem", vezes: 2 }]);
    expect(r.resolvidos).toBe(1);
    expect(r.diasAtivos7).toBe(3);
    expect(r.candidatos.some((c) => c.id === "desconto-sucessivo")).toBe(false);
    expect(r.candidatos.length).toBeGreaterThan(0);
    expect(r.candidatos.length).toBeLessThanOrEqual(6);
    expect(resumoValido(r)).toBe(true);
  });

  it("quem só informou o ano não aparece para o tutor como quem errou todas as contas", () => {
    const soAno: RespostasLocais = {
      ...local,
      entrada: { versao: 5, perfil: { ano: "2em" }, diagnostico: [] },
      resultado: local.resultado.map((r) => ({ ...r, resposta: "", confere: false })),
      acertos: 0,
    };
    const r = montarResumo([], soAno, null, agora);
    expect(r.perfil).toEqual({ ano: "2em" });
    expect(r.diagnostico).toEqual([]);
    expect(resumoValido(r)).toBe(true);
  });

  it("sem respostas nem histórico, ainda monta um resumo válido", () => {
    const r = montarResumo([], null, null, agora);
    expect(r.perfil).toEqual({});
    expect(resumoValido(r)).toBe(true);
  });
});
