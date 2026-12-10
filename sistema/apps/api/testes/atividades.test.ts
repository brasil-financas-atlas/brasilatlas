// Atividades de ponta a ponta: o professor cria e publica, o aluno resolve no caderno
// (o servidor guarda com versão), a resposta final é conferida no servidor sem o gabarito
// sair dele, as dicas ficam registradas e o painel mostra a turma.
// Postgres real, papel atlas_api, Better Auth real.
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import pg from "pg";
import { criarApp } from "../src/app.js";
import { criarAutenticacao } from "../src/autenticacao.js";
import { criarBanco } from "../src/banco.js";
import { conferirFinal } from "../src/conferencia.js";
import { criarEscola } from "../src/criar-escola.js";
import { DICAS_PRONTAS } from "../src/dicas-prontas.js";
import type { Mensagem } from "../src/email.js";
import { criarRegistro } from "../src/registro.js";
import { contaBetterAuth } from "../src/sessao.js";
import type { PedidoDica } from "../src/ia/dica-gerada.js";

const URL_APP = "http://localhost:5173";
const SEGREDO = "segredo-de-teste-com-mais-de-32-caracteres";
const ANO = new Date().getFullYear();
// Gabarito com um número que não aparece em nenhum outro lugar: se vazar, o teste acha.
const GABARITO = "x = 7731";
const banco = criarBanco(inject("urlApi"), 3);
const dono = new pg.Client({ connectionString: inject("urlAdmin") });
const caixa: Mensagem[] = [];

const auth = criarAutenticacao({
  banco,
  segredo: SEGREDO,
  urlAplicativo: URL_APP,
  enviarEmail: async (m) => {
    caixa.push(m);
  },
  limitarTentativas: false,
});
const app = criarApp({
  banco,
  registro: criarRegistro(process.env.LOG_TESTE === "1" ? "error" : "silent"),
  buscarConta: contaBetterAuth(auth, banco),
  enviarEmail: async (m) => {
    caixa.push(m);
  },
  urlAplicativo: URL_APP,
  pimentaCodigos: SEGREDO,
  auth,
});

// O mesmo servidor com a IA ligada, com um Claude falso: nada sai para a internet nos testes.
const pedidosDica: PedidoDica[] = [];
let respostaClaude: string | null = "Quando o 2 passou para o outro lado, o que aconteceu com o sinal dele?";
const appIA = criarApp({
  banco,
  registro: criarRegistro(process.env.LOG_TESTE === "1" ? "error" : "silent"),
  buscarConta: contaBetterAuth(auth, banco),
  enviarEmail: async (m) => {
    caixa.push(m);
  },
  urlAplicativo: URL_APP,
  pimentaCodigos: SEGREDO,
  auth,
  ia: {
    dica: {
      async gerar(pedido) {
        pedidosDica.push(pedido);
        return respostaClaude === null ? null : { pergunta: respostaClaude, modelo: "claude-haiku-5-5", tokensEntrada: 1000, tokensSaida: 30 };
      },
    },
    leitor: {
      nome: "falso",
      async lerLinha(_png, tracos) {
        return `x = ${tracos}`;
      },
    },
    dicasPorHora: 2,
    leiturasPorHora: 3,
  },
});

/** Tudo o que as rotas do aluno devolveram, para procurar o gabarito. */
const vistoPeloAluno: string[] = [];

