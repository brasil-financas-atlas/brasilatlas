// Sobe um Postgres 18 novo em contêiner, aplica as migrações e cria duas escolas fictícias.
// Roda uma vez antes de todos os testes.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import pg from "pg";
import type { TestProject } from "vitest/node";

const MIGRACOES = join(import.meta.dirname, "../../../banco/migracoes");

export const ids = {
  escolaA: "01900000-0000-7000-8000-00000000000a",
  escolaB: "01900000-0000-7000-8000-00000000000b",
  professorA: "01900000-0000-7000-8000-0000000000a1",
  alunoA: "01900000-0000-7000-8000-0000000000a2",
  professorB: "01900000-0000-7000-8000-0000000000b1",
  alunoB: "01900000-0000-7000-8000-0000000000b2",
  diretoraAB: "01900000-0000-7000-8000-0000000000c1",
} as const;

export type Ids = typeof ids;

declare module "vitest" {
  export interface ProvidedContext {
    urlAdmin: string;
    urlApi: string;
    ids: Ids;
  }
}

/** Parte "up" de cada arquivo do dbmate, em ordem de nome. */
export function lerMigracoes(): string[] {
  return readdirSync(MIGRACOES)
    .filter((n) => n.endsWith(".sql"))
    .sort()
    .map((n) => {
      const texto = readFileSync(join(MIGRACOES, n), "utf8");
      const up = texto.split("-- migrate:up")[1]?.split("-- migrate:down")[0];
      if (!up) throw new Error(`Migração sem bloco up: ${n}`);
      return up;
    });
}

let contêiner: StartedPostgreSqlContainer | undefined;

export default async function preparar(projeto: TestProject) {
  contêiner = await new PostgreSqlContainer("postgres:18").withDatabase("atlas").start();
  const urlAdmin = contêiner.getConnectionUri();

  const admin = new pg.Client({ connectionString: urlAdmin });
  await admin.connect();
  for (const sql of lerMigracoes()) await admin.query(sql);

  // Usuário de login do servidor, como em produção: recebe o papel atlas_api e nada mais.
  const senha = crypto.randomUUID();
  await admin.query(`create role atlas_api_login login password '${senha}' in role atlas_api`);

  await admin.query(
    `insert into app.escolas (id, nome) values ($1, 'Escola Alfa (fictícia)'), ($2, 'Escola Beta (fictícia)')`,
    [ids.escolaA, ids.escolaB],
  );
  await admin.query(
    `insert into app.pessoas (id, nome) values
       ($1, 'Professora Ana'), ($2, 'Aluno Bruno'), ($3, 'Professor Caio'),
       ($4, 'Aluna Duda'), ($5, 'Diretora Elisa')`,
    [ids.professorA, ids.alunoA, ids.professorB, ids.alunoB, ids.diretoraAB],
  );
  await admin.query(
    `insert into app.membros (escola_id, pessoa_id, papel) values
       ($1, $3, 'professor'), ($1, $4, 'aluno'), ($1, $7, 'direcao'),
       ($2, $5, 'professor'), ($2, $6, 'aluno'), ($2, $7, 'direcao')`,
    [ids.escolaA, ids.escolaB, ids.professorA, ids.alunoA, ids.professorB, ids.alunoB, ids.diretoraAB],
  );
  await admin.end();

  const url = new URL(urlAdmin);
  url.username = "atlas_api_login";
  url.password = senha;

  projeto.provide("urlAdmin", urlAdmin);
  projeto.provide("urlApi", url.toString());
  projeto.provide("ids", ids);

  return async () => {
    await contêiner?.stop();
  };
}
