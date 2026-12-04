# Skills para o servidor do Brasil Atlas

Data: 4 de dezembro de 2026.

Este documento registra a escolha das skills (pacotes de instruções no formato `SKILL.md`, que o Claude Code carrega quando o assunto aparece) para construir e manter o servidor do Brasil Atlas. O servidor provavelmente vai usar a Cloudflare (Workers, que são funções rodando na borda da rede; D1, o banco SQLite da Cloudflare; R2, o armazenamento de arquivos; Queues, as filas de mensagens) e/ou o Supabase (banco Postgres, login de usuários, segurança por linha e funções na borda), escritos em TypeScript, com um possível processo em Python para tarefas de inteligência artificial. Como o sistema guarda dados de menores de idade, a segurança pesou mais do que qualquer outro critério.

## 1. O que foi procurado

Temas: boas práticas de Postgres e Supabase, segurança por linha (em inglês "row level security", regras no próprio banco que decidem quais linhas cada usuário pode ver ou alterar), Cloudflare Workers, desenho de interfaces de programação (as rotas que o site e o aplicativo chamam no servidor), segurança das migrações de banco, revisão de segurança do servidor, login e permissões, testes, observabilidade (registros, métricas e rastreamento para entender o que acontece em produção) e um processo de fila para inferência de inteligência artificial.

Preferência: skills oficiais das empresas (Supabase, Cloudflare, Anthropic, Sentry) e, em segundo lugar, coleções da comunidade muito usadas e mantidas.

Como foi feito:

1. Buscas na internet pelos repositórios oficiais e por listas de recomendação de 2026.
2. Cópia rasa (só a versão mais recente) de cada repositório candidato numa pasta temporária, tratando todo o conteúdo como não confiável: nenhum programa deles foi executado.
3. Análise de cada pasta de skill com o SkillSpector, o verificador de skills da NVIDIA (versão 2.13.7), só na análise fixa por padrões de texto, sem a etapa que usa inteligência artificial. Ele dá uma nota de risco de 0 a 100 e uma lista de alertas.
4. Leitura, linha por linha, de cada alerta das skills com nota acima de zero, para decidir se era um alerta falso ou um problema real.
5. Escolha de no máximo uma skill por tema, sem repetir o que já existe em `.claude/skills/`.

### De onde vêm as skills já carregadas neste ambiente

O ambiente de trabalho já tinha dois pacotes de extensão carregados, ambos vindos do catálogo de extensões da Anthropic:

- `supabase:*`: extensão oficial do Supabase, versão 0.1.17, repositório `github.com/supabase-community/supabase-plugin`. Traz as mesmas duas skills de `github.com/supabase/agent-skills`, mais a ligação com o servidor de ferramentas do Supabase.
- `backend-design:*`: extensão `backend-design`, versão 0.2.0, de `github.com/sheitabrk/backend-design`, licença MIT. Traz 13 skills de disciplina de servidor, comandos (`/design`, `/audit`, `/review-migration` e outros) e três ganchos em Python que avisam sobre migrações e segurança ao salvar arquivos.

Essas extensões valem só para este ambiente. Copiar as skills para `.claude/skills/` do repositório faz com que qualquer pessoa que abra o projeto no Claude Code as tenha, sem instalar nada. Os ganchos e comandos da extensão `backend-design` não foram copiados: são programas, e a regra aqui foi não trazer código executável.

## 2. Candidatas e decisões

Nota = nota de risco do SkillSpector (0 é nenhum alerta; 100 é o máximo). "Alerta falso" quer dizer que li o trecho apontado e ele não oferece risco.

### Instaladas (15)

