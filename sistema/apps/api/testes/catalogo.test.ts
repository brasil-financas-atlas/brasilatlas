// Teste do catálogo: lê as definições do próprio banco e falha se alguma tabela nova
// vier sem segurança por linha, se o papel do servidor ganhar poderes demais etc.
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";

const admin = new pg.Client({ connectionString: inject("urlAdmin") });
beforeAll(() => admin.connect());
afterAll(() => admin.end());

async function linhas<T>(texto: string): Promise<T[]> {
  return (await admin.query(texto)).rows as T[];
}

describe("catálogo de segurança", () => {
  it("toda tabela do esquema app tem segurança por linha ligada e forçada", async () => {
    const sem = await linhas<{ tabela: string }>(`
      select c.relname as tabela
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'app' and c.relkind in ('r', 'p')
         and (not c.relrowsecurity or not c.relforcerowsecurity)`);
    expect(sem).toEqual([]);
  });

  it("toda tabela do esquema app tem ao menos uma regra", async () => {
    const sem = await linhas<{ tabela: string }>(`
      select c.relname as tabela
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'app' and c.relkind in ('r', 'p')
         and not exists (select 1 from pg_policy p where p.polrelid = c.oid)`);
    expect(sem).toEqual([]);
  });

  it("nenhuma regra vale para todos os papéis (PUBLIC)", async () => {
    const abertas = await linhas<{ regra: string }>(`
      select polname as regra from pg_policy p
        join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'app' and 0 = any (p.polroles)`);
    expect(abertas).toEqual([]);
  });

  it("nenhuma regra é permissiva sem condição (using true)", async () => {
    const soltas = await linhas<{ regra: string }>(`
      select polname as regra from pg_policy p
        join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'app'
         and (pg_get_expr(p.polqual, p.polrelid) = 'true' or pg_get_expr(p.polwithcheck, p.polrelid) = 'true')`);
    expect(soltas).toEqual([]);
  });

  it("o papel do servidor não é superusuário, não ignora regras e não é dono de nada", async () => {
    const [papel] = await linhas<{ rolsuper: boolean; rolbypassrls: boolean; rolcreaterole: boolean }>(
      `select rolsuper, rolbypassrls, rolcreaterole from pg_roles where rolname = 'atlas_api'`,
    );
    expect(papel).toEqual({ rolsuper: false, rolbypassrls: false, rolcreaterole: false });
    const donos = await linhas<{ objeto: string }>(`
      select c.relname as objeto from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'app' and pg_has_role('atlas_api', c.relowner, 'MEMBER')`);
    expect(donos).toEqual([]);
  });

  it("nenhuma função do esquema app roda com poderes do dono (security definer) fora da lista aprovada", async () => {
    const aprovadas: string[] = [];
    const definers = await linhas<{ funcao: string }>(`
      select p.proname as funcao from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'app' and p.prosecdef`);
    expect(definers.map((d) => d.funcao).filter((f) => !aprovadas.includes(f))).toEqual([]);
  });

  it("nada no esquema app está liberado para PUBLIC", async () => {
    const abertos = await linhas<{ objeto: string }>(`
      select c.relname as objeto from pg_class c join pg_namespace n on n.oid = c.relnamespace,
             aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
       where n.nspname = 'app' and a.grantee = 0
      union all
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
             aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
       where n.nspname = 'app' and a.grantee = 0`);
    expect(abertos).toEqual([]);
  });

  it("as tabelas de login (auth) e o gabarito (privado) só são acessíveis ao servidor", async () => {
    const abertos = await linhas<{ objeto: string; quem: string }>(`
      select c.relname as objeto, coalesce(r.rolname, 'PUBLIC') as quem
        from pg_class c join pg_namespace n on n.oid = c.relnamespace,
             aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
        left join pg_roles r on r.oid = a.grantee
       where n.nspname in ('auth', 'privado') and c.relkind = 'r'
         and a.grantee <> c.relowner and coalesce(r.rolname, 'PUBLIC') <> 'atlas_api'`);
    expect(abertos).toEqual([]);
  });
});
