import { describe, expect, it } from "vitest";
import { aulaPorId } from "./trilhas";
import { DEPOIS_DO_VIDEO } from "./depoisDoVideo";
import { falaPerto, minutos } from "./VideoAula";

describe("depois do vídeo", () => {
  it("só aulas com vídeo, três perguntas com uma certa cada e uma aberta com resposta", () => {
    for (const [id, c] of Object.entries(DEPOIS_DO_VIDEO)) {
      expect(aulaPorId(id)?.aula.video, id).toBeTruthy();
      expect(c.rapidas).toHaveLength(3);
      for (const p of c.rapidas) {
        expect(p.opcoes.filter((o) => o.certa), p.pergunta).toHaveLength(1);
        for (const o of p.opcoes) expect(o.porQue.length).toBeGreaterThan(10);
      }
      expect(c.aberta.respostaPossivel.length).toBeGreaterThan(40);
    }
  });

  it("as contas citadas batem", () => {
    expect(1.1 * 10).toBeCloseTo(11);
    expect(10 * 0.825).toBeCloseTo(8.25);
    expect(3 ** 4).toBe(81);
    expect(1000 * 1.1 ** 2).toBeCloseTo(1210);
    expect(11e12).toBe(1.1e13);
    expect(6.2e-4).toBeCloseTo(0.00062);
    expect(10000 * 1.099 ** 10).toBeCloseTo(25700, -2);
    expect(10000 * 1.08 ** 10).toBeCloseTo(21590, -1);
  });

  it("minuto do vídeo e o que foi dito perto dele", () => {
    expect(minutos(192.4)).toBe("3:12");
    expect(minutos(5)).toBe("0:05");
    const legenda = [
      { s: 100, t: "antes" },
      { s: 170, t: "o CDI é a taxa" },
      { s: 190, t: "entre bancos" },
      { s: 260, t: "depois" },
    ];
    expect(falaPerto(legenda, 192)).toBe("o CDI é a taxa entre bancos");
  });
});
