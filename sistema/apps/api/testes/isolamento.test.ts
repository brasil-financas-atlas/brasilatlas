// Testes das duas escolas: provam que o banco não deixa uma escola ver nem mexer em dados de outra,
// mesmo que o código do servidor erre. Usam o mesmo usuário de login do servidor (papel atlas_api).
import { sql } from "kysely";
import { afterAll, describe, expect, inject, it } from "vitest";
import pg from "pg";
import { comConta, comEscopo, criarBanco, type Escopo } from "../src/banco.js";

const ids = inject("ids");
const banco = criarBanco(inject("urlApi"), 1); // uma conexão só: prova que o escopo não vaza entre pedidos
afterAll(() => banco.destroy());

// Professor é da equipe: o servidor marca app.equipe (escopo.ts) e ele lê os membros da escola.
const escopoA: Escopo = { escolaId: ids.escolaA, pessoaId: ids.professorA, equipe: true };
const escopoAlunoA: Escopo = { escolaId: ids.escolaA, pessoaId: ids.alunoA };

describe("sem escopo", () => {
  it("não vê nenhuma linha de nenhuma tabela do esquema app (lista tirada do catálogo)", async () => {
    // O dono lista as tabelas; o servidor tenta ler cada uma sem escopo.
    const dono = new pg.Client({ connectionString: inject("urlAdmin") });
    await dono.connect();
    const { rows } = await dono.query<{ tabela: string }>(
      "select tablename as tabela from pg_tables where schemaname = 'app' order by 1",
    );
    // Garante que há linhas para esconder em cada tabela que importa.
    const contagens = await dono.query<{ n: string }>("select count(*) as n from app.membros");
    await dono.end();
    expect(Number(contagens.rows[0]!.n)).toBeGreaterThan(0);
    expect(rows.map((r) => r.tabela)).toEqual(expect.arrayContaining(["convites", "turmas", "professores_turma", "alunos_turma"]));
    for (const { tabela } of rows) {
      const linhas = await sql`select * from ${sql.table(`app.${tabela}`)}`.execute(banco);
      expect(linhas.rows, tabela).toHaveLength(0);
    }
  });
});

describe("pessoa em duas escolas", () => {
  const escopoDiretoraA: Escopo = { escolaId: ids.escolaA, pessoaId: ids.diretoraAB };

  it("com a escola A escolhida, não vê nada da escola B, nem a própria participação lá", async () => {
    const { membros, escolas } = await comEscopo(banco, escopoDiretoraA, async (tx) => ({
      membros: await tx.selectFrom("app.membros").select("escola_id").execute(),
      escolas: await tx.selectFrom("app.escolas").select("id").execute(),
    }));
    expect(new Set(membros.map((m) => m.escola_id))).toEqual(new Set([ids.escolaA]));
    expect(escolas.map((e) => e.id)).toEqual([ids.escolaA]);
  });

  it("sem escola escolhida, vê as próprias escolas e nada mais", async () => {
    const r = await comConta(
      banco,
      { usuarioId: "01900000-0000-7000-8000-0000000000ff", email: "elisa@exemplo.invalid", pessoaId: ids.diretoraAB },
      async (tx) => ({
        membros: await tx.selectFrom("app.membros").select(["escola_id", "pessoa_id"]).execute(),
        escolas: await tx.selectFrom("app.escolas").select("id").execute(),
        turmas: await tx.selectFrom("app.turmas").select("id").execute(),
      }),
    );
    expect(r.membros.every((m) => m.pessoa_id === ids.diretoraAB)).toBe(true);
    expect(r.escolas.map((e) => e.id).sort()).toEqual([ids.escolaA, ids.escolaB].sort());
    expect(r.turmas).toEqual([]);
  });
});

