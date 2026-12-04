# Origem das skills de revisão

Skills de terceiros copiadas para revisar o código e o design do site e para construir o servidor. Cada uma foi analisada antes com o SkillSpector, o verificador de skills da NVIDIA (versão 2.13.7, só a análise fixa, sem a etapa de inteligência artificial), em 3 de dezembro de 2026. Os alertas das que ficaram com nota acima de zero foram lidos um a um e eram falsos.

| Skill | Repositório | Versão (commit) | Licença | Nota de risco |
| :--- | :--- | :--- | :--- | :--- |
| code-review | github.com/mattpocock/skills | 58af1d7 | MIT | 0 |
| code-review-excellence | github.com/wshobson/agents | e66c24f | MIT | 0 |
| code-review-and-quality | github.com/addyosmani/agent-skills | 57d90c8 | MIT | 45 (alertas falsos) |
| web-design-guidelines | github.com/vercel-labs/agent-skills | 5a37a63 | MIT | 0 |
| web-quality-audit, core-web-vitals, best-practices, performance, seo | github.com/addyosmani/web-quality-skills | afa8da9 | MIT | 0 a 7 |
| accessibility | github.com/addyosmani/web-quality-skills | afa8da9 | MIT | 68 (alertas falsos) |
| wcag-audit-patterns | github.com/wshobson/agents | e66c24f | MIT | 10 |
| web-perf | github.com/cloudflare/skills | 47dfc2c | Apache 2.0 | 0 |
| emil-design-eng, animation-performance, review-animations | github.com/emilkowalski/skills | f2a50de | MIT | 0, 0, 43 (alertas falsos) |
| supabase-postgres-best-practices | github.com/supabase/agent-skills | c9be0e9 | MIT | 0 |
| cloudflare | github.com/cloudflare/skills | 47dfc2c | Apache 2.0 | 53 (alertas falsos) |
| security-discipline, migration-safety, auth-and-authorization, observability-by-default, idempotency-and-side-effects, testing-with-discernment | github.com/sheitabrk/backend-design | 17b5e04 | MIT | 23, 0, 25, 0, 0, 7 (alertas falsos) |
| sentry-security-review (no original: security-review) | github.com/getsentry/skills | a582c51 | Apache 2.0; material derivado da OWASP em CC BY-SA 4.0 | 100 (alertas falsos) |
| gha-security-review | github.com/getsentry/skills | a582c51 | Apache 2.0 | 100 (alertas falsos) |
| api-and-interface-design | github.com/addyosmani/agent-skills | 57d90c8 | MIT | 0 |
| python-background-jobs | github.com/wshobson/agents | e66c24f | MIT | 0 |
| hono | github.com/honojs/skills | e54ce51 | MIT | 18 (alertas falsos) |
| react-best-practices, composition-patterns | github.com/vercel-labs/agent-skills | 5a37a63 | MIT (declarada no README e no `SKILL.md`; o repositório não tem arquivo de licença) | 59, 20 (alertas falsos) |
| kysely | github.com/bobmatnyc/claude-mpm-skills (pasta `toolchains/typescript/data/kysely`) | 718070a | MIT | 7 (alerta falso) |
| docker-build-strategies, docker-compose-patterns | github.com/docker/skills | ce4693b | Apache 2.0 | 65, 57 (alertas falsos) |
| terraform-skill | github.com/antonbabenko/terraform-skill | f5a1959 | Apache 2.0 | 100 (alertas falsos) |
| owasp-security | github.com/agamm/claude-code-owasp | 1ae29cb | MIT | 100 (alertas falsos) |
| api-security-review | github.com/OWASP/secure-agent-playbook (pasta `plugins/code-security-skills`) | 65d4efd | CC BY 4.0 (Creative Commons Atribuição 4.0) | 100 (alertas falsos) |
| playwright-best-practices-for-agents | github.com/checkly/checkly-plugin | 567aa28 | Apache 2.0 | 42 (alertas falsos) |
| sympy | github.com/K-Dense-AI/claude-scientific-skills | 4c84072 | MIT | 0 |

