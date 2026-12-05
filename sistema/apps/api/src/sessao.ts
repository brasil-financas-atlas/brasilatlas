import type { Context } from "hono";
import { comConta, type Banco } from "./banco.js";
import type { Autenticacao } from "./autenticacao.js";

/** Quem entrou (conta de login com e-mail verificado) e, se já houver, a pessoa e a escola escolhida. */
export interface Conta {
  usuarioId: string;
  sessaoId: string;
  email: string;
  pessoaId: string | null;
  escolaId: string | null;
}

/** Quem está fazendo o pedido e em qual escola (a pessoa escolhe a escola ao entrar). */
export interface Sessao {
  pessoaId: string;
  escolaId: string;
}

/** Descobre a conta a partir do pedido. O servidor real usa a Better Auth; os testes injetam uma falsa. */
export type BuscarConta = (c: Context) => Promise<Conta | null>;

/** Descobre a sessão de escola a partir do pedido. */
export type BuscarSessao = (c: Context) => Promise<Sessao | null>;

export const semLogin: BuscarConta = async () => null;

/** Só há sessão de escola quando a conta já tem pessoa e escolheu uma escola. */
export function sessaoDaConta(buscarConta: BuscarConta): BuscarSessao {
  return async (c) => {
    const conta = await buscarConta(c);
    return conta?.pessoaId && conta.escolaId ? { pessoaId: conta.pessoaId, escolaId: conta.escolaId } : null;
  };
}

/** Lê o cookie de sessão pela Better Auth e acha a pessoa ligada à conta. Uma vez por pedido. */
export function contaBetterAuth(auth: Autenticacao, banco: Banco): BuscarConta {
  const cache = new WeakMap<Request, Promise<Conta | null>>();
  const buscar = async (c: Context): Promise<Conta | null> => {
    const r = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!r || !r.user.emailVerified) return null;
    const usuarioId = r.user.id;
    const email = r.user.email;
    const pessoa = await comConta(banco, { usuarioId, email }, (tx) =>
      tx.selectFrom("app.pessoas").select("id").where("usuario_id", "=", usuarioId).executeTakeFirst(),
    );
    return {
      usuarioId,
      sessaoId: r.session.id,
      email,
      pessoaId: pessoa?.id ?? null,
      escolaId: (r.session as { escolaId?: string | null }).escolaId ?? null,
    };
  };
  return (c) => {
    let pendente = cache.get(c.req.raw);
    if (!pendente) {
      pendente = buscar(c);
      cache.set(c.req.raw, pendente);
    }
    return pendente;
  };
}
