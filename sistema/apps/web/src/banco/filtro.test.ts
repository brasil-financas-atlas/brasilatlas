import { describe, expect, it } from "vitest";
import { motivoSemTurmaParaAtividade } from "./BancoPage";
import { familiaDe, FILTRO_VAZIO, filtrar, temas } from "./filtro";
import { PROBLEMAS } from "../problemas";

describe("filtro do banco de problemas", () => {
  it("sem filtro devolve todos", () => {
    expect(filtrar(FILTRO_VAZIO)).toHaveLength(PROBLEMAS.length);
  });
  it("separa básicos e desafios sem sobrar nem faltar", () => {
    const b = filtrar({ ...FILTRO_VAZIO, nivel: "basico" }).length;
    const d = filtrar({ ...FILTRO_VAZIO, nivel: "desafio" }).length;
    expect(b + d).toBe(PROBLEMAS.length);
    expect(d).toBeGreaterThan(0);
  });
  it("busca ignora acento e maiúscula", () => {
    const r = filtrar({ ...FILTRO_VAZIO, busca: "INFLACAO" });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((p) => /infla/i.test(p.tema + p.enunciado))).toBe(true);
  });
  it("busca acha pelo nome do conceito", () => {
    expect(filtrar({ ...FILTRO_VAZIO, busca: "tabela price" }).map((p) => p.id)).toContain("parcela-price");
  });
  it("tema filtra e a contagem bate", () => {
    for (const { tema, quantos } of temas()) expect(filtrar({ ...FILTRO_VAZIO, tema })).toHaveLength(quantos);
  });
  it("o tema Juros acha todo problema cujo tema fala de juros", () => {
    const porTema = filtrar({ ...FILTRO_VAZIO, tema: "Juros" }).map((p) => p.id);
    const comJuros = PROBLEMAS.filter((p) => /juros/i.test(p.tema)).map((p) => p.id);
    expect(comJuros.length).toBeGreaterThan(2);
    for (const id of comJuros) expect(porTema).toContain(id);
    expect(familiaDe({ tema: "Cartão de crédito" })).toBe("Crédito e parcelas");
  });
  it("distingue direção sem turmas que leciona de escola sem turmas cadastradas", () => {
    expect(motivoSemTurmaParaAtividade([])).toBe("sem_turmas");
    expect(motivoSemTurmaParaAtividade([{ leciona: false }, { leciona: false }])).toBe("so_professor");
    expect(motivoSemTurmaParaAtividade([{ leciona: false }, { leciona: true }])).toBeNull();
  });
});