| Skill | Origem | Nota | Por que foi aceita |
| :--- | :--- | :--- | :--- |
| supabase | supabase/agent-skills (oficial) | 64 | Alertas falsos: a palavra "access token" aparece em conselhos de segurança (usar tokens com escopo reduzido, nunca expor a chave `service_role`); o aviso sobre `.mcp.json` é um passo de diagnóstico de conexão. Cobre login, segurança por linha, funções na borda, armazenamento, filas e migrações. |
| supabase-postgres-best-practices | supabase/agent-skills (oficial) | 0 | Cerca de 30 regras de Postgres com exemplos certos e errados: índices, conexões, segurança por linha, bloqueios. |
| cloudflare | cloudflare/skills (oficial) | 53 | Alertas falsos: "Do not judge" é o início de "não julgue erros 502 e 504 pela marca da página"; "access the secret" é o título de um link da documentação; `npx wrangler` é o comando oficial. Ponto de entrada para Workers, D1, R2, Queues, KV e afins, com 130 arquivos de referência dentro da própria pasta. |
| workers-best-practices | cloudflare/skills (oficial) | 10 | Alertas falsos: endereços `api.example.com` em exemplos de código. Regras para escrever e revisar Workers em produção. |
| wrangler | cloudflare/skills (oficial) | 8 | Alerta falso: "never ask the user" é parte de "nunca peça ao usuário para colar o token na conversa", que é uma regra de segurança. Comandos para publicar Workers e gerenciar D1, R2 e Queues. |
| security-discipline | sheitabrk/backend-design | 23 | Alertas falsos: `verify=False` e "run as root" aparecem na lista de coisas proibidas. Revisão de segurança a cada mudança: acesso a dados de outro usuário por troca de identificador, atribuição em massa, injeção, segredos vazados. |
| migration-safety | sheitabrk/backend-design | 0 | Pega migrações que travam tabelas, que não têm volta ou que quebram durante uma publicação em etapas. |
| auth-and-authorization | sheitabrk/backend-design | 25 | Alertas falsos: "access tokens" em "tokens de acesso de curta duração com rotação"; "without checking" descreve um erro a evitar. Separa autenticação (quem é você) de autorização (o que você pode fazer). |
| observability-by-default | sheitabrk/backend-design | 0 | Registros estruturados, métricas de taxa, erro e duração, identificador de rastreamento e verificação de saúde de verdade. |
| idempotency-and-side-effects | sheitabrk/backend-design | 0 | Garante que repetir uma mensagem da fila não duplica efeitos (idempotência) e ensina o padrão "caixa de saída" (gravar o evento no banco na mesma transação e enviá-lo depois). Essencial para o processo de fila. |
| testing-with-discernment | sheitabrk/backend-design | 7 | Alerta falso: "without checking" descreve um teste ruim. Decide o que vale testar em vez de buscar porcentagem de cobertura. |
| sentry-security-review (no original `security-review`) | getsentry/skills (oficial da Sentry) | 100 | Alertas falsos: a nota alta vem de exemplos de ataque que a skill ensina a reconhecer (comando de acesso remoto, `curl ... | bash` num `package.json`, texto de injeção de instruções em modelos de linguagem). Só arquivos de texto. Auditoria completa com relato apenas de achados de alta confiança. Renomeada para não esconder o comando `/security-review` do próprio Claude Code. |
| gha-security-review | getsentry/skills (oficial da Sentry) | 100 | Alertas falsos: mesmo caso, exemplos de ataque a fluxos do GitHub Actions (o serviço de automação do GitHub). Útil quando o projeto tiver automações de publicação; hoje o repositório ainda não tem `.github/workflows/`. |
| api-and-interface-design | addyosmani/agent-skills | 0 | Desenho de rotas e contratos em TypeScript: validação nas bordas, erros consistentes, versões e mudanças compatíveis. |
| python-background-jobs | wshobson/agents | 0 | Filas e tarefas em segundo plano em Python: repetição com espera crescente, idempotência, tarefas que falham de vez. Serve para o processo de inteligência artificial. |

Duas ressalvas, nenhuma delas um risco:

- As skills `supabase` e `cloudflare` mandam consultar a documentação oficial (`supabase.com/docs`, `developers.cloudflare.com`) em vez de responder de memória. Isso é leitura de documentação dos próprios fabricantes, não baixar instruções novas para executar; por isso foram aceitas.
- A skill `supabase` tem um passo para enviar sugestões aos mantenedores abrindo um pedido no GitHub. Ela manda pedir permissão ao usuário antes. Se não quiser isso, basta recusar quando perguntado.

### Rejeitadas ou não instaladas

