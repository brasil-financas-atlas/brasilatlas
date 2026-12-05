-- migrate:up

-- Fase 1, parte A: contas de login (Better Auth), convites e turmas.
-- Decisões em sistema/docs/0002-contas-e-turmas.md.

------------------------------------------------------------------------------
-- 1. Contas de login (esquema auth, usado só pela Better Auth pelo servidor)
------------------------------------------------------------------------------
-- Sem segurança por linha: aqui não há escola. Só o papel do servidor tem acesso.
-- Nomes em português; a configuração da Better Auth (apps/api/src/autenticacao.ts)
-- diz a ela o nome de cada tabela e coluna. Um teste confere que não falta nada.

create schema auth;
revoke all on schema auth from public;
grant usage on schema auth to atlas_api;

create table auth.usuario (
  id                uuid primary key default uuidv7(),
  nome              text not null default '' check (char_length(nome) <= 200),
  -- Sempre em minúsculas: a Better Auth procura o e-mail assim.
  email             text not null check (char_length(email) between 3 and 320 and email = lower(email)),
  email_verificado  boolean not null default false,
  imagem            text,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now()
);
create unique index usuario_email_idx on auth.usuario (email);

create table auth.sessao (
  id             uuid primary key default uuidv7(),
  usuario_id     uuid not null references auth.usuario (id) on delete cascade,
  token          text not null unique,
  expira_em      timestamptz not null,
  endereco_ip    text,
  aparelho       text,
  -- Escola escolhida depois de entrar. Conferida contra app.membros a cada pedido.
  escola_id      uuid,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);
create index sessao_usuario_idx on auth.sessao (usuario_id);

-- Contas de provedores (Google e Microsoft na parte C). Sem senha: o login é por link.
create table auth.conta (
  id                         uuid primary key default uuidv7(),
  usuario_id                 uuid not null references auth.usuario (id) on delete cascade,
  provedor_id                text not null,
  conta_id                   text not null,
  token_acesso               text,
  token_renovacao            text,
  token_id                   text,
  token_acesso_expira_em     timestamptz,
  token_renovacao_expira_em  timestamptz,
  escopo                     text,
  senha                      text,
  criado_em                  timestamptz not null default now(),
  atualizado_em              timestamptz not null default now(),
  unique (provedor_id, conta_id)
);
create index conta_usuario_idx on auth.conta (usuario_id);

-- Links de entrada de uso único, com validade curta.
create table auth.verificacao (
  id             uuid primary key default uuidv7(),
  identificador  text not null,
  valor          text not null,
  expira_em      timestamptz not null,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);
create index verificacao_identificador_idx on auth.verificacao (identificador);

grant select, insert, update, delete on all tables in schema auth to atlas_api;

------------------------------------------------------------------------------
-- 2. Novas variáveis do pedido
------------------------------------------------------------------------------
-- Além da escola e da pessoa, o servidor grava a conta de login e o e-mail
-- (já verificado pela Better Auth). Servem para a pessoa achar a si mesma e
-- os próprios convites antes de escolher uma escola.

create function app.usuario_atual() returns uuid
  language sql stable parallel safe
  set search_path = ''
  as $$ select nullif(current_setting('app.usuario_id', true), '')::uuid $$;

create function app.email_atual() returns text
  language sql stable parallel safe
  set search_path = ''
  as $$ select lower(nullif(current_setting('app.email', true), '')) $$;

revoke all on function app.usuario_atual(), app.email_atual() from public;
grant execute on function app.usuario_atual(), app.email_atual() to atlas_api;

------------------------------------------------------------------------------
-- 3. Pessoas ligadas a contas de login
------------------------------------------------------------------------------
-- Vazio para o aluno que entra com código pessoal (parte B).
alter table app.pessoas add column usuario_id uuid unique references auth.usuario (id) on delete set null;

-- A pessoa se vê, em qualquer escola.
create policy pessoas_propria on app.pessoas
  for select to atlas_api
  using (usuario_id = (select app.usuario_atual()));

-- O servidor só cria a pessoa da própria conta (ao aceitar o primeiro convite).
create policy pessoas_criar_propria on app.pessoas
  for insert to atlas_api
  with check (usuario_id = (select app.usuario_atual()));

grant insert (id, nome, usuario_id) on app.pessoas to atlas_api;

