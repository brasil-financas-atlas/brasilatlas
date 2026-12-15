import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { aulaPorId } from "./trilhas";
import { DEPOIS_DO_VIDEO } from "./depoisDoVideo";
import { falaPerto, minutos } from "./legenda";
import { COM_LEGENDA } from "./legendas.gerado";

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
    expect(1.06 * 1.04).toBeCloseTo(1.1024);
    expect(10000 * 1.099 ** 10).toBeCloseTo(25700, -2);
    expect(10000 * 1.08 ** 10).toBeCloseTo(21590, -1);
    // mat-1-02, mat-1-04, mat-1-07 e mat-2-04
    expect([(3 / 5) * 200, (240 * 5) / 8, (4 * 90) / 6, (8 * 450) / 100]).toEqual([120, 150, 60, 36]);
    expect([2 * 4 + 3, 3 * (8 - 2), 150 * 8 + 800, 600 + 150 * 4, 200 + 250 * 4]).toEqual([11, 18, 2000, 1200, 1200]);
    expect(1200 * 0.175).toBeCloseTo(210);
    expect(103 * 0.825).toBeCloseTo(84.975);
    expect(90 / 0.825).toBeCloseTo(109.09);
    expect(40 * 0.5 * 0.775).toBeCloseTo(15.5);
  });

  it("cada vídeo com perguntas tem legenda, e a legenda está em ordem", () => {
    for (const id of Object.keys(DEPOIS_DO_VIDEO)) {
      const arq = fileURLToPath(new URL(`../../public/legendas/${id}.json`, import.meta.url));
      const leg = JSON.parse(readFileSync(arq, "utf8")) as { s: number; t: string }[];
      expect(leg.length, id).toBeGreaterThan(100);
      for (let i = 1; i < leg.length; i++) expect(leg[i]!.s).toBeGreaterThanOrEqual(leg[i - 1]!.s);
    }
  });

  it("a lista de vídeos com transcrição é a da pasta, e cada um tem a legenda do player", () => {
    const pasta = fileURLToPath(new URL("../../public/legendas/", import.meta.url));
    const ids = readdirSync(pasta).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
    expect([...COM_LEGENDA].sort()).toEqual(ids.sort());
    for (const id of ids) expect(readFileSync(`${pasta}${id}.vtt`, "utf8").startsWith("WEBVTT\n"), id).toBe(true);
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
