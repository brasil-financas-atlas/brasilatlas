import { describe, expect, it } from "vitest";
import { IDS_MODULOS_IA } from "../../../api/src/ia/obecon-ia";
import type { ResultadoQuestao } from "../../../api/src/perguntas-iniciais";
import { completarDerivados, diagnosticoAplicavel, limparPerfil, querEconomia } from "../../../api/src/perguntas-iniciais";
import { sugestoesDaFrase } from "../aluno/objetivos";
import { gini } from "./diagramas/Lorenz";
import { NEUTRO, presetMercado, resolver } from "./diagramas/mercado-modelo";
import { rodadasSemGarantia } from "./diagramas/Limoes";
import { valor } from "./diagramas/Prospect";
import { taylor } from "./diagramas/Selic";
import { crescimentoReal, pibDespesa } from "./diagramas/Pib";
import { melhoresRespostas, JOGOS } from "./diagramas/Jogo";
import { aplicarEscolha, montarPorRegra, ordenar, PRE_REQUISITOS, trilhasDoPerfil } from "./minha";
import { partesDoTexto } from "./obecon/AulaRica";
import { aulaPorId, aulasAbertas, TRILHA_BRHSIC_COMPLETA, TRILHA_OBECON, TRILHAS, TODOS_MODULOS, trilhaDaAula } from "./trilhas";

const r = (habilidade: ResultadoQuestao["habilidade"], confere: boolean): ResultadoQuestao => ({ id: habilidade, habilidade, resposta: "x", confere });
const perto = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-9);

describe("modelo do mercado", () => {
  it("equilíbrio neutro em P = 5, Q = 5", () => {
    const x = resolver(NEUTRO);
    perto(x.qLivre, 5);
    perto(x.pLivre, 5);
    perto(x.pesoMorto, 0);
  });

  it("imposto: cunha igual ao imposto, arrecadação e peso morto do triângulo", () => {
    const x = resolver(presetMercado("imposto").estado); // t = 2, inclinações iguais
    perto(x.pComprador - x.pVendedor, 2);
    perto(x.q, 3.75);
    perto(x.arrecadacao, 7.5);
    perto(x.pesoMorto, 0.5 * 2 * (5 - 3.75));
    perto(x.pComprador - x.pLivre, 1); // inclinações iguais: meio a meio
  });

  it("preço máximo abaixo do equilíbrio gera falta; acima não muda nada", () => {
    const abaixo = resolver(presetMercado("preco_maximo").estado);
    expect(abaixo.falta).toBeGreaterThan(0);
    expect(abaixo.q).toBeLessThan(abaixo.qLivre);
    const acima = resolver({ ...NEUTRO, teto: 7 });
    perto(acima.falta, 0);
    perto(acima.q, 5);
  });

  it("externalidade: Pigou leva ao ótimo e zera o peso morto", () => {
    const sem = resolver(presetMercado("externalidade_negativa").estado);
    expect(sem.qLivre).toBeGreaterThan(sem.qOtima);
    expect(sem.pesoMorto).toBeGreaterThan(0);
    const com = resolver({ ...presetMercado("externalidade_negativa").estado, pigou: true });
    perto(com.q, com.qOtima);
    perto(com.pesoMorto, 0);
  });

  it("monopólio vende menos e mais caro, com peso morto", () => {
    const m = resolver(presetMercado("monopolio").estado);
    expect(m.q).toBeLessThan(m.qLivre);
    expect(m.pComprador).toBeGreaterThan(m.pLivre);
    expect(m.pesoMorto).toBeGreaterThan(0);
  });

  it("deslocamentos têm o sentido dos livros", () => {
    const d = resolver(presetMercado("demanda_aumenta").estado);
    expect(d.pLivre).toBeGreaterThan(5);
    expect(d.qLivre).toBeGreaterThan(5);
    const o = resolver(presetMercado("oferta_diminui").estado);
    expect(o.pLivre).toBeGreaterThan(5);
    expect(o.qLivre).toBeLessThan(5);
  });
});

