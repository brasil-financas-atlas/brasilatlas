import { timingSafeEqual } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import { problema } from "./problema.js";

/** Cabeçalho com o segredo que só o repasse da Cloudflare Pages conhece. */
export const CABECALHO_REPASSE = "x-atlas-repasse";
/** Cabeçalho com o endereço de internet de quem pediu, gravado pelo repasse. */
export const CABECALHO_IP = "x-atlas-ip";

function iguais(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Publicado atrás do repasse (sistema/functions), o servidor só atende quem traz o segredo.
 * Assim ninguém chama o endereço do servidor direto, pulando a proteção da Cloudflare,
 * nem inventa o próprio endereço de internet para fugir do limite de tentativas.
 * A verificação de saúde fica aberta para o monitor de queda e para a nuvem.
 */
export function exigirRepasse(segredo: string): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.path === "/saude") return next();
    const recebido = c.req.header(CABECALHO_REPASSE);
    if (!recebido || !iguais(recebido, segredo)) return problema(c, 403, "Acesso direto não permitido");
    return next();
  };
}