| Skill | Origem | Nota | Motivo |
| :--- | :--- | :--- | :--- |
| durable-objects | cloudflare/skills | 0 | Segura, mas os Durable Objects (objetos com estado na Cloudflare) não estão nos planos agora. A skill `cloudflare` já cobre o básico. |
| workers-development | cloudflare/skills | 0 | Segura; desenvolvimento local e depuração, já cobertos por `wrangler` e `workers-best-practices`. Fica para depois, se fizer falta. |
| data-modeling-discipline, error-handling-as-design, query-discipline | sheitabrk/backend-design | 0, 0, 0 | Seguras, mas se sobrepõem a `supabase-postgres-best-practices` e continuam disponíveis pela extensão `backend-design:` neste ambiente. Ficaram de fora para manter o número de skills enxuto. |
| sharp-edges | trailofbits/skills | 100 | Alertas falsos (exemplos de código vulnerável em várias linguagens). A licença CC BY-SA 4.0 permite copiar, mas a skill é voltada a quem cria bibliotecas e interfaces públicas; para um servidor pequeno, `security-discipline` e `sentry-security-review` cobrem melhor. |
| differential-review | trailofbits/skills | 7 | Alerta falso. Revisão de segurança de diferenças de código; repete o papel das skills de revisão de código já instaladas. |
| supply-chain-risk-auditor | trailofbits/skills | 100 | Rejeitada: traz programas em Python que acessam a rede e leem o token de login do GitHub (`gh auth token`). Código executável com acesso a credenciais. |
| insecure-defaults | trailofbits/skills | sem nota | Na versão atual virou comando e agente, sem arquivo `SKILL.md`. |
| auth-implementation-patterns | wshobson/agents | 55 | Alertas falsos ("access token" em explicações). Repete `auth-and-authorization`. |
| api-design-principles | wshobson/agents | 8 | Alertas falsos (`api.example.com`). Repete `api-and-interface-design`, que é mais curta e voltada a TypeScript. |
| postgresql-table-design | wshobson/agents | 6 | Alerta falso. Repete `supabase-postgres-best-practices`. |
| database-migration | wshobson/agents | 12 | Alertas falsos (`npx prisma`, `npx sequelize-cli` em exemplos). Voltada a ferramentas de mapeamento de objetos que o projeto não vai usar; `migration-safety` cobre o essencial. |
| javascript-testing-patterns | wshobson/agents | 53 | Alertas falsos. Repete `testing-with-discernment`. |
| security-and-hardening | addyosmani/agent-skills | 100 | Alertas falsos (links com âncoras marcados como referências incompletas; "purge history" é o conselho de limpar o histórico depois de trocar um segredo vazado). Repete `security-discipline` com `sentry-security-review`. |
| observability-and-instrumentation | addyosmani/agent-skills | 0 | Segura. Repete `observability-by-default`. |
| test-driven-development | addyosmani/agent-skills | 7 | Alerta falso. Repete `testing-with-discernment`. |
| deprecation-and-migration | addyosmani/agent-skills | 7 | Alerta falso (`npx migrate-check` aparece dentro de um modelo de aviso de descontinuação). Assunto fora do momento do projeto. |
| test-driven-development | obra/superpowers | 0 | Segura. Repete `testing-with-discernment`. |
| systematic-debugging | obra/superpowers | 77 | Alertas falsos (comandos de chaveiro do macOS em exemplo de depuração). Traz um programa em shell e emojis, que as regras do projeto proíbem; a extensão `backend-design:debugging-discipline` já cobre o tema. |
| claude-api | anthropics/skills | 100 | Alertas falsos em grande parte, mas a skill tem 2,8 megabytes, já vem embutida no Claude Code (comando `/claude-api`) e lê documentação ao vivo. Copiá-la só criaria uma versão desatualizada. Use a embutida ao escrever o processo de inteligência artificial. |

## 3. Como usar as skills instaladas

O Claude Code carrega cada skill sozinho quando o assunto da conversa bate com a descrição dela. Também dá para pedir pelo nome, por exemplo "use a skill migration-safety para revisar este arquivo".

| Situação | Skills |
| :--- | :--- |
| Criar ou alterar tabelas, políticas de segurança por linha, índices, funções do banco | `supabase-postgres-best-practices`, `supabase`, `migration-safety` |
| Login, sessões, papéis de usuário, separar dados de cada escola ou família | `auth-and-authorization`, `supabase` |
| Escrever ou revisar um Worker, configurar D1, R2 ou Queues, publicar | `cloudflare`, `workers-best-practices`, `wrangler` |
| Desenhar uma rota nova do servidor | `api-and-interface-design`, depois `security-discipline` |
| Qualquer mudança antes de dar por pronta | `security-discipline` |
| Auditoria de segurança completa (antes de lançar, ou a cada trimestre) | `sentry-security-review` |
| Automações do GitHub Actions, quando existirem | `gha-security-review` |
| Processo de fila e de inteligência artificial | `idempotency-and-side-effects`, `python-background-jobs`, `observability-by-default`; e a skill embutida `/claude-api` |
| Escrever testes | `testing-with-discernment` |

