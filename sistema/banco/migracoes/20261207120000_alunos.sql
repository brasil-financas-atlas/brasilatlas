-- migrate:up

-- Fase 1, parte B: alunos (código pessoal sem e-mail, código da turma com aprovação,
-- importação da planilha da secretaria). Decisões em sistema/docs/0004-alunos.md.
--
-- Com alunos entrando no sistema, regras que antes bastavam ficam largas demais:
-- um aluno com sessão não pode ler a lista de membros, os convites nem a auditoria
-- da escola. Por isso esta migração também aperta essas regras.

------------------------------------------------------------------------------
-- 0. Vínculos com turmas: membros_turma vira professores_turma e alunos_turma
------------------------------------------------------------------------------
-- Para o professor ver os alunos das próprias turmas, a regra precisa consultar
-- "quem leciona" numa tabela diferente da dos alunos (uma regra não pode consultar
-- a própria tabela: o Postgres entraria em repetição infinita).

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

-- Cópia dos vínculos que já existem. A segurança por linha forçada vale até para o
-- dono da tabela quando ele não é superusuário (como no Neon); por isso ela é
-- desligada só durante a cópia.
alter table app.membros_turma no force row level security;
insert into app.professores_turma (turma_id, escola_id, pessoa_id, criado_em)
  select turma_id, escola_id, pessoa_id, criado_em from app.membros_turma where papel = 'professor';
insert into app.alunos_turma (turma_id, escola_id, pessoa_id, situacao, criado_em)
  select turma_id, escola_id, pessoa_id, situacao, criado_em from app.membros_turma where papel = 'aluno';

drop policy turmas_ler on app.turmas;
drop table app.membros_turma;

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

------------------------------------------------------------------------------
-- 1. Equipe no pedido
------------------------------------------------------------------------------
-- O servidor grava app.equipe = '1' quando a pessoa do pedido é da direção ou professor
-- (conferido em app.membros antes). A regra de leitura de app.membros usa esta marca
-- porque não pode consultar a própria tabela (o Postgres entraria em repetição infinita).
create function app.eh_equipe() returns boolean
  language sql stable parallel safe
  set search_path = ''
  as $$ select coalesce(current_setting('app.equipe', true), '') = '1' $$;
revoke all on function app.eh_equipe() from public;
grant execute on function app.eh_equipe() to atlas_api;

------------------------------------------------------------------------------
-- 2. Membros: aluno vê só a si; gravar só quem pode
------------------------------------------------------------------------------
alter table app.membros add column matricula text check (char_length(matricula) between 1 and 40);
create unique index membros_matricula_idx on app.membros (escola_id, matricula) where matricula is not null;

drop policy membros_da_escola on app.membros;

create policy membros_ler on app.membros
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and (pessoa_id = (select app.pessoa_atual()) or (select app.eh_equipe())));

-- Quem aceita um convite entra na escola com o papel do convite, e só assim.
create policy membros_entrar_por_convite on app.membros
  for insert to atlas_api
  with check (escola_id = (select app.escola_atual())
              and pessoa_id = (select app.pessoa_atual())
              and exists (select 1 from app.convites c
                          where c.escola_id = membros.escola_id
                            and c.papel = membros.papel
                            and c.email = (select app.email_atual())
                            and c.aceito_em is null
                            and c.expira_em > now()));

-- Direção grava qualquer participação; professor só põe alunos.
create policy membros_gravar on app.membros
  for insert to atlas_api
  with check (escola_id = (select app.escola_atual())
              and ((select app.tem_papel('direcao'))
                   or (papel = 'aluno' and (select app.tem_papel('professor')))));

create policy membros_atualizar on app.membros
  for update to atlas_api
  using (escola_id = (select app.escola_atual())
         and ((select app.tem_papel('direcao')) or (papel = 'aluno' and (select app.tem_papel('professor')))))
  with check (escola_id = (select app.escola_atual()));

create policy membros_remover on app.membros
  for delete to atlas_api
  using (escola_id = (select app.escola_atual()) and (select app.tem_papel('direcao')));

grant update (matricula) on app.membros to atlas_api;

