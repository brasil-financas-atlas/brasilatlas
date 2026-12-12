// Perguntas da primeira visita: o aluno grava as próprias respostas, o servidor confere
// o diagnóstico, e só a escola certa (direção ou professor da turma) lê.
// Postgres real, papel atlas_api, Better Auth real.
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import pg from "pg";
import { criarApp } from "../src/app.js";
import { criarAutenticacao } from "../src/autenticacao.js";
import { comEscopo, criarBanco } from "../src/banco.js";
import { criarEscola } from "../src/criar-escola.js";
import type { Mensagem } from "../src/email.js";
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
  async json<T = any>(caminho: string, init: { method?: string; body?: unknown } = {}) {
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
    const texto = r.status === 204 ? "" : await r.text();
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
  const nav = new Navegador();
  const r = await nav.json("/api/auth/sign-in/codigo-aluno", { method: "POST", body: { codigo } });
  expect(r.status).toBe(200);
  return nav;
}

let direcao: Navegador;
let profA: Navegador;
let profB: Navegador;
let aluno: Navegador;
let colega: Navegador;
let pessoaAluno = "";

const respostas = {
  versao: 1,
  perfil: {
    proposito: "mundo",
    foco_mundo: "dinheiro",
    ano: "8ef",
    matematica: "dificuldade",
    dinheiro: "mesada",
    interesse: "juros",
    // Descartados: "negocio" é de outro objetivo e "nome" não é pergunta.
    negocio: "ideia",
    nome: "Lia",
  },
  diagnostico: [
    { id: "d1", resposta: "R$ 12" },
    { id: "d2", resposta: "180,00" },
    { id: "d3", resposta: "15" },
    { id: "d4", resposta: "" },
    { id: "d5", resposta: "cinco" },
  ],
};

beforeAll(async () => {
  await dono.connect();
  await criarEscola(dono, { escola: "Escola Ômega (fictícia)", email: "direcao@omega.exemplo", nome: "Diretora Olga" });
  direcao = await entrar("direcao@omega.exemplo");
  for (const [email, nome] of [
    ["paula@omega.exemplo", "Professora Paula"],
    ["rui@omega.exemplo", "Professor Rui"],
  ]) {
    await direcao.json("/v1/escola/convites", { method: "POST", body: { email, nome, papel: "professor" } });
  }
  profA = await entrar("paula@omega.exemplo");
  profB = await entrar("rui@omega.exemplo");
  const turma = (nome: string) => ({ nome, serie: "8º ano", etapa: "anos_finais", anoLetivo: ANO });
  const turmaA = (await profA.json("/v1/escola/turmas", { method: "POST", body: turma("8º A") })).corpo.id;
  await profB.json("/v1/escola/turmas", { method: "POST", body: turma("8º B") });
  await direcao.json("/v1/escola/importacao", {
    method: "POST",
    body: { csv: "Nome;Turma\nLia Prado;8º A\nTeo Ramos;8º A\n", confirmar: true },
  });
  const codigos = (await profA.json(`/v1/escola/turmas/${turmaA}/codigos`, { method: "POST", body: {} })).corpo.codigos;
  const lia = codigos.find((x: { nome: string }) => x.nome === "Lia Prado");
  pessoaAluno = lia.pessoaId;
  aluno = await entrarAluno(lia.codigo);
  colega = await entrarAluno(codigos.find((x: { nome: string }) => x.nome === "Teo Ramos").codigo);
});

afterAll(async () => {
  await dono.end();
  await banco.destroy();
});

describe("perguntas da primeira visita", () => {
  it("sem sessão não lê nem grava", async () => {
    const anonimo = new Navegador();
    expect((await anonimo.json("/v1/aluno/perguntas")).status).toBe(401);
    expect((await anonimo.json("/v1/aluno/perguntas", { method: "PUT", body: respostas })).status).toBe(401);
  });

  it("antes de responder, volta null", async () => {
    const r = await aluno.json("/v1/aluno/perguntas");
    expect(r.status).toBe(200);
    expect(r.corpo.respostas).toBeNull();
  });

  it("o servidor confere o diagnóstico e guarda só opções válidas do perfil", async () => {
    const r = await aluno.json("/v1/aluno/perguntas", { method: "PUT", body: respostas });
    expect(r.status).toBe(200);
    expect(r.corpo.acertos).toBe(3);
    expect(r.corpo.total).toBe(5);
    expect(r.corpo.perfil).toEqual({
      proposito: "mundo",
      foco_mundo: "dinheiro",
      objetivo: "vida",
      ano: "8ef",
      matematica: "dificuldade",
      dinheiro: "mesada",
      interesse: "juros",
    });
    expect(r.corpo.diagnostico.map((q: { confere: boolean }) => q.confere)).toEqual([true, true, false, false, true]);

    const lido = await aluno.json("/v1/aluno/perguntas");
    expect(lido.corpo.respostas.acertos).toBe(3);
  });

  it("responder de novo substitui", async () => {
    const r = await aluno.json("/v1/aluno/perguntas", {
      method: "PUT",
      body: { ...respostas, diagnostico: [...respostas.diagnostico.slice(0, 2), { id: "d3", resposta: "30" }] },
    });
    expect(r.corpo.acertos).toBe(3);
    const { rows } = await dono.query("select count(*)::int as n from app.perfil_inicial where pessoa_id = $1", [pessoaAluno]);
    expect(rows[0].n).toBe(1);
  });

  it("o colega da turma não vê as respostas do outro", async () => {
    const r = await colega.json("/v1/aluno/perguntas");
    expect(r.corpo.respostas).toBeNull();
  });

  it("equipe não usa a rota do aluno", async () => {
    expect((await profA.json("/v1/aluno/perguntas")).status).toBe(403);
    expect((await direcao.json("/v1/aluno/perguntas", { method: "PUT", body: respostas })).status).toBe(403);
  });

  it("regras do banco: professor da turma e direção leem, professor de outra turma não", async () => {
    const ler = async (papel: "direcao" | "profA" | "profB") => {
      const emails = { direcao: "direcao@omega.exemplo", profA: "paula@omega.exemplo", profB: "rui@omega.exemplo" };
      const { rows } = await dono.query(
        `select p.id as pessoa, m.escola_id as escola
           from app.pessoas p join auth.usuario u on u.id = p.usuario_id
           join app.membros m on m.pessoa_id = p.id
          where u.email = $1 limit 1`,
        [emails[papel]],
      );
      const { pessoa, escola } = rows[0];
      const achados = await comEscopo(banco, { escolaId: escola, pessoaId: pessoa, equipe: true }, (tx) =>
        tx.selectFrom("app.perfil_inicial").select("pessoa_id").where("pessoa_id", "=", pessoaAluno).execute(),
      );
      return achados.length;
    };
    expect(await ler("direcao")).toBe(1);
    expect(await ler("profA")).toBe(1);
    expect(await ler("profB")).toBe(0);
  });
});