class Navegador {
  cookie = "";
  constructor(
    private readonly ehAluno = false,
    private readonly alvo: typeof app = app,
  ) {}
  /** A mesma sessão, falando com outro servidor (por exemplo, o com a IA ligada). */
  em(outro: typeof app) {
    const n = new Navegador(this.ehAluno, outro);
    n.cookie = this.cookie;
    return n;
  }
  /** Corpo binário (a imagem de uma linha do caderno). */
  async bruto(caminho: string, corpo: Uint8Array) {
    const headers: Record<string, string> = { origin: URL_APP, "content-type": "image/png" };
    if (this.cookie) headers.cookie = this.cookie;
    const r = await this.alvo.request(`${URL_APP}${caminho}`, { method: "POST", headers, body: new Blob([corpo as Uint8Array<ArrayBuffer>]) });
    const texto = await r.text();
    if (this.ehAluno) vistoPeloAluno.push(texto);
    return { status: r.status, corpo: texto ? JSON.parse(texto) : null };
  }
  async json<T = any>(caminho: string, init: { method?: string; body?: unknown } = {}) {
    const headers: Record<string, string> = { origin: URL_APP };
    if (this.cookie) headers.cookie = this.cookie;
    if (init.body !== undefined) headers["content-type"] = "application/json";
    const r = await this.alvo.request(`${URL_APP}${caminho}`, {
      method: init.method ?? "GET",
      headers,
      body: init.body === undefined ? null : JSON.stringify(init.body),
      redirect: "manual",
    });
    const novos = r.headers.getSetCookie();
    if (novos.length) {
      const atuais = new Map(this.cookie.split("; ").filter(Boolean).map((c) => [c.split("=")[0]!, c]));
      for (const bruto of novos) {
        const c = bruto.split(";")[0]!;
        if (/max-age=0/i.test(bruto) || c.endsWith("=")) atuais.delete(c.split("=")[0]!);
        else atuais.set(c.split("=")[0]!, c);
      }
      this.cookie = [...atuais.values()].join("; ");
    }
    const texto = r.status === 204 ? "" : await r.text();
    if (this.ehAluno) vistoPeloAluno.push(texto);
    return { status: r.status, corpo: (texto ? JSON.parse(texto) : null) as T };
  }
}

async function entrar(email: string) {
  const nav = new Navegador();
  const antes = caixa.length;
  await nav.json("/api/auth/sign-in/magic-link", { method: "POST", body: { email, callbackURL: "/" } });
  const mensagem = caixa.slice(antes).find((m) => m.para === email);
  expect(mensagem, `e-mail para ${email}`).toBeDefined();
  const link = new URL(mensagem!.texto.match(/https?:\/\/\S+/)![0]);
  await nav.json(link.pathname + link.search).catch(() => undefined);
  const eu = await nav.json("/v1/eu");
  for (const convite of eu.corpo.convites) await nav.json(`/v1/eu/convites/${convite.id}/aceitar`, { method: "POST" });
  return nav;
}

async function entrarAluno(codigo: string) {
  const nav = new Navegador(true);
  const r = await nav.json("/api/auth/sign-in/codigo-aluno", { method: "POST", body: { codigo } });
  expect(r.status).toBe(200);
  return nav;
}

let direcao: Navegador;
let profA: Navegador;
let profB: Navegador;
let alunoA: Navegador;
let colegaA: Navegador;
let alunoB: Navegador;
let turmaA = "";
let turmaB = "";
let pessoaAlunoA = "";

const novaAtividade = (extra: Record<string, unknown> = {}) => ({
  titulo: "Equações do 1º grau",
  questoes: [
    { tema: "Equações", enunciado: "Resolva: 5x - 2 = 3x + 8.", gabarito: "x = 5" },
    { tema: "Equações", enunciado: "Resolva: x - 7000 = 731.", gabarito: GABARITO },
  ],
  ...extra,
});

beforeAll(async () => {
  await dono.connect();
  await criarEscola(dono, { escola: "Escola Épsilon (fictícia)", email: "direcao@epsilon.exemplo", nome: "Diretora Eva" });
  direcao = await entrar("direcao@epsilon.exemplo");
  for (const [email, nome] of [
    ["iara@epsilon.exemplo", "Professora Iara"],
    ["jonas@epsilon.exemplo", "Professor Jonas"],
  ]) {
    await direcao.json("/v1/escola/convites", { method: "POST", body: { email, nome, papel: "professor" } });
  }
  profA = await entrar("iara@epsilon.exemplo");
  profB = await entrar("jonas@epsilon.exemplo");
  const turma = (nome: string) => ({ nome, serie: "8º ano", etapa: "anos_finais", anoLetivo: ANO });
  turmaA = (await profA.json("/v1/escola/turmas", { method: "POST", body: turma("8º A") })).corpo.id;
  turmaB = (await profB.json("/v1/escola/turmas", { method: "POST", body: turma("8º B") })).corpo.id;

  await direcao.json("/v1/escola/importacao", {
    method: "POST",
    body: { csv: "Nome;Turma\nLia Prado;8º A\nTeo Ramos;8º A\nNina Sol;8º B\n", confirmar: true },
  });
  const codigosA = (await profA.json(`/v1/escola/turmas/${turmaA}/codigos`, { method: "POST", body: {} })).corpo.codigos;
  const codigosB = (await profB.json(`/v1/escola/turmas/${turmaB}/codigos`, { method: "POST", body: {} })).corpo.codigos;
  const lia = codigosA.find((x: { nome: string }) => x.nome === "Lia Prado");
  pessoaAlunoA = lia.pessoaId;
  alunoA = await entrarAluno(lia.codigo);
  colegaA = await entrarAluno(codigosA.find((x: { nome: string }) => x.nome === "Teo Ramos").codigo);
  alunoB = await entrarAluno(codigosB[0].codigo);
});

