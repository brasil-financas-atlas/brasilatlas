# Passagem de sessão: tudo o que foi feito e o que falta

Atualizado em 5 de dezembro de 2026. Leia este arquivo primeiro numa sessão nova. Os detalhes de cada decisão estão em `docs/backend/` (comece por `00-decisoes.md`) e em `sistema/README.md`.

## 1. Regras de trabalho (valem sempre)

- Responder em português.
- **Nunca emojis** (nem no chat, nem no código, nem nos documentos). Ícones só em SVG.
- **Nunca degradês** (`linear-gradient`, `radial-gradient`, `conic-gradient`, nem em SVG). Cores chapadas da marca.
- **Evitar siglas.** Quando inevitável, escrever por extenso e explicar o que é. O dono pediu isso porque não conhece as siglas.
- Nunca pedir para colar chaves ou senhas no chat. Segredos ficam nos segredos do ambiente (Cloudflare, GitHub, gerenciador da nuvem), nunca no código nem no repositório.
- Dados pessoais do dono e dos alunos nunca vão para o site público nem para serviços externos sem consentimento.
- Pedido de junção (pull request) só quando o dono pedir. Usar a pergunta com opções (ferramenta de perguntas) sempre que houver decisão do dono.

## 2. A empresa e os repositórios

**Brasil Atlas** faz sistemas de acompanhamento do aluno com inteligência artificial e treinamento para olimpíadas (economia e finanças) para escolas. A marca **não** fica vinculada à BRHSIC: o site só diz que a Brasil Atlas construiu a plataforma de preparação olímpica da BRHSIC Academy.

| Repositório | O que é | Situação |
| :--- | :--- | :--- |
| `brasil-financas-atlas/brasilatlas`, branch `main` | Site da empresa (estático: `index.html`, `estilo.css`, `script.js`, `functions/`), a pesquisa em `docs/backend/` e o código do sistema próprio em `sistema/` | Produção do site. O caderno inteligente entrou no `main` pelo pedido de junção **#1**, juntado em 4 de dezembro de 2026. Este arquivo entrou pelo pedido **#2** |
| `brasil-financas-atlas/atlas` | Brasil Finanças Atlas (BFA): plataforma gratuita de matemática e finanças para escola pública (React 18, Vite, Supabase), em `atlas-c2i.pages.dev` | O branch `claude/zealous-ritchie-9gu025` tem: a pasta antiga `site-empresa/` (cópia velha do site, **pendente: o dono ainda não disse se apaga**), a proposta do caderno para o BFA em `docs-internos/caderno-inteligente/PROPOSTA.md` e a reversão do caderno (que foi levado para o `brasilatlas`). Nada disso foi para o `main` do `atlas` |

## 3. O que já está pronto

### Site da empresa (`brasilatlas`, raiz)

- Vitrine para escolas com demonstração animada e encenada de um caderno que confere a resolução (estilo Derive Notes), tabela de turma de exemplo, equipe com espaços reservados e formulário de contato.
- Formulário: `functions/api/contato.js` (Função da Cloudflare Pages) grava na tabela `contatos_escolas` do Supabase, usando as variáveis `SUPABASE_URL` e `SUPABASE_SERVICE_KEY` configuradas no painel. Script da tabela em `supabase/contatos_escolas.sql`.
- Revisado com as skills de código, design, acessibilidade e animação (todas as correções feitas).
- `functions/_middleware.js` e `_routes.json` fazem a Cloudflare servir **só** o site: `sistema/`, `docs/`, `.claude/`, `.github/`, `supabase/` e o README devolvem 404. Arquivo público novo na raiz precisa entrar nas duas listas.
- Números da faixa de números e fotos são **provisórios** (marcados no rodapé e num comentário no HTML).

### Skills (`brasilatlas/.claude/skills/`)

39 skills de terceiros, cada uma analisada antes com o SkillSpector, o verificador de skills da NVIDIA (versão 2.13.7). Origem, versão, licença e nota de risco de cada uma em `.claude/skills/ORIGEM.md`. Emojis das skills trocados por marcadores em texto; nenhuma skill libera comandos sem pedir permissão.

### Pesquisa e decisões (`brasilatlas/docs/backend/`)

