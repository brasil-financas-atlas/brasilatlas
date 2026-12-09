# Sistema da Brasil Atlas

Código do sistema próprio: contas e escolas, correção com inteligência artificial e painel do professor. As decisões e a pesquisa estão em `../docs/backend/` (comece por `00-decisoes.md`).

Esta pasta está organizada como um repositório à parte, para poder virar o repositório `brasilatlas-app` sem mudanças quando o dono criar (comando `git subtree split --prefix sistema`). Enquanto estiver aqui, o filtro `functions/_middleware.js` do site impede que a Cloudflare Pages publique qualquer arquivo desta pasta.

## Situação: fase 0 pronta; fase 1 em andamento (partes A e B prontas); atividades e painel (passo 1) prontos

| Pronto | Peça |
| :--- | :--- |
| Sim | Banco Postgres 18 com segurança por linha ligada e forçada em todas as tabelas, papel próprio do servidor sem poderes de dono |
| Sim | Primeira migração: escolas, pessoas, membros (pessoa numa escola com um papel) e auditoria que só aceita acréscimos |
| Sim | Função `comEscopo`: toda consulta em nome de uma pessoa roda numa transação que grava a escola e a pessoa do pedido |
| Sim | Testes das duas escolas, do catálogo de segurança e do fluxo de login, do repasse, do limite de tentativas e da verificação contra robôs, num Postgres real em contêiner (69 testes) |
| Sim | Servidor base (Hono): verificação de saúde, rota de exemplo protegida, descrição OpenAPI gerada das rotas, registros em JSON sem dados pessoais, respostas de erro padronizadas, desligamento limpo |
| Sim | Ambiente local com Docker Compose: banco, migrações, dados fictícios, armazenamento compatível com S3 (SeaweedFS), e-mail falso (Mailpit) e servidor |
| Sim | Automação no GitHub: tipos, testes, migrações que sobem e descem, auditoria de dependências e construção da imagem |
| Sim | Fase 1, parte A: login de adultos por link no e-mail (Better Auth), convites como única porta de entrada, escolha da escola, turmas, telas no aplicativo (`#/entrar` e `#/escola`). Decisões em `docs/0002-contas-e-turmas.md` |
| Sim | Fase 1, parte B: alunos com código pessoal sem e-mail, código da turma com aprovação do professor, importação da planilha da secretaria, folha de códigos para imprimir, telas do aluno (`#/aluno/entrar`, `#/aluno`) e roteiro guiado na demonstração. Decisões em `docs/0004-alunos.md` |
| Sim | Atividades e painel do professor: o professor publica atividades; o caderno guarda a resolução no servidor (com fila sem internet e conflito entre aparelhos); a resposta final é conferida no servidor, sem o gabarito sair de lá; painel com os erros mais comuns e a resolução de cada aluno. Decisões em `docs/0005-atividades.md` |
| Pronto, desligado | Dica escrita pelo Claude na mesma rota de dica, com o filtro, as regras por idade e o limite por hora (`DICAS_IA`), e leitura de letra do caderno com caneta (`LEITURA_IA`: leitor próprio ou Claude). Ligar depende da conta na Anthropic e do advogado. Plano em `../docs/backend/09-atividades-painel-e-dicas.md` |
| Fase 1, parte C | Login com Google e Microsoft, exportar e apagar um aluno, aviso aos responsáveis |
| Sim | Aplicativo web (React, Vite e TypeScript) em `apps/web`, com o primeiro módulo: o caderno inteligente digitado, que confere cada linha com o SymPy no próprio navegador, sem inteligência artificial |
| Fase 2 | Fila de correção, trabalhadores Python em `trabalhadores/`, leitor de letra próprio |
| Sim | Peças para publicar os testes de graça (Cloudflare Pages, Cloud Run, Neon): repasse com segredo em `functions/`, limite de tentativas no banco, verificação contra robôs. Passo a passo em `docs/0003-publicacao-de-testes.md` |
| Dono | Publicar os testes: criar as contas grátis (Neon, Google Cloud, Resend). Domínio `brasilatlas.org` comprado e ligado ao aplicativo em 09/12/2026 |
| Antes do piloto | Infraestrutura em OpenTofu (`infra/tofu`), rastreador de erros |

## Pastas

```
sistema/
  apps/web/            aplicativo do aluno e do professor (React, Vite)
    src/caderno/       caderno inteligente; cas/ tem o verificador em Python e os testes dele
  apps/api/            servidor (TypeScript, Hono, Kysely)
    src/               código
    testes/            isolamento entre escolas, catálogo de segurança, rotas
    openapi.json       descrição da interface, gerada pelas rotas (não editar à mão)
  banco/
    migracoes/         arquivos SQL do dbmate, um por mudança, em ordem de data
    sementes/dev.sql   duas escolas fictícias para o ambiente local
  infra/
    compose.yaml       ambiente local completo
    docker/            receitas de contêiner
    dev/               script que cria o usuário de login do servidor no banco local
  functions/           repasse da Cloudflare Pages para o servidor (/api e /v1)
  trabalhadores/       (fase 2) correção e dicas, em Python
  docs/                registros curtos de decisão
```

