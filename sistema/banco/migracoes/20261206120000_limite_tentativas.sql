-- migrate:up

-- Limite de tentativas de login guardado no banco, e não na memória do servidor:
-- com mais de uma cópia do servidor, todas contam juntas. Usado pela Better Auth
-- (apps/api/src/autenticacao.ts). A chave junta o endereço de internet e o caminho;
-- nada de e-mail ou nome.

create table auth.limite_tentativas (
  id             uuid primary key default uuidv7(),
  chave          text not null unique check (char_length(chave) <= 300),
  contagem       integer not null check (contagem >= 0),
  -- Milissegundos desde 1970, como a Better Auth grava.
  ultimo_pedido  bigint not null
);
create index limite_tentativas_ultimo_idx on auth.limite_tentativas (ultimo_pedido);

grant select, insert, update, delete on auth.limite_tentativas to atlas_api;

-- migrate:down

drop table auth.limite_tentativas;
