import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

// Respostas de erro no formato padrão "problem details" (RFC 9457), sem detalhes internos.
export function problema<S extends ContentfulStatusCode>(c: Context, status: S, titulo: string) {
  return c.json(
    { type: "about:blank", title: titulo, status, pedido: c.get("requestId") },
    status,
    { "content-type": "application/problem+json", "cache-control": "no-store" },
  );
}

export const EsquemaProblema = z
  .object({ type: z.string(), title: z.string(), status: z.number().int(), pedido: z.string().optional() })
  .openapi("Problema");

/** Descrição de uma resposta de erro para o OpenAPI. */
export const respostaProblema = (descricao: string) => ({
  description: descricao,
  content: { "application/problem+json": { schema: EsquemaProblema } },
});
