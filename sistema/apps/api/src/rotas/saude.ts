import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { bancoResponde, type Banco } from "../banco.js";
import type { AmbienteApp } from "../tipos-app.js";

const Saude = z
  .object({ estado: z.enum(["ok", "falha"]), banco: z.enum(["ok", "falha"]) })
  .openapi("Saude");

const rota = createRoute({
  method: "get",
  path: "/saude",
  tags: ["operacao"],
  summary: "Verificação de saúde usada pelo balanceador e pelos alarmes",
  responses: {
    200: { description: "Tudo certo", content: { "application/json": { schema: Saude } } },
    503: { description: "Banco fora do ar", content: { "application/json": { schema: Saude } } },
  },
});

export function rotasSaude(banco: Banco) {
  return new OpenAPIHono<AmbienteApp>().openapi(rota, async (c) => {
    const ok = await bancoResponde(banco);
    return ok
      ? c.json({ estado: "ok" as const, banco: "ok" as const }, 200)
      : c.json({ estado: "falha" as const, banco: "falha" as const }, 503);
  });
}