## Subir na sua máquina (menos de 30 minutos)

Precisa de: Docker (com Docker Compose), Node.js 24 e o `corepack` (já vem com o Node).

1. Copie o arquivo de exemplo de configuração e troque as duas senhas por valores longos e aleatórios. O `.env` nunca vai para o Git.

```bash
cp .env.exemplo .env
```

2. Suba tudo: banco, migrações, dados fictícios, armazenamento, e-mail falso e servidor.

```bash
docker compose -f infra/compose.yaml --env-file .env up --build
```

3. Para o aplicativo web (não precisa do Docker):

```bash
corepack pnpm --filter @atlas/web dev
```

Ele abre em `http://localhost:5173`. Os testes do verificador do caderno rodam em Python, com `sympy==1.14.0` e `pytest` instalados:

```bash
python -m pytest -q apps/web/src/caderno/cas
```

4. Crie uma escola de teste e o convite da direção (só a equipe faz isso; o servidor não tem permissão):

```bash
corepack pnpm --filter @atlas/api criar-escola --escola "Escola Teste (fictícia)" --email direcao@teste.invalid --nome "Diretora Teste"
```

Abra `http://localhost:5173/#/entrar`, peça o link com esse e-mail, abra o link que chega em `http://localhost:8025` e aceite o convite.

5. Confira: `http://localhost:3000/saude` deve responder `{"estado":"ok","banco":"ok"}`; `http://localhost:3000/openapi.json` mostra a interface; a caixa de e-mails falsos fica em `http://localhost:8025`.

Para programar com recarga automática (o servidor roda fora do contêiner e usa o banco do Compose):

```bash
corepack pnpm install
```

```bash
corepack pnpm dev
```

Para apagar tudo, inclusive os dados locais:

```bash
docker compose -f infra/compose.yaml --env-file .env down -v
```

## Testes

```bash
corepack pnpm testar
```

Os testes sobem um Postgres 18 novo em contêiner (precisa do Docker ligado), aplicam as migrações e criam duas escolas fictícias. Eles provam, entre outras coisas, que:

- sem escopo, o servidor não vê nenhuma linha;
- a escola A não vê, não altera, não apaga e não cria nada na escola B, nem sabendo o identificador;
- a auditoria não pode ser alterada nem apagada, e ninguém grava em nome de outra pessoa;
- o escopo some ao fim de cada pedido, mesmo quando dá erro;
- toda tabela do esquema `app` tem segurança por linha ligada e forçada e ao menos uma regra, nenhuma regra vale para todos, e o papel do servidor não é dono de nada nem superusuário;
- a rota protegida devolve 401 sem sessão, 403 para aluno ou para quem não é da escola, e só os membros da escola da sessão;
- o login de verdade funciona: o link vale uma vez só, e-mail sem convite não recebe link, a direção convida, o professor aceita, cada um só vê as turmas que pode, e tudo fica na auditoria;
- a migração tem todas as tabelas e colunas que a Better Auth espera;
- com uma escola escolhida, nem a própria participação da pessoa em outra escola aparece;
- o aluno não vê atividade de outra turma nem resolução de colega; o professor só vê as turmas em que dá aula; o gabarito não aparece em nenhuma resposta para o aluno;
- guardar com versão velha dá conflito, e o mesmo envio repetido não duplica;
- a resposta final confere com vírgula, R$, porcentagem e soluções em qualquer ordem;
- o `openapi.json` guardado está igual ao gerado pelas rotas.

## Regras para mudanças

1. **Toda tabela nova** no esquema `app` precisa, na mesma migração: `enable` e `force row level security`, regras com `to atlas_api` e permissões (`grant`) só do que o servidor usa. O teste do catálogo falha se faltar.
2. **Toda consulta em nome de uma pessoa** passa por `comEscopo` (com escola) ou `comConta` (antes de escolher a escola). Fora delas o servidor não vê nada, e é assim que tem que ser.
3. **Migração é só acréscimo.** Nunca editar uma migração que já foi para a branch principal; criar outra. Cada arquivo tem a parte `migrate:down` que desfaz.
4. **Mudou uma rota?** Rode `corepack pnpm --filter @atlas/api openapi` e guarde o `openapi.json` novo.
5. **Registros só com identificadores** (escola, pessoa, pedido). Nunca nome, e-mail, texto da resolução ou foto.
6. **Nunca dados reais de alunos** no ambiente local ou nos testes.
7. **Dependências novas** esperam 3 dias depois de publicadas (regra em `pnpm-workspace.yaml`) e programas de instalação só rodam se aprovados lá.

## Observações

- A auditoria de dependências aponta 3 alertas de gravidade média em bibliotecas usadas só pelos testes (`glob` e `minimatch`, dentro do Testcontainers). Não vão para a imagem do servidor.
- O usuário de login do servidor (`atlas_api_login` no ambiente local) é criado fora das migrações, porque a senha muda por ambiente. Em produção, a senha fica no gerenciador de segredos da nuvem.
