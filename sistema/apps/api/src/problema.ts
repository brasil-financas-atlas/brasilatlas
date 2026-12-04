import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

// Respostas de erro no formato padrão "problem details" (RFC 9457), sem detalhes internos.
export function problema(c: Context, status: ContentfulStatusCode, titulo: string) {
  return c.json(
    { type: "about:blank", title: titulo, status, pedido: c.get("requestId") },
    status,
    { "content-type": "application/problem+json" },
  );
}
