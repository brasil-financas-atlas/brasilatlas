// Alunos de ponta a ponta: planilha da secretaria, códigos pessoais, entrada do aluno,
// código da turma com aprovação do professor. Postgres real, papel atlas_api, Better Auth real.
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import pg from "pg";
import { criarApp } from "../src/app.js";
import { criarAutenticacao } from "../src/autenticacao.js";
import { criarBanco } from "../src/banco.js";
import { ALFABETO, conferirVerificador, gerarCodigoAluno, separarCodigo } from "../src/codigos.js";
import { criarEscola } from "../src/criar-escola.js";
import type { Mensagem } from "../src/email.js";
import { ERROS_PARA_BLOQUEAR, fimDoDia } from "../src/login-aluno.js";
import { lerPlanilha } from "../src/planilha.js";
import { criarRegistro } from "../src/registro.js";
import { contaBetterAuth } from "../src/sessao.js";

const URL_APP = "http://localhost:5173";
const SEGREDO = "segredo-de-teste-com-mais-de-32-caracteres";
const ANO = new Date().getFullYear();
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

class Navegador {
  cookie = "";
  async pedir(caminho: string, init: { method?: string; body?: unknown } = {}) {
    const headers: Record<string, string> = { origin: URL_APP };
    if (this.cookie) headers.cookie = this.cookie;
    if (init.body !== undefined) headers["content-type"] = "application/json";
    const r = await app.request(`${URL_APP}${caminho}`, {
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
    this.ultimosCookies = novos;
    return r;
  }
  ultimosCookies: string[] = [];
  async json<T = any>(caminho: string, init: { method?: string; body?: unknown } = {}) {
    const r = await this.pedir(caminho, init);
    return { status: r.status, corpo: (r.status === 204 ? null : await r.json()) as T };
  }
}

async function entrar(email: string) {
  const nav = new Navegador();
  const antes = caixa.length;
  await nav.pedir("/api/auth/sign-in/magic-link", { method: "POST", body: { email, callbackURL: "/" } });
  const mensagem = caixa.slice(antes).find((m) => m.para === email);
  expect(mensagem, `e-mail para ${email}`).toBeDefined();
  const link = new URL(mensagem!.texto.match(/https?:\/\/\S+/)![0]);
  await nav.pedir(link.pathname + link.search);
  const eu = await nav.json("/v1/eu");
  for (const convite of eu.corpo.convites) await nav.json(`/v1/eu/convites/${convite.id}/aceitar`, { method: "POST" });
  return nav;
}

const entrarAluno = async (codigo: string) => {
  const nav = new Navegador();
  const r = await nav.json("/api/auth/sign-in/codigo-aluno", { method: "POST", body: { codigo } });
  return { nav, ...r };
};

let direcao: Navegador;
let professor: Navegador;
let turmaA = "";
let turmaB = "";
let escola = "";

beforeAll(async () => {
  await dono.connect();
  escola = (await criarEscola(dono, { escola: "Escola Delta (fictícia)", email: "direcao@delta.exemplo", nome: "Diretora Dora" })).escolaId;
  direcao = await entrar("direcao@delta.exemplo");
  await direcao.json("/v1/escola/convites", {
    method: "POST",
    body: { email: "prof@delta.exemplo", nome: "Professora Iara", papel: "professor" },
  });
  professor = await entrar("prof@delta.exemplo");
  turmaA = (
    await professor.json("/v1/escola/turmas", { method: "POST", body: { nome: "7º A", serie: "7º ano", etapa: "anos_finais", anoLetivo: ANO } })
  ).corpo.id;
  turmaB = (
    await direcao.json("/v1/escola/turmas", { method: "POST", body: { nome: "7º B", serie: "7º ano", etapa: "anos_finais", anoLetivo: ANO } })
  ).corpo.id;
});
afterAll(async () => {
  await dono.end();
  await banco.destroy();
});

// ---------------------------------------------------------------------------

describe("códigos (sem banco)", () => {
  it("o código tem 8 caracteres do alfabeto sem ambíguos, mostrado com hífen", async () => {
    const { codigo, seletor } = await gerarCodigoAluno(SEGREDO);
    expect(codigo).toMatch(new RegExp(`^[${ALFABETO}]{4}-[${ALFABETO}]{4}$`));
    expect(codigo.startsWith(seletor)).toBe(true);
  });

  it("aceita minúsculas, sem hífen e com espaços", async () => {
    const novo = await gerarCodigoAluno(SEGREDO);
    const partes = separarCodigo(` ${novo.codigo.replace("-", " ").toLowerCase()} `)!;
    expect(await conferirVerificador(partes.verificador, novo.sal, novo.resumo, SEGREDO)).toBe(true);
  });

  it("sem a pimenta certa, o resumo não confere (quem copia o banco não testa códigos)", async () => {
    const novo = await gerarCodigoAluno(SEGREDO);
    const partes = separarCodigo(novo.codigo)!;
    expect(await conferirVerificador(partes.verificador, novo.sal, novo.resumo, "outra-pimenta")).toBe(false);
  });

  it("recusa formato errado e caracteres fora do alfabeto", () => {
    expect(separarCodigo("ABC")).toBeNull();
    expect(separarCodigo("0000-0000")).toBeNull();
    expect(separarCodigo("ILOS-ILOS")).toBeNull();
  });

  it("a sessão do aluno vence no fim do dia em Brasília", () => {
    // 10h em Brasília = 13h UTC; fim do dia = 23h59min59s em Brasília = 02h59min59s UTC do dia seguinte
    expect(fimDoDia(new Date("2027-03-10T13:00:00Z")).toISOString()).toBe("2027-03-11T02:59:59.000Z");
    // 22h em Brasília = 01h UTC do dia seguinte: ainda é o mesmo dia em Brasília
    expect(fimDoDia(new Date("2027-03-11T01:00:00Z")).toISOString()).toBe("2027-03-11T02:59:59.000Z");
  });
});

describe("planilha (sem banco)", () => {
  it("lê o CSV do Excel em português: ponto e vírgula, acentos, marca no começo, aspas", () => {
    const r = lerPlanilha('﻿Matrícula;Nome do aluno;Turma\r\n1001;"Souza, Ana";7º A\r\n;  João   Pedro ;7º B\r\n\r\n');
    expect(r).toEqual({
      ok: true,
      linhas: [
        { linha: 2, nome: "Souza, Ana", turma: "7º A", matricula: "1001" },
        { linha: 3, nome: "João Pedro", turma: "7º B", matricula: null },
      ],
    });
  });

  it("lê o CSV do Google Planilhas (vírgula)", () => {
    const r = lerPlanilha("Aluno,Turma\nBia,7º A\n");
    expect(r.ok && r.linhas).toEqual([{ linha: 2, nome: "Bia", turma: "7º A", matricula: null }]);
  });

  it("sem as colunas de nome e turma, diz o que falta", () => {
    const r = lerPlanilha("Estudante;Ano\nBia;7\n");
    expect(r.ok).toBe(false);
  });
});

describe("importação da planilha", () => {
  const planilha = [
    "Matrícula;Nome;Turma",
    "2001;Ana Souza;7º A",
    "2002;Bruno Lima;7º A",
    ";Carla Dias;7 A", // sem "º": não acha a turma
    ";Davi Rocha;7º b", // maiúscula/minúscula não importa
    "2001;Ana Souza;7º A", // repetida
  ].join("\n");

  it("a prévia mostra o que vai acontecer e não grava nada", async () => {
    const r = await direcao.json("/v1/escola/importacao", { method: "POST", body: { csv: planilha, confirmar: false } });
    expect(r.status).toBe(200);
    expect(r.corpo.gravado).toBe(false);
    expect(r.corpo.resumo).toEqual({ novos: 3, entramNaTurma: 0, semMudanca: 0, erros: 2 });
    expect(r.corpo.linhas.find((l: { linha: number }) => l.linha === 4).erro).toContain("7 A");
    const alunos = await direcao.json(`/v1/escola/turmas/${turmaA}/alunos`);
    expect(alunos.corpo.alunos).toEqual([]);
  });

  it("confirmada, grava só as linhas sem erro", async () => {
    const r = await direcao.json("/v1/escola/importacao", { method: "POST", body: { csv: planilha, confirmar: true } });
    expect(r.corpo).toMatchObject({ gravado: true, resumo: { novos: 3, erros: 2 } });
    const a = await direcao.json(`/v1/escola/turmas/${turmaA}/alunos`);
    expect(a.corpo.alunos.map((x: { nome: string }) => x.nome)).toEqual(["Ana Souza", "Bruno Lima"]);
    expect(a.corpo.alunos.every((x: { codigo: string }) => x.codigo === "sem_codigo")).toBe(true);
    const b = await direcao.json(`/v1/escola/turmas/${turmaB}/alunos`);
    expect(b.corpo.alunos.map((x: { nome: string }) => x.nome)).toEqual(["Davi Rocha"]);
  });

  it("importar de novo não duplica ninguém", async () => {
    const r = await direcao.json("/v1/escola/importacao", { method: "POST", body: { csv: planilha, confirmar: true } });
    expect(r.corpo.resumo).toEqual({ novos: 0, entramNaTurma: 0, semMudanca: 3, erros: 2 });
    const { rows } = await dono.query("select count(*)::int as n from app.membros where escola_id = $1 and papel = 'aluno'", [escola]);
    expect(rows[0].n).toBe(3);
  });

  it("o aluno que muda de turma entra na nova (achado pela matrícula)", async () => {
    const r = await direcao.json("/v1/escola/importacao", {
      method: "POST",
      body: { csv: "Matrícula;Nome;Turma\n2002;Bruno Lima;7º B\n", confirmar: true },
    });
    expect(r.corpo.resumo.entramNaTurma).toBe(1);
  });

  it("a conta de login do aluno não tem e-mail de verdade e não recebe link", async () => {
    const { rows } = await dono.query(
      "select u.email from auth.usuario u join app.pessoas p on p.usuario_id = u.id where p.nome = 'Ana Souza'",
    );
    expect(rows[0].email).toMatch(/^aluno-[0-9a-f-]+@alunos\.invalid$/);
    const antes = caixa.length;
    await new Navegador().pedir("/api/auth/sign-in/magic-link", { method: "POST", body: { email: rows[0].email, callbackURL: "/" } });
    expect(caixa.length).toBe(antes);
  });

  it("o professor não importa (só a direção)", async () => {
    const r = await professor.json("/v1/escola/importacao", { method: "POST", body: { csv: planilha, confirmar: false } });
    expect(r.status).toBe(403);
  });
});

describe("códigos pessoais e entrada do aluno", () => {
  let codigoAna = "";

  it("o professor vê os alunos da própria turma, e não os da turma de outro", async () => {
    expect((await professor.json(`/v1/escola/turmas/${turmaA}/alunos`)).status).toBe(200);
    expect((await professor.json(`/v1/escola/turmas/${turmaB}/alunos`)).status).toBe(404);
  });

  it("o professor gera os códigos da turma; o banco não guarda o código", async () => {
    const r = await professor.json(`/v1/escola/turmas/${turmaA}/codigos`, { method: "POST", body: {} });
    expect(r.status).toBe(200);
    expect(r.corpo.codigos.map((c: { nome: string }) => c.nome)).toEqual(["Ana Souza", "Bruno Lima"]);
    codigoAna = r.corpo.codigos[0].codigo;
    const { rows } = await dono.query("select seletor, resumo from auth.codigo_aluno where revogado_em is null");
    const guardado = JSON.stringify(rows);
    expect(guardado).not.toContain(codigoAna.replace("-", ""));
    expect(guardado).not.toContain(codigoAna.slice(5));

    // Gerar de novo sem lista não mexe em quem já tem código.
    const de_novo = await professor.json(`/v1/escola/turmas/${turmaA}/codigos`, { method: "POST", body: {} });
    expect(de_novo.corpo.codigos).toEqual([]);
  });

  it("o aluno entra com o código digitado de qualquer jeito, e a sessão é curta", async () => {
    const { nav, status, corpo } = await entrarAluno(codigoAna.toLowerCase().replace("-", " "));
    expect(status).toBe(200);
    expect(corpo).toEqual({ escolaId: escola });
    // Cookie sem validade: some quando o navegador fecha.
    const cookieSessao = nav.ultimosCookies.find((c) => c.startsWith("atlas.session_token="))!;
    expect(cookieSessao).toMatch(/HttpOnly/i);
    expect(cookieSessao).not.toMatch(/Max-Age|Expires/i);

    const eu = await nav.json("/v1/aluno");
    expect(eu.status).toBe(200);
    expect(eu.corpo).toMatchObject({ nome: "Ana Souza", escola: "Escola Delta (fictícia)", turmas: [{ id: turmaA, nome: "7º A" }] });
    expect(new Date(eu.corpo.sessaoVenceEm).getTime()).toBeLessThanOrEqual(fimDoDia().getTime());
  });

  it("o aluno não vê os colegas nem as telas da equipe", async () => {
    const { nav } = await entrarAluno(codigoAna);
    expect((await nav.json(`/v1/escola/turmas/${turmaA}/alunos`)).status).toBe(403);
    expect((await nav.json("/v1/escola/membros")).status).toBe(403);
    expect((await nav.json("/v1/escola/convites")).status).toBe(403);
    expect((await nav.json("/v1/escola/importacao", { method: "POST", body: { csv: "x", confirmar: false } })).status).toBe(403);
  });

  it("sair encerra a sessão", async () => {
    const { nav } = await entrarAluno(codigoAna);
    await nav.pedir("/api/auth/sign-out", { method: "POST", body: {} });
    expect((await nav.json("/v1/aluno")).status).toBe(401);
  });

  it("código errado não entra e a resposta não diz se o começo existe", async () => {
    const inexistente = await entrarAluno("XXXX-XXXX");
    const comecoCerto = await entrarAluno(`${codigoAna.slice(0, 4)}-${codigoAna.slice(5) === "XXXX" ? "YYYY" : "XXXX"}`);
    expect(inexistente.status).toBe(401);
    expect(comecoCerto.status).toBe(401);
    expect(comecoCerto.corpo.message).toBe(inexistente.corpo.message);
  });

  it(`depois de ${ERROS_PARA_BLOQUEAR} erros seguidos, o código bloqueia, até mesmo o certo`, async () => {
    const r = await professor.json(`/v1/escola/turmas/${turmaA}/codigos`, { method: "POST", body: {} });
    expect(r.corpo.codigos).toEqual([]);
    const bruno = (await dono.query("select p.id from app.pessoas p where p.nome = 'Bruno Lima'")).rows[0].id;
    const codigoBruno = (
      await professor.json(`/v1/escola/turmas/${turmaA}/codigos`, { method: "POST", body: { pessoaIds: [bruno] } })
    ).corpo.codigos[0].codigo as string;
    const errado = `${codigoBruno.slice(0, 4)}-${codigoBruno.slice(5) === "XXXX" ? "YYYY" : "XXXX"}`;
    for (let i = 0; i < ERROS_PARA_BLOQUEAR; i++) expect((await entrarAluno(errado)).status).toBe(401);
    expect((await entrarAluno(codigoBruno)).status).toBe(403);

    const lista = await professor.json(`/v1/escola/turmas/${turmaA}/alunos`);
    expect(lista.corpo.alunos.find((a: { nome: string }) => a.nome === "Bruno Lima").codigo).toBe("bloqueado");

    // Gerar de novo (sem lista) pega quem está bloqueado; o código antigo deixa de valer.
    const novo = await professor.json(`/v1/escola/turmas/${turmaA}/codigos`, { method: "POST", body: {} });
    expect(novo.corpo.codigos.map((c: { nome: string }) => c.nome)).toEqual(["Bruno Lima"]);
    expect((await entrarAluno(novo.corpo.codigos[0].codigo)).status).toBe(200);
    expect((await entrarAluno(codigoBruno)).status).toBe(401);
  });

  it("o professor não gera código para aluno de turma que não é dele", async () => {
    const davi = (await dono.query("select id from app.pessoas where nome = 'Davi Rocha'")).rows[0].id;
    const r = await professor.json(`/v1/escola/turmas/${turmaB}/codigos`, { method: "POST", body: { pessoaIds: [davi] } });
    expect(r.status).toBe(404);
    const pelaTurmaDele = await professor.json(`/v1/escola/turmas/${turmaA}/codigos`, { method: "POST", body: { pessoaIds: [davi] } });
    expect(pelaTurmaDele.corpo.codigos).toEqual([]);
  });

  it("aluno tirado da escola não entra mais, mesmo com o código", async () => {
    const { codigos } = (
      await direcao.json(`/v1/escola/turmas/${turmaB}/codigos`, { method: "POST", body: {} })
    ).corpo as { codigos: { nome: string; codigo: string }[] };
    const davi = codigos.find((c) => c.nome === "Davi Rocha")!;
    expect((await entrarAluno(davi.codigo)).status).toBe(200);
    await dono.query("delete from app.alunos_turma where pessoa_id = (select id from app.pessoas where nome = 'Davi Rocha')");
    await dono.query("delete from app.membros where pessoa_id = (select id from app.pessoas where nome = 'Davi Rocha')");
    expect((await entrarAluno(davi.codigo)).status).toBe(401);
  });
});

describe("código da turma, com aprovação do professor", () => {
  let codigoTurma = "";

  it("o professor liga o código da turma; ele vence no fim do ano letivo", async () => {
    const r = await professor.json(`/v1/escola/turmas/${turmaA}/codigo-turma`, { method: "PUT", body: { ativo: true } });
    expect(r.status).toBe(200);
    expect(r.corpo.codigo).toMatch(new RegExp(`^[${ALFABETO}]{6}$`));
    expect(r.corpo.expiraEm).toBe(`${ANO + 1}-01-01T02:59:59.000Z`);
    codigoTurma = r.corpo.codigo;
  });

  it("o aluno fora da planilha pede entrada; fica pendente", async () => {
    const r = await new Navegador().json("/api/auth/aluno/pedir-entrada", {
      method: "POST",
      body: { codigoTurma: codigoTurma.toLowerCase(), nome: "  Elisa   Martins " },
    });
    expect(r).toEqual({ status: 200, corpo: { situacao: "pendente" } });
    const lista = await professor.json(`/v1/escola/turmas/${turmaA}/alunos`);
    expect(lista.corpo.pendentes).toBe(1);
  });

  it("outro professor não aprova pedido de turma que não é dele", async () => {
    const pedidos = await professor.json(`/v1/escola/turmas/${turmaA}/pedidos`);
    const id = pedidos.corpo.pedidos[0].id;
    // A turma B não é da professora: mesmo com o identificador do pedido, 404.
    const r = await professor.json(`/v1/escola/turmas/${turmaB}/pedidos/${id}/aprovar`, { method: "POST" });
    expect(r.status).toBe(404);
  });

  it("o professor aprova, recebe o código pessoal, e o aluno entra", async () => {
    const pedidos = await professor.json(`/v1/escola/turmas/${turmaA}/pedidos`);
    expect(pedidos.corpo.pedidos.map((p: { nome: string }) => p.nome)).toEqual(["Elisa Martins"]);
    const r = await professor.json(`/v1/escola/turmas/${turmaA}/pedidos/${pedidos.corpo.pedidos[0].id}/aprovar`, { method: "POST" });
    expect(r.status).toBe(200);
    expect(r.corpo.nome).toBe("Elisa Martins");
    const aluno = await entrarAluno(r.corpo.codigo);
    expect(aluno.status).toBe(200);
    expect((await aluno.nav.json("/v1/aluno")).corpo.turmas.map((t: { id: string }) => t.id)).toEqual([turmaA]);
    expect((await professor.json(`/v1/escola/turmas/${turmaA}/pedidos`)).corpo.pedidos).toEqual([]);
  });

  it("o professor recusa um pedido", async () => {
    await new Navegador().json("/api/auth/aluno/pedir-entrada", { method: "POST", body: { codigoTurma, nome: "Alguém Estranho" } });
    const id = (await professor.json(`/v1/escola/turmas/${turmaA}/pedidos`)).corpo.pedidos[0].id;
    expect((await professor.json(`/v1/escola/turmas/${turmaA}/pedidos/${id}`, { method: "DELETE" })).status).toBe(204);
    expect((await professor.json(`/v1/escola/turmas/${turmaA}/pedidos`)).corpo.pedidos).toEqual([]);
  });

  it("código desligado ou trocado não serve mais", async () => {
    await professor.json(`/v1/escola/turmas/${turmaA}/codigo-turma`, { method: "PUT", body: { ativo: false } });
    const desligado = await new Navegador().json("/api/auth/aluno/pedir-entrada", { method: "POST", body: { codigoTurma, nome: "Fulana" } });
    expect(desligado.status).toBe(404);

    const trocado = await professor.json(`/v1/escola/turmas/${turmaA}/codigo-turma`, { method: "PUT", body: { ativo: true, trocar: true } });
    expect(trocado.corpo.codigo).not.toBe(codigoTurma);
    const antigo = await new Navegador().json("/api/auth/aluno/pedir-entrada", { method: "POST", body: { codigoTurma, nome: "Fulana" } });
    expect(antigo.status).toBe(404);
  });

  it("turma de ano letivo encerrado não liga código", async () => {
    const velha = await direcao.json("/v1/escola/turmas", {
      method: "POST",
      body: { nome: "6º A", serie: "6º ano", etapa: "anos_finais", anoLetivo: ANO - 1 },
    });
    const r = await direcao.json(`/v1/escola/turmas/${velha.corpo.id}/codigo-turma`, { method: "PUT", body: { ativo: true } });
    expect(r.status).toBe(409);
  });
});

describe("outra escola", () => {
  it("a direção de outra escola não acha as turmas daqui", async () => {
    await criarEscola(dono, { escola: "Escola Épsilon (fictícia)", email: "direcao@epsilon.exemplo", nome: "Diretor Elias" });
    const outra = await entrar("direcao@epsilon.exemplo");
    expect((await outra.json(`/v1/escola/turmas/${turmaA}/alunos`)).status).toBe(404);
    expect((await outra.json(`/v1/escola/turmas/${turmaA}/codigos`, { method: "POST", body: {} })).status).toBe(404);
    expect((await outra.json(`/v1/escola/turmas/${turmaA}/pedidos`)).status).toBe(404);
  });
});