-- Antes de escolher a escola (sem escola no pedido), a pessoa vê as próprias
-- participações em todas as escolas (lista "minhas escolas"). Com uma escola no
-- pedido, vale só a regra da escola: nada de outra escola aparece.
create policy membros_proprios on app.membros
  for select to atlas_api
  using ((select app.escola_atual()) is null and pessoa_id = (select app.pessoa_atual()));

-- E o nome das escolas de que faz parte.
create policy escolas_minhas on app.escolas
  for select to atlas_api
  using ((select app.escola_atual()) is null
         and exists (select 1 from app.membros m where m.escola_id = escolas.id
                                                  and m.pessoa_id = (select app.pessoa_atual())));

-- Se a pessoa do pedido tem o papel informado na escola do pedido.
-- Roda com as permissões de quem chama, então também passa pela segurança por linha.
create function app.tem_papel(p app.papel) returns boolean
  language sql stable
  set search_path = ''
  as $$
    select exists (select 1 from app.membros m
                   where m.escola_id = app.escola_atual()
                     and m.pessoa_id = app.pessoa_atual()
                     and m.papel = p)
  $$;
revoke all on function app.tem_papel(app.papel) from public;
grant execute on function app.tem_papel(app.papel) to atlas_api;

------------------------------------------------------------------------------
-- 4. Convites (a única porta de entrada de adultos)
------------------------------------------------------------------------------
create table app.convites (
  id           uuid primary key default uuidv7(),
  escola_id    uuid not null references app.escolas (id) on delete restrict,
  email        text not null check (char_length(email) between 3 and 320 and email = lower(email)),
  nome         text not null check (char_length(nome) between 1 and 200),
  papel        app.papel not null check (papel in ('direcao', 'professor')),
  convidado_por uuid references app.pessoas (id) on delete restrict,
  expira_em    timestamptz not null,
  aceito_em    timestamptz,
  aceito_por   uuid references app.pessoas (id) on delete restrict,
  criado_em    timestamptz not null default now(),
  check ((aceito_em is null) = (aceito_por is null))
);
create index convites_escola_idx on app.convites (escola_id, criado_em desc);
create index convites_email_idx on app.convites (email) where aceito_em is null;
-- Um convite em aberto por e-mail e papel em cada escola.
create unique index convites_aberto_unico on app.convites (escola_id, email, papel) where aceito_em is null;

alter table app.convites enable row level security;
alter table app.convites force  row level security;

create policy convites_da_escola on app.convites
  for all to atlas_api
  using (escola_id = (select app.escola_atual()))
  with check (escola_id = (select app.escola_atual()));

-- Quem foi convidado vê os próprios convites, de qualquer escola, pelo e-mail verificado
-- (só sem escola no pedido, como as regras acima).
create policy convites_para_mim on app.convites
  for select to atlas_api
  using ((select app.escola_atual()) is null and email = (select app.email_atual()));

-- E o nome da escola que convidou, para saber de onde veio o convite.
create policy escolas_que_convidaram on app.escolas
  for select to atlas_api
  using ((select app.escola_atual()) is null
         and exists (select 1 from app.convites c where c.escola_id = escolas.id
                                               and c.aceito_em is null
                                               and c.email = (select app.email_atual())));

grant select, insert (escola_id, email, nome, papel, convidado_por, expira_em) on app.convites to atlas_api;
grant update (aceito_em, aceito_por) on app.convites to atlas_api;
grant delete on app.convites to atlas_api;

------------------------------------------------------------------------------
-- 5. Turmas
------------------------------------------------------------------------------
create type app.etapa as enum ('anos_iniciais', 'anos_finais', 'ensino_medio');
create type app.situacao_membro as enum ('pendente', 'ativo');

create table app.turmas (
  id          uuid primary key default uuidv7(),
  escola_id   uuid not null references app.escolas (id) on delete restrict,
  nome        text not null check (char_length(nome) between 1 and 100),
  serie       text not null check (char_length(serie) between 1 and 50),
  etapa       app.etapa not null,
  ano_letivo  smallint not null check (ano_letivo between 2020 and 2100),
  criada_em   timestamptz not null default now(),
  unique (id, escola_id)
);
create index turmas_escola_idx on app.turmas (escola_id, ano_letivo desc, nome);