afterAll(async () => {
  await dono.end();
  await banco.destroy();
});

// ---------------------------------------------------------------------------

describe("conferência da resposta final (sem banco)", () => {
  it("dinheiro no jeito brasileiro, com e sem centavos e separador de milhar", () => {
    expect(conferirFinal("M = R$ 2.420,00", "R$ 2.420,00")).toBe("confere");
    expect(conferirFinal("2420", "R$ 2.420,00")).toBe("confere");
    expect(conferirFinal("R$ 2.420", "R$ 2.420,00")).toBe("confere");
    expect(conferirFinal("R$ 24.200,00", "R$ 2.420,00")).toBe("nao_confere");
    expect(conferirFinal("M = 2000 · 1,21", "R$ 2.420,00")).toBe("nao_confere");
  });

  it("mais casas que o gabarito confere; menos precisão não", () => {
    expect(conferirFinal("7,6923%", "7,69%")).toBe("confere");
    expect(conferirFinal("7,69 %", "7,69%")).toBe("confere");
    expect(conferirFinal("7,7%", "7,69%")).toBe("nao_confere");
    expect(conferirFinal("1269,73", "R$ 1.269,73")).toBe("confere");
    expect(conferirFinal("1269,7", "R$ 1.269,73")).toBe("nao_confere");
  });

  it("equações: lado direito, negativos, frações e conjunto de soluções em qualquer ordem", () => {
    expect(conferirFinal("x = 5", "x = 5")).toBe("confere");
    expect(conferirFinal("2x = 10", "x = 5")).toBe("nao_confere");
    expect(conferirFinal("x = −3", "x = -3")).toBe("confere");
    expect(conferirFinal("x = 3", "x = -3")).toBe("nao_confere");
    expect(conferirFinal("x = 3/4", "x = 0,75")).toBe("confere");
    expect(conferirFinal("x = 3 ou x = 2", "x = 2 ou x = 3")).toBe("confere");
    expect(conferirFinal("x = 2", "x = 2 ou x = 3")).toBe("nao_confere");
    expect(conferirFinal("x = 2 ou x = -1", "x = 2")).toBe("nao_confere");
    expect(conferirFinal("x^2 = 4", "x = 4")).toBe("confere");
  });

  it("sem número na resposta nunca confere", () => {
    expect(conferirFinal("não sei", "x = 5")).toBe("nao_confere");
  });
});