describe("turmas por papel", () => {
  it("o aluno não cria turma", async () => {
    await expect(
      comEscopo(banco, { escolaId: ids.escolaA, pessoaId: ids.alunoA }, (tx) =>
        tx
          .insertInto("app.turmas")
          .values({ id: crypto.randomUUID(), escola_id: ids.escolaA, nome: "X", serie: "6º", etapa: "anos_finais", ano_letivo: 2027 })
          .execute(),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("ninguém cria turma em outra escola", async () => {
    await expect(
      comEscopo(banco, { escolaId: ids.escolaA, pessoaId: ids.diretoraAB }, (tx) =>
        tx
          .insertInto("app.turmas")
          .values({ id: crypto.randomUUID(), escola_id: ids.escolaB, nome: "X", serie: "6º", etapa: "anos_finais", ano_letivo: 2027 })
          .execute(),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("o professor não põe outra pessoa como professora de uma turma", async () => {
    const turma = crypto.randomUUID();
    await comEscopo(banco, { escolaId: ids.escolaA, pessoaId: ids.diretoraAB }, (tx) =>
      tx
        .insertInto("app.turmas")
        .values({ id: turma, escola_id: ids.escolaA, nome: "6º C", serie: "6º", etapa: "anos_finais", ano_letivo: 2027 })
        .execute(),
    );
    await expect(
      comEscopo(banco, escopoA, (tx) =>
        tx
          .insertInto("app.professores_turma")
          .values({ turma_id: turma, escola_id: ids.escolaA, pessoa_id: ids.alunoA })
          .execute(),
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("escopo da escola A", () => {
  it("vê só a própria escola", async () => {
    const escolas = await comEscopo(banco, escopoA, (tx) => tx.selectFrom("app.escolas").select("id").execute());
    expect(escolas.map((e) => e.id)).toEqual([ids.escolaA]);
  });

  it("vê só membros e pessoas da escola A", async () => {
    const { membros, pessoas } = await comEscopo(banco, escopoA, async (tx) => ({
      membros: await tx.selectFrom("app.membros").select(["escola_id", "pessoa_id"]).execute(),
      pessoas: await tx.selectFrom("app.pessoas").select("id").execute(),
    }));
    expect(membros.length).toBeGreaterThan(0);
    expect(membros.every((m) => m.escola_id === ids.escolaA)).toBe(true);
    const vistas = pessoas.map((p) => p.id).sort();
    expect(vistas).toEqual([ids.professorA, ids.alunoA, ids.diretoraAB].sort());
    expect(vistas).not.toContain(ids.professorB);
    expect(vistas).not.toContain(ids.alunoB);
  });

  it("não acha a escola B nem pelo identificador", async () => {
    const b = await comEscopo(banco, escopoA, (tx) =>
      tx.selectFrom("app.escolas").select("id").where("id", "=", ids.escolaB).execute(),
    );
    expect(b).toHaveLength(0);
  });

  it("não consegue pôr alguém na escola B", async () => {
    await expect(
      comEscopo(banco, escopoA, (tx) =>
        tx.insertInto("app.membros").values({ escola_id: ids.escolaB, pessoa_id: ids.alunoA, papel: "aluno" }).execute(),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("não consegue apagar membros da escola B", async () => {
    const r = await comEscopo(banco, escopoA, (tx) =>
      tx.deleteFrom("app.membros").where("escola_id", "=", ids.escolaB).executeTakeFirst(),
    );
    expect(r.numDeletedRows).toBe(0n);
  });

  it("não consegue renomear a escola B", async () => {
    const r = await comEscopo(banco, escopoA, (tx) =>
      tx.updateTable("app.escolas").set({ nome: "Invadida" }).where("id", "=", ids.escolaB).executeTakeFirst(),
    );
    expect(r.numUpdatedRows).toBe(0n);
  });

  it("não tem permissão para alterar pessoas", async () => {
    await expect(
      comEscopo(banco, escopoA, (tx) =>
        tx.updateTable("app.pessoas").set({ nome: "Outro" }).where("id", "=", ids.alunoA).execute(),
      ),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("aluno com sessão", () => {
  it("vê só a si mesmo entre membros e pessoas", async () => {
    const r = await comEscopo(banco, escopoAlunoA, async (tx) => ({
      membros: await tx.selectFrom("app.membros").select("pessoa_id").execute(),
      pessoas: await tx.selectFrom("app.pessoas").select("id").execute(),
    }));
    expect(r.membros.map((m) => m.pessoa_id)).toEqual([ids.alunoA]);
    expect(r.pessoas.map((p) => p.id)).toEqual([ids.alunoA]);
  });

  it("a marca de equipe não vale se o servidor não a puser (aluno sem equipe não lê ninguém)", async () => {
    const semMarca = await comEscopo(banco, { ...escopoA, equipe: false }, (tx) =>
      tx.selectFrom("app.membros").select("pessoa_id").execute(),
    );
    expect(semMarca.map((m) => m.pessoa_id)).toEqual([ids.professorA]);
  });

  it("não lê convites nem auditoria da escola", async () => {
    const r = await comEscopo(banco, escopoAlunoA, async (tx) => ({
      convites: await tx.selectFrom("app.convites").select("id").execute(),
      auditoria: await tx.selectFrom("app.auditoria").select("id").execute(),
    }));
    expect(r.convites).toEqual([]);
    expect(r.auditoria).toEqual([]);
  });

  it("não se põe na escola com outro papel nem põe ninguém", async () => {
    await expect(
      comEscopo(banco, escopoAlunoA, (tx) =>
        tx.insertInto("app.membros").values({ escola_id: ids.escolaA, pessoa_id: ids.alunoA, papel: "direcao" }).execute(),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      comEscopo(banco, escopoAlunoA, (tx) =>
        tx.insertInto("app.membros").values({ escola_id: ids.escolaA, pessoa_id: ids.professorB, papel: "aluno" }).execute(),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("não cria convite", async () => {
    await expect(
      comEscopo(banco, escopoAlunoA, (tx) =>
        tx
          .insertInto("app.convites")
          .values({ escola_id: ids.escolaA, email: "x@exemplo.invalid", nome: "X", papel: "direcao", expira_em: new Date(Date.now() + 1e6) })
          .execute(),
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("professor", () => {
  it("não lê a auditoria (só a direção)", async () => {
    const r = await comEscopo(banco, escopoA, (tx) => tx.selectFrom("app.auditoria").select("id").execute());
    expect(r).toEqual([]);
  });

  it("não põe ninguém como direção", async () => {
    await expect(
      comEscopo(banco, escopoA, (tx) =>
        tx.insertInto("app.membros").values({ escola_id: ids.escolaA, pessoa_id: ids.alunoA, papel: "direcao" }).execute(),
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("auditoria", () => {
  it("grava em nome da própria pessoa e da própria escola", async () => {
    await comEscopo(banco, escopoA, (tx) =>
      tx.insertInto("app.auditoria").values({ escola_id: ids.escolaA, pessoa_id: ids.professorA, acao: "teste" }).execute(),
    );
    const vistas = await comEscopo(banco, { escolaId: ids.escolaA, pessoaId: ids.diretoraAB, equipe: true }, (tx) =>
      tx.selectFrom("app.auditoria").select("acao").execute(),
    );
    expect(vistas.map((v) => v.acao)).toContain("teste");
  });

  it("não grava em nome de outra pessoa nem de outra escola", async () => {
    await expect(
      comEscopo(banco, escopoA, (tx) =>
        tx.insertInto("app.auditoria").values({ escola_id: ids.escolaA, pessoa_id: ids.alunoA, acao: "falso" }).execute(),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      comEscopo(banco, escopoA, (tx) =>
        tx.insertInto("app.auditoria").values({ escola_id: ids.escolaB, pessoa_id: ids.professorA, acao: "falso" }).execute(),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("não pode ser alterada nem apagada", async () => {
    await expect(
      comEscopo(banco, escopoA, (tx) => tx.updateTable("app.auditoria").set({ acao: "x" }).execute()),
    ).rejects.toThrow(/permission denied/);
    await expect(
      comEscopo(banco, escopoA, (tx) => tx.deleteFrom("app.auditoria").execute()),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("comEscopo", () => {
  it("o escopo some ao fim da transação (a conexão volta limpa ao pool)", async () => {
    await comEscopo(banco, escopoA, (tx) => tx.selectFrom("app.escolas").select("id").execute());
    const depois = await sql<{ escola: string | null }>`select app.escola_atual() as escola`.execute(banco);
    expect(depois.rows[0]?.escola).toBeNull();
    expect(await banco.selectFrom("app.escolas").select("id").execute()).toHaveLength(0);
  });

  it("o escopo some mesmo quando o trabalho falha", async () => {
    await expect(
      comEscopo(banco, escopoA, async () => {
        throw new Error("falha proposital");
      }),
    ).rejects.toThrow("falha proposital");
    expect(await banco.selectFrom("app.escolas").select("id").execute()).toHaveLength(0);
  });

  it("recusa identificadores que não são UUID antes de ir ao banco", async () => {
    await expect(
      comEscopo(banco, { escolaId: "' or 1=1 --", pessoaId: ids.professorA }, async () => 1),
    ).rejects.toThrow("Escopo inválido");
  });

  it("o servidor não consegue trocar de papel para fugir da regra", async () => {
    const superusuario = new URL(inject("urlAdmin")).username;
    await expect(sql`set role ${sql.id(superusuario)}`.execute(banco)).rejects.toThrow(/permission denied/);
  });
});
