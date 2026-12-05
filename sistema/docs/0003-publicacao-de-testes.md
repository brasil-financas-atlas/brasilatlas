# 0003. Publicação de testes na internet, de graça

Data: 5 de dezembro de 2026. Situação: aceita. Custos e motivos em `docs/backend/07-custos-e-opcoes.md`.

## Contexto

O servidor e o banco só rodavam no computador de desenvolvimento, então a "Área da escola" não podia aparecer no endereço publicado. Para o dono e escolas convidadas experimentarem, falta publicar o servidor e o banco. Esta montagem é **só para testes, com dados de mentira**: nenhum dado real de aluno entra nela.

## Decisão

```
Navegador  ->  Cloudflare Pages (site + funções de repasse em sistema/functions)
                    |  /api e /v1, com o segredo do repasse e o endereço de quem pediu
                    v
               Google Cloud Run, São Paulo (mesma imagem de contêiner da produção)
                    |                       |
                    v                       v
               Neon, São Paulo          Resend (SMTP)
               (Postgres 18)
```

- **Repasse pela Cloudflare Pages.** O cookie de login só vale no mesmo endereço do site; as funções em `sistema/functions/api` e `sistema/functions/v1` repassam os pedidos ao servidor (código em `apps/api/src/repasse-pages.ts`, testado junto com o servidor).
- **O servidor só atende quem vem pelo repasse** quando `SEGREDO_REPASSE` existe (`apps/api/src/repasse.ts`). Quem descobrir o endereço do Cloud Run e chamar direto recebe 403. Só `/saude` fica aberto, para o monitor de queda. O endereço de internet de quem pediu vem do cabeçalho `x-atlas-ip`, que só o repasse grava (o que vier do navegador é apagado).
- **Limite de tentativas no banco** (`auth.limite_tentativas`), e não mais na memória: várias cópias do servidor contam juntas. Pedido de link: no máximo 5 a cada 10 minutos por endereço de internet. A chave guarda o endereço e o caminho, nada de e-mail.
- **Verificação contra robôs (Cloudflare Turnstile)** no pedido do link de entrada, ligada quando `TURNSTILE_SEGREDO` (servidor) e `VITE_TURNSTILE_CHAVE` (aplicativo web) existem. Sem ela, um robô poderia pedir links em massa e queimar a cota de e-mail.
- **Cabeçalhos de segurança no site** (`apps/web/public/_headers`): proíbe abrir o site dentro de outro site, entre outros.

## Variáveis

| Onde | Variável | Valor |
| :--- | :--- | :--- |
| Cloud Run (gerenciador de segredos do Google) | `DATABASE_URL` | Endereço do Neon com o usuário `atlas_api_login` |
| Cloud Run (segredo) | `AUTH_SEGREDO` | 32 ou mais caracteres aleatórios (`openssl rand -base64 32`) |
| Cloud Run (segredo) | `SEGREDO_REPASSE` | Outro valor aleatório; o mesmo vai na Cloudflare |
| Cloud Run (segredo) | `SMTP_URL` | `smtps://resend:<chave do Resend>@smtp.resend.com:465` |
| Cloud Run (segredo, opcional) | `TURNSTILE_SEGREDO` | Segredo do Turnstile |
| Cloud Run | `URL_APLICATIVO` | Endereço do site, por exemplo `https://brasilatlas.pages.dev` |
| Cloud Run | `EMAIL_REMETENTE` | `Brasil Atlas <nao-responda@SEU-DOMINIO>` |
| Cloud Run | `NODE_ENV` | `production` |
| Cloudflare Pages (variável, ambiente de prévia ou produção) | `API_ORIGEM` | Endereço do Cloud Run (`https://atlas-api-....run.app`) |
| Cloudflare Pages (segredo) | `SEGREDO_REPASSE` | O mesmo do Cloud Run |
| Cloudflare Pages (variável de montagem) | `VITE_COM_ESCOLAS` | `1` (mostra a "Área da escola") |
| Cloudflare Pages (variável de montagem, opcional) | `VITE_TURNSTILE_CHAVE` | Chave pública do Turnstile |

Nenhum desses valores vai para o código, para o chat ou para o GitHub.

## Passo a passo

### 1. Contas (o dono)

1. Segundo fator de login ligado no GitHub, na Cloudflare e no Google.
2. Neon: conta grátis, projeto na região **AWS São Paulo (`aws-sa-east-1`)**, Postgres 18.
3. Google Cloud: projeto novo, cobrança ligada (o Cloud Run pede cartão mesmo na cota grátis), **orçamento de US$ 1 com aviso por e-mail**, e as interfaces Cloud Run, Artifact Registry e Secret Manager ativadas.
4. Domínio (recomendado) e Resend com o domínio verificado. Sem domínio, o Resend só envia para o e-mail do dono da conta, o que basta para um primeiro ensaio.
5. Turnstile (opcional): no painel da Cloudflare, criar um "widget" para o endereço do site.

