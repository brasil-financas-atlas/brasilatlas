-- migrate:up

-- Perguntas da primeira visita: perfil curto e diagnóstico de matemática financeira.
-- As perguntas estão em apps/api/src/perguntas-iniciais.ts. O aluno pode responder
-- antes de entrar; o aplicativo envia quando ele entra com o código pessoal.
--
-- O perfil só guarda valores de uma lista fechada (sem nome, idade ou texto livre).
-- Uma linha por aluno e escola: responder de novo substitui a anterior.

create table app.perfil_inicial (
  id             uuid primary key default uuidv7(),
  escola_id      uuid not null references app.escolas (id) on delete cascade,
  pessoa_id      uuid not null references app.pessoas (id) on delete cascade,
  versao         smallint not null check (versao between 1 and 100),
  -- { "ano": "8ef", "matematica": "gosto", ... }
  perfil         jsonb not null default '{}'
                 check (jsonb_typeof(perfil) = 'object' and octet_length(perfil::text) <= 2000),
  -- [{ "id": "d1", "habilidade": "porcentagem", "resposta": "12", "confere": true }, ...]
  diagnostico    jsonb not null default '[]'
                 check (jsonb_typeof(diagnostico) = 'array' and jsonb_array_length(diagnostico) <= 20
                        and octet_length(diagnostico::text) <= 4000),
  acertos        smallint not null check (acertos between 0 and 20),
  respondido_em  timestamptz not null default now(),
  unique (escola_id, pessoa_id)
);

alter table app.perfil_inicial enable row level security;
alter table app.perfil_inicial force  row level security;

-- O aluno vê o próprio; a direção, os da escola; o professor, os dos alunos das turmas em que leciona.
create policy perfil_inicial_ler on app.perfil_inicial
  for select to atlas_api
  using (escola_id = (select app.escola_atual())
         and (pessoa_id = (select app.pessoa_atual())
              or (select app.tem_papel('direcao'))
              or exists (select 1 from app.alunos_turma at
                          where at.pessoa_id = perfil_inicial.pessoa_id and app.leciona(at.turma_id))));

-- Só o próprio aluno grava.
create policy perfil_inicial_criar on app.perfil_inicial
  for insert to atlas_api
  with check (escola_id = (select app.escola_atual())
              and pessoa_id = (select app.pessoa_atual())
              and (select app.tem_papel('aluno')));

create policy perfil_inicial_atualizar on app.perfil_inicial
  for update to atlas_api
  using (escola_id = (select app.escola_atual()) and pessoa_id = (select app.pessoa_atual()))
  with check (escola_id = (select app.escola_atual())
              and pessoa_id = (select app.pessoa_atual())
              and (select app.tem_papel('aluno')));

grant select on app.perfil_inicial to atlas_api;
grant insert (escola_id, pessoa_id, versao, perfil, diagnostico, acertos) on app.perfil_inicial to atlas_api;
grant update (versao, perfil, diagnostico, acertos, respondido_em) on app.perfil_inicial to atlas_api;

-- migrate:down

drop table app.perfil_inicial;
