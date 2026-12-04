#!/bin/sh
# Roda uma vez, quando o volume do banco local é criado.
# Cria o papel do servidor e o usuário de login que o servidor usa no ambiente local.
# A senha vem do arquivo .env (variável ATLAS_API_SENHA), nunca do código.
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v senha="$ATLAS_API_SENHA" <<'SQL'
create role atlas_api nologin nosuperuser nocreatedb nocreaterole nobypassrls;
create role atlas_api_login login password :'senha' in role atlas_api;
SQL
