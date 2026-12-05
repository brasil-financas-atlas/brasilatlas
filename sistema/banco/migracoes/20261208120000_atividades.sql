-- migrate:up

-- Passo 1 da etapa de atividades (docs/backend/09-atividades-painel-e-dicas.md):
-- o professor cria atividades para a turma, o caderno guarda a resolução do aluno
-- e o painel mostra a turma. Decisões em sistema/docs/0005-atividades.md.
--
-- O gabarito nunca chega ao aparelho do aluno. Ele fica no esquema "privado", que
-- não tem segurança por linha e só o servidor usa, como o esquema auth: o servidor
-- só lê o gabarito de uma questão que a pessoa do pedido já conseguiu ver pelas
-- regras de app (testado em atividades.test.ts).

------------------------------------------------------------------------------
-- 0. Ajudantes das regras
------------------------------------------------------------------------------
-- Rodam com os direitos de quem chama (sem poderes do dono): as regras de
-- professores_turma e alunos_turma continuam valendo dentro delas.
create function app.leciona(turma uuid) returns boolean
  language sql stable parallel safe
  set search_path = ''
  as $$ select exists (select 1 from app.professores_turma pt
                       where pt.turma_id = turma and pt.pessoa_id = app.pessoa_atual()) $$;

create function app.estuda(turma uuid) returns boolean
  language sql stable parallel safe
  set search_path = ''
  as $$ select exists (select 1 from app.alunos_turma at
                       where at.turma_id = turma and at.pessoa_id = app.pessoa_atual()
                         and at.situacao = 'ativo') $$;

revoke all on function app.leciona(uuid), app.estuda(uuid) from public;
grant execute on function app.leciona(uuid), app.estuda(uuid) to atlas_api;

------------------------------------------------------------------------------
-- 1. Atividades
------------------------------------------------------------------------------
create type app.situacao_atividade as enum ('rascunho', 'publicada', 'encerrada');

create table app.atividades (
  id             uuid primary key default uuidv7(),
  escola_id      uuid not null,
  turma_id       uuid not null,
  autor_id       uuid not null references app.pessoas (id) on delete restrict,
  titulo         text not null check (char_length(titulo) between 1 and 120),
  situacao       app.situacao_atividade not null default 'rascunho',
  abre_em        timestamptz,
  fecha_em       timestamptz,
  -- Dica escrita pela inteligência artificial nesta atividade (passo 2; desligada por padrão).
  dica_gerada    boolean not null default false,
  criada_em      timestamptz not null default now(),
  atualizada_em  timestamptz not null default now(),
  check (abre_em is null or fecha_em is null or fecha_em > abre_em),
  unique (id, escola_id),
  unique (id, turma_id, escola_id),
  foreign key (turma_id, escola_id) references app.turmas (id, escola_id) on delete cascade
);
create index atividades_turma_idx on app.atividades (escola_id, turma_id, criada_em desc);

create table app.questoes (
  id            uuid primary key default uuidv7(),
  escola_id     uuid not null,
  atividade_id  uuid not null,
  ordem         smallint not null check (ordem between 1 and 30),
  tema          text check (char_length(tema) between 1 and 60),
  enunciado     text not null check (char_length(enunciado) between 1 and 1000),
  unique (atividade_id, ordem),
  unique (id, atividade_id, escola_id),
  foreign key (atividade_id, escola_id) references app.atividades (id, escola_id) on delete cascade
);
create index questoes_atividade_idx on app.questoes (escola_id, atividade_id, ordem);

alter table app.atividades enable row level security;
alter table app.atividades force  row level security;
alter table app.questoes   enable row level security;
alter table app.questoes   force  row level security;

-- Direção vê todas; professor, as das turmas em que leciona; aluno, as publicadas
-- e encerradas da própria turma (rascunho nunca).
create policy atividades_ler on app.atividades
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and ((select app.tem_papel('direcao'))
              or app.leciona(turma_id)
              or (situacao <> 'rascunho' and app.estuda(turma_id))));

-- Cria quem leciona na turma, como autor.
create policy atividades_criar on app.atividades
  for insert to atlas_api
  with check (escola_id = (select app.escola_atual())
              and autor_id = (select app.pessoa_atual())
              and app.leciona(turma_id));