------------------------------------------------------------------------------
-- 3. Pessoas: a equipe cria a pessoa do aluno
------------------------------------------------------------------------------
create policy pessoas_criar_aluno on app.pessoas
  for insert to atlas_api
  with check ((select app.tem_papel('direcao')) or (select app.tem_papel('professor')));

------------------------------------------------------------------------------
-- 4. Convites: só a direção da escola; o convidado vê e aceita o seu
------------------------------------------------------------------------------
drop policy convites_da_escola on app.convites;

create policy convites_direcao on app.convites
  for all to atlas_api
  using (escola_id = (select app.escola_atual()) and (select app.tem_papel('direcao')))
  with check (escola_id = (select app.escola_atual()) and (select app.tem_papel('direcao')));

create policy convites_meus_na_escola on app.convites
  for select to atlas_api
  using (escola_id = (select app.escola_atual()) and email = (select app.email_atual()));

create policy convites_aceitar on app.convites
  for update to atlas_api
  using (escola_id = (select app.escola_atual()) and email = (select app.email_atual()) and aceito_em is null)
  with check (aceito_por = (select app.pessoa_atual()));

------------------------------------------------------------------------------
-- 5. Auditoria: só a direção lê
------------------------------------------------------------------------------
drop policy auditoria_ler on app.auditoria;
create policy auditoria_ler on app.auditoria
  for select to atlas_api
  using (escola_id = (select app.escola_atual()) and (select app.tem_papel('direcao')));

------------------------------------------------------------------------------
-- 6. Alunos nas turmas
------------------------------------------------------------------------------
-- Direção, ou professor da turma, põe, aprova e tira alunos.
create policy alunos_turma_gravar on app.alunos_turma
  for all to atlas_api
  using (escola_id = (select app.escola_atual())
         and ((select app.tem_papel('direcao'))
              or exists (select 1 from app.professores_turma pt
                         where pt.turma_id = alunos_turma.turma_id
                           and pt.pessoa_id = (select app.pessoa_atual()))))
  with check (escola_id = (select app.escola_atual())
              and ((select app.tem_papel('direcao'))
                   or exists (select 1 from app.professores_turma pt
                              where pt.turma_id = alunos_turma.turma_id
                                and pt.pessoa_id = (select app.pessoa_atual()))));

grant insert (turma_id, escola_id, pessoa_id, situacao), update (situacao), delete on app.alunos_turma to atlas_api;

------------------------------------------------------------------------------
-- 7. O que existe antes do login do aluno (esquema auth: sem escola no pedido,
--    sem segurança por linha, só o servidor). Toda consulta da equipe a estas
--    tabelas filtra por uma turma ou um aluno que ela já conseguiu ver pelas
--    regras de app (testado em alunos.test.ts).
------------------------------------------------------------------------------

-- Código pessoal: "seletor" (parte pública, acha o registro) e resumo do "verificador"
-- (parte secreta). O código inteiro nunca é guardado.
create table auth.codigo_aluno (
  id            uuid primary key default uuidv7(),
  usuario_id    uuid not null references auth.usuario (id) on delete cascade,
  escola_id     uuid not null references app.escolas (id) on delete cascade,
  seletor       text not null check (seletor ~ '^[0-9A-Z]{4}$'),
  sal           bytea not null,
  resumo        bytea not null,
  erros         integer not null default 0 check (erros >= 0),
  bloqueado_em  timestamptz,
  revogado_em   timestamptz,
  criado_em     timestamptz not null default now()
);
-- Um código valendo por aluno, e seletores únicos entre os códigos que valem.
create unique index codigo_aluno_ativo_idx on auth.codigo_aluno (usuario_id) where revogado_em is null;
create unique index codigo_aluno_seletor_idx on auth.codigo_aluno (seletor) where revogado_em is null;

-- Código da turma, que o aluno fora da planilha digita para pedir entrada.
create table auth.codigo_turma (
  turma_id   uuid primary key references app.turmas (id) on delete cascade,
  escola_id  uuid not null references app.escolas (id) on delete cascade,
  codigo     text not null unique check (codigo ~ '^[0-9A-Z]{6}$'),
  ativo      boolean not null default true,
  expira_em  timestamptz not null,
  criado_em  timestamptz not null default now()
);

