import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { sql } from "kysely";
import { comEscopo, etapas, type Banco } from "../banco.js";
import { exigirEscopo } from "../escopo.js";
import { problema, respostaProblema } from "../problema.js";
import type { BuscarSessao } from "../sessao.js";
import type { AmbienteApp } from "../tipos-app.js";

// Turmas. A direção vê todas; o professor vê só as suas (regra no banco, turmas_ler).
// O professor que cria uma turma entra nela como professor.

const Turma = z
  .object({
    id: z.uuid(),
    nome: z.string(),
    serie: z.string(),
    etapa: z.enum(etapas),
    anoLetivo: z.number().int(),
    leciona: z.boolean().optional(),
  })
  .openapi("Turma");

const NovaTurma = z
  .object({
    nome: z.string().trim().min(1).max(100),
    serie: z.string().trim().min(1).max(50),
    etapa: z.enum(etapas),
    anoLetivo: z.number().int().min(2020).max(2100),
  })
  .openapi("NovaTurma");

const IdNoCaminho = z.object({ id: z.uuid().openapi({ param: { name: "id", in: "path" } }) });

const rotaListar = createRoute({
  method: "get",
  path: "/v1/escola/turmas",
  tags: ["escola"],
  summary: "Turmas que a pessoa pode ver",
  responses: {
    200: { description: "Turmas, do ano mais recente", content: { "application/json": { schema: z.object({ turmas: z.array(Turma) }) } } },
    401: respostaProblema("Sem sessão"),
    403: respostaProblema("Sem permissão"),
  },
});

const rotaCriar = createRoute({
  method: "post",
  path: "/v1/escola/turmas",
  tags: ["escola"],
  summary: "Cria uma turma (direção ou professor)",
  request: { body: { content: { "application/json": { schema: NovaTurma } }, required: true } },
  responses: {
    201: { description: "Turma criada", content: { "application/json": { schema: Turma } } },
    400: respostaProblema("Pedido inválido"),
    401: respostaProblema("Sem sessão"),
    403: respostaProblema("Sem permissão"),
  },
});

const rotaProfessor = createRoute({
  method: "post",
  path: "/v1/escola/turmas/{id}/professores",
  tags: ["escola"],
  summary: "Põe um professor da escola numa turma (só direção)",
  request: {
    params: IdNoCaminho,
    body: { content: { "application/json": { schema: z.object({ pessoaId: z.uuid() }) } }, required: true },
  },
  responses: {
    204: { description: "Professor na turma" },
    401: respostaProblema("Sem sessão"),
    403: respostaProblema("Sem permissão"),
    404: respostaProblema("Turma ou professor não encontrado"),
  },
});

export function rotasTurmas(banco: Banco, buscarSessao: BuscarSessao) {
  const app = new OpenAPIHono<AmbienteApp>();
  // Atenção: no Hono, "/turmas/*" também casa com "/turmas"; por isso o caminho com :id.
  app.use("/v1/escola/turmas", exigirEscopo(banco, buscarSessao, ["direcao", "professor"]));
  app.use("/v1/escola/turmas/:id/professores", exigirEscopo(banco, buscarSessao, ["direcao"]));

  app.openapi(rotaListar, async (c) => {
    const linhas = await comEscopo(banco, c.get("escopo"), (tx) =>
      tx
        .selectFrom("app.turmas")
        .select(["id", "nome", "serie", "etapa", "ano_letivo", sql<boolean>`app.leciona(id)`.as("leciona")])
        .orderBy("ano_letivo", "desc")
        .orderBy("nome")
        .limit(500)
        .execute(),
    );
    return c.json({ turmas: linhas.map(({ ano_letivo, ...t }) => ({ ...t, anoLetivo: ano_letivo })) }, 200);
  });

  app.openapi(rotaCriar, async (c) => {
    const escopo = c.get("escopo");
    const { nome, serie, etapa, anoLetivo } = c.req.valid("json");
    const ehProfessor = c.get("papeis").includes("professor");
    const id = await comEscopo(banco, escopo, async (tx) => {
      // O identificador vem antes: o professor só "vê" a turma depois de estar nela.
      const id = (await sql<{ id: string }>`select uuidv7() as id`.execute(tx)).rows[0]!.id;
      await tx.insertInto("app.turmas").values({ id, escola_id: escopo.escolaId, nome, serie, etapa, ano_letivo: anoLetivo }).execute();
      if (ehProfessor) {
        await tx
          .insertInto("app.professores_turma")
          .values({ turma_id: id, escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId })
          .execute();
      }
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: "turma_criada", alvo: id })
        .execute();
      return id;
    });
    return c.json({ id, nome, serie, etapa, anoLetivo, leciona: ehProfessor }, 201);
  });

  app.openapi(rotaProfessor, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const { pessoaId } = c.req.valid("json");
    const ok = await comEscopo(banco, escopo, async (tx) => {
      const turma = await tx.selectFrom("app.turmas").select("id").where("id", "=", id).executeTakeFirst();
      const professor = await tx
        .selectFrom("app.membros")
        .select("pessoa_id")
        .where("pessoa_id", "=", pessoaId)
        .where("papel", "=", "professor")
        .executeTakeFirst();
      if (!turma || !professor) return false;
      await tx
        .insertInto("app.professores_turma")
        .values({ turma_id: id, escola_id: escopo.escolaId, pessoa_id: pessoaId })
        .onConflict((oc) => oc.doNothing())
        .execute();
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: "professor_na_turma", alvo: id })
        .execute();
      return true;
    });
    if (!ok) return problema(c, 404, "Turma ou professor não encontrado");
    return c.body(null, 204);
  });

  return app;
}