create policy atividades_alterar on app.atividades
  for update to atlas_api
  using (escola_id = (select app.escola_atual())
         and ((select app.tem_papel('direcao')) or app.leciona(turma_id)))
  with check (escola_id = (select app.escola_atual())
              and ((select app.tem_papel('direcao')) or app.leciona(turma_id)));

-- Só rascunho se apaga; publicada vira "encerrada", para não sumir com o trabalho dos alunos.
create policy atividades_apagar on app.atividades
  for delete to atlas_api
  using (escola_id = (select app.escola_atual()) and situacao = 'rascunho'
         and ((select app.tem_papel('direcao')) or app.leciona(turma_id)));

-- Questão visível = atividade visível (a regra de atividades vale dentro da consulta).
create policy questoes_ler on app.questoes
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and exists (select 1 from app.atividades a where a.id = questoes.atividade_id));

-- Questões só mudam enquanto a atividade é rascunho.
create policy questoes_gravar on app.questoes
  for all to atlas_api
  using (escola_id = (select app.escola_atual())
         and exists (select 1 from app.atividades a
                     where a.id = questoes.atividade_id and a.situacao = 'rascunho'
                       and ((select app.tem_papel('direcao')) or app.leciona(a.turma_id))))
  with check (escola_id = (select app.escola_atual())
              and exists (select 1 from app.atividades a
                          where a.id = questoes.atividade_id and a.situacao = 'rascunho'
                            and ((select app.tem_papel('direcao')) or app.leciona(a.turma_id))));

grant select, delete on app.atividades to atlas_api;
grant insert (escola_id, turma_id, autor_id, titulo, abre_em, fecha_em, dica_gerada) on app.atividades to atlas_api;
grant update (titulo, situacao, abre_em, fecha_em, dica_gerada, atualizada_em) on app.atividades to atlas_api;
grant select, insert (escola_id, atividade_id, ordem, tema, enunciado), delete on app.questoes to atlas_api;

------------------------------------------------------------------------------
-- 2. Gabarito: só o servidor
------------------------------------------------------------------------------
create schema privado;
revoke all on schema privado from public;
grant usage on schema privado to atlas_api;

create table privado.gabaritos (
  questao_id    uuid primary key,
  escola_id     uuid not null,
  atividade_id  uuid not null,
  gabarito      text not null check (char_length(gabarito) between 1 and 200),
  foreign key (questao_id, atividade_id, escola_id)
    references app.questoes (id, atividade_id, escola_id) on delete cascade
);
grant select, insert, delete on privado.gabaritos to atlas_api;

------------------------------------------------------------------------------
-- 3. Resoluções
------------------------------------------------------------------------------
create type app.final_resolucao as enum ('confere', 'nao_confere');

create table app.resolucoes (
  id              uuid primary key default uuidv7(),
  escola_id       uuid not null,
  turma_id        uuid not null,
  atividade_id    uuid not null,
  questao_id      uuid not null,
  aluno_id        uuid not null references app.pessoas (id) on delete restrict,
  -- Lista de linhas: [{ "texto": "...", "estado": "ok" | "erro" | ..., "tipo": "sinal" | null }].
  -- O resultado foi calculado no aparelho do aluno: serve de indicação, não de nota.
  linhas          jsonb not null default '[]'
                  check (jsonb_typeof(linhas) = 'array' and jsonb_array_length(linhas) <= 60
                         and octet_length(linhas::text) <= 40000),
  versao          integer not null default 1 check (versao >= 1),
  primeira_errada smallint check (primeira_errada >= 1),
  tipo_erro       text check (tipo_erro in ('sinal', 'porcentagem', 'virgula', 'arredondamento', 'conta', 'algebra',
                                            'perdeu_solucoes', 'ganhou_solucoes', 'raiz_falsa', 'faltou_solucao')),
  final           app.final_resolucao,
  final_em        timestamptz,
  -- Quantas vezes o aluno pediu a conferência da resposta final (limite contra chute em massa).
  tentativas_final smallint not null default 0 check (tentativas_final between 0 and 1000),
  criada_em       timestamptz not null default now(),
  atualizada_em   timestamptz not null default now(),
  unique (questao_id, aluno_id),
  unique (id, aluno_id, turma_id, escola_id),
  foreign key (questao_id, atividade_id, escola_id) references app.questoes (id, atividade_id, escola_id) on delete cascade,
  foreign key (atividade_id, turma_id, escola_id) references app.atividades (id, turma_id, escola_id) on delete cascade
);
create index resolucoes_atividade_idx on app.resolucoes (escola_id, atividade_id, aluno_id);
create index resolucoes_aluno_idx on app.resolucoes (escola_id, aluno_id);