### 2. Banco no Neon (a equipe técnica)

No editor de SQL do Neon, com o usuário dono do projeto, criar o usuário do servidor (a senha é gerada na hora e guardada só no gerenciador de segredos):

```sql
create role atlas_api_login login password 'SENHA-GERADA' in role atlas_api;
```

O papel `atlas_api` nasce na primeira migração. Então a ordem é: rodar as migrações, depois este comando. Migrações, a partir da pasta `sistema`:

```bash
docker run --rm -v "$PWD/banco:/db:ro" -e DATABASE_URL="$NEON_URL_DONO" -e DBMATE_MIGRATIONS_DIR=/db/migracoes ghcr.io/amacneil/dbmate:2 --no-dump-schema up
```

Escola de mentira, com o e-mail de quem vai testar como direção:

```bash
MIGRACOES_URL="$NEON_URL_DONO" corepack pnpm --filter @atlas/api exec tsx src/criar-escola.ts --escola "Escola Teste (fictícia)" --email EMAIL-DE-TESTE --nome "Nome"
```

### 3. Servidor no Cloud Run

```bash
gcloud artifacts repositories create atlas --repository-format=docker --location=southamerica-east1
docker build -f infra/docker/api.Dockerfile -t southamerica-east1-docker.pkg.dev/PROJETO/atlas/api:TESTES .
docker push southamerica-east1-docker.pkg.dev/PROJETO/atlas/api:TESTES
```

Segredos (um por vez; o valor é lido do teclado, não fica no histórico):

```bash
gcloud secrets create atlas-database-url --data-file=-
```

(repetir para `atlas-auth-segredo`, `atlas-segredo-repasse`, `atlas-smtp-url` e, se usado, `atlas-turnstile-segredo`).

```bash
gcloud run deploy atlas-api \
  --image southamerica-east1-docker.pkg.dev/PROJETO/atlas/api:TESTES \
  --region southamerica-east1 --allow-unauthenticated \
  --min-instances 0 --max-instances 2 --cpu 1 --memory 512Mi --port 3000 \
  --set-env-vars NODE_ENV=production,URL_APLICATIVO=https://brasilatlas.pages.dev,EMAIL_REMETENTE="Brasil Atlas <nao-responda@SEU-DOMINIO>" \
  --set-secrets DATABASE_URL=atlas-database-url:latest,AUTH_SEGREDO=atlas-auth-segredo:latest,SEGREDO_REPASSE=atlas-segredo-repasse:latest,SMTP_URL=atlas-smtp-url:latest
```

"Aberto a todos" (`--allow-unauthenticated`) é necessário porque quem chama é a Cloudflare; a proteção é o segredo do repasse. Conferir: `curl https://ENDERECO-DO-RUN/saude` responde `ok`, e `curl https://ENDERECO-DO-RUN/v1/eu` responde 403.

### 4. Cloudflare Pages

No projeto `brasilatlas`, em Configurações, Variáveis e segredos: `API_ORIGEM`, `SEGREDO_REPASSE` (como segredo), `VITE_COM_ESCOLAS=1` e, se usado, `VITE_TURNSTILE_CHAVE`. Depois, publicar de novo. Conferir: `https://brasilatlas.pages.dev/v1/eu` responde 401 ("É preciso entrar").

### 5. Monitor e erros

Better Stack (grátis): monitor em `https://ENDERECO-DO-RUN/saude` a cada 3 minutos, aviso por e-mail.

## Ensaio feito em 5 de dezembro de 2026

A montagem inteira foi imitada dentro do ambiente de desenvolvimento: imagem do servidor em contêiner com `SEGREDO_REPASSE`, Postgres 18, Mailpit, e o site e as funções de repasse rodando no simulador oficial da Cloudflare (`wrangler pages dev`). Resultado: pedido direto ao servidor recusado (403); pelo site, o link de entrada chegou ao e-mail com o endereço do site, a direção entrou, aceitou o convite e viu a tela da escola; o cookie de sessão ficou inacessível ao JavaScript; o limite de tentativas foi gravado no banco.

## Consequências

- Quando a primeira escola real entrar, a produção vai para a AWS São Paulo (documento 05). Nada muda no código: a mesma imagem, as mesmas migrações e o mesmo repasse (ou um domínio próprio, com `app.` e `api.`).
- Sem `SEGREDO_REPASSE`, o servidor funciona como antes (ambiente local e testes).
- A cota grátis do Neon desliga o banco após 5 minutos parado: o primeiro acesso depois disso demora um pouco mais.