describe("outros desenhos", () => {
  it("Gini: igualdade dá zero; Brasil mais desigual que país nórdico; dobrar tudo não muda", () => {
    perto(gini([20, 20, 20, 20, 20]), 0);
    expect(gini([3.3, 7.7, 12.4, 19.3, 57.3])).toBeGreaterThan(gini([9.4, 14.2, 17.8, 22, 36.6]));
    perto(gini([3.3, 7.7, 12.4, 19.3, 57.3]), gini([6.6, 15.4, 24.8, 38.6, 114.6]));
  });

  it("limões: os bons saem e sobra só limão a R$ 12 mil", () => {
    const rodadas = rodadasSemGarantia();
    expect(rodadas[0]!.preco).toBe(21);
    expect(rodadas.at(-1)).toMatchObject({ bons: 0, preco: 12 });
  });

  it("teoria da perspectiva: perder dói mais que ganhar", () => {
    expect(-valor(-100)).toBeGreaterThan(2 * valor(100));
    expect(valor(0)).toBe(0);
  });

  it("Taylor, PIB e crescimento real batem com os exemplos das aulas", () => {
    perto(taylor(6, 3, 1, 5), 13);
    perto(taylor(6, 3, 2, 4), 12.5);
    expect(pibDespesa({ c: 620, i: 180, g: 240, x: 130, m: 170 })).toBe(1000);
    perto(crescimentoReal(0.155, 0.1), 0.05);
  });

  it("jogos: o equilíbrio de Nash é o esperado", () => {
    const nash = (k: string) => {
      const m = melhoresRespostas(JOGOS[k]!);
      return ([0, 1] as const).flatMap((i) => ([0, 1] as const).filter((j) => m.nash(i, j)).map((j) => `${i}${j}`));
    };
    expect(nash("dilema_prisioneiros")).toEqual(["11"]);
    expect(nash("cartel")).toEqual(["11"]);
    expect(nash("coordenacao")).toEqual(["00", "11"]);
  });
});

describe("texto das aulas", () => {
  it("R$ é dinheiro; $...$ é fórmula; negrito e itálico", () => {
    expect(partesDoTexto("Custa R$ 8 e $Q = 80$ com **certeza** e *calma*")).toEqual([
      { tipo: "texto", v: "Custa R$ 8 e " },
      { tipo: "tex", v: "Q = 80" },
      { tipo: "texto", v: " com " },
      { tipo: "negrito", v: "certeza" },
      { tipo: "texto", v: " e " },
      { tipo: "italico", v: "calma" },
    ]);
    expect(partesDoTexto("de R$ 10 para R$ 15")).toEqual([{ tipo: "texto", v: "de R$ 10 para R$ 15" }]);
  });
});

describe("catálogo e trilhas", () => {
  it("a lista de módulos que a IA pode citar é a das duas trilhas", () => {
    const daTrilhas = [...new Set(TRILHAS.flatMap((t) => t.modulos))].sort();
    expect([...IDS_MODULOS_IA].sort()).toEqual(daTrilhas);
  });

  it("as 8 aulas OBECON prontas abrem e ficam na trilha OBECON", () => {
    const eco = aulasAbertas(TRILHA_OBECON).filter((a) => a.id.startsWith("eco-"));
    expect(eco.map((a) => a.id)).toEqual(["eco-2-01", "eco-2-02", "eco-3-01", "eco-4-01", "eco-4-02", "eco-5-01", "eco-6-01", "eco-7-01"]);
    expect(eco.every((a) => a.formato === "rica")).toBe(true);
    expect(trilhaDaAula("eco-2-01", null).id).toBe("obecon");
    expect(trilhaDaAula("mat-2-01", "obecon").id).toBe("obecon");
    expect(trilhaDaAula("mat-1-01", "obecon").id).toBe("brhsic");
  });

  it("ids de módulo e de aula são únicos no catálogo inteiro", () => {
    const mods = TODOS_MODULOS.map((m) => m.id);
    expect(new Set(mods).size).toBe(mods.length);
    const aulas = TODOS_MODULOS.flatMap((m) => m.aulas.map((a) => a.id));
    expect(new Set(aulas).size).toBe(aulas.length);
    expect(aulaPorId("eco-7-01")?.modulo.id).toBe("eco-7");
  });

  it("pré-requisitos só citam módulos que existem e não têm ciclo", () => {
    const ids = new Set(TODOS_MODULOS.map((m) => m.id));
    for (const [m, pre] of Object.entries(PRE_REQUISITOS)) {
      expect(ids.has(m)).toBe(true);
      for (const p of pre) expect(ids.has(p)).toBe(true);
    }
    const ordem = ordenar([...ids], []);
    for (const [m, pre] of Object.entries(PRE_REQUISITOS)) for (const p of pre) expect(ordem.indexOf(p)).toBeLessThan(ordem.indexOf(m));
  });
});