Cuidados com dados de menores:

- Todo acesso a dados de alunos deve ser bloqueado no banco pela segurança por linha, e não só no código do servidor. Peça explicitamente que `supabase-postgres-best-practices` e `auth-and-authorization` sejam aplicadas juntas e que cada política tenha teste.
- Rode `sentry-security-review` antes de cada lançamento que mexa em login, permissões ou dados pessoais.
- Ao atualizar qualquer skill, rode o verificador de novo na versão nova, como descrito em `.claude/skills/ORIGEM.md`.

## 4. Fontes

Páginas lidas:

- https://raw.githubusercontent.com/cloudflare/skills/main/README.md (lista das 24 skills oficiais da Cloudflare)
- https://supabase.com/blog/postgres-best-practices-for-ai-agents (anúncio da skill de Postgres do Supabase)
- https://snyk.io/articles/top-claude-skills-developers/ (lista de skills recomendadas, com o conselho de revisar cada skill antes de instalar)

Repositórios copiados e lidos diretamente (versão analisada entre parênteses):

- https://github.com/supabase/agent-skills (c9be0e9)
- https://github.com/cloudflare/skills (47dfc2c)
- https://github.com/sheitabrk/backend-design (17b5e04)
- https://github.com/getsentry/skills (a582c51)
- https://github.com/addyosmani/agent-skills (57d90c8)
- https://github.com/wshobson/agents (e66c24f)
- https://github.com/trailofbits/skills (149d7b2)
- https://github.com/obra/superpowers (22f0b46)
- https://github.com/anthropics/skills (6e83444)

Origem das extensões já carregadas no ambiente, confirmada nos arquivos `plugin.json` delas: https://github.com/supabase-community/supabase-plugin e https://github.com/sheitabrk/backend-design.

## Segunda rodada: skills da pilha própria (4 de dezembro de 2026)

O projeto trocou o Supabase por uma aplicação própria (documentos `05-infraestrutura-propria.md` e `06-aplicacao-propria.md`): servidor em TypeScript com Hono (biblioteca para escrever o servidor de rotas), Zod (validação dos dados recebidos) e OpenAPI (descrição padronizada das rotas); banco PostgreSQL 18 com segurança por linha obrigatória para cada escola; Kysely (montador de consultas ao banco com checagem de tipos); migrações em arquivos SQL (a linguagem de consulta de bancos) rodadas pelo dbmate; login com Better Auth; filas pgmq e pg-boss dentro do Postgres; aplicativo web em React com Vite; trabalhador em Python com SymPy (biblioteca de matemática simbólica, que confere contas); Docker Compose no ambiente local; GitHub Actions; testes com Playwright (ferramenta que controla um navegador para testar o site de ponta a ponta); meta de segurança OWASP ASVS 5.0 nível 2; e infraestrutura na AWS (Amazon Web Services) em São Paulo, descrita com OpenTofu. Esta rodada ajusta as skills a essa pilha.

Mesmo método da primeira rodada: busca na internet, cópia rasa de cada repositório numa pasta temporária nova, nenhum programa deles executado, análise com o SkillSpector 2.13.7 só na parte fixa, leitura de cada alerta das skills com nota acima de zero, e no máximo uma skill por tema sem repetir as que já existem.

### Removidas

| Skill | Motivo |
| :--- | :--- |
| `supabase` | Só serve para projetos no Supabase, que foi descartado. |
| `workers-best-practices` | Só serve para código rodando no Cloudflare Workers; o servidor agora roda em contêineres na AWS. |
| `wrangler` | Ferramenta de linha de comando do Workers; não será usada. |

Mantidas depois de conferir o conteúdo:

- `supabase-postgres-best-practices`: as cerca de 30 regras são de Postgres comum (índices, conexões, segurança por linha, bloqueios, paginação). O Supabase só aparece nos links "Reference" ao fim de cada regra. Continua sendo a referência principal para o banco.
- `cloudflare`: o aplicativo web e o site ficam na Cloudflare Pages, o trabalhador de dicas usa o túnel da Cloudflare, e a Cloudflare fica na frente como primeira barreira contra excesso de pedidos. A skill tem referências próprias para Pages, túnel e firewall de aplicação. Atenção: ela recomenda Workers para projetos novos; aqui a decisão já tomada é Pages, e vale manter.