alter table app.resolucoes enable row level security;
alter table app.resolucoes force  row level security;

create policy resolucoes_ler on app.resolucoes
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and (aluno_id = (select app.pessoa_atual())
              or (select app.tem_papel('direcao'))
              or app.leciona(turma_id)));

-- Só o próprio aluno grava, da turma em que estuda, e só com a atividade aberta.
create policy resolucoes_gravar on app.resolucoes
  for insert to atlas_api
  with check (escola_id = (select app.escola_atual())
              and aluno_id = (select app.pessoa_atual())
              and app.estuda(turma_id)
              and exists (select 1 from app.atividades a
                          where a.id = resolucoes.atividade_id and a.turma_id = resolucoes.turma_id
                            and a.situacao = 'publicada'
                            and (a.abre_em is null or a.abre_em <= now())
                            and (a.fecha_em is null or a.fecha_em > now())));

create policy resolucoes_atualizar on app.resolucoes
  for update to atlas_api
  using (escola_id = (select app.escola_atual()) and aluno_id = (select app.pessoa_atual()))
  with check (escola_id = (select app.escola_atual())
              and aluno_id = (select app.pessoa_atual())
              and app.estuda(turma_id)
              and exists (select 1 from app.atividades a
                          where a.id = resolucoes.atividade_id and a.turma_id = resolucoes.turma_id
                            and a.situacao = 'publicada'
                            and (a.abre_em is null or a.abre_em <= now())
                            and (a.fecha_em is null or a.fecha_em > now())));

grant select on app.resolucoes to atlas_api;
grant insert (escola_id, turma_id, atividade_id, questao_id, aluno_id, linhas, primeira_errada, tipo_erro)
  on app.resolucoes to atlas_api;
grant update (linhas, versao, primeira_errada, tipo_erro, final, final_em, tentativas_final, atualizada_em) on app.resolucoes to atlas_api;

------------------------------------------------------------------------------
-- 4. Dicas mostradas ao aluno (tudo o que ele viu fica registrado)
------------------------------------------------------------------------------
create type app.origem_dica as enum ('pronta', 'gerada');

create table app.dicas_mostradas (
  id            uuid primary key default uuidv7(),
  escola_id     uuid not null,
  turma_id      uuid not null,
  aluno_id      uuid not null,
  resolucao_id  uuid not null,
  linha         smallint not null check (linha between 1 and 60),
  tipo_erro     text check (char_length(tipo_erro) between 1 and 40),
  texto         text not null check (char_length(texto) between 1 and 600),
  origem        app.origem_dica not null,
  -- Passo 2: modelo usado e se o filtro recusou a dica gerada (aí o aluno viu a pronta).
  modelo        text check (char_length(modelo) between 1 and 80),
  recusada      boolean not null default false,
  mostrada_em   timestamptz not null default now(),
  foreign key (resolucao_id, aluno_id, turma_id, escola_id)
    references app.resolucoes (id, aluno_id, turma_id, escola_id) on delete cascade
);
create index dicas_mostradas_resolucao_idx on app.dicas_mostradas (escola_id, resolucao_id, mostrada_em);

alter table app.dicas_mostradas enable row level security;
alter table app.dicas_mostradas force  row level security;

create policy dicas_mostradas_ler on app.dicas_mostradas
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and (aluno_id = (select app.pessoa_atual())
              or (select app.tem_papel('direcao'))
              or app.leciona(turma_id)));

create policy dicas_mostradas_gravar on app.dicas_mostradas
  for insert to atlas_api
  with check (escola_id = (select app.escola_atual()) and aluno_id = (select app.pessoa_atual()));

grant select, insert (escola_id, turma_id, aluno_id, resolucao_id, linha, tipo_erro, texto, origem, modelo, recusada)
  on app.dicas_mostradas to atlas_api;

-- migrate:down

drop table app.dicas_mostradas;
drop type app.origem_dica;
drop table app.resolucoes;
drop type app.final_resolucao;
drop schema privado cascade;
drop table app.questoes;
drop table app.atividades;
drop type app.situacao_atividade;
drop function app.estuda(uuid);
drop function app.leciona(uuid);
