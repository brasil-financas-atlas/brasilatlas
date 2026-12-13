-- Banco da Neon do aluno avulso (projeto wild-mud-70513098). Não é o banco da área da escola
-- (banco/migracoes): aqui ficam só a conta da Neon Auth (schema neon_auth, gerido pela Neon)
-- e o que o aplicativo grava em nome do aluno logado.
--
-- Perfil inicial: as respostas da primeira visita, só códigos de opção (limparPerfil) e o
-- resultado do diagnóstico, nunca texto livre, nome, idade exata ou escola.
-- Sem chave estrangeira para neon_auth."user": o schema é da Neon e não deve ficar preso ao
-- nosso. Apagar a conta pelo aplicativo apaga esta linha antes (rota /v1/aluno/perfil, DELETE).

create schema if not exists atlas;

create table if not exists atlas.perfil_aluno (
  usuario_id    uuid primary key,
  versao        smallint not null,
  perfil        jsonb not null,
  diagnostico   jsonb not null default '[]'::jsonb,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint perfil_e_objeto check (jsonb_typeof(perfil) = 'object'),
  constraint diagnostico_e_lista check (jsonb_typeof(diagnostico) = 'array'),
  constraint perfil_pequeno check (pg_column_size(perfil) + pg_column_size(diagnostico) < 8192)
);

-- Papel das funções da Cloudflare: só esta tabela, nada de neon_auth nem de DDL.
-- Crie o papel pelo SQL, não pelo neonctl nem pelo painel: os papéis criados por lá entram em
-- neon_superuser (leem neon_auth e criam bancos). A senha é gerada na hora e vai direto para
-- o segredo, nunca para o repositório:
--   create role atlas_funcoes login password '<gerada>' nosuperuser nocreatedb nocreaterole;
revoke all on schema atlas from public;
grant usage on schema atlas to atlas_funcoes;
grant select, insert, update, delete on atlas.perfil_aluno to atlas_funcoes;