| Arquivo | Conteúdo |
| :--- | :--- |
| `00-decisoes.md` | Resumo: o que o dono decidiu, a pilha escolhida, custos, pendências |
| `01-plataforma.md` | Comparação antiga que recomendava o Supabase. **Substituída**: o dono não quer Supabase no sistema |
| `02-correcao-com-ia.md` | Como o corretor lê, confere e dá dicas. Decisão: **leitor de letra próprio** (trabalho do fundador, pasta `talsllm` no computador dele), sem Mathpix |
| `03-contas-e-lei.md` | Contas, permissões e o que a lei exige (Lei Geral de Proteção de Dados, ECA Digital, Resolução do Conselho Nacional de Educação de 11 de novembro de 2026) |
| `04-skills.md` | Relatório das skills analisadas |
| `05-infraestrutura-propria.md` | Dois desenhos de infraestrutura na AWS em São Paulo: **barato agora** (uma máquina pequena e o menor banco gerenciado, cerca de US$ 80 a 105 por mês) e **completo depois** (Fargate, balanceador, ambiente de testes, cerca de US$ 220 a 260 por mês com 1 escola). A seção 5.2 diz quando e como passar de um para o outro sem mudar código |
| `06-aplicacao-propria.md` | Como o sistema é construído e o plano em fases |

Pilha decidida: TypeScript com Hono no servidor; PostgreSQL 18 com segurança por linha forçada por escola; Kysely e migrações em SQL puro com dbmate; login com Better Auth (fase 1); filas dentro do Postgres; trabalhadores em Python que buscam tarefas pelo servidor; React com Vite no aplicativo; OpenTofu para a infraestrutura; padrão de segurança OWASP ASVS 5.0 nível 2 (lista internacional de verificação de segurança).

### Sistema, fase 0 (`brasilatlas/sistema/`, já no `main`)

- Banco Postgres 18: escolas, pessoas, membros (pessoa numa escola com um papel) e auditoria que só aceita acréscimos. Segurança por linha ligada e **forçada** em todas as tabelas; o servidor usa o papel `atlas_api`, sem poderes de dono.
- Função `comEscopo`: toda consulta em nome de uma pessoa roda numa transação que grava a escola e a pessoa do pedido.
- 32 testes num Postgres real em contêiner (isolamento entre duas escolas, catálogo de segurança, rotas).
- Servidor base (Hono): `/saude`, rota protegida de exemplo `/v1/escola/membros` (401 sem login até a fase 1), `openapi.json` gerado, registros sem dados pessoais.
- Ambiente local com Docker Compose (`sistema/infra/compose.yaml`): banco, migrações, dados fictícios, armazenamento SeaweedFS, e-mail falso Mailpit e servidor.
- Automação `.github/workflows/sistema.yml`.

### Sistema, fase 1, partes A e B (branch `claude/fase-1-contas`; parte A juntada ao `main` pelo pedido de junção 3)

- Login de adultos por link enviado ao e-mail (Better Auth), sem senha e sem cadastro aberto: a conta nasce no convite.
- Convites (só a direção convida), escolha da escola, turmas (a direção vê todas, o professor só as suas).
- Script da equipe para criar uma escola: `corepack pnpm --filter @atlas/api criar-escola`.
- Telas no aplicativo: `#/entrar` e `#/escola`. O link "Área da escola" só aparece no ambiente local, porque a vitrine publicada não tem servidor.
- 69 testes do servidor, incluindo o fluxo completo de login e o isolamento das tabelas novas. Decisões em `sistema/docs/0002-contas-e-turmas.md`.
- Peças para publicar os testes de graça (repasse da Cloudflare Pages com segredo, limite de tentativas no banco, verificação contra robôs), ensaiadas de ponta a ponta. Passo a passo em `sistema/docs/0003-publicacao-de-testes.md`; custos em `docs/backend/07-custos-e-opcoes.md`.
- **Parte B, alunos** (no branch, aguardando um novo pedido de junção para o `main`): código pessoal `K4P9-7RXH` sem e-mail (resumo scrypt com pimenta do servidor, bloqueio após 10 erros, sessão até 23h59 sem renovação), código da turma com aprovação do professor, importação da planilha CSV com prévia e sem duplicar, folha de códigos para imprimir. Regras do banco apertadas: aluno com sessão vê só a si; convites e auditoria só para a direção. 107 testes do servidor. Decisões em `sistema/docs/0004-alunos.md`.
- Demonstração sem servidor em `#/demonstracao`, com roteiro guiado de seis passos (direção importa a planilha, imprime os códigos, aluno entra, professor aprova quem ficou de fora).
- Notas vivas para os financiadores em `docs/financiadores/notas.md`: **atualizar a cada sessão**. Plano da próxima etapa em `docs/backend/08-proxima-etapa.md`.

