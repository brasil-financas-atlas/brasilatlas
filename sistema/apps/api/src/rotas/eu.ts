import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { sql } from "kysely";
import { comConta, gravarVariaveis, papeis, type Banco } from "../banco.js";
import { exigirConta } from "../escopo.js";
import { problema, respostaProblema } from "../problema.js";
import type { BuscarConta } from "../sessao.js";
import type { AmbienteApp } from "../tipos-app.js";

// Rotas da própria conta, antes de escolher a escola: quem sou, minhas escolas,
// meus convites, escolher a escola e aceitar um convite.

const EscolaMinha = z
  .object({ id: z.uuid(), nome: z.string(), papeis: z.array(z.enum(papeis)) })
  .openapi("EscolaMinha");

const ConviteMeu = z
  .object({ id: z.uuid(), escola: z.string(), papel: z.enum(papeis), expiraEm: z.iso.datetime() })
  .openapi("ConviteMeu");

const Eu = z
  .object({
    email: z.string(),
    nome: z.string().nullable(),
    escolaAtual: z.uuid().nullable(),
    escolas: z.array(EscolaMinha),
    convites: z.array(ConviteMeu),
  })
  .openapi("Eu");

const IdNoCaminho = z.object({ id: z.uuid().openapi({ param: { name: "id", in: "path" } }) });

const rotaEu = createRoute({
  method: "get",
  path: "/v1/eu",
  tags: ["conta"],
  summary: "Quem entrou, suas escolas e convites em aberto",
  responses: {
    200: { description: "Conta", content: { "application/json": { schema: Eu } } },
    401: respostaProblema("Sem login"),
  },
});

const rotaEscolher = createRoute({
  method: "post",
  path: "/v1/eu/escola",
  tags: ["conta"],
  summary: "Escolhe a escola em que vai trabalhar nesta sessão",
  request: { body: { content: { "application/json": { schema: z.object({ escolaId: z.uuid() }) } }, required: true } },
  responses: {
    204: { description: "Escola escolhida" },
    401: respostaProblema("Sem login"),
    403: respostaProblema("Não faz parte desta escola"),
  },
});

const rotaAceitar = createRoute({
  method: "post",
  path: "/v1/eu/convites/{id}/aceitar",
  tags: ["conta"],
  summary: "Aceita um convite feito ao seu e-mail e passa a trabalhar nessa escola",
  request: { params: IdNoCaminho },
  responses: {
    200: { description: "Convite aceito", content: { "application/json": { schema: z.object({ escolaId: z.uuid() }) } } },
    401: respostaProblema("Sem login"),
    404: respostaProblema("Convite não encontrado"),
    410: respostaProblema("Convite vencido ou já usado"),
  },
});

