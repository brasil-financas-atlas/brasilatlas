import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MODULOS } from "./catalogo.gerado";
import { aulaPorId, aulasAbertas, modulosDaTrilha, temPagina, TRILHAS, TRILHA_BRHSIC_COMPLETA, vizinhas } from "./trilhas";
import type { TextoAula } from "./tipos";

const PASTA_AULAS = fileURLToPath(new URL("../../public/aulas/", import.meta.url));
const arquivos = readdirSync(PASTA_AULAS).filter((f) => f.endsWith(".json"));
const todas = MODULOS.flatMap((m) => m.aulas);

describe("catálogo de aulas", () => {
  it("tem ids únicos", () => {
    const ids = todas.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(MODULOS.map((m) => m.id)).size).toBe(MODULOS.length);
  });

  it("toda aula pronta tem o texto publicado, e só elas", () => {
    const prontas = todas.filter((a) => a.estado === "pronta").map((a) => `${a.id}.json`);
    expect(arquivos.sort()).toEqual(prontas.sort());
  });

  it("aula só com vídeo tem mesmo um vídeo", () => {
    for (const a of todas.filter((x) => x.estado === "so-video")) {
      expect(a.video?.mp4 ?? a.video?.youtube, a.id).toBeTruthy();
    }
  });
});

describe("texto publicado", () => {
  for (const arquivo of arquivos) {
    it(`${arquivo} não traz nada executável nem estilo embutido`, () => {
      const texto = JSON.parse(readFileSync(PASTA_AULAS + arquivo, "utf8")) as TextoAula;
      expect(texto.blocos.length).toBeGreaterThan(0);
      const html = texto.blocos.join("\n");
      expect(html).not.toMatch(/<(script|style|iframe|object|embed|form)\b/i);
      expect(html).not.toMatch(/\son[a-z]+\s*=/i);
      expect(html).not.toMatch(/javascript:/i);
      // As fórmulas viram TeX para o KaTeX do site desenhar; não sobra HTML do KaTeX antigo.
      expect(html).not.toContain('class="katex');
      // A página da aula já tem o h1; o texto começa abaixo dele.
      expect(html).not.toMatch(/<h1\b/i);
    });
  }
});

describe("trilhas", () => {
  it("toda trilha aponta para módulos que existem", () => {
    for (const t of TRILHAS) {
      expect(modulosDaTrilha(t).map((m) => m.id)).toEqual(t.modulos);
    }
  });

  it("a trilha BRHSIC completa tem todos os módulos", () => {
    expect([...TRILHA_BRHSIC_COMPLETA.modulos].sort()).toEqual(MODULOS.map((m) => m.id).sort());
  });

  it("anterior e próxima só passam por aulas abertas", () => {
    const abertas = aulasAbertas(TRILHA_BRHSIC_COMPLETA);
    expect(abertas.every(temPagina)).toBe(true);
    const [primeira, segunda] = abertas;
    expect(primeira && segunda).toBeTruthy();
    expect(vizinhas(TRILHA_BRHSIC_COMPLETA, primeira!.id)).toEqual({ anterior: undefined, proxima: segunda });
    expect(aulaPorId("nao-existe")).toBeUndefined();
  });
});
