-- Tabela dos pedidos de apresentação enviados pelo site da empresa.
-- Só a função do servidor (com a chave de serviço) grava; ninguém lê pelo navegador.
create table if not exists public.contatos_escolas (
  id          bigint generated always as identity primary key,
  criado_em   timestamptz not null default now(),
  nome        text not null,
  escola      text not null,
  cargo       text,
  cidade      text,
  email       text not null,
  telefone    text,
  mensagem    text
);

alter table public.contatos_escolas enable row level security;
-- Sem nenhuma política: o acesso público (chave anônima) não lê nem grava.
-- A chave de serviço, usada só pela função da Cloudflare, ignora essas regras.