### Candidatas e decisões

Nota = nota de risco do SkillSpector (0 a 100). Os alertas mais comuns nesta rodada, todos falsos depois de lidos: comandos `npx` sem versão fixa (o verificador chama isso de "MCP Rug Pull", troca maliciosa de um servidor de ferramentas, mas aqui eram só comandos de exemplo como `npx hono` ou `npx playwright`); "análise incompleta" de arquivos grandes (o verificador leu só parte do arquivo, o que não é um risco em si); nomes de arquivos de senha (`.env`, `.npmrc`, `~/.aws/credentials`) citados na lista do que nunca copiar para uma imagem; e exemplos de ataque escritos para ensinar a reconhecê-los.

#### Instaladas (11)

| Skill | Origem | Nota | Por que foi aceita |
| :--- | :--- | :--- | :--- |
| `hono` | honojs/skills (oficial do Hono) | 18 | Alertas falsos: `npx hono` e `npx wrangler` sem versão, e um `curl` para `hono.dev`. Referência de rotas, intermediários (middleware), validação, testes com `app.request()` e transmissão contínua de eventos. Manda consultar a documentação oficial em `hono.dev` em vez de responder de memória; é leitura de documentação do próprio fabricante, o mesmo critério aceito para `supabase` e `cloudflare` na primeira rodada. |
| `react-best-practices` | vercel-labs/agent-skills (oficial da Vercel) | 59 | Alertas falsos: um `dangerouslySetInnerHTML` dentro de um exemplo de tema, "análise parcial" do arquivo grande `AGENTS.md` e `npx svgo`. Cerca de 60 regras de desempenho de React, ordenadas por impacto. Parte das regras fala de Next.js e renderização no servidor, que não usamos: ignore essas. |
| `composition-patterns` | vercel-labs/agent-skills (oficial da Vercel) | 20 | Alerta falso: "clear context" é parte de "interfaces de contexto claras". Como montar componentes React reutilizáveis sem excesso de opções booleanas; útil para os componentes de escrita com caneta e de correção. |
| `kysely` | bobmatnyc/claude-mpm-skills | 7 | Alerta falso: `npx kysely-codegen` sem versão. Consultas com checagem de tipos, junções, transações, níveis de isolamento e SQL puro com a etiqueta `sql`. Ajuste feito: retirados dois campos do cabeçalho que impediam a skill de ser carregada. A parte de migrações da skill não se aplica (aqui são arquivos SQL do dbmate). |
| `docker-build-strategies` | docker/skills (oficial da Docker) | 65 | Alertas falsos: a nota vem da lista de arquivos de senha que nunca devem entrar numa imagem e de `rm -rf /var/lib/apt/lists/*`, limpeza padrão de imagens. Imagens em etapas, cache, usuário sem privilégios de administrador, segredos passados só durante a montagem. Traz um programa de 34 linhas (`verify-build.sh`) que só roda `docker build`; lido, não executado. |
| `docker-compose-patterns` | docker/skills (oficial da Docker) | 57 | Alertas falsos: "sem aviso" em "a etiqueta `latest` muda sem aviso"; `.env` num exemplo correto; `/var/run/docker.sock` na lista do que não montar. Serviços, verificações de saúde, ordem de subida, volumes e redes. Traz um programa de 23 linhas que só roda `docker compose config`. |
| `terraform-skill` | antonbabenko/terraform-skill | 100 | Alertas falsos: a nota vem de exemplos do que não fazer (apagar o arquivo de trava do estado, aprovação automática de destruição), de passos de instalação de ferramentas e de palavras como "sem conferir". A própria skill proíbe aplicar em produção sem plano revisado e proíbe destruir recursos sem mostrar a lista antes. É a única skill madura que cobre o OpenTofu além do Terraform (as da HashiCorp, empresa do Terraform, só cobrem o Terraform). |
| `owasp-security` | agamm/claude-code-owasp | 100 | Alertas falsos: exemplos de configuração perigosa (contêiner privilegiado, `curl ... \| sh`, `verify=False`) mostrados como erros a apontar numa revisão. Cobre OWASP Top 10 de 2025 (as dez falhas mais comuns em aplicações web, segundo a OWASP, organização aberta de segurança de aplicações) e o ASVS 5.0 (padrão de verificação de segurança de aplicações), que é a nossa meta de segurança no nível 2. |
| `api-security-review` | OWASP/secure-agent-playbook (oficial da OWASP) | 100 | Analisada já com o roteiro `plays/api-security-review.md`, que o `SKILL.md` cita (sozinho o `SKILL.md` tinha nota 0). Alertas falsos: exemplos de ataque, como pedir ao servidor o endereço interno de credenciais da nuvem (`169.254.169.254`) ou ler `/etc/passwd`, mostrados para ensinar a testar a falha. Revisão das rotas pelas dez falhas mais comuns em interfaces de programação (OWASP API Security Top 10), começando pelo acesso a dados de outra escola trocando o identificador. Ressalva: o roteiro sugere ataques de teste com ferramentas como OWASP ZAP; rode só contra o ambiente local ou de testes, nunca contra produção. |
| `playwright-best-practices-for-agents` | checkly/checkly-plugin | 42 | Alertas falsos: `npx playwright` sem versão, `https://api.example.com/` em exemplo de simulação de rede e "análise parcial". Regras para testes de ponta a ponta: seletores pelo papel do elemento na página, esperas automáticas, login reaproveitado, simulação de rede, testes em celular e com relógio simulado. Cita a empresa Checkly e links para artigos dela, mas o conteúdo vale para o Playwright puro. |
| `sympy` | K-Dense-AI/claude-scientific-skills | 0 | Nenhum alerta. Ajuste feito: retirado do cabeçalho o campo `allowed-tools`, que liberava gravar arquivos e rodar comandos sem pedir permissão. Álgebra, equações, simplificação, suposições sobre variáveis e comparação exata de expressões, que é o que o trabalhador de correção faz. |

