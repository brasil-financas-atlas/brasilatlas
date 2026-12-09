# Teste da IA do caderno na Cloudflare Pages

Projeto separado do site da empresa (`atlas-caderno-teste`). Mostra o caderno com caneta e a IA (leitura de letra e dica do erro) sem depender de um computador ligado:

- o site é o aplicativo já gerado (`apps/web/dist`);
- as funções em `functions/` respondem a `/v1/caderno/ia`, `/v1/caderno/leitura` e `/v1/caderno/dica-teste` com os mesmos módulos do servidor (`apps/api/src/ia`), chamando um modelo gratuito da OpenRouter (`IA_MODELO` em `wrangler.toml`);
- tudo pede uma senha compartilhada antes (`functions/_middleware.ts`).

Só para teste com contas inventadas. Nos modelos gratuitos, quem roda o modelo pode guardar os pedidos: não use material de alunos reais.

## Publicar

1. Gerar o site: `pnpm --filter web build`. No Windows, por causa de arquivos que diferem só na maiúscula, use `node node_modules/vite/bin/vite.js build --config vite.windows.config.ts` dentro de `apps/web` (configuração local, fora do Git).
2. Entrar na Cloudflare uma vez: `npx wrangler login`.
3. Nesta pasta, criar o projeto e os segredos (a primeira publicação cria o projeto):

```bash
npx wrangler pages project create atlas-caderno-teste --production-branch main
npx wrangler pages secret put SENHA --project-name atlas-caderno-teste
npx wrangler pages secret put OPENROUTER_KEY --project-name atlas-caderno-teste
npx wrangler pages deploy --branch main
```

## Testar sem publicar

Crie `.dev.vars` (fora do Git) com `SENHA=...` e `OPENROUTER_KEY=...` e rode `npx wrangler pages dev --port 8788`.