describe("questionário v5: para que você quer aprender", () => {
  it("cada foco preenche objetivo, competição e área sem apagar o que o aluno respondeu", () => {
    expect(completarDerivados({ proposito: "escola", foco_escola: "brhsic obecon enem" })).toMatchObject({
      objetivo: "competicao vestibular",
      alvo: "as_duas",
    });
    expect(completarDerivados({ proposito: "trabalho", foco_trabalho: "ib" })).toMatchObject({ objetivo: "mercado", area: "ib" });
    expect(completarDerivados({ proposito: "mundo", foco_mundo: "politica dinheiro" })).toMatchObject({ objetivo: "politica vida" });
    expect(completarDerivados({ foco_trabalho: "ib", area: "gestao" }).area).toBe("gestao");
    expect(limparPerfil({ proposito: "trabalho", foco_trabalho: "negocio" })).toMatchObject({ objetivo: "empreender" });
  });

  it("a frase opcional deixa as próximas opções marcadas", () => {
    expect(sugestoesDaFrase("foco_trabalho", "quero trabalhar em IB")).toEqual(["ib"]);
    expect(sugestoesDaFrase("foco_escola", "quero ir bem na OBECON e no ENEM")).toEqual(["obecon", "enem"]);
    expect(sugestoesDaFrase("foco_mundo", "entender a política e investir")).toEqual(["politica", "investir"]);
    expect(sugestoesDaFrase("foco_mundo", "")).toEqual([]);
  });
});

describe("questionário", () => {
  it("questões de economia só para OBECON, as duas ou não sei", () => {
    expect(querEconomia({ objetivo: "competicao", alvo: "obecon" })).toBe(true);
    expect(querEconomia({ objetivo: "competicao", alvo: "nao_sei" })).toBe(true);
    expect(querEconomia({ objetivo: "competicao", alvo: "brhsic" })).toBe(false);
    expect(querEconomia({ objetivo: "vida" })).toBe(false);
    expect(diagnosticoAplicavel({ objetivo: "competicao", alvo: "obecon" })).toHaveLength(8);
    expect(diagnosticoAplicavel({ objetivo: "vida" })).toHaveLength(5);
  });
});

describe("trilhas por objetivo", () => {
  it("as 3 aulas novas abrem nas trilhas dos objetivos", () => {
    expect(trilhaDaAula("car-1-01", "mercado").id).toBe("mercado");
    expect(trilhaDaAula("pol-1-01", "politica").id).toBe("politica");
    expect(trilhaDaAula("emp-1-01", "empreender").id).toBe("empreender");
    expect(aulaPorId("car-1-01")?.aula.formato).toBe("rica");
  });

  it("quem quer IB começa pela carreira; quem quer política e impostos, pela aula de propostas", () => {
    const ib = montarPorRegra({ ano: "2em", objetivo: "mercado", area: "ib" }, [], new Date("2026-12-11"));
    expect(ib.modulos[0]).toMatchObject({ id: "car-1", motivo: "enfase" });
    expect(ib.fala).toContain("o mercado financeiro");
    const pol = montarPorRegra({ objetivo: "politica investir", tema: "impostos" }, [], new Date("2026-12-11"));
    expect(pol.trilhas).toEqual(["politica", "investir"]);
    expect(pol.modulos[0]!.id).toBe("pol-1");
    expect(pol.fala).toContain("entender economia e política e investir o seu dinheiro");
  });
});

