import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { comEscopo, type Banco } from "../banco.js";
import { exigirEscopo } from "../escopo.js";
import { corrigirDiagnostico, DIAGNOSTICO, limparPerfil, VERSAO_PERGUNTAS } from "../perguntas-iniciais.js";
import { respostaProblema } from "../problema.js";
import type { BuscarSessao } from "../sessao.js";
import type { AmbienteApp } from "../tipos-app.js";

/*
 * Perguntas da primeira visita (perfil e diagnóstico), ligadas à conta do aluno.
 * O aplicativo guarda as respostas no aparelho e manda quando o aluno entra.
 * O servidor confere o diagnóstico de novo: o resultado do aparelho não é gravado.
 */

const json = <T extends z.ZodType>(schema: T) => ({ content: { "application/json": { schema } } });
const semSessao = respostaProblema("Sem sessão");
const semPermissao = respostaProblema("Sem permissão");

const Entrada = z
  .object({
    versao: z.number().int().min(1).max(100),
    perfil: z.record(z.string().max(20), z.string().max(60)),
    diagnostico: z
      .array(z.object({ id: z.string().max(10), resposta: z.string().max(60) }))
      .max(DIAGNOSTICO.length),
  })
  .openapi("PerguntasIniciaisEntrada");

const Resultado = z
  .object({
    versao: z.number().int(),
    perfil: z.record(z.string(), z.string()),
    diagnostico: z.array(
      z.object({ id: z.string(), habilidade: z.string(), resposta: z.string(), confere: z.boolean() }),
    ),
    acertos: z.number().int(),
    total: z.number().int(),
    respondidoEm: z.iso.datetime(),
  })
  .openapi("PerguntasIniciais");

const rotaLer = createRoute({
  method: "get",
  path: "/v1/aluno/perguntas",
  tags: ["aluno"],
  summary: "As respostas do aluno às perguntas da primeira visita (null se ainda não respondeu)",
  responses: {
    200: { description: "Respostas", ...json(z.object({ respostas: Resultado.nullable() })) },
    401: semSessao,
    403: semPermissao,
  },
});

const rotaGravar = createRoute({
  method: "put",
  path: "/v1/aluno/perguntas",
  tags: ["aluno"],
  summary: "Grava as respostas da primeira visita. O diagnóstico é conferido aqui; responder de novo substitui.",
  request: { body: { ...json(Entrada), required: true } },
  responses: {
    200: { description: "Gravado", ...json(Resultado) },
    401: semSessao,
    403: semPermissao,
  },
});

type Linha = {
  versao: number;
  perfil: Record<string, string>;
  diagnostico: { id: string; habilidade: string; resposta: string; confere: boolean }[];
  acertos: number;
  respondido_em: Date;
};

const paraResposta = (l: Linha) => ({
  versao: l.versao,
  perfil: l.perfil,
  diagnostico: l.diagnostico,
  acertos: l.acertos,
  total: Array.isArray(l.diagnostico) ? l.diagnostico.length : DIAGNOSTICO.length,
  respondidoEm: l.respondido_em.toISOString(),
});

export function rotasPerguntas(banco: Banco, buscarSessao: BuscarSessao) {
  const app = new OpenAPIHono<AmbienteApp>();
  app.use("/v1/aluno/perguntas", exigirEscopo(banco, buscarSessao, ["aluno"]));

  app.openapi(rotaLer, async (c) => {
    const escopo = c.get("escopo");
    const linha = await comEscopo(banco, escopo, (tx) =>
      tx
        .selectFrom("app.perfil_inicial")
        .select(["versao", "perfil", "diagnostico", "acertos", "respondido_em"])
        .where("escola_id", "=", escopo.escolaId)
        .where("pessoa_id", "=", escopo.pessoaId)
        .executeTakeFirst(),
    );
    return c.json({ respostas: linha ? paraResposta(linha) : null }, 200);
  });

  app.openapi(rotaGravar, async (c) => {
    const escopo = c.get("escopo");
    const entrada = c.req.valid("json");
    const perfil = limparPerfil(entrada.perfil);
    const diagnostico = corrigirDiagnostico(entrada.diagnostico, perfil);
    const acertos = diagnostico.filter((q) => q.confere).length;
    const versao = Math.min(entrada.versao, VERSAO_PERGUNTAS);
    const valores = {
      versao,
      perfil: JSON.stringify(perfil),
      diagnostico: JSON.stringify(diagnostico),
      acertos,
    };
    const linha = await comEscopo(banco, escopo, (tx) =>
      tx
        .insertInto("app.perfil_inicial")
        .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, ...valores })
        .onConflict((oc) => oc.columns(["escola_id", "pessoa_id"]).doUpdateSet({ ...valores, respondido_em: new Date() }))
        .returning(["versao", "perfil", "diagnostico", "acertos", "respondido_em"])
        .executeTakeFirstOrThrow(),
    );
    return c.json(paraResposta(linha), 200);
  });

  return app;
}
