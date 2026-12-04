import { Kysely, PostgresDialect, sql, type Generated, type Transaction } from "kysely";
import pg from "pg";

// Tipos das tabelas. Na fase 1 passam a ser gerados pelo kysely-codegen a partir do banco.
export interface Tabelas {
  "app.escolas": { id: Generated<string>; nome: string; criada_em: Generated<Date> };
  "app.pessoas": { id: Generated<string>; nome: string; criada_em: Generated<Date> };
  "app.membros": {
    escola_id: string;
    pessoa_id: string;
    papel: Papel;
    criado_em: Generated<Date>;
  };
  "app.auditoria": {
    id: Generated<string>;
    escola_id: string;
    pessoa_id: string | null;
    acao: string;
    alvo: string | null;
    quando: Generated<Date>;
  };
}

export const papeis = ["direcao", "professor", "aluno", "responsavel"] as const;
export type Papel = (typeof papeis)[number];

export type Banco = Kysely<Tabelas>;
export type Tx = Transaction<Tabelas>;

export function criarBanco(url: string, maxConexoes = 10): Banco {
  const pool = new pg.Pool({
    connectionString: url,
    max: maxConexoes,
    // Nenhuma consulta presa segura uma conexão para sempre.
    statement_timeout: 10_000,
    idle_in_transaction_session_timeout: 15_000,
    application_name: "atlas-api",
  });
  return new Kysely<Tabelas>({ dialect: new PostgresDialect({ pool }) });
}

export interface Escopo {
  escolaId: string;
  pessoaId: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Toda consulta feita em nome de uma pessoa passa por aqui.
 * Abre uma transação, grava a escola e a pessoa do pedido (só valem dentro dela)
 * e roda o trabalho. A segurança por linha do banco usa esses valores.
 * Fora desta função, o papel do servidor não vê nenhuma linha.
 */
export async function comEscopo<T>(
  banco: Banco,
  escopo: Escopo,
  trabalho: (tx: Tx) => Promise<T>,
): Promise<T> {
  if (!UUID.test(escopo.escolaId) || !UUID.test(escopo.pessoaId)) {
    throw new Error("Escopo inválido");
  }
  return banco.transaction().execute(async (tx) => {
    await sql`select set_config('app.escola_id', ${escopo.escolaId}, true),
                     set_config('app.pessoa_id', ${escopo.pessoaId}, true)`.execute(tx);
    return trabalho(tx);
  });
}

/** Confere se o banco responde. Não lê nenhuma tabela. */
export async function bancoResponde(banco: Banco): Promise<boolean> {
  try {
    await sql`select 1`.execute(banco);
    return true;
  } catch {
    return false;
  }
}
