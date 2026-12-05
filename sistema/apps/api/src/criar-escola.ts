// Script da equipe Brasil Atlas: cria uma escola e o convite da primeira pessoa da direção.
// É a única forma de nascer uma escola (o servidor não tem permissão para isso).
// Roda com o usuário dono das tabelas, o mesmo das migrações (MIGRACOES_URL no .env).
//
//   corepack pnpm --filter @atlas/api criar-escola --escola "Escola Exemplo" \
//     --email direcao@escola.exemplo --nome "Nome da diretora"
import { parseArgs } from "node:util";
import pg from "pg";
import { VALIDADE_CONVITE_DIAS } from "./rotas/convites.js";

export interface NovaEscola {
  escola: string;
  email: string;
  nome: string;
}

export async function criarEscola(dono: pg.ClientBase, { escola, email: bruto, nome }: NovaEscola) {
  const email = bruto.trim().toLowerCase(); // a Better Auth guarda e procura e-mails em minúsculas
  if (!email.includes("@")) throw new Error("E-mail inválido");
  await dono.query("begin");
  try {
    const { rows } = await dono.query<{ id: string }>("insert into app.escolas (nome) values ($1) returning id", [escola]);
    const escolaId = rows[0]!.id;
    const convite = await dono.query<{ id: string }>(
      `insert into app.convites (escola_id, email, nome, papel, expira_em)
       values ($1, $2, $3, 'direcao', now() + make_interval(days => $4)) returning id`,
      [escolaId, email, nome, VALIDADE_CONVITE_DIAS],
    );
    await dono.query(
      "insert into auth.usuario (email, nome) values ($1, $2) on conflict (email) do nothing",
      [email, nome],
    );
    await dono.query("insert into app.auditoria (escola_id, acao, alvo) values ($1, 'escola_criada', $2)", [
      escolaId,
      convite.rows[0]!.id,
    ]);
    await dono.query("commit");
    return { escolaId, conviteId: convite.rows[0]!.id };
  } catch (erro) {
    await dono.query("rollback");
    throw erro;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values } = parseArgs({
    options: { escola: { type: "string" }, email: { type: "string" }, nome: { type: "string" } },
  });
  const url = process.env.MIGRACOES_URL;
  if (!values.escola || !values.email || !values.nome || !url) {
    console.error("Uso: criar-escola --escola <nome> --email <e-mail da direção> --nome <nome da pessoa>  (precisa de MIGRACOES_URL)");
    process.exit(2);
  }
  const dono = new pg.Client({ connectionString: url });
  await dono.connect();
  try {
    const r = await criarEscola(dono, { escola: values.escola, email: values.email, nome: values.nome });
    console.log(`Escola criada (${r.escolaId}).`);
    console.log(`Peça para ${values.nome} entrar no aplicativo com ${values.email} e aceitar o convite.`);
  } finally {
    await dono.end();
  }
}