#### Rejeitadas ou não instaladas

| Skill | Origem | Nota | Motivo |
| :--- | :--- | :--- | :--- |
| `better-auth-best-practices`, `organization-best-practices`, `better-auth-security-best-practices`, `create-auth` | better-auth/skills (oficial da Better Auth) | 12, 7, 0, 12 | Alertas falsos (só `npx auth`, `npx prisma` e `npx drizzle-kit` sem versão), e o conteúdo é bom. **Não instaladas porque o repositório não tem licença** (nenhum arquivo de licença e nenhum campo de licença), então não podemos redistribuir uma cópia dentro do nosso repositório. Alternativa: cada pessoa instala no próprio computador, fora do repositório, com `npx skills add better-auth/skills`; ou pedir aos mantenedores que publiquem uma licença. Enquanto isso, `auth-and-authorization` e `owasp-security` cobrem os princípios. |
| `typescript-best-practices` | jwynia/agent-skills | 83 | Alertas falsos, mas a skill traz cerca de 2.000 linhas de programas em Deno (outro executor de TypeScript, que não usamos) para analisar e gerar código. Programa grande demais para aceitar sem necessidade; as regras de texto repetem o que `api-and-interface-design` e `code-review-and-quality` já dizem. |
| `playwright-best-practices` | currents-dev/playwright-best-practices-skill | 100 | 376 alertas, quase todos de "análise parcial" em 59 arquivos (cerca de 900 KB). Repete a skill da Checkly, que é menor e mais fácil de revisar. |
| `playwright-cli` | microsoft/playwright-cli (oficial da Microsoft) | 80 | Alertas falsos (salvar e apagar o estado de login do navegador, `npx playwright`). Serve para controlar um navegador comando a comando, não para escrever testes; a skill da Checkly já explica quando usar essa ferramenta. Pode ser adicionada depois, se for útil. |
| `kysely` (outra versão) | rommelandrea/skills | 54 | Repositório sem licença. |
| `terraform-style-guide`, `terraform-test` | hashicorp/agent-skills (oficial da HashiCorp) | 0, 0 | Boas, licença MPL 2.0 (Mozilla Public License), mas só falam de Terraform e repetem o que `terraform-skill` já cobre, inclusive testes. |
| `docker-project-foundations` | docker/skills | 56 | Alertas falsos. Serve para montar o primeiro arquivo Docker de um projeto; repete as duas skills do Docker instaladas. |
| `code-review-security`, `iac-security-review` | OWASP/secure-agent-playbook | 0, 17 | Repetem `sentry-security-review`, `owasp-security` e a parte de segurança e conformidade de `terraform-skill`. |
| Skill de segurança por linha no Postgres | (nenhuma encontrada) | | Nenhuma skill específica e mantida apareceu. `supabase-postgres-best-practices` (regras `security-rls-basics` e `security-rls-performance`) e a seção 4.5 do documento 06 bastam. |

