import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MODULOS } from "./catalogo.gerado";
import { AULAS_TUTOR } from "../../../api/src/ia/aulas.gerado";
import { AULA_PADRAO, AULA_POR_ERRO, AULA_POR_HABILIDADE, AULA_POR_INTERESSE, type ResumoJornada } from "../../../api/src/jornada";
import { aulaSugerida } from "../aluno/jornada";
import {
  aulaPorId,
  aulasAbertas,
  materiaDaRota,
  modulosDaMateria,
  modulosDaTrilha,
  temPagina,
  TRILHAS,
  TRILHA_BRHSIC_COMPLETA,
  vizinhas,
} from "./trilhas";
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
      // Cada parte é uma seção inteira ("Continuar a leitura" mostra uma por vez): nunca só um título.
      for (const parte of texto.blocos) {
        const corpo = parte.replace(/^\s*<h2\b[^>]*>[\s\S]*?<\/h2>/i, "").replace(/<[^>]+>/g, "").trim();
        expect(corpo.length, parte.slice(0, 80)).toBeGreaterThan(0);
      }
      // Marca de quadro do editor antigo não pode aparecer como texto.
      expect(html).not.toMatch(/(^|\n)\s*!!!/);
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

describe("abas de matéria, lateral e dúvida", () => {
  it("cada matéria só traz os próprios módulos e as duas juntas cobrem a trilha", () => {
    const mat = modulosDaMateria(TRILHA_BRHSIC_COMPLETA, "matematica");
    const fin = modulosDaMateria(TRILHA_BRHSIC_COMPLETA, "financas");
    expect(mat.every((m) => m.materia === "matematica")).toBe(true);
    expect(fin.every((m) => m.materia === "financas")).toBe(true);
    expect(mat.length + fin.length).toBe(TRILHA_BRHSIC_COMPLETA.modulos.length);
  });

  it("a rota só aceita as duas matérias", () => {
    expect(materiaDaRota("financas")).toBe("financas");
    expect(materiaDaRota("matematica")).toBe("matematica");
    expect(materiaDaRota(null)).toBe("matematica");
    expect(materiaDaRota("<script>")).toBe("matematica");
  });

  it("anterior e próxima não pulam de matemática para finanças", () => {
    for (const materia of ["matematica", "financas"] as const) {
      const lista = aulasAbertas(TRILHA_BRHSIC_COMPLETA, materia);
      for (const aula of lista) {
        const { anterior, proxima } = vizinhas(TRILHA_BRHSIC_COMPLETA, aula.id);
        for (const v of [anterior, proxima]) if (v) expect(aulaPorId(v.id)?.modulo.materia).toBe(materia);
      }
      expect(vizinhas(TRILHA_BRHSIC_COMPLETA, lista.at(-1)!.id).proxima).toBeUndefined();
    }
  });

});

describe("IAguará e as aulas", () => {
  const resumo = (mudar: Partial<ResumoJornada> = {}): ResumoJornada => ({
    perfil: { ano: "2em" },
    diagnostico: [],
    erros: [],
    resolvidos: 0,
    temas: [],
    diasAtivos7: 0,
    checkin: null,
    candidatos: [],
    ...mudar,
  });

  it("toda aula que o IAguará pode sugerir existe e está aberta", () => {
    const ids = [...Object.values(AULA_POR_ERRO), ...Object.values(AULA_POR_HABILIDADE), ...Object.values(AULA_POR_INTERESSE), AULA_PADRAO];
    for (const id of ids) {
      const achada = aulaPorId(id!);
      expect(achada, id).toBeDefined();
      expect(temPagina(achada!.aula), id).toBe(true);
    }
  });

  it("sugere pela ordem do foco: erro que se repete, diagnóstico, interesse", () => {
    expect(aulaSugerida(resumo({ erros: [{ tipo: "porcentagem", vezes: 3 }], diagnostico: [{ habilidade: "juros_compostos", confere: false }] }))?.aula.id).toBe("mat-1-03");
    expect(aulaSugerida(resumo({ erros: [{ tipo: "porcentagem", vezes: 1 }], diagnostico: [{ habilidade: "juros_compostos", confere: false }] }))?.aula.id).toBe("mat-2-02");
    expect(aulaSugerida(resumo({ perfil: { ano: "2em", interesse: "poupar" } }))?.aula.id).toBe("fin-1-04");
    expect(aulaSugerida(resumo())?.aula.id).toBe(AULA_PADRAO);
  });

  it("o tutor tem o texto de toda aula aberta, com o mesmo título e sem HTML", () => {
    for (const aula of aulasAbertas(TRILHA_BRHSIC_COMPLETA)) {
      const doTutor = AULAS_TUTOR[aula.id];
      expect(doTutor, aula.id).toBeDefined();
      expect(doTutor!.titulo).toBe(aula.titulo);
      expect(doTutor!.texto.length).toBeLessThanOrEqual(9000);
      if (aula.estado === "pronta") expect(doTutor!.texto.length, aula.id).toBeGreaterThan(1000);
      expect(doTutor!.texto, aula.id).not.toMatch(/<\/?[a-z]/i);
    }
  });
});