-- Quem leciona em cada turma.
create table app.professores_turma (
  turma_id   uuid not null,
  escola_id  uuid not null,
  pessoa_id  uuid not null references app.pessoas (id) on delete restrict,
  criado_em  timestamptz not null default now(),
  primary key (turma_id, pessoa_id),
  -- A turma precisa ser da mesma escola da linha.
  foreign key (turma_id, escola_id) references app.turmas (id, escola_id) on delete cascade
);
create index professores_turma_pessoa_idx on app.professores_turma (escola_id, pessoa_id);

-- Alunos de cada turma. Quem entra pelo código da turma fica "pendente" até o professor aprovar.
create table app.alunos_turma (
  turma_id   uuid not null,
  escola_id  uuid not null,
  pessoa_id  uuid not null references app.pessoas (id) on delete restrict,
  situacao   app.situacao_membro not null default 'ativo',
  criado_em  timestamptz not null default now(),
  primary key (turma_id, pessoa_id),
  foreign key (turma_id, escola_id) references app.turmas (id, escola_id) on delete cascade
);
create index alunos_turma_pessoa_idx on app.alunos_turma (escola_id, pessoa_id);

alter table app.turmas            enable row level security;
alter table app.turmas            force  row level security;
alter table app.professores_turma enable row level security;
alter table app.professores_turma force  row level security;
alter table app.alunos_turma      enable row level security;
alter table app.alunos_turma      force  row level security;

-- Direção vê todas as turmas da escola; professor, as que leciona; aluno, as suas.
-- (Sem referência circular: as regras de professores_turma e alunos_turma não consultam turmas.)
create policy turmas_ler on app.turmas
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and ((select app.tem_papel('direcao'))
              or exists (select 1 from app.professores_turma pt
                         where pt.turma_id = turmas.id and pt.pessoa_id = (select app.pessoa_atual()))
              or exists (select 1 from app.alunos_turma at
                         where at.turma_id = turmas.id and at.pessoa_id = (select app.pessoa_atual())
                           and at.situacao = 'ativo')));

-- Direção e professores criam turmas na própria escola.
create policy turmas_criar on app.turmas
  for insert to atlas_api
  with check (escola_id = (select app.escola_atual())
              and ((select app.tem_papel('direcao')) or (select app.tem_papel('professor'))));

-- Direção vê quem leciona em todas as turmas; o professor vê as próprias linhas.
create policy professores_turma_ler on app.professores_turma
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and ((select app.tem_papel('direcao')) or pessoa_id = (select app.pessoa_atual())));

-- Direção põe qualquer professor; o professor só põe a si mesmo (ao criar a turma).
create policy professores_turma_criar on app.professores_turma
  for insert to atlas_api
  with check (escola_id = (select app.escola_atual())
              and ((select app.tem_papel('direcao'))
                   or (pessoa_id = (select app.pessoa_atual()) and (select app.tem_papel('professor')))));

grant select, insert (id, escola_id, nome, serie, etapa, ano_letivo) on app.turmas to atlas_api;
-- Direção vê todos os alunos; o professor, os das turmas que leciona; o aluno, as próprias linhas.
create policy alunos_turma_ler on app.alunos_turma
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and ((select app.tem_papel('direcao'))
              or pessoa_id = (select app.pessoa_atual())
              or exists (select 1 from app.professores_turma pt
                         where pt.turma_id = alunos_turma.turma_id
                           and pt.pessoa_id = (select app.pessoa_atual()))));

grant select, insert (turma_id, escola_id, pessoa_id) on app.professores_turma to atlas_api;
grant select on app.alunos_turma to atlas_api;
-- Gravar em alunos_turma vem com os alunos (migração 20261207120000).

-- migrate:down

drop policy turmas_ler on app.turmas;
drop table app.alunos_turma;
drop table app.professores_turma;
drop table app.turmas;
drop type app.situacao_membro;
drop type app.etapa;
drop policy escolas_que_convidaram on app.escolas;
drop table app.convites;
drop function app.tem_papel(app.papel);
drop policy escolas_minhas on app.escolas;
drop policy membros_proprios on app.membros;
drop policy pessoas_criar_propria on app.pessoas;
drop policy pessoas_propria on app.pessoas;
revoke insert on app.pessoas from atlas_api;
alter table app.pessoas drop column usuario_id;
drop function app.email_atual();
drop function app.usuario_atual();
drop schema auth cascade;
