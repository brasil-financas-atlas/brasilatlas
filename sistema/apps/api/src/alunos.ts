import { sql } from "kysely";
import type { Tx } from "./banco.js";
import { gerarCodigoAluno, gerarCodigoTurma } from "./codigos.js";
import { emailDoAluno } from "./login-aluno.js";

/*
 * Operações com alunos usadas pelas rotas da equipe (rotas/alunos.ts).
 * Rodam dentro de comEscopo: o que é de app passa pela segurança por linha
 * (só direção e professor da turma conseguem gravar); o que é de auth (conta de
 * login e código) não tem segurança por linha e por isso só é tocado aqui, sempre
 * para um aluno que a pessoa do pedido já conseguiu ver ou acabou de criar.
 */

export interface NovoAluno {
  escolaId: string;
  turmaId: string;
  nome: string;
  matricula: string | null;
}

/** Cria a conta de login (sem e-mail de verdade), a pessoa, a participação na escola e na turma. */
export async function criarAluno(tx: Tx, a: NovoAluno): Promise<{ pessoaId: string; usuarioId: string }> {
  const { rows } = await sql<{ usuario: string; pessoa: string }>`select uuidv7() as usuario, uuidv7() as pessoa`.execute(tx);
  const usuarioId = rows[0]!.usuario;
  const pessoaId = rows[0]!.pessoa;
  await tx
    .insertInto("auth.usuario")
    .values({ id: usuarioId, nome: a.nome, email: emailDoAluno(usuarioId), email_verificado: true })
    .execute();
  await tx.insertInto("app.pessoas").values({ id: pessoaId, nome: a.nome, usuario_id: usuarioId }).execute();
  await tx
    .insertInto("app.membros")
    .values({ escola_id: a.escolaId, pessoa_id: pessoaId, papel: "aluno", matricula: a.matricula })
    .execute();
  await tx.insertInto("app.alunos_turma").values({ turma_id: a.turmaId, escola_id: a.escolaId, pessoa_id: pessoaId }).execute();
  return { pessoaId, usuarioId };
}

/** Anula o código e as sessões ativas do aluno, e cria um código novo. Devolve o código para mostrar uma única vez. */
export async function novoCodigoAluno(tx: Tx, usuarioId: string, escolaId: string, pimenta: string): Promise<string> {
  await tx
    .updateTable("auth.codigo_aluno")
    .set({ revogado_em: new Date() })
    .where("usuario_id", "=", usuarioId)
    .where("revogado_em", "is", null)
    .execute();
  await tx.deleteFrom("auth.sessao").where("usuario_id", "=", usuarioId).execute();
  // O seletor (4 primeiros caracteres) precisa ser único entre os códigos que valem.
  // "on conflict do nothing" sem alvo cobre o índice parcial; se colidir, sorteia outro.
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    const novo = await gerarCodigoAluno(pimenta);
    const r = await tx
      .insertInto("auth.codigo_aluno")
      .values({ usuario_id: usuarioId, escola_id: escolaId, seletor: novo.seletor, sal: novo.sal, resumo: novo.resumo })
      .onConflict((oc) => oc.doNothing())
      .returning("id")
      .executeTakeFirst();
    if (r) return novo.codigo;
  }
  throw new Error("Não foi possível sortear um código livre");
}

export type SituacaoCodigo = "sem_codigo" | "ativo" | "bloqueado";

/** Situação do código de cada conta informada. */
export async function situacaoCodigos(tx: Tx, usuarioIds: string[]): Promise<Map<string, SituacaoCodigo>> {
  const mapa = new Map<string, SituacaoCodigo>();
  if (usuarioIds.length === 0) return mapa;
  const linhas = await tx
    .selectFrom("auth.codigo_aluno")
    .select(["usuario_id", "bloqueado_em"])
    .where("usuario_id", "in", usuarioIds)
    .where("revogado_em", "is", null)
    .execute();
  for (const l of linhas) mapa.set(l.usuario_id, l.bloqueado_em ? "bloqueado" : "ativo");
  return mapa;
}

/** O código da turma vence no último dia do ano letivo, às 23h59 de Brasília. */
export function fimDoAnoLetivo(ano: number): Date {
  return new Date(Date.UTC(ano + 1, 0, 1, 2, 59, 59)); // 31/12 23h59min59s em UTC-3
}

/** Sorteia um código de turma que ainda não existe. */
export async function codigoTurmaLivre(tx: Tx): Promise<string> {
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    const codigo = gerarCodigoTurma();
    const existe = await tx.selectFrom("auth.codigo_turma").select("turma_id").where("codigo", "=", codigo).executeTakeFirst();
    if (!existe) return codigo;
  }
  throw new Error("Não foi possível sortear um código de turma livre");
}