### Atividades, resolução guardada e painel do professor (passo 1 do documento 09; commit local sobre o pedido de junção 7)

- Plano e decisões do dono em `docs/backend/09-atividades-painel-e-dicas.md`; o que foi feito em `sistema/docs/0005-atividades.md`.
- Banco: `app.atividades`, `app.questoes`, `app.resolucoes`, `app.dicas_mostradas`; gabarito em `privado.gabaritos`, fora do alcance das regras de `app`.
- Servidor: `src/rotas/atividades.ts` (professor e aluno), `src/conferencia.ts` (resposta final), `src/dicas-prontas.ts` (texto único das dicas). 127 testes.
- Aplicativo: `#/escola/atividade`, `#/escola/painel`, "Para fazer" em `#/aluno`, `#/aluno/atividade` e o caderno em modo atividade (`src/caderno/guardar.ts`). Demonstração com atividade fictícia e um passo novo no roteiro.
- **Passo 2 (dica do Claude)** entra na rota `POST /v1/aluno/questoes/{id}/dica`, que hoje devolve sempre a dica pronta. Depende da conta na Anthropic e do advogado.

### Caderno inteligente digitado, sem inteligência artificial (no `main`, pelo pedido de junção #1)

- `sistema/apps/web`: aplicativo React, Vite e TypeScript. Tela inicial com 6 problemas de exemplo (`src/problemas.ts`) e a rota `#/caderno`.
- O verificador simbólico (`src/caderno/cas/cas.py`, SymPy) roda no navegador pelo Pyodide 314.0.8 num Web Worker. Ele prova:
  - passo de álgebra errado, com reconhecimento do erro de sinal ao mudar de lado;
  - solução perdida ou ganha;
  - raiz falsa contra a equação original;
  - contas com dinheiro: vírgula, `%`, `R$`, centavos, arredondamento cedo demais;
  - resposta final contra o gabarito escondido.
- Dicas prontas em forma de pergunta (`dicas.ts`).
- 47 testes em Python (`python -m pytest -q sistema/apps/web/src/caderno/cas`, com `sympy==1.14.0`).

## 4. O que falta fazer

### Com o dono (só ele pode)

1. **Conectar a Cloudflare Pages ao Git** para publicar o site: projeto `brasil-atlas`, repositório `brasilatlas`, ramo `main`, sem comando de construção, pasta de saída `.`, pasta raiz em branco. Endereço: `brasil-atlas.pages.dev`. Depois, configurar `SUPABASE_URL` e `SUPABASE_SERVICE_KEY` (secreta) no painel e rodar `supabase/contatos_escolas.sql`.
2. **Advogado** de proteção de dados e direito educacional antes da primeira escola (trava as outras pendências).
3. **Nuvem e créditos:** perguntar à Brazil Conference (aceleração AI4Good) se ela tem código de parceiro do AWS Activate ou do Google for Startups.
4. **Conteúdo do site:** trocar números e fotos provisórios; preencher a equipe em `script.js`; confirmar ou tirar as promessas e afirmações: "Selecionado para a aceleração AI4Good", "responder em até dois dias úteis", "30 minutos", "sem venda de dados", "exclusão a qualquer momento", "autorização dos responsáveis"; decidir se explica as siglas AI4Good e MIT.
5. **Proteção contra robôs no formulário** (Cloudflare Turnstile) quando o site estiver no ar.
6. **`atlas`:** dizer se apaga a pasta antiga `site-empresa/` do branch `claude/zealous-ritchie-9gu025`.
7. **Leitor de letra próprio:** onde roda no piloto e avaliação de precisão em 200 a 300 resoluções escritas por adultos.
8. Demais pendências de `docs/backend/00-decisoes.md` (prazo de guarda das fotos, responsável pelas atualizações de segurança, cadastro do aplicativo no Google e na Microsoft, encarregado de dados).

### Técnico (próximas sessões)

0. **Próxima etapa planejada** em `docs/backend/08-proxima-etapa.md`: publicar os testes (depende das contas grátis do dono) e a fase 1, parte B (alunos).

