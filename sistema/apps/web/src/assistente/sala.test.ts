import { describe, expect, it } from "vitest";
import type { PainelAtividade, SituacaoQuestao, TipoErroGuardado } from "../escola/api";
import { avisosCedo, gruposPorErro, planoDeAula } from "./sala";
import { dadosDoHistorico, dadosDoPainel, recadoFamilia } from "./familia";
import { relatorioPorHabilidade } from "../escola/habilidades";

type C = [SituacaoQuestao, TipoErroGuardado | null, number?];
const DIA = 24 * 60 * 60 * 1000;
const agora = new Date(2026, 11, 7, 10).getTime();

function painel(alunos: Record<string, C[]>, fechaEm: number | null = agora + 5 * DIA): PainelAtividade {
  const questoes = [
    { id: "q1", ordem: 1, tema: "Juros compostos", enunciado: "Quanto R$ 2.000 viram depois de 2 anos aplicados a juros compostos de 10% ao ano?" },
    { id: "q2", ordem: 2, tema: "Porcentagem", enunciado: "Desconto" },
    { id: "q3", ordem: 3, tema: "Equações", enunciado: "Equação" },
  ];
  const lista = Object.entries(alunos).map(([nome, cs], i) => ({
    pessoaId: `a${i}`,
    nome,
    questoes: cs.map(([situacao, tipoErro, dicas = 0], k) => ({ questaoId: questoes[k]!.id, situacao, tipoErro, dicas })),
  }));
  const conta = new Map<string, { questaoId: string; ordem: number; tipoErro: TipoErroGuardado; alunos: number }>();
  for (const a of lista)
    for (const q of a.questoes)
      if (q.tipoErro) {
        const k = `${q.questaoId}-${q.tipoErro}`;
        const ordem = questoes.find((x) => x.id === q.questaoId)!.ordem;
        conta.set(k, { questaoId: q.questaoId, ordem, tipoErro: q.tipoErro, alunos: (conta.get(k)?.alunos ?? 0) + 1 });
      }
  return {
    atividade: { id: "at", titulo: "Revisão", situacao: "publicada", fechaEm: fechaEm === null ? null : new Date(fechaEm).toISOString() },
    questoes,
    alunos: lista,
    errosComuns: [...conta.values()].map((c) => ({ ...c, nome: c.tipoErro })),
  };
}

const N: C = ["nao_comecou", null];
const OK: C = ["conferida", null];
const p = painel({
  Ana: [OK, OK, ["travou", "sinal", 1]],
  Bia: [["travou", "porcentagem", 2], ["travou", "porcentagem", 2], N],
  Caio: [OK, ["fazendo", null], N],
  Davi: [N, N, N],
  Eva: [OK, OK, OK],
  Fábio: [OK, ["travou", "sinal", 0], N],
});

describe("grupos pelo tipo de erro", () => {
  it("junta quem travou no mesmo erro e separa quem terminou, quem está fazendo e quem não começou", () => {
    const g = gruposPorErro(p);
    expect(g.map((x) => [x.chave, x.alunos])).toEqual([
      ["sinal", ["Ana", "Fábio"]],
      ["porcentagem", ["Bia"]],
      ["andamento", ["Caio"]],
      ["terminaram", ["Eva"]],
      ["nao_comecaram", ["Davi"]],
    ]);
  });
  it("sugere problemas do banco que treinam o erro e que não estão na atividade", () => {
    const sinal = gruposPorErro(p)[0]!;
    expect(sinal.problemas.length).toBeGreaterThan(0);
    for (const x of sinal.problemas) expect(x.tema).toMatch(/equa/i);
    const porcentagem = gruposPorErro(p)[1]!;
    expect(porcentagem.problemas.map((x) => x.id)).not.toContain("juros-compostos-1");
  });
});

describe("aviso cedo", () => {
  it("pede conversa agora para quem travou em duas questões e avisa com calma quem travou em uma", () => {
    const a = avisosCedo(p, agora);
    expect(a.find((x) => x.nome === "Bia")).toMatchObject({ nivel: "agora" });
    expect(a.find((x) => x.nome === "Bia")!.motivos.join(" ")).toMatch(/2 questões.*4 dicas/);
    expect(a.find((x) => x.nome === "Ana")).toMatchObject({ nivel: "atencao" });
    expect(a.find((x) => x.nome === "Eva")).toBeUndefined();
    expect(a[0]!.nivel).toBe("agora");
  });
  it("quem não começou vira urgente quando o prazo está perto", () => {
    expect(avisosCedo(p, agora).find((x) => x.nome === "Davi")!.nivel).toBe("atencao");
    const perto = painel({ Davi: [N, N, N] }, agora + DIA);
    expect(avisosCedo(perto, agora)[0]).toMatchObject({ nivel: "agora", motivos: ["não começou e o prazo termina em até 2 dias"] });
  });
});

describe("plano da próxima aula", () => {
  it("tem 50 minutos e foca no erro que mais apareceu", () => {
    const plano = planoDeAula(p);
    expect(plano.etapas.reduce((s, e) => s + e.minutos, 0)).toBe(50);
    expect(plano.foco).toMatch(/porcentagem|sinal/i);
    expect(plano.perguntaDeSaida.length).toBeGreaterThan(10);
  });
  it("sem erros, propõe avançar com um desafio", () => {
    const plano = planoDeAula(painel({ Eva: [OK, OK, OK] }));
    expect(plano.foco).toMatch(/avançar/);
    expect(plano.etapas.some((e) => e.problema?.nivel === "desafio")).toBe(true);
    expect(plano.etapas.reduce((s, e) => s + e.minutos, 0)).toBe(50);
  });
});

describe("recado para a família", () => {
  it("conta o que praticou, o que acertou e o que treina, com uma pergunta do dia a dia", () => {
    const bia = dadosDoPainel(p).find((d) => d.nome === "Bia")!;
    const r = recadoFamilia(bia);
    expect(r.titulo).toBe("Recado sobre Bia");
    expect(r.paragrafos.join(" ")).toMatch(/porcentagem/i);
    expect(r.pergunta).toMatch(/\?/);
    expect(r.pergunta).not.toMatch(/salário|quanto (vocês )?ganha|dívida/i);
  });
  it("pelo histórico do aparelho, conta só a última semana", () => {
    const d = dadosDoHistorico("Igor", [
      { em: agora - 10 * DIA, problemaId: "x", tema: "Inflação", tipoErro: "conta", confere: false },
      { em: agora - DIA, problemaId: "parcela-price", tema: "Financiamento", tipoErro: "arredondamento", confere: false },
      { em: agora - DIA + 1000, problemaId: "parcela-price", tema: "Financiamento", tipoErro: null, confere: true },
    ], agora);
    expect(d).toMatchObject({ temas: ["Financiamento"], conferidas: 1, tentadas: 1, erro: "arredondamento" });
    expect(recadoFamilia(d).pergunta).toMatch(/parcel/i);
  });
});

describe("relatório pela Base Nacional Comum Curricular", () => {
  it("liga cada questão às habilidades do tema e conta as respostas", () => {
    const r = relatorioPorHabilidade([p]);
    const equacoes = r.find((l) => l.habilidade.codigo === "EF07MA18")!;
    expect(equacoes).toMatchObject({ questoes: 1, respostas: 6, conferidas: 1, travadas: 1 });
    const segundoGrau = r.find((l) => l.habilidade.codigo === "EF09MA09")!;
    expect(segundoGrau.questoes).toBe(0);
  });
});