### Como usar

| Situação | Skills |
| :--- | :--- |
| Escrever ou mudar uma rota do servidor | `hono`, `api-and-interface-design`, depois `security-discipline` |
| Escrever consultas ao banco | `kysely`, `supabase-postgres-best-practices` |
| Criar tabelas, políticas de segurança por linha, índices, migrações do dbmate | `supabase-postgres-best-practices`, `migration-safety` |
| Login, sessões, organizações (escolas) e papéis | `auth-and-authorization`, `owasp-security` (capítulos do ASVS sobre autenticação e sessão) |
| Componentes e telas do aplicativo React | `react-best-practices`, `composition-patterns`; para revisar a tela, as skills de design e acessibilidade da primeira lista |
| `Dockerfile` do servidor e do trabalhador Python | `docker-build-strategies` |
| `compose.yaml` do ambiente local (Postgres, servidor, trabalhador) | `docker-compose-patterns` |
| Arquivos do OpenTofu (AWS em São Paulo) | `terraform-skill` |
| Conferência contra a meta ASVS 5.0 nível 2 | `owasp-security`; antes de cada lançamento, também `sentry-security-review` |
| Revisão de segurança das rotas (dados de outra escola, excesso de pedidos, atribuição em massa) | `api-security-review`, rodando ataques de teste só no ambiente local ou de testes |
| Testes de ponta a ponta | `playwright-best-practices-for-agents`, com `testing-with-discernment` para decidir o que vale testar |
| Trabalhador de correção em Python | `sympy`, `python-background-jobs`, `idempotency-and-side-effects` |
| Publicação na Cloudflare Pages, túnel do trabalhador de dicas, regras contra excesso de pedidos | `cloudflare` |
| Automações do GitHub Actions | `gha-security-review` |

As linhas da tabela "Como usar" da primeira rodada que citam `supabase`, `workers-best-practices` ou `wrangler` deixam de valer.

Cuidados:

- A skill `hono` manda instalar o programa de linha de comando do Hono numa versão de teste (`@hono/cli@next`) como dependência de desenvolvimento. Aceite só se fizer sentido para o projeto.
- `terraform-skill` traz exemplos de outras nuvens (Azure, Google). Siga só o que vale para a AWS e para o OpenTofu.
- Ao atualizar qualquer skill, rode o verificador de novo e repita a troca de emojis, como descrito em `.claude/skills/ORIGEM.md`.

### Fontes desta rodada

Páginas lidas:

- https://better-auth.com/docs/ai-resources/skills (indica o repositório oficial `better-auth/skills`)
- https://docs.docker.com/ai/skills/ (skills oficiais da Docker)
- https://github.com/hashicorp/agent-skills (skills oficiais da HashiCorp)
- https://skills.sh/honojs/skills/hono (skill oficial do Hono)
- Resultados de busca com listas de recomendação de 2026, como https://snyk.io/articles/top-claude-skills-developers/ e https://firecrawl.dev/blog/best-claude-code-skills (a skill de React da Vercel aparece em todas)

Repositórios copiados e lidos diretamente (versão analisada entre parênteses):

- https://github.com/better-auth/skills (20c9e88)
- https://github.com/honojs/skills (e54ce51)
- https://github.com/vercel-labs/agent-skills (5a37a63)
- https://github.com/bobmatnyc/claude-mpm-skills (718070a)
- https://github.com/rommelandrea/skills (47e0f20)
- https://github.com/docker/skills (ce4693b)
- https://github.com/hashicorp/agent-skills (5e30fa5)
- https://github.com/antonbabenko/terraform-skill (f5a1959)
- https://github.com/agamm/claude-code-owasp (1ae29cb)
- https://github.com/OWASP/secure-agent-playbook (65d4efd)
- https://github.com/microsoft/playwright-cli (bca79d3)
- https://github.com/checkly/checkly-plugin (567aa28)
- https://github.com/currents-dev/playwright-best-practices-skill (0b75b58)
- https://github.com/jwynia/agent-skills (e02ec7e)
- https://github.com/K-Dense-AI/claude-scientific-skills (4c84072)