export function rotasEu(banco: Banco, buscarConta: BuscarConta) {
  const app = new OpenAPIHono<AmbienteApp>();
  app.use("/v1/eu/*", exigirConta(buscarConta)); // também casa com "/v1/eu"

  app.openapi(rotaEu, async (c) => {
    const conta = c.get("conta");
    // Sem escola no pedido: as regras do banco mostram as escolas e os convites da própria pessoa.
    const r = await comConta(banco, { ...conta, escolaId: null }, async (tx) => {
      const pessoa = conta.pessoaId
        ? await tx.selectFrom("app.pessoas").select("nome").where("id", "=", conta.pessoaId).executeTakeFirst()
        : undefined;
      const escolas = conta.pessoaId
        ? await tx
            .selectFrom("app.membros as m")
            .innerJoin("app.escolas as e", "e.id", "m.escola_id")
            .select(["e.id", "e.nome", sql<string[]>`array_agg(m.papel::text order by m.papel)`.as("papeis")])
            .where("m.pessoa_id", "=", conta.pessoaId)
            .groupBy(["e.id", "e.nome"])
            .orderBy("e.nome")
            .execute()
        : [];
      const convites = await tx
        .selectFrom("app.convites as c")
        .innerJoin("app.escolas as e", "e.id", "c.escola_id")
        .select(["c.id", "e.nome as escola", "c.papel", "c.expira_em"])
        .where("c.aceito_em", "is", null)
        .where("c.expira_em", ">", new Date())
        .where(sql<boolean>`c.email = app.email_atual()`)
        .orderBy("c.criado_em")
        .execute();
      return { pessoa, escolas, convites };
    });
    const escolaAtual = r.escolas.some((e) => e.id === conta.escolaId) ? conta.escolaId : null;
    return c.json(
      {
        email: conta.email,
        nome: r.pessoa?.nome ?? null,
        escolaAtual,
        escolas: r.escolas.map((e) => ({ id: e.id, nome: e.nome, papeis: e.papeis as (typeof papeis)[number][] })),
        convites: r.convites.map((v) => ({ id: v.id, escola: v.escola, papel: v.papel, expiraEm: v.expira_em.toISOString() })),
      },
      200,
    );
  });

  app.openapi(rotaEscolher, async (c) => {
    const conta = c.get("conta");
    const { escolaId } = c.req.valid("json");
    if (!conta.pessoaId) return problema(c, 403, "Não faz parte desta escola");
    const ok = await comConta(banco, { ...conta, escolaId }, async (tx) => {
      const membro = await tx
        .selectFrom("app.membros")
        .select("papel")
        .where("escola_id", "=", escolaId)
        .where("pessoa_id", "=", conta.pessoaId!)
        .executeTakeFirst();
      if (!membro) return false;
      await tx.updateTable("auth.sessao").set({ escola_id: escolaId }).where("id", "=", conta.sessaoId).execute();
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: escolaId, pessoa_id: conta.pessoaId, acao: "escola_escolhida" })
        .execute();
      return true;
    });
    if (!ok) return problema(c, 403, "Não faz parte desta escola");
    return c.body(null, 204);
  });

  app.openapi(rotaAceitar, async (c) => {
    const conta = c.get("conta");
    const { id } = c.req.valid("param");
    const r = await comConta(banco, { ...conta, escolaId: null }, async (tx) => {
      // Só aparece se o convite for para o e-mail verificado desta conta (regra convites_para_mim).
      const convite = await tx
        .selectFrom("app.convites")
        .select(["id", "escola_id", "nome", "papel", "expira_em", "aceito_em"])
        .where("id", "=", id)
        .where(sql<boolean>`email = app.email_atual()`)
        .executeTakeFirst();
      if (!convite) return { erro: 404 as const };
      if (convite.aceito_em || convite.expira_em <= new Date()) return { erro: 410 as const };

      // A pessoa nasce no primeiro convite aceito; depois é a mesma em todas as escolas.
      let pessoaId = conta.pessoaId;
      if (!pessoaId) {
        pessoaId = (await sql<{ id: string }>`select uuidv7() as id`.execute(tx)).rows[0]!.id;
        await tx.insertInto("app.pessoas").values({ id: pessoaId, nome: convite.nome, usuario_id: conta.usuarioId }).execute();
      }
      await gravarVariaveis(tx, { "app.escola_id": convite.escola_id, "app.pessoa_id": pessoaId });
      await tx
        .insertInto("app.membros")
        .values({ escola_id: convite.escola_id, pessoa_id: pessoaId, papel: convite.papel })
        .onConflict((oc) => oc.doNothing())
        .execute();
      await tx
        .updateTable("app.convites")
        .set({ aceito_em: new Date(), aceito_por: pessoaId })
        .where("id", "=", convite.id)
        .where("aceito_em", "is", null)
        .execute();
      await tx.updateTable("auth.sessao").set({ escola_id: convite.escola_id }).where("id", "=", conta.sessaoId).execute();
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: convite.escola_id, pessoa_id: pessoaId, acao: "convite_aceito", alvo: convite.id })
        .execute();
      return { escolaId: convite.escola_id };
    });
    if ("erro" in r) {
      return r.erro === 404 ? problema(c, 404, "Convite não encontrado") : problema(c, 410, "Convite vencido ou já usado");
    }
    return c.json({ escolaId: r.escolaId }, 200);
  });

  return app;
}