describe("atividades: quem vê e quem mexe", () => {
  let id = "";

  it("o professor cria um rascunho; o aluno não vê rascunho", async () => {
    const r = await profA.json(`/v1/escola/turmas/${turmaA}/atividades`, { method: "POST", body: novaAtividade() });
    expect(r.status).toBe(201);
    expect(r.corpo.situacao).toBe("rascunho");
    expect(r.corpo.questoes.map((q: { gabarito: string }) => q.gabarito)).toEqual(["x = 5", GABARITO]);
    id = r.corpo.id;
    expect((await alunoA.json("/v1/aluno/atividades")).corpo.atividades).toEqual([]);
    expect((await alunoA.json(`/v1/aluno/atividades/${id}`)).status).toBe(404);
  });

  it("professor de outra turma não vê nem cria; a direção vê, mas não é autora", async () => {
    expect((await profB.json(`/v1/escola/atividades/${id}`)).status).toBe(404);
    expect((await profB.json(`/v1/escola/atividades/${id}/painel`)).status).toBe(404);
    expect((await profB.json(`/v1/escola/turmas/${turmaA}/atividades`, { method: "POST", body: novaAtividade() })).status).toBe(404);
    expect((await direcao.json(`/v1/escola/atividades/${id}`)).status).toBe(200);
    expect((await direcao.json(`/v1/escola/turmas/${turmaA}/atividades`, { method: "POST", body: novaAtividade() })).status).toBe(403);
  });

  it("aluno não usa as rotas do professor", async () => {
    expect((await alunoA.json(`/v1/escola/atividades/${id}`)).status).toBe(403);
    expect((await alunoA.json(`/v1/escola/turmas/${turmaA}/atividades`)).status).toBe(403);
  });

  it("rascunho se edita; publicada não se edita nem se apaga", async () => {
    const editada = await profA.json(`/v1/escola/atividades/${id}`, {
      method: "PUT",
      body: novaAtividade({ titulo: "Equações (revisão)", publicar: true }),
    });
    expect(editada.status).toBe(200);
    expect(editada.corpo).toMatchObject({ titulo: "Equações (revisão)", situacao: "publicada" });
    expect((await profA.json(`/v1/escola/atividades/${id}`, { method: "PUT", body: novaAtividade() })).status).toBe(409);
    expect((await profA.json(`/v1/escola/atividades/${id}`, { method: "DELETE" })).status).toBe(409);
  });

  it("publicada: o aluno da turma vê, sem gabarito; o de outra turma não", async () => {
    const lista = await alunoA.json("/v1/aluno/atividades");
    expect(lista.corpo.atividades).toHaveLength(1);
    expect(lista.corpo.atividades[0]).toMatchObject({ titulo: "Equações (revisão)", aberta: true, questoes: 2, conferidas: 0 });
    const a = await alunoA.json(`/v1/aluno/atividades/${id}`);
    expect(a.status).toBe(200);
    expect(a.corpo.questoes[0]).not.toHaveProperty("gabarito");
    expect((await alunoB.json("/v1/aluno/atividades")).corpo.atividades).toEqual([]);
    expect((await alunoB.json(`/v1/aluno/atividades/${id}`)).status).toBe(404);
    expect((await alunoB.json(`/v1/aluno/questoes/${a.corpo.questoes[0].id}/resolucao`, { method: "PUT", body: { versao: 0, linhas: [] } })).status).toBe(404);
  });

  it("um rascunho novo se apaga", async () => {
    const r = await profA.json(`/v1/escola/turmas/${turmaA}/atividades`, { method: "POST", body: novaAtividade({ titulo: "Apagar" }) });
    expect((await profA.json(`/v1/escola/atividades/${r.corpo.id}`, { method: "DELETE" })).status).toBe(204);
    expect((await profA.json(`/v1/escola/atividades/${r.corpo.id}`)).status).toBe(404);
  });
});

