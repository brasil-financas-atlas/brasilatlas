import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { comEscopo, papeis, type Banco } from "../banco.js";
import { exigirEscopo } from "../escopo.js";
import { respostaProblema } from "../problema.js";
import type { BuscarSessao } from "../sessao.js";
import type { AmbienteApp } from "../tipos-app.js";

// Rota de exemplo protegida da fase 0: lista quem faz parte da escola da sessão.
// Só direção e professores podem ver; alunos e responsáveis recebem 403.

const Membro = z
  .object({ pessoaId: z.uuid(), nome: z.string(), papel: z.enum(papeis) })
  .openapi("Membro");

const rota = createRoute({
  method: "get",
  path: "/v1/escola/membros",
  tags: ["escola"],
  summary: "Membros da escola da sessão",
  request: {
    query: z.object({ limite: z.coerce.number().int().min(1).max(200).default(50) }),
  },
  responses: {
    200: {
      description: "Membros, em ordem de nome",
      content: { "application/json": { schema: z.object({ membros: z.array(Membro) }) } },
    },
    401: respostaProblema("Sem sessão"),
    403: respostaProblema("Sem acesso"),
  },
});

export function rotasMembros(banco: Banco, buscarSessao: BuscarSessao) {
  const app = new OpenAPIHono<AmbienteApp>();
  app.use(rota.path, exigirEscopo(banco, buscarSessao, ["direcao", "professor"]));
  return app.openapi(rota, async (c) => {
    const { limite } = c.req.valid("query");
    const linhas = await comEscopo(banco, c.get("escopo"), (tx) =>
      tx
        .selectFrom("app.membros as m")
        .innerJoin("app.pessoas as p", "p.id", "m.pessoa_id")
        .select(["m.pessoa_id as pessoaId", "p.nome", "m.papel"])
        .where("m.escola_id", "=", c.get("escopo").escolaId)
        .orderBy("p.nome")
        .orderBy("m.pessoa_id")
        .limit(limite)
        .execute(),
    );
    return c.json({ membros: linhas }, 200);
  });
}
