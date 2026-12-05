// Fluxo completo da fase 1, parte A, com a Better Auth de verdade e um Postgres real:
// escola criada pela equipe, direção entra pelo link do e-mail, aceita o convite,
// convida um professor, cada um cria turmas e só vê o que pode.
import { getMigrations } from "better-auth/db/migration";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.js";
import { criarAutenticacao } from "../src/autenticacao.js";
import { criarBanco } from "../src/banco.js";
import { criarEscola } from "../src/criar-escola.js";
import type { Mensagem } from "../src/email.js";
import { criarRegistro } from "../src/registro.js";
import { contaBetterAuth } from "../src/sessao.js";

const URL_APP = "http://localhost:5173";
const banco = criarBanco(inject("urlApi"), 3);
const dono = new pg.Client({ connectionString: inject("urlAdmin") });

const caixa: Mensagem[] = [];
const auth = criarAutenticacao({
  banco,
  segredo: "segredo-de-teste-com-mais-de-32-caracteres",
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
  pimentaCodigos: "segredo-de-teste-com-mais-de-32-caracteres",
  auth,
});

const EMAIL_DIRECAO = "direcao@gama.exemplo";
const EMAIL_PROFESSOR = "Professor.Hugo@Gama.Exemplo"; // maiúsculas de propósito
let escolaGama = "";

beforeAll(async () => {
  await dono.connect();
  escolaGama = (await criarEscola(dono, { escola: "Escola Gama (fictícia)", email: EMAIL_DIRECAO, nome: "Diretora Gilda" }))
    .escolaId;
});
afterAll(async () => {
  await dono.end();
  await banco.destroy();
});

// ---------------------------------------------------------------------------
// Ajudantes: um "navegador" mínimo que guarda o cookie de sessão.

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
    const novos = r.headers.getSetCookie().map((c) => c.split(";")[0]!);
    if (novos.length) {
      const atuais = new Map(this.cookie.split("; ").filter(Boolean).map((c) => [c.split("=")[0]!, c]));
      for (const c of novos) atuais.set(c.split("=")[0]!, c);
      this.cookie = [...atuais.values()].filter((c) => !c.endsWith("=")).join("; ");
    }
    return r;
  }
  async json<T = any>(caminho: string, init: { method?: string; body?: unknown } = {}) {
    const r = await this.pedir(caminho, init);
    return { status: r.status, corpo: (r.status === 204 ? null : await r.json()) as T };
  }
}

/** Pede o link, lê o e-mail falso e abre o link, como a pessoa faria. */
async function entrar(email: string) {
  const nav = new Navegador();
  const antes = caixa.length;
  const r = await nav.pedir("/api/auth/sign-in/magic-link", { method: "POST", body: { email, callbackURL: "/" } });
  expect(r.status).toBe(200);
  const mensagem = caixa.slice(antes).find((m) => m.para.toLowerCase() === email.toLowerCase());
  expect(mensagem, `e-mail para ${email}`).toBeDefined();
  const link = new URL(mensagem!.texto.match(/https?:\/\/\S+/)![0]);
  const aberto = await nav.pedir(link.pathname + link.search);
  expect(aberto.status).toBe(302);
  expect(nav.cookie).toContain("atlas.session_token");
  return { nav, link };
}

// ---------------------------------------------------------------------------

describe("esquema da Better Auth", () => {
  it("a migração tem todas as tabelas e colunas que a Better Auth espera", async () => {
    const { toBeCreated, toBeAdded } = await getMigrations(auth.options);
    expect(toBeCreated.map((t) => t.table)).toEqual([]);
    expect(toBeAdded.map((t) => ({ tabela: t.table, colunas: Object.keys(t.fields) }))).toEqual([]);
  });
});

describe("entrar pelo link do e-mail", () => {
  it("e-mail sem convite: responde igual, mas nenhum link é enviado", async () => {
    const nav = new Navegador();
    const antes = caixa.length;
    const r = await nav.pedir("/api/auth/sign-in/magic-link", {
      method: "POST",
      body: { email: "intrusa@exemplo.invalid", callbackURL: "/" },
    });
    expect(r.status).toBe(200);
    expect(caixa.length).toBe(antes);
  });

  it("sem login, as rotas da conta devolvem 401", async () => {
    expect((await new Navegador().pedir("/v1/eu")).status).toBe(401);
  });

  it("o link vale uma vez só", async () => {
    const { link } = await entrar(EMAIL_DIRECAO);
    const outro = new Navegador();
    const r = await outro.pedir(link.pathname + link.search);
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toContain("error=");
    expect(outro.cookie).not.toContain("atlas.session_token");
  });
});