describe("resolução no caderno", () => {
  let atividade = "";
  let q1 = "";
  let q2 = "";
  const certa = (texto: string) => ({ texto, estado: "ok", tipo: null });
  const errada = (texto: string, tipo: string) => ({ texto, estado: "erro", tipo });

  beforeAll(async () => {
    const r = await profA.json(`/v1/escola/turmas/${turmaA}/atividades`, { method: "POST", body: novaAtividade({ titulo: "Caderno", publicar: true }) });
    atividade = r.corpo.id;
    [q1, q2] = r.corpo.questoes.map((q: { id: string }) => q.id);
  });

  it("guarda com versão; envio repetido não duplica; versão velha é recusada com o que está guardado", async () => {
    const linhas1 = [certa("5x - 2 = 3x + 8"), errada("5x - 3x = 8 - 2", "sinal")];
    const primeiro = await alunoA.json(`/v1/aluno/questoes/${q1}/resolucao`, { method: "PUT", body: { versao: 0, linhas: linhas1 } });
    expect(primeiro).toEqual({ status: 200, corpo: { versao: 1 } });
    // A mesma coisa de novo (a internet caiu antes da resposta chegar).
    expect((await alunoA.json(`/v1/aluno/questoes/${q1}/resolucao`, { method: "PUT", body: { versao: 0, linhas: linhas1 } })).corpo).toEqual({ versao: 1 });
    // Outro aparelho, que não sabia da versão 1, tenta gravar outra coisa.
    const conflito = await alunoA.json(`/v1/aluno/questoes/${q1}/resolucao`, { method: "PUT", body: { versao: 0, linhas: [certa("outra")] } });
    expect(conflito.status).toBe(409);
    expect(conflito.corpo).toEqual({ versao: 1, linhas: linhas1 });
    const segundo = await alunoA.json(`/v1/aluno/questoes/${q1}/resolucao`, { method: "PUT", body: { versao: 1, linhas: [...linhas1, certa("x")] } });
    expect(segundo.corpo).toEqual({ versao: 2 });
  });

  it("linhas longas demais ou em excesso são recusadas", async () => {
    const longa = { texto: "1".repeat(301), estado: "ok", tipo: null };
    expect((await alunoA.json(`/v1/aluno/questoes/${q2}/resolucao`, { method: "PUT", body: { versao: 0, linhas: [longa] } })).status).toBe(400);
    const muitas = Array.from({ length: 61 }, () => certa("1"));
    expect((await alunoA.json(`/v1/aluno/questoes/${q2}/resolucao`, { method: "PUT", body: { versao: 0, linhas: muitas } })).status).toBe(400);
  });

  it("a dica vem pronta, fica registrada e aparece no painel do professor", async () => {
    const d = await alunoA.json(`/v1/aluno/questoes/${q1}/dica`, { method: "POST", body: { linha: 2, tipoErro: "sinal" } });
    expect(d).toEqual({ status: 200, corpo: { texto: DICAS_PRONTAS.sinal.dica, origem: "pronta" } });
    // Sem resolução guardada não há dica (o registro precisa de onde ficar).
    expect((await alunoA.json(`/v1/aluno/questoes/${q2}/dica`, { method: "POST", body: { linha: 1, tipoErro: null } })).status).toBe(409);

    const painel = await profA.json(`/v1/escola/atividades/${atividade}/painel`);
    expect(painel.status).toBe(200);
    const lia = painel.corpo.alunos.find((a: { nome: string }) => a.nome === "Lia Prado");
    expect(lia.questoes[0]).toEqual({ questaoId: q1, situacao: "travou", tipoErro: "sinal", dicas: 1 });
    expect(lia.questoes[1].situacao).toBe("nao_comecou");
    expect(painel.corpo.errosComuns).toEqual([{ questaoId: q1, ordem: 1, tipoErro: "sinal", nome: DICAS_PRONTAS.sinal.nome, alunos: 1 }]);
    // Aluno de outra turma não aparece no painel.
    expect(painel.corpo.alunos.map((a: { nome: string }) => a.nome)).toEqual(["Lia Prado", "Teo Ramos"]);
  });

  it("a resposta final é conferida no servidor; mudar as linhas pede nova conferência", async () => {
    const corrigidas = [certa("5x - 2 = 3x + 8"), certa("5x - 3x = 8 + 2"), certa("2x = 10"), certa("x = 5")];
    expect((await alunoA.json(`/v1/aluno/questoes/${q1}/resolucao`, { method: "PUT", body: { versao: 2, linhas: corrigidas } })).corpo).toEqual({ versao: 3 });
    expect((await alunoA.json(`/v1/aluno/questoes/${q1}/terminar`, { method: "POST", body: { resposta: "x = 4" } })).corpo).toEqual({ final: "nao_confere" });
    expect((await alunoA.json(`/v1/aluno/questoes/${q1}/terminar`, { method: "POST", body: { resposta: "x = 5" } })).corpo).toEqual({ final: "confere" });

    let painel = await profA.json(`/v1/escola/atividades/${atividade}/painel`);
    let lia = painel.corpo.alunos.find((a: { nome: string }) => a.nome === "Lia Prado");
    expect(lia.questoes[0].situacao).toBe("conferida");

    await alunoA.json(`/v1/aluno/questoes/${q1}/resolucao`, { method: "PUT", body: { versao: 3, linhas: [...corrigidas, certa("5 = 5")] } });
    painel = await profA.json(`/v1/escola/atividades/${atividade}/painel`);
    lia = painel.corpo.alunos.find((a: { nome: string }) => a.nome === "Lia Prado");
    expect(lia.questoes[0].situacao).toBe("fazendo");
  });

  it("terminar sem ter guardado é recusado; chute em massa para no limite", async () => {
    expect((await colegaA.json(`/v1/aluno/questoes/${q2}/terminar`, { method: "POST", body: { resposta: "1" } })).status).toBe(409);
    await colegaA.json(`/v1/aluno/questoes/${q2}/resolucao`, { method: "PUT", body: { versao: 0, linhas: [certa("x = 1")] } });
    const status: number[] = [];
    for (let i = 0; i < 21; i++) {
      status.push((await colegaA.json(`/v1/aluno/questoes/${q2}/terminar`, { method: "POST", body: { resposta: `x = ${i}` } })).status);
    }
    expect(status.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(status[20]).toBe(429);
  });

  it("tentativas simultâneas em /terminar respeitam o limite de 20 com incremento atômico (item 24)", async () => {
    const criada = await profA.json(`/v1/escola/turmas/${turmaA}/atividades`, {
      method: "POST",
      body: novaAtividade({ titulo: "Concorrência terminar", publicar: true }),
    });
    const qConcorrente = criada.corpo.questoes[0].id as string;
    await colegaA.json(`/v1/aluno/questoes/${qConcorrente}/resolucao`, {
      method: "PUT",
      body: { versao: 0, linhas: [certa("x = 1")] },
    });
    const respostas = await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        colegaA.json(`/v1/aluno/questoes/${qConcorrente}/terminar`, {
          method: "POST",
          body: { resposta: `x = ${i}` },
        }),
      ),
    );
    const ok = respostas.filter((r) => r.status === 200).length;
    const bloqueadas = respostas.filter((r) => r.status === 429).length;
    expect(ok).toBe(20);
    expect(bloqueadas).toBe(5);
  });

  it("o professor vê a resolução linha por linha, com as dicas; outro professor não", async () => {
    const r = await profA.json(`/v1/escola/atividades/${atividade}/alunos/${pessoaAlunoA}`);
    expect(r.status).toBe(200);
    expect(r.corpo.aluno.nome).toBe("Lia Prado");
    expect(r.corpo.questoes[0].linhas[1]).toEqual(certa("5x - 3x = 8 + 2"));
    expect(r.corpo.questoes[0].dicas).toHaveLength(1);
    expect(r.corpo.questoes[0].dicas[0]).toMatchObject({ linha: 2, tipoErro: "sinal", origem: "pronta" });
    expect((await profB.json(`/v1/escola/atividades/${atividade}/alunos/${pessoaAlunoA}`)).status).toBe(404);
    // O colega não lê a resolução de Lia nem pela rota do professor.
    expect((await colegaA.json(`/v1/escola/atividades/${atividade}/alunos/${pessoaAlunoA}`)).status).toBe(403);
  });

  it("atividade encerrada não aceita mais nada; reaberta volta a aceitar", async () => {
    expect((await profA.json(`/v1/escola/atividades/${atividade}/situacao`, { method: "POST", body: { situacao: "encerrada" } })).corpo.situacao).toBe("encerrada");
    expect((await alunoA.json(`/v1/aluno/questoes/${q2}/resolucao`, { method: "PUT", body: { versao: 0, linhas: [certa("1")] } })).status).toBe(403);
    expect((await alunoA.json(`/v1/aluno/questoes/${q1}/terminar`, { method: "POST", body: { resposta: "x = 5" } })).status).toBe(403);
    // Encerrada continua visível para o aluno rever.
    expect((await alunoA.json(`/v1/aluno/atividades/${atividade}`)).corpo.aberta).toBe(false);
    await profA.json(`/v1/escola/atividades/${atividade}/situacao`, { method: "POST", body: { situacao: "publicada" } });
    expect((await alunoA.json(`/v1/aluno/questoes/${q2}/resolucao`, { method: "PUT", body: { versao: 0, linhas: [certa("1")] } })).status).toBe(200);
  });

  it("prazo vencido fecha a atividade para o aluno", async () => {
    const r = await profA.json(`/v1/escola/turmas/${turmaA}/atividades`, {
      method: "POST",
      body: novaAtividade({ titulo: "Vencida", publicar: true, abreEm: "2020-01-01T00:00:00Z", fechaEm: "2020-02-01T00:00:00Z" }),
    });
    const q = r.corpo.questoes[0].id;
    expect((await alunoA.json(`/v1/aluno/questoes/${q}/resolucao`, { method: "PUT", body: { versao: 0, linhas: [certa("1")] } })).status).toBe(403);
  });
});

