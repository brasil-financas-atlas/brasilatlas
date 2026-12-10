/*
 * Auditoria de segurança (Tarefa 18c) — testes de integração com Postgres/RLS (requer Docker).
 * Roda junto com `pnpm --filter @atlas/api run testar` quando o contêiner Postgres está disponível.
 */
import { sql } from "kysely";
import { afterAll, describe, expect, inject, it } from "vitest";
import { comEscopo, criarBanco, type Escopo } from "../src/banco.js";

const ids = inject("ids");
const banco = criarBanco(inject("urlApi"), 1);
afterAll(() => banco.destroy());

const escopoProfA: Escopo = { escolaId: ids.escolaA, pessoaId: ids.professorA, equipe: true };
const escopoDirA: Escopo = { escolaId: ids.escolaA, pessoaId: ids.diretoraAB, equipe: true };
const escopoDirB: Escopo = { escolaId: ids.escolaB, pessoaId: ids.diretoraAB, equipe: true };

describe("RLS (Tarefa 18c): auto-atribuição em professores_turma, leciona e isolamento entre turmas", () => {
  it("PROVA VULNERABILIDADE (RLS): professor consegue inserir a si mesmo em turma de outro docente na mesma escola", async () => {
    const turmaAlheia = crypto.randomUUID();
    await comEscopo(banco, escopoDirA, (tx) =>
      tx
        .insertInto("app.turmas")
        .values({
          id: turmaAlheia,
          escola_id: ids.escolaA,
          nome: "9º Z (outra docência)",
          serie: "9º ano",
          etapa: "anos_finais",
          ano_letivo: 2027,
        })
        .execute(),
    );

    // Antes: professorA não vê a turma nem leciona nela.
    const antes = await comEscopo(banco, escopoProfA, (tx) =>
      tx.selectFrom("app.turmas").select("id").where("id", "=", turmaAlheia).execute(),
    );
    expect(antes).toHaveLength(0);

    // Política professores_turma_criar permite auto-inserção em qualquer turma existente da escola.
    await comEscopo(banco, escopoProfA, (tx) =>
      tx
        .insertInto("app.professores_turma")
        .values({ turma_id: turmaAlheia, escola_id: ids.escolaA, pessoa_id: ids.professorA })
        .execute(),
    );

    // Depois: professorA passa a enxergar a turma e app.leciona(turmaAlheia) vira true.
    const depois = await comEscopo(banco, escopoProfA, (tx) =>
      tx
        .selectFrom("app.turmas")
        .select(["id", sql<boolean>`app.leciona(id)`.as("leciona")])
        .where("id", "=", turmaAlheia)
        .execute(),
    );
    expect(depois).toEqual([{ id: turmaAlheia, leciona: true }]);
  });

  it("DESCARTA SUSPEITA (RLS): app.leciona(id) não vaza turma de outra escola nem retorna true sem vínculo", async () => {
    const turmaB = crypto.randomUUID();
    await comEscopo(banco, escopoDirB, (tx) =>
      tx
        .insertInto("app.turmas")
        .values({
          id: turmaB,
          escola_id: ids.escolaB,
          nome: "7º B",
          serie: "7º ano",
          etapa: "anos_finais",
          ano_letivo: 2027,
        })
        .execute(),
    );

    const r = await comEscopo(banco, escopoProfA, async (tx) => {
      const lec = await sql<{ ok: boolean }>`select app.leciona(${turmaB}::uuid) as ok`.execute(tx);
      return lec.rows[0]?.ok;
    });
    expect(r).toBe(false);
  });

  it("PROVA VULNERABILIDADE (RLS): professor sem turma lê alunos de toda a escola via app.membros + app.pessoas", async () => {
    const alunosVistos = await comEscopo(banco, escopoProfA, (tx) =>
      tx
        .selectFrom("app.membros as m")
        .innerJoin("app.pessoas as p", "p.id", "m.pessoa_id")
        .select(["p.id", "p.nome"])
        .where("m.papel", "=", "aluno")
        .execute(),
    );
    expect(alunosVistos.some((a) => a.id === ids.alunoA)).toBe(true);
  });
});