1. **Aplicativo na Cloudflare Pages:** no ar em `brasilatlas.org` (projeto `brasilatlas-org`, conta da Brasil Atlas, desde 09/12/2026; o projeto antigo `brasilatlas.pages.dev` foi apagado). IA do caderno desligada em produção (sem `OPENROUTER_KEY`). O site da empresa, quando for para a Cloudflare, precisa de outro projeto e outro nome.
2. **Caderno:** escrita com caneta num canvas pautado (eventos de ponteiro, pressão, celular e Chromebook); service worker para funcionar sem internet; problemas vindos das atividades do professor; ligar o leitor de letra próprio quando existir; usar o mesmo `cas.py` no trabalhador de correção do servidor.
3. **Fase 1 do sistema** (`docs/backend/06-aplicacao-propria.md`, seção 8): parte A pronta (login por link no e-mail, convites, turmas). Falta a parte B (alunos: código da turma, código pessoal, planilha da secretaria) e a parte C (Google e Microsoft, exportar e apagar um aluno, aviso aos responsáveis). A parte C depende do cadastro do aplicativo no Google e na Microsoft.
4. **Fases 2 e 3:** fila de correção e trabalhadores Python; painel do professor (o professor confirma cada nota, sem botão "aprovar tudo").
5. **Publicar o aplicativo web** num endereço próprio (por exemplo, `app.` no domínio da empresa) quando a fase 1 estiver pronta.
6. **Inteligência artificial**: o dono decidiu usar o Claude só para escrever a dica em forma de pergunta, com a álgebra decidindo o certo e o errado (regras em `docs/backend/09-atividades-painel-e-dicas.md`, passo 2). O texto abaixo é o registro de antes dessa decisão. Quando voltar: a camada do modelo fica atrás de uma interface trocável. **Atenção:** os termos do Gemini e do Google Cloud proíbem uso em serviço acessado por menores de 18 anos, então o Gemini só serve para uso interno com dados da equipe adulta. Para os alunos: modelo aberto hospedado pela equipe ou fornecedor cujos termos aceitem menores.

## 5. Como rodar e testar

| O quê | Comando (na pasta `sistema/`) |
| :--- | :--- |
| Instalar dependências | `corepack pnpm install` |
| Verificar tipos | `corepack pnpm tipos` |
| Testes do servidor (precisa do Docker ligado) | `corepack pnpm testar` |
| Testes do verificador do caderno | `python -m pytest -q apps/web/src/caderno/cas` |
| Aplicativo web | `corepack pnpm --filter @atlas/web dev` |
| Ambiente local completo | `cp .env.exemplo .env` (trocar as senhas) e `docker compose -f infra/compose.yaml --env-file .env up --build` |

Notas das sessões na nuvem:

- O Docker pode estar parado: ligar o serviço antes dos testes do servidor.
- O proxy da sessão usa certificado próprio. Para construir a imagem do servidor aqui, usar uma cópia temporária da receita com o certificado do proxy, sem mudar o arquivo do repositório.
- Publicação direta na Cloudflare a partir da sessão não funciona: o proxy troca o token de envio. Por isso o site é publicado pela ligação da Cloudflare Pages com o Git.
- Para outra conta trabalhar nestes repositórios, ela precisa ter acesso à organização `brasil-financas-atlas` no GitHub e o aplicativo Claude do GitHub liberado nos repositórios `brasilatlas` e `atlas`.

## 6. Projeto da Cloudflare Pages para o aplicativo web (caderno)

O site da empresa e o aplicativo web são projetos separados na Cloudflare Pages, ligados ao mesmo repositório. O site não tem construção; o aplicativo precisa ser construído.

| Campo | Valor |
| :--- | :--- |
| Nome do projeto | `brasilatlas-org` (endereço `brasilatlas.org`; provisório `brasilatlas-org.pages.dev`) |
| Repositório | `brasil-financas-atlas/brasilatlas` |
| Ramo de produção | `main` |
| Predefinição de estrutura | Nenhuma |
| Comando de construção | `npx pnpm@12.26.0 install --frozen-lockfile && npx pnpm@12.26.0 --filter @atlas/web construir` |
| Pasta de saída da construção | `apps/web/dist` |
| Pasta raiz | `sistema` |
| Variável de ambiente | `NODE_VERSION` = `24` |

Cada ramo enviado ao GitHub ganha uma prévia própria em `<ramo>.brasilatlas-org.pages.dev`. Para não construir o aplicativo em mudanças que só tocam o site, use em "Caminhos de inclusão" (Configurações, Construções) o caminho `sistema/apps/web/*` e `sistema/pnpm-lock.yaml`.
