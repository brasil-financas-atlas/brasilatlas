import type { Context } from "hono";

/** Quem está fazendo o pedido e em qual escola (a pessoa escolhe a escola ao entrar). */
export interface Sessao {
  pessoaId: string;
  escolaId: string;
}

/**
 * Descobre a sessão a partir do pedido. Na fase 1 a Better Auth implementa isto
 * (cookie de sessão guardado no banco). Até lá, o servidor real usa `semLogin`,
 * que recusa todo pedido protegido, e os testes injetam uma sessão falsa.
 */
export type BuscarSessao = (c: Context) => Promise<Sessao | null>;

export const semLogin: BuscarSessao = async () => null;