describe("minha trilha", () => {
  const agora = new Date("2026-12-11T12:00:00Z");

  it("competições pelo perfil", () => {
    expect(trilhasDoPerfil({ objetivo: "competicao", alvo: "obecon" })).toEqual(["obecon"]);
    expect(trilhasDoPerfil({ objetivo: "competicao", alvo: "as_duas" })).toEqual(["obecon", "brhsic"]);
    expect(trilhasDoPerfil({ objetivo: "vida" })).toEqual(["dinheiro"]);
    expect(trilhasDoPerfil({ objetivo: "mercado politica" })).toEqual(["mercado", "politica"]);
    expect(trilhasDoPerfil({})).toEqual(["base", "dinheiro"]);
  });

  it("quem errou oferta e demanda começa pelos mercados; quem acertou juros revisa", () => {
    const t = montarPorRegra(
      { ano: "1em", objetivo: "competicao", alvo: "obecon" },
      [r("porcentagem", true), r("desconto", true), r("comparar_precos", true), r("juros_simples", true), r("juros_compostos", true), r("oferta_demanda", false)],
      agora,
    );
    expect(t.modulos[0]).toEqual({ id: "eco-2", modo: "estudar", motivo: "diagnostico" });
    expect(t.modulos.find((m) => m.id === "mat-2")).toMatchObject({ modo: "revisar", motivo: "revisao" });
    expect(t.modulos.some((m) => m.id.startsWith("fin-2"))).toBe(false);
    expect(t.fala).toContain("OBECON");
    expect(t.fala).toContain("Mercados");
  });

  it("errar juros põe a base de matemática antes, sem furar pré-requisito", () => {
    const t = montarPorRegra({ objetivo: "competicao", alvo: "brhsic" }, [r("juros_compostos", false), r("porcentagem", true)], agora);
    const ids = t.modulos.map((m) => m.id);
    expect(ids.indexOf("mat-1")).toBeLessThan(ids.indexOf("mat-2"));
    expect(ids.slice(0, 2)).toEqual(["mat-1", "mat-2"]);
    expect(ids.indexOf("fin-1")).toBeGreaterThan(ids.indexOf("mat-2"));
  });

  it("a escolha da IA ajusta, mas não fura pré-requisito nem apaga tropeço do diagnóstico", () => {
    const perfil = { ano: "2em", objetivo: "competicao", alvo: "obecon" };
    const resultado = [r("politica_monetaria", false)];
    const t = aplicarEscolha(
      perfil,
      resultado,
      { trilhas: ["obecon"], comecarPor: "eco-3", enfase: ["eco-5", "modulo-inventado"], revisar: ["eco-7"], fala: "Começamos pelos jogos." },
      agora,
    );
    const ids = t.modulos.map((m) => m.id);
    expect(t.origem).toBe("ia");
    expect(ids.indexOf("eco-2")).toBeLessThan(ids.indexOf("eco-3")); // eco-3 exige eco-2
    expect(ids).not.toContain("modulo-inventado");
    expect(t.modulos.find((m) => m.id === "eco-7")).toMatchObject({ modo: "estudar", motivo: "diagnostico" });
    expect(t.fala).toBe("Começamos pelos jogos.");
  });

  it("questão pulada não vira tropeço; na OBECON o tropeço de economia vem antes do de matemática", () => {
    const pulou = (h: ResultadoQuestao["habilidade"]): ResultadoQuestao => ({ id: h, habilidade: h, resposta: "", confere: false });
    const t = montarPorRegra(
      { objetivo: "competicao", alvo: "obecon" },
      [pulou("juros_simples"), pulou("juros_compostos"), r("oferta_demanda", false)],
      agora,
    );
    expect(t.modulos[0]).toEqual({ id: "eco-2", modo: "estudar", motivo: "diagnostico" });
    expect(t.modulos.find((m) => m.id === "mat-2")?.motivo).toBe("competicao");
    const duas = montarPorRegra({ objetivo: "competicao", alvo: "as_duas" }, [r("juros_compostos", false), r("oferta_demanda", false)], agora);
    expect(duas.modulos.slice(0, 2).map((m) => m.id)).toEqual(["eco-2", "mat-1"]);
  });

  it("mesma entrada, mesma trilha", () => {
    const a = montarPorRegra({ objetivo: "curiosidade" }, [r("porcentagem", false)], agora);
    const b = montarPorRegra({ objetivo: "curiosidade" }, [r("porcentagem", false)], agora);
    expect(a).toEqual(b);
  });
});
