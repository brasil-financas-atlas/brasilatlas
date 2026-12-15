import { describe, expect, it } from "vitest";
import { AULAS_OBECON } from "../src/obecon/aulas/index.js";
import type { AulaObecon, Bloco } from "../src/obecon/tipos.js";

/*
 * Régua das aulas no formato rico (OBECON e BRHSIC). Mede o que dá para medir: pausas no texto,
 * desenho, exercícios completos e frases de texto de IA. O resto (contas certas, exemplo bom) é
 * revisão humana, registrada no relatório de cada rodada.
 */

const CLICHES = [
  /vale ressaltar/i,
  /é importante (destacar|ressaltar|notar|lembrar)/i,
  /no cenário atual/i,
  /em suma/i,
  /não apenas .{1,40}, mas também/i,
  /mergulh(ar|e|ando)/i,
  /desvend(ar|e|ando)/i,
  /fascinante/i,
];
const SEM_DESENHO = new Set(["car-1-01"]);
const EMOJI = /\p{Extended_Pictographic}/u;

function textos(aula: AulaObecon): string[] {
  const t: string[] = [aula.chamada];
  const deBloco = (b: Bloco) => {
    if (b.tipo === "p") t.push(b.texto);
    if (b.tipo === "lista") t.push(...b.itens);
    if (b.tipo === "quadro") t.push(b.titulo, ...b.texto);
    if (b.tipo === "passos") t.push(b.titulo, ...b.passos.map((p) => p.texto));
    if (b.tipo === "pare") t.push(b.pergunta, ...b.opcoes.flatMap((o) => [o.texto, o.porQue]));
    if (b.tipo === "diagrama") t.push(b.titulo, b.legenda);
  };
  for (const s of aula.secoes) s.blocos.forEach(deBloco);
  for (const ex of aula.exercicios) t.push(...ex.enunciado, ...ex.resolucao, ...ex.alternativas.flatMap((a) => [a.texto, a.porQue]));
  return t;
}

describe.each(AULAS_OBECON.map((a) => [a.id, a] as const))("padrão da aula %s", (_id, aula) => {
  const blocos = aula.secoes.flatMap((s) => s.blocos);

  it("tem pausas para pensar e pelo menos um desenho", () => {
    expect(blocos.filter((b) => b.tipo === "pare").length).toBeGreaterThanOrEqual(2);
    // A aula de carreira não tem gráfico que ajude: fica sem desenho.
    if (!SEM_DESENHO.has(aula.id)) expect(blocos.some((b) => b.tipo === "diagrama")).toBe(true);
  });

  it("sem parede de texto: no máximo 3 parágrafos seguidos e parágrafo de até 650 caracteres", () => {
    for (const s of aula.secoes) {
      let seguidos = 0;
      for (const b of s.blocos) {
        seguidos = b.tipo === "p" ? seguidos + 1 : 0;
        expect(seguidos, `${s.titulo}: parágrafos demais seguidos`).toBeLessThanOrEqual(3);
        if (b.tipo === "p") expect(b.texto.length, b.texto.slice(0, 60)).toBeLessThanOrEqual(650);
      }
    }
  });

  it("um quadro de cuidado com o erro mais comum", () => {
    expect(blocos.some((b) => b.tipo === "quadro" && b.estilo === "cuidado")).toBe(true);
  });

  it("pelo menos 4 exercícios e resumo para a IA de até 900 caracteres", () => {
    expect(aula.exercicios.length).toBeGreaterThanOrEqual(4);
    expect(aula.resumoParaIA.length).toBeLessThanOrEqual(900);
  });

  it("sem emoji e sem frase feita de texto de IA", () => {
    for (const t of textos(aula)) {
      expect(EMOJI.test(t), t).toBe(false);
      for (const c of CLICHES) expect(t, String(c)).not.toMatch(c);
    }
  });
});