-- Pedidos de entrada pelo código da turma, até o professor aprovar ou recusar.
create table auth.pedido_entrada (
  id         uuid primary key default uuidv7(),
  turma_id   uuid not null references app.turmas (id) on delete cascade,
  escola_id  uuid not null references app.escolas (id) on delete cascade,
  nome       text not null check (char_length(nome) between 2 and 120),
  criado_em  timestamptz not null default now()
);
create index pedido_entrada_turma_idx on auth.pedido_entrada (turma_id, criado_em);

grant select, insert, update, delete on auth.codigo_aluno, auth.codigo_turma, auth.pedido_entrada to atlas_api;

-- migrate:down

drop table auth.pedido_entrada;
drop table auth.codigo_turma;
drop table auth.codigo_aluno;
revoke insert, update, delete on app.alunos_turma from atlas_api;
drop policy alunos_turma_gravar on app.alunos_turma;
drop policy auditoria_ler on app.auditoria;
create policy auditoria_ler on app.auditoria
  for select to atlas_api
  using (escola_id = (select app.escola_atual()));
drop policy convites_aceitar on app.convites;
drop policy convites_meus_na_escola on app.convites;
drop policy convites_direcao on app.convites;
create policy convites_da_escola on app.convites
  for all to atlas_api
  using (escola_id = (select app.escola_atual()))
  with check (escola_id = (select app.escola_atual()));
drop policy pessoas_criar_aluno on app.pessoas;
revoke update on app.membros from atlas_api;
drop policy membros_remover on app.membros;
drop policy membros_atualizar on app.membros;
drop policy membros_gravar on app.membros;
drop policy membros_entrar_por_convite on app.membros;
drop policy membros_ler on app.membros;
create policy membros_da_escola on app.membros
  for all to atlas_api
  using (escola_id = (select app.escola_atual()))
  with check (escola_id = (select app.escola_atual()));
drop index app.membros_matricula_idx;
alter table app.membros drop column matricula;
drop function app.eh_equipe();

-- Volta de professores_turma e alunos_turma para membros_turma (como na migração 20261205120000).
create table app.membros_turma (
  turma_id   uuid not null,
  escola_id  uuid not null,
  pessoa_id  uuid not null references app.pessoas (id) on delete restrict,
  papel      app.papel not null check (papel in ('professor', 'aluno')),
  situacao   app.situacao_membro not null default 'ativo',
  criado_em  timestamptz not null default now(),
  primary key (turma_id, pessoa_id),
  foreign key (turma_id, escola_id) references app.turmas (id, escola_id) on delete cascade
);
create index membros_turma_pessoa_idx on app.membros_turma (escola_id, pessoa_id);
alter table app.professores_turma no force row level security;
alter table app.alunos_turma      no force row level security;
insert into app.membros_turma (turma_id, escola_id, pessoa_id, papel, criado_em)
  select turma_id, escola_id, pessoa_id, 'professor', criado_em from app.professores_turma;
insert into app.membros_turma (turma_id, escola_id, pessoa_id, papel, situacao, criado_em)
  select turma_id, escola_id, pessoa_id, 'aluno', situacao, criado_em from app.alunos_turma
  on conflict do nothing;
drop policy turmas_ler on app.turmas;
drop table app.alunos_turma;
drop table app.professores_turma;
alter table app.membros_turma enable row level security;
alter table app.membros_turma force  row level security;
create policy turmas_ler on app.turmas
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and ((select app.tem_papel('direcao'))
              or exists (select 1 from app.membros_turma mt
                         where mt.turma_id = turmas.id
                           and mt.pessoa_id = (select app.pessoa_atual()))));
create policy membros_turma_ler on app.membros_turma
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and ((select app.tem_papel('direcao')) or pessoa_id = (select app.pessoa_atual())));
create policy membros_turma_criar on app.membros_turma
  for insert to atlas_api
  with check (escola_id = (select app.escola_atual())
              and ((select app.tem_papel('direcao'))
                   or (pessoa_id = (select app.pessoa_atual()) and papel = 'professor'
                       and (select app.tem_papel('professor')))));
grant select, insert (turma_id, escola_id, pessoa_id, papel, situacao) on app.membros_turma to atlas_api;