describe("dica escrita pela IA", () => {
  let comIA = "";
  let semIA = "";
  let atividadeIA = "";
  const certa = (texto: string) => ({ texto, estado: "ok", tipo: null });
  const errada = (texto: string, tipo: string) => ({ texto, estado: "erro", tipo });
  const linhas = [certa("5x - 2 = 3x + 8"), errada("5x - 3x = 8 - 2", "sinal")];

  beforeAll(async () => {
    const r = await profA.json(`/v1/escola/turmas/${turmaA}/atividades`, {
      method: "POST",
      body: novaAtividade({ titulo: "Com dica da IA", publicar: true, dicaGerada: true }),
    });
    expect(r.corpo.dicaGerada).toBe(true);
    atividadeIA = r.corpo.id;
    comIA = r.corpo.questoes[0].id;
    const s = await profA.json(`/v1/escola/turmas/${turmaA}/atividades`, { method: "POST", body: novaAtividade({ titulo: "Sem dica da IA", publicar: true }) });
    expect(s.corpo.dicaGerada).toBe(false);
    semIA = s.corpo.questoes[0].id;
    for (const q of [comIA, semIA]) {
      expect((await alunoA.json(`/v1/aluno/questoes/${q}/resolucao`, { method: "PUT", body: { versao: 0, linhas } })).status).toBe(200);
    }
  });

  it("com a IA desligada no servidor, a dica continua pronta", async () => {
    const d = await alunoA.json(`/v1/aluno/questoes/${comIA}/dica`, { method: "POST", body: { linha: 2, tipoErro: "sinal" } });
    expect(d.corpo).toEqual({ texto: DICAS_PRONTAS.sinal.dica, origem: "pronta" });
    expect(pedidosDica).toHaveLength(0);
  });

  it("atividade sem a dica da IA ligada não chama o Claude", async () => {
    const d = await alunoA.em(appIA).json(`/v1/aluno/questoes/${semIA}/dica`, { method: "POST", body: { linha: 2, tipoErro: "sinal" } });
    expect(d.corpo.origem).toBe("pronta");
    expect(pedidosDica).toHaveLength(0);
  });

  it("com tudo ligado, a dica vem do Claude e o pedido leva só enunciado, linhas e tipo de erro", async () => {
    const d = await alunoA.em(appIA).json(`/v1/aluno/questoes/${comIA}/dica`, { method: "POST", body: { linha: 2, tipoErro: "sinal" } });
    expect(d).toEqual({ status: 200, corpo: { texto: respostaClaude, origem: "gerada" } });
    expect(pedidosDica).toEqual([{ enunciado: "Resolva: 5x - 2 = 3x + 8.", linhas: linhas.map((l) => l.texto), linha: 2, tipoErro: "sinal" }]);
    expect(JSON.stringify(pedidosDica)).not.toMatch(/Lia|Prado|Épsilon|8º/);
  });

  it("a dica que entrega a resposta é recusada: o aluno vê a pronta, o professor vê as duas", async () => {
    respostaClaude = "Será que x = 5?";
    const d = await alunoA.em(appIA).json(`/v1/aluno/questoes/${comIA}/dica`, { method: "POST", body: { linha: 2, tipoErro: "sinal" } });
    expect(d.corpo).toEqual({ texto: DICAS_PRONTAS.sinal.dica, origem: "pronta" });

    const r = await profA.json(`/v1/escola/atividades/${atividadeIA}/alunos/${pessoaAlunoA}`);
    const vistas = r.corpo.questoes[0].dicas.map((x: { origem: string; recusada: boolean; texto: string }) => [x.origem, x.recusada, x.texto]);
    expect(vistas).toEqual([
      ["pronta", false, DICAS_PRONTAS.sinal.dica],
      ["gerada", false, "Quando o 2 passou para o outro lado, o que aconteceu com o sinal dele?"],
      ["gerada", true, "Será que x = 5?"],
      ["pronta", false, DICAS_PRONTAS.sinal.dica],
    ]);
    // O painel conta só o que o aluno viu.
    const painel = await profA.json(`/v1/escola/atividades/${atividadeIA}/painel`);
    const lia = painel.corpo.alunos.find((a: { nome: string }) => a.nome === "Lia Prado");
    expect(lia.questoes[0].dicas).toBe(3);
  });

  it("passado o limite por hora, volta a dica pronta sem chamar o Claude", async () => {
    respostaClaude = "O que aconteceu com o sinal do 2?";
    const antes = pedidosDica.length;
    const d = await alunoA.em(appIA).json(`/v1/aluno/questoes/${comIA}/dica`, { method: "POST", body: { linha: 2, tipoErro: "sinal" } });
    expect(d.corpo.origem).toBe("pronta");
    expect(pedidosDica).toHaveLength(antes);
  });
});