describe("da escola nova até as turmas", () => {
  let direcao: Navegador;
  let professor: Navegador;
  let pessoaProfessor = "";
  let turmaDoProfessor = "";
  let turmaDaDirecao = "";

  it("a direção entra, vê o convite e o aceita", async () => {
    direcao = (await entrar(EMAIL_DIRECAO)).nav;
    const eu = await direcao.json("/v1/eu");
    expect(eu.status).toBe(200);
    expect(eu.corpo).toMatchObject({ email: EMAIL_DIRECAO, nome: null, escolaAtual: null, escolas: [] });
    expect(eu.corpo.convites).toHaveLength(1);
    expect(eu.corpo.convites[0]).toMatchObject({ escola: "Escola Gama (fictícia)", papel: "direcao" });

    const aceito = await direcao.json(`/v1/eu/convites/${eu.corpo.convites[0].id}/aceitar`, { method: "POST" });
    expect(aceito).toEqual({ status: 200, corpo: { escolaId: escolaGama } });

    const depois = await direcao.json("/v1/eu");
    expect(depois.corpo).toMatchObject({
      nome: "Diretora Gilda",
      escolaAtual: escolaGama,
      escolas: [{ id: escolaGama, nome: "Escola Gama (fictícia)", papeis: ["direcao"] }],
      convites: [],
    });
  });

  it("aceitar o mesmo convite de novo: 410", async () => {
    const convites = await dono.query("select id from app.convites where escola_id = $1", [escolaGama]);
    const r = await direcao.json(`/v1/eu/convites/${convites.rows[0].id}/aceitar`, { method: "POST" });
    expect(r.status).toBe(410);
  });

  it("a direção convida um professor e o e-mail sai", async () => {
    const antes = caixa.length;
    const r = await direcao.json("/v1/escola/convites", {
      method: "POST",
      body: { email: EMAIL_PROFESSOR, nome: "Professor Hugo", papel: "professor" },
    });
    expect(r.status).toBe(201);
    expect(r.corpo).toMatchObject({ papel: "professor", situacao: "aberto" });
    expect(caixa.slice(antes).map((m) => m.para)).toEqual([EMAIL_PROFESSOR.toLowerCase()]);
    expect(caixa.at(-1)!.texto).toContain(`${URL_APP}/#/entrar`);

    const lista = await direcao.json("/v1/escola/convites");
    expect(lista.corpo.convites.map((c: { situacao: string }) => c.situacao).sort()).toEqual(["aceito", "aberto"].sort());
  });

  it("convite repetido em aberto: 409", async () => {
    const r = await direcao.json("/v1/escola/convites", {
      method: "POST",
      body: { email: EMAIL_PROFESSOR.toLowerCase(), nome: "Professor Hugo", papel: "professor" },
    });
    expect(r.status).toBe(409);
  });

  it("o professor entra (maiúsculas no e-mail não atrapalham), aceita e cria uma turma", async () => {
    professor = (await entrar(EMAIL_PROFESSOR)).nav;
    const eu = await professor.json("/v1/eu");
    expect(eu.corpo.convites).toHaveLength(1);
    await professor.json(`/v1/eu/convites/${eu.corpo.convites[0].id}/aceitar`, { method: "POST" });

    const turma = await professor.json("/v1/escola/turmas", {
      method: "POST",
      body: { nome: "7º A", serie: "7º ano", etapa: "anos_finais", anoLetivo: 2027 },
    });
    expect(turma.status).toBe(201);
    turmaDoProfessor = turma.corpo.id;

    const membros = await direcao.json("/v1/escola/membros");
    pessoaProfessor = membros.corpo.membros.find((m: { nome: string }) => m.nome === "Professor Hugo").pessoaId;
    expect(pessoaProfessor).toBeTruthy();
  });

  it("o professor não convida ninguém", async () => {
    const r = await professor.json("/v1/escola/convites", {
      method: "POST",
      body: { email: "outra@gama.exemplo", nome: "Outra", papel: "direcao" },
    });
    expect(r.status).toBe(403);
  });

  it("a direção vê todas as turmas; o professor, só as suas", async () => {
    const criada = await direcao.json("/v1/escola/turmas", {
      method: "POST",
      body: { nome: "8º B", serie: "8º ano", etapa: "anos_finais", anoLetivo: 2027 },
    });
    turmaDaDirecao = criada.corpo.id;

    const daDirecao = await direcao.json("/v1/escola/turmas");
    expect(daDirecao.corpo.turmas.map((t: { id: string }) => t.id).sort()).toEqual([turmaDoProfessor, turmaDaDirecao].sort());

    const doProfessor = await professor.json("/v1/escola/turmas");
    expect(doProfessor.corpo.turmas.map((t: { id: string }) => t.id)).toEqual([turmaDoProfessor]);
  });

  it("o professor não se põe na turma de outro", async () => {
    const r = await professor.json(`/v1/escola/turmas/${turmaDaDirecao}/professores`, {
      method: "POST",
      body: { pessoaId: pessoaProfessor },
    });
    expect(r.status).toBe(403);
  });

  it("a direção põe o professor na outra turma, e ele passa a vê-la", async () => {
    const r = await direcao.json(`/v1/escola/turmas/${turmaDaDirecao}/professores`, {
      method: "POST",
      body: { pessoaId: pessoaProfessor },
    });
    expect(r.status).toBe(204);
    const doProfessor = await professor.json("/v1/escola/turmas");
    expect(doProfessor.corpo.turmas).toHaveLength(2);
  });

  it("turma ou professor de outra escola: 404", async () => {
    const ids = inject("ids");
    const r = await direcao.json(`/v1/escola/turmas/${turmaDaDirecao}/professores`, {
      method: "POST",
      body: { pessoaId: ids.professorA },
    });
    expect(r.status).toBe(404);
  });

  it("escolher uma escola de que não faz parte: 403", async () => {
    const ids = inject("ids");
    const r = await professor.json("/v1/eu/escola", { method: "POST", body: { escolaId: ids.escolaA } });
    expect(r.status).toBe(403);
  });

  it("aceitar o convite de outra pessoa: 404", async () => {
    const outro = await direcao.json("/v1/escola/convites", {
      method: "POST",
      body: { email: "ivo@gama.exemplo", nome: "Ivo", papel: "professor" },
    });
    const r = await professor.json(`/v1/eu/convites/${outro.corpo.id}/aceitar`, { method: "POST" });
    expect(r.status).toBe(404);
  });

  it("convite vencido: 410", async () => {
    await dono.query("update app.convites set expira_em = now() - interval '1 minute' where email = 'ivo@gama.exemplo'");
    const { nav } = await entrar("ivo@gama.exemplo");
    const vencido = await dono.query("select id from app.convites where email = 'ivo@gama.exemplo'");
    expect((await nav.json("/v1/eu")).corpo.convites).toEqual([]);
    const r = await nav.json(`/v1/eu/convites/${vencido.rows[0].id}/aceitar`, { method: "POST" });
    expect(r.status).toBe(410);
  });

  it("a direção cancela um convite em aberto", async () => {
    const novo = await direcao.json("/v1/escola/convites", {
      method: "POST",
      body: { email: "julia@gama.exemplo", nome: "Júlia", papel: "professor" },
    });
    expect((await direcao.json(`/v1/escola/convites/${novo.corpo.id}`, { method: "DELETE" })).status).toBe(204);
    expect((await direcao.json(`/v1/escola/convites/${novo.corpo.id}`, { method: "DELETE" })).status).toBe(404);
  });

  it("tudo ficou na auditoria, só na escola Gama", async () => {
    const r = await dono.query<{ acao: string; escola_id: string }>("select acao, escola_id from app.auditoria where escola_id = $1", [
      escolaGama,
    ]);
    const acoes = new Set(r.rows.map((l) => l.acao));
    for (const a of ["escola_criada", "convite_aceito", "convite_criado", "turma_criada", "professor_na_turma", "convite_cancelado"]) {
      expect(acoes, a).toContain(a);
    }
  });

  it("sair encerra a sessão", async () => {
    expect((await professor.pedir("/api/auth/sign-out", { method: "POST", body: {} })).status).toBe(200);
    expect((await professor.pedir("/v1/eu")).status).toBe(401);
  });
});