As skills de servidor da primeira rodada (das linhas `supabase-postgres-best-practices` a `python-background-jobs`) foram analisadas da mesma forma em 4 de dezembro de 2026. Notas altas nelas vêm de exemplos de ataque escritos para ensinar a reconhecê-los (por exemplo `curl ... | bash` mostrado como perigoso) e de palavras como "access token" em conselhos de segurança; nenhum alerta era real. O relatório completo está em `docs/backend/04-skills.md`.

A skill `security-review` da Sentry foi instalada com o nome `sentry-security-review` (pasta e campo `name`), para não esconder o comando `/security-review` que já vem no Claude Code. Na mesma pasta ficam `LICENSE` (aviso da OWASP, em CC BY-SA 4.0) e `LICENSE-APACHE` (licença do repositório).

Em `code-review-and-quality`, os arquivos de `references/shared/` vieram da pasta `references/` da raiz do repositório de origem, para os caminhos citados na skill funcionarem.

Regra do projeto: nada de emojis. Nas cópias daqui, os emojis usados como marcadores (certo, errado, gravidade do comentário) foram trocados por marcadores em texto, como `[good]`, `[bad]` e `[blocking]`. O resto do conteúdo é igual ao original. Ao atualizar uma skill, repita essa troca.

## Segunda rodada (4 de dezembro de 2026): pilha própria

Depois que o projeto trocou o Supabase por uma aplicação própria (ver `docs/backend/06-aplicacao-propria.md`), as skills da linha `hono` até `sympy` foram analisadas com o mesmo verificador, do mesmo jeito, e instaladas. O relatório completo está na seção "Segunda rodada" de `docs/backend/04-skills.md`.

Removidas nessa rodada, por só servirem ao Supabase ou ao Cloudflare Workers: `supabase`, `workers-best-practices` e `wrangler`. Ficaram `supabase-postgres-best-practices` (as regras são de Postgres comum; só os links de referência apontam para a documentação do Supabase) e `cloudflare` (o aplicativo web e o site ficam na Cloudflare Pages, e o trabalhador de dicas usa o túnel da Cloudflare; a skill tem referências de Pages, túnel e firewall de aplicação).

Mudanças feitas nas cópias desta rodada, além da troca de emojis:

- `kysely`: tirados do cabeçalho os campos `user-invocable: false` e `disable-model-invocation: true`. Com os dois, a skill nunca seria carregada, nem pelo Claude nem pelo comando. A seção de migrações da skill não se aplica: aqui as migrações são arquivos SQL rodados pelo dbmate.
- `api-security-review`: no repositório da OWASP, o `SKILL.md` só aponta para o roteiro `plays/api-security-review.md`, que fica fora da pasta da skill. O roteiro foi copiado para `api-security-review/plays/` para o caminho citado funcionar. A licença CC BY 4.0 exige dar o crédito: "OWASP Secure Agent Playbook, github.com/OWASP/secure-agent-playbook".
- `sympy`: tirado do cabeçalho o campo `allowed-tools: Read Write Edit Bash`, que liberava a skill para gravar arquivos e rodar comandos sem pedir permissão. Com a retirada, o Claude Code volta a pedir permissão normalmente.
- Pastas sem arquivo de licença receberam o da raiz do repositório de origem (`LICENSE` ou `LICENSE.md`). As do repositório da Vercel não têm arquivo de licença; a licença MIT está declarada no README e no cabeçalho de cada `SKILL.md`, como em `web-design-guidelines`.
- As skills do Docker trazem dois programas curtos em shell (`scripts/verify-build.sh` e `scripts/verify-compose.sh`, 34 e 23 linhas) que só chamam `docker build` e `docker compose config`. Foram lidos e mantidos; nenhum foi executado.

Os emojis desta rodada foram trocados assim: marca de certo vira `[good]`, de errado ou de rosto contrariado vira `[bad]`, de alerta vira `[warning]`, polegar para cima vira `[good]` e polegar para baixo vira `[bad]`.

Nenhuma skill daqui pode liberar comandos sem pedir permissão. Em `sentry-security-review` e `gha-security-review`, a linha `allowed-tools` foi reduzida a `Read Grep Glob` (tirados `Bash` e `Task`), do mesmo jeito que em `sympy`. Ao atualizar, repita.

Antes de atualizar uma skill, rode o verificador de novo na versão nova:

```bash
skillspector scan .claude/skills/NOME --no-llm
```
