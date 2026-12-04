-- migrate:up

-- Fundações do sistema: escolas, pessoas e membros (pessoa em uma escola com um papel).
-- Toda tabela do esquema app tem segurança por linha ligada e forçada.
-- O teste do catálogo (apps/api/testes/catalogo.test.ts) falha se uma tabela nova vier sem isso.

-- Papel que o servidor usa. Não faz login: o usuário de login de cada ambiente
-- (criado fora das migrações, com senha guardada no gerenciador de segredos)
-- recebe este papel. Nunca é dono de tabela nem ignora a segurança por linha.
do $$
begin
  if not exists (select from pg_roles where rolname = 'atlas_api') then
    create role atlas_api nologin nosuperuser nocreatedb nocreaterole nobypassrls;
  end if;
end
$$;

create schema app;
revoke all on schema app from public;
grant usage on schema app to atlas_api;

-- Escopo do pedido, gravado pelo servidor no início de cada transação (função comEscopo).
-- Sem escopo, as funções devolvem nulo e nenhuma linha aparece.
create function app.escola_atual() returns uuid
  language sql stable parallel safe
  set search_path = ''
  as $$ select nullif(current_setting('app.escola_id', true), '')::uuid $$;

create function app.pessoa_atual() returns uuid
  language sql stable parallel safe
  set search_path = ''
  as $$ select nullif(current_setting('app.pessoa_id', true), '')::uuid $$;

revoke all on function app.escola_atual(), app.pessoa_atual() from public;
grant execute on function app.escola_atual(), app.pessoa_atual() to atlas_api;

create type app.papel as enum ('direcao', 'professor', 'aluno', 'responsavel');

create table app.escolas (
  id         uuid primary key default uuidv7(),
  nome       text not null check (char_length(nome) between 2 and 200),
  criada_em  timestamptz not null default now()
);

-- Pessoa existe uma vez, mesmo que esteja em mais de uma escola (professor que dá aula em duas).
-- Só identificadores e nome; contato e login ficam nas tabelas da Better Auth (fase 1).
create table app.pessoas (
  id         uuid primary key default uuidv7(),
  nome       text not null check (char_length(nome) between 1 and 200),
  criada_em  timestamptz not null default now()
);

create table app.membros (
  escola_id  uuid not null references app.escolas (id) on delete restrict,
  pessoa_id  uuid not null references app.pessoas (id) on delete restrict,
  papel      app.papel not null,
  criado_em  timestamptz not null default now(),
  primary key (escola_id, pessoa_id, papel)
);
create index membros_pessoa_idx on app.membros (pessoa_id);

-- Registro de auditoria: só se acrescenta, nunca se altera nem se apaga pelo servidor.
create table app.auditoria (
  id         bigint generated always as identity primary key,
  escola_id  uuid not null references app.escolas (id) on delete restrict,
  pessoa_id  uuid references app.pessoas (id) on delete restrict,
  acao       text not null check (char_length(acao) between 1 and 100),
  alvo       text check (char_length(alvo) <= 200),
  quando     timestamptz not null default now()
);
create index auditoria_escola_quando_idx on app.auditoria (escola_id, quando desc);

-- Segurança por linha: ligada e forçada (vale até para o dono das tabelas).
alter table app.escolas   enable row level security;
alter table app.escolas   force  row level security;
alter table app.pessoas   enable row level security;
alter table app.pessoas   force  row level security;
alter table app.membros   enable row level security;
alter table app.membros   force  row level security;
alter table app.auditoria enable row level security;
alter table app.auditoria force  row level security;

create policy escolas_propria on app.escolas
  for select to atlas_api
  using (id = (select app.escola_atual()));

create policy escolas_renomear on app.escolas
  for update to atlas_api
  using (id = (select app.escola_atual()))
  with check (id = (select app.escola_atual()));

create policy membros_da_escola on app.membros
  for all to atlas_api
  using (escola_id = (select app.escola_atual()))
  with check (escola_id = (select app.escola_atual()));

-- Uma pessoa aparece só se for membro da escola do escopo.
-- A subconsulta em app.membros já passa pela regra da escola acima.
create policy pessoas_da_escola on app.pessoas
  for select to atlas_api
  using (exists (select 1 from app.membros m where m.pessoa_id = pessoas.id));

create policy auditoria_ler on app.auditoria
  for select to atlas_api
  using (escola_id = (select app.escola_atual()));

create policy auditoria_gravar on app.auditoria
  for insert to atlas_api
  with check (escola_id = (select app.escola_atual())
              and pessoa_id is not distinct from (select app.pessoa_atual()));

-- Permissões: só o que o servidor precisa. Criar escolas e pessoas fica com rotinas
-- administrativas e com o login (fase 1), não com o papel do servidor.
grant select, update (nome) on app.escolas to atlas_api;
grant select on app.pessoas to atlas_api;
grant select, insert, delete on app.membros to atlas_api;
grant select, insert on app.auditoria to atlas_api;

-- migrate:down

drop schema app cascade;
