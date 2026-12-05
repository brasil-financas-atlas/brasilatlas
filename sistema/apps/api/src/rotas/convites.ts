import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { sql } from "kysely";
import { comEscopo, type Banco } from "../banco.js";
import type { EnviarEmail } from "../email.js";
import { exigirEscopo } from "../escopo.js";
import { problema, respostaProblema } from "../problema.js";
import type { BuscarSessao } from "../sessao.js";
import type { AmbienteApp } from "../tipos-app.js";

// Convites: a única forma de um adulto entrar numa escola. Só a direção convida.
// O convite cria a conta de login do e-mail (se ainda não existir) e avisa por e-mail.
// A pessoa entra com o link enviado ao e-mail e aceita o convite em /v1/eu/convites/{id}/aceitar.

export const VALIDADE_CONVITE_DIAS = 14;

const papeisConvidaveis = ["direcao", "professor"] as const;
const nomesPapel: Record<(typeof papeisConvidaveis)[number], string> = { direcao: "direção", professor: "professor ou professora" };

const Convite = z
  .object({
    id: z.uuid(),
    email: z.string(),
    nome: z.string(),
    papel: z.enum(papeisConvidaveis),
    situacao: z.enum(["aberto", "aceito", "vencido"]),
    criadoEm: z.iso.datetime(),
    expiraEm: z.iso.datetime(),
  })
  .openapi("Convite");

const NovoConvite = z
  .object({
    email: z.email().max(320).transform((e) => e.trim().toLowerCase()),
    nome: z.string().trim().min(1).max(200),
    papel: z.enum(papeisConvidaveis),
  })
  .openapi("NovoConvite");

const IdNoCaminho = z.object({ id: z.uuid().openapi({ param: { name: "id", in: "path" } }) });

const rotaListar = createRoute({
  method: "get",
  path: "/v1/escola/convites",
  tags: ["escola"],
  summary: "Convites da escola (só direção)",
  responses: {
    200: { description: "Convites, mais novos primeiro", content: { "application/json": { schema: z.object({ convites: z.array(Convite) }) } } },
    401: respostaProblema("Sem sessão"),
    403: respostaProblema("Sem permissão"),
  },
});

const rotaCriar = createRoute({
  method: "post",
  path: "/v1/escola/convites",
  tags: ["escola"],
  summary: "Convida um adulto para a escola (só direção)",
  request: { body: { content: { "application/json": { schema: NovoConvite } }, required: true } },
  responses: {
    201: { description: "Convite criado e enviado", content: { "application/json": { schema: Convite } } },
    400: respostaProblema("Pedido inválido"),
    401: respostaProblema("Sem sessão"),
    403: respostaProblema("Sem permissão"),
    409: respostaProblema("Já existe um convite em aberto para este e-mail"),
  },
});

const rotaCancelar = createRoute({
  method: "delete",
  path: "/v1/escola/convites/{id}",
  tags: ["escola"],
  summary: "Cancela um convite ainda não aceito (só direção)",
  request: { params: IdNoCaminho },
  responses: {
    204: { description: "Convite cancelado" },
    401: respostaProblema("Sem sessão"),
    403: respostaProblema("Sem permissão"),
    404: respostaProblema("Convite não encontrado ou já aceito"),
  },
});

const situacao = (c: { aceito_em: Date | null; expira_em: Date }): "aberto" | "aceito" | "vencido" =>
  c.aceito_em ? "aceito" : c.expira_em <= new Date() ? "vencido" : "aberto";

export function rotasConvites(banco: Banco, buscarSessao: BuscarSessao, enviarEmail: EnviarEmail, urlAplicativo: string) {
  const app = new OpenAPIHono<AmbienteApp>();
  app.use("/v1/escola/convites", exigirEscopo(banco, buscarSessao, ["direcao"]));
  app.use("/v1/escola/convites/:id", exigirEscopo(banco, buscarSessao, ["direcao"]));

  app.openapi(rotaListar, async (c) => {
    const linhas = await comEscopo(banco, c.get("escopo"), (tx) =>
      tx
        .selectFrom("app.convites")
        .select(["id", "email", "nome", "papel", "aceito_em", "expira_em", "criado_em"])
        .orderBy("criado_em", "desc")
        .limit(500)
        .execute(),
    );
    const convites = linhas.map((l) => ({
      id: l.id,
      email: l.email,
      nome: l.nome,
      papel: l.papel as (typeof papeisConvidaveis)[number],
      situacao: situacao(l),
      criadoEm: l.criado_em.toISOString(),
      expiraEm: l.expira_em.toISOString(),
    }));
    return c.json({ convites }, 200);
  });

  app.openapi(rotaCriar, async (c) => {
    const escopo = c.get("escopo");
    const { email, nome, papel } = c.req.valid("json");
    const expiraEm = new Date(Date.now() + VALIDADE_CONVITE_DIAS * 24 * 60 * 60 * 1000);
    let criado;
    try {
      criado = await comEscopo(banco, escopo, async (tx) => {
        const escola = await tx.selectFrom("app.escolas").select("nome").where("id", "=", escopo.escolaId).executeTakeFirstOrThrow();
        const convite = await tx
          .insertInto("app.convites")
          .values({ escola_id: escopo.escolaId, email, nome, papel, convidado_por: escopo.pessoaId, expira_em: expiraEm })
          .returning(["id", "criado_em"])
          .executeTakeFirstOrThrow();
        // A conta de login nasce aqui, sem e-mail verificado; o link de entrada verifica.
        await sql`insert into auth.usuario (email, nome) values (${email}, ${nome})
                  on conflict (email) do nothing`.execute(tx);
        await tx
          .insertInto("app.auditoria")
          .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: "convite_criado", alvo: convite.id })
          .execute();
        return { ...convite, escola: escola.nome };
      });
    } catch (erro) {
      if ((erro as { code?: string }).code === "23505") return problema(c, 409, "Já existe um convite em aberto para este e-mail");
      throw erro;
    }

    // O e-mail sai depois de gravar. Se falhar, o convite continua válido e a pessoa
    // ainda pode entrar pelo aplicativo com este e-mail.
    try {
      await enviarEmail({
        para: email,
        assunto: `Convite da ${criado.escola} na Brasil Atlas`,
        texto:
          `Olá, ${nome}.\n\nA ${criado.escola} convidou você para a plataforma da Brasil Atlas, como ${nomesPapel[papel]}.\n\n` +
          `Para aceitar, entre em ${urlAplicativo}/#/entrar com este e-mail (${email}). ` +
          `Você vai receber um link de entrada e verá o convite logo depois.\n\n` +
          `O convite vale até ${expiraEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`,
      });
    } catch (erro) {
      c.get("registro").warn({ err: erro }, "e-mail de convite não enviado");
    }

    return c.json(
      {
        id: criado.id,
        email,
        nome,
        papel,
        situacao: "aberto" as const,
        criadoEm: criado.criado_em.toISOString(),
        expiraEm: expiraEm.toISOString(),
      },
      201,
    );
  });

  app.openapi(rotaCancelar, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const apagados = await comEscopo(banco, escopo, async (tx) => {
      const r = await tx.deleteFrom("app.convites").where("id", "=", id).where("aceito_em", "is", null).executeTakeFirst();
      if (r.numDeletedRows > 0n) {
        await tx
          .insertInto("app.auditoria")
          .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: "convite_cancelado", alvo: id })
          .execute();
      }
      return r.numDeletedRows;
    });
    if (apagados === 0n) return problema(c, 404, "Convite não encontrado ou já aceito");
    return c.body(null, 204);
  });

  return app;
}
