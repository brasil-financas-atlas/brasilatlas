# Site da empresa Brasil Atlas

Vitrine para escolas: o que a Brasil Atlas oferece (plataforma de treinamento, corretor passo a passo e painel do professor), com demonstrações que o visitante testa sozinho.

Este repositório é do site da empresa. Por enquanto ele guarda também o código do sistema (pasta `sistema/`, ver `sistema/README.md`) e a pesquisa que levou a ele (`docs/backend/`), até o sistema ganhar repositório próprio.

## Onde está no ar

| Endereço | O que é | Onde está |
| :--- | :--- | :--- |
| [brasilatlas.org](https://brasilatlas.org) e `www.brasilatlas.org` | O aplicativo (`sistema/apps/web`): banco de problemas, guia de conceitos, caderno inteligente e a área da escola em demonstração | Cloudflare Pages, projeto `brasilatlas-org`, na conta da Brasil Atlas (dono: Lucas). Endereço provisório: `brasilatlas-org.pages.dev` |
| (ainda sem endereço) | Este site da empresa, na raiz do repositório | Publicar como outro projeto do Pages, como explicado em "Publicar na Cloudflare" abaixo |

Configuração do projeto `brasilatlas-org`: ramo `main`, pasta raiz `sistema`, comando de construção `npx pnpm@12.26.0 install --frozen-lockfile && npx pnpm@12.26.0 --filter @atlas/web construir`, pasta de saída `apps/web/dist`, variável `NODE_VERSION` = `24`.

Inteligência artificial em produção: com o segredo `ANTHROPIC_API_KEY` no projeto, o Claude Haiku 5.5 escreve a dica do caderno a partir do texto (enunciado, linhas e tipo de erro). **Imagens de aluno não saem do site** (decisão do dono em 09/12/2026): leitura da letra, foto da página e pré-correção de provas só ligam com a variável `IA_IMAGENS=ligado`, que depende de nova decisão e do termo dos responsáveis. Conferir em `https://brasilatlas.org/v1/caderno/ia`: com a chave, `dicaGerada` é `true` e `leitura` e `foto` são `false`. Não colocar a chave de um modelo gratuito (`OPENROUTER_KEY` com modelos `:free`) no projeto de produção: nos gratuitos, quem roda o modelo pode guardar os pedidos, e o caderno é usado por alunos reais. O limite de gasto fica no Console da Anthropic; se acabar, o caderno volta para as dicas prontas.

Endereços antigos: `brasilatlas.pages.dev` (projeto apagado em 09/12/2026 da conta pessoal de um integrante) e `brasilaltas.netlify.app` (a tirar do ar). O Netlify ignora `functions/_middleware.js` e `_routes.json` e por isso publicava o repositório inteiro: não publicar este repositório no Netlify.

## O que tem aqui

| Arquivo | Para que serve |
| :--- | :--- |
| `index.html` | A página inteira, seção por seção |
| `estilo.css` | Cores, fontes e layout. As cores da marca ficam no começo do arquivo |
| `script.js` | Menu do celular, caderno inteligente encenado, animações, turma de exemplo e equipe |
| `obrigado.html` | Página mostrada depois que a escola envia o formulário |
| `functions/api/contato.js` | Recebe o formulário e grava o pedido no banco de dados |
| `functions/_middleware.js` e `_routes.json` | Fazem a Cloudflare servir só o site: `sistema/`, `docs/`, `.claude/`, `.github/`, `supabase/` e este README devolvem 404. Arquivo público novo na raiz precisa entrar nas duas listas |
| `sistema/` | Código do sistema próprio (fase 0), com guia próprio |
| `docs/backend/` | Pesquisa e decisões do sistema |
| `.github/workflows/sistema.yml` | Automação do sistema; roda só quando `sistema/` muda |
| `supabase/contatos_escolas.sql` | Cria a tabela dos pedidos (rodar uma vez no Supabase) |
| `img/logo.svg` | Logotipo em vetor (contorno em amarelo e verde chapados, sem degradê) |
| `img/simbolo.svg` | Versão só com o mapa, para tamanhos pequenos e ícone da aba |
| `fontes/` | Playfair Display (logotipo e títulos) e Caveat (letra à mão do caderno), hospedadas no próprio site |

## Publicar na Cloudflare

Site estático, sem etapa de construção. No painel da Cloudflare, em Workers & Pages, crie um projeto do Pages ligado a este repositório com:

- Ramo de produção (production branch): `main`
- Pasta raiz (root directory): deixar em branco
- Comando de construção: nenhum
- Pasta de saída: `.`

Para o formulário funcionar, configure em Settings, Variables and Secrets:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_KEY` (marcar como secreta)

E rode `supabase/contatos_escolas.sql` no editor de SQL do Supabase.

## Ainda provisório

- Fotos: tiradas do Picsum, um serviço de fotos livres para exemplo. Trocar por fotos reais.
- Equipe: nomes e fotos a preencher em `script.js`.
- Números da faixa azul: provisórios, marcados com um comentário em `index.html`. Trocar pelos números reais da Brasil Atlas antes de divulgar.
- Corretor e painel: demonstração com exemplos prontos. A correção de verdade entra quando o modelo estiver no ar.

## Regras do projeto

Sem emojis e sem gradientes (degradês). Ícones só em SVG.