describe("leitura de letra do caderno", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

  it("o caderno sabe o que está ligado", async () => {
    expect((await new Navegador().json("/v1/caderno/ia")).corpo).toEqual({ leitura: false, dicaGerada: false });
    expect((await new Navegador().em(appIA).json("/v1/caderno/ia")).corpo).toEqual({ leitura: true, dicaGerada: true });
  });

  it("só quem entrou lê; só PNG; desligada responde 503", async () => {
    expect((await new Navegador(false, appIA).bruto("/v1/caderno/leitura?tracos=3", png)).status).toBe(401);
    expect((await alunoA.em(appIA).bruto("/v1/caderno/leitura", new Uint8Array([1, 2, 3]))).status).toBe(400);
    expect((await alunoA.bruto("/v1/caderno/leitura", png)).status).toBe(503);
  });

  it("lê a linha e para no limite por hora", async () => {
    const aluno = alunoA.em(appIA);
    expect(await aluno.bruto("/v1/caderno/leitura?tracos=3", png)).toEqual({ status: 200, corpo: { latex: "x = 3" } });
    await aluno.bruto("/v1/caderno/leitura?tracos=1", png);
    await aluno.bruto("/v1/caderno/leitura?tracos=1", png);
    expect((await aluno.bruto("/v1/caderno/leitura?tracos=1", png)).status).toBe(429);
  });
});

describe("o gabarito nunca chega ao aluno", () => {
  it("nenhuma resposta dada a um aluno, em nenhuma rota, contém o gabarito", () => {
    expect(vistoPeloAluno.length).toBeGreaterThan(20);
    for (const texto of vistoPeloAluno) {
      expect(texto).not.toContain("7731");
    }
  });

  it("no banco, o papel do servidor com escopo de aluno não lê questão de outra turma", async () => {
    const r = await banco
      .transaction()
      .execute(async (tx) => {
        const { rows } = await dono.query<{ pessoa_id: string; escola_id: string }>(
          `select m.pessoa_id, m.escola_id from app.membros m join app.pessoas p on p.id = m.pessoa_id where p.nome = 'Nina Sol'`,
        );
        const { sql } = await import("kysely");
        await sql`select set_config('app.escola_id', ${rows[0]!.escola_id}, true), set_config('app.pessoa_id', ${rows[0]!.pessoa_id}, true)`.execute(tx);
        return tx.selectFrom("app.questoes").select("id").execute();
      });
    expect(r).toEqual([]);
  });
});
