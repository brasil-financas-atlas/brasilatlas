# Plataforma do sistema por trás do produto (o "backend")

> **Substituído.** Em 4 de dezembro de 2026 o dono do projeto decidiu não usar o Supabase: o sistema será próprio, com código nosso e peças abertas e portáveis. A recomendação deste documento não vale mais; ele fica como registro da comparação. Veja `05-infraestrutura-propria.md` e `06-aplicacao-propria.md`.

Pesquisa feita em 4 de dezembro de 2026. Preços e limites mudam com frequência: confira as páginas oficiais (seção Fontes) antes de assinar qualquer plano. Valores em dólares americanos (US$), porque é assim que os três fornecedores cobram; para reais, use o câmbio do dia.

## 1. Resumo e recomendação

**Recomendação: usar o Supabase, com o projeto criado na região de São Paulo, como base do sistema (banco de dados, contas de usuário, arquivos das fotos e fila de tarefas), e manter a Cloudflare só para o site, como já é hoje.**

- É a única das opções analisadas em que banco, contas e fotos ficam todos em São Paulo, o que responde de antemão à pergunta que as escolas costumam fazer sobre onde ficam os dados dos alunos.
- O banco é o Postgres, um banco relacional (organizado em tabelas ligadas entre si), que encaixa naturalmente em escola, turma, aluno, envio e erro por linha.
- O próprio banco pode barrar, linha a linha, que uma escola veja dados de outra (a chamada "segurança por linha"). Na Cloudflare isso teria de ser programado à mão em cada consulta.
- A equipe já usa o Supabase no formulário de contato, e existem ferramentas oficiais para um agente de programação operar o Supabase com segurança.
- Custo estimado: US$ 25 por mês para 1 escola (plano Pro, necessário para ter cópias de segurança e não ter o projeto pausado) e algo entre US$ 50 e 130 por mês para 50 escolas.
- A Cloudflare inteira seria mais barata (de US$ 5 a 60 por mês), mas não guarda dados na América do Sul e não oferece contas de usuário prontas. Fica como plano B ou como peça complementar no futuro.

## 2. O que já existe hoje

| Item | Situação |
| :--- | :--- |
| Site da empresa | Arquivos estáticos publicados no Cloudflare Pages (serviço de hospedagem de sites da Cloudflare) |
| Formulário de contato | Uma função da Cloudflare (`functions/api/contato.js`) grava cada pedido na tabela `contatos_escolas` de um projeto Supabase, usando a chave de serviço (que ignora as regras de segurança) só no servidor |
| Tabela do formulário | Já criada com a segurança por linha ativada e sem nenhuma permissão pública: bom ponto de partida |
| Conta na Cloudflare | Existe |
| Região do projeto Supabase atual | **Não verificada.** A região de um projeto Supabase não pode ser mudada depois de criado. Se o projeto atual não estiver em São Paulo, o produto deve nascer em um projeto novo, criado já em São Paulo |

## 3. As opções comparadas

**Opção A, tudo na Cloudflare.** Workers (pequenos programas que rodam nos servidores da Cloudflare espalhados pelo mundo), D1 (banco de dados baseado em SQLite, um banco relacional simples), R2 (armazenamento de arquivos), Queues (fila de tarefas), Workflows (tarefas de várias etapas que podem esperar horas), Durable Objects (pequenos objetos com estado, úteis para tempo real) e Hyperdrive (acelerador para ligar Workers a um banco Postgres externo). Contas de usuário teriam de vir de uma biblioteca, como a Better Auth, rodando dentro dos Workers.

**Opção B, Supabase com a Cloudflare só no site.** Supabase é um serviço que entrega um banco Postgres já pronto com contas de usuário (Auth), armazenamento de arquivos (Storage), funções no servidor (Edge Functions, escritas em TypeScript), fila de tarefas dentro do próprio banco (Queues, baseada na extensão pgmq) e atualização em tempo real (Realtime).

**Opção C, Neon com Cloudflare Workers.** Neon é um Postgres gerenciado, hoje pertencente à Databricks, com região em São Paulo e contas de usuário gerenciadas (uma versão hospedada da Better Auth). O código ficaria em Workers da Cloudflare, ligados ao Neon pelo Hyperdrive, e as fotos no R2 da Cloudflare.

**Descartadas após olhar rapidamente:**
- **Firebase (Google):** o banco principal (Firestore) não é relacional, o que complica relatórios por turma; a opção relacional (Data Connect, sobre Cloud SQL) custa a partir de cerca de US$ 9,37 por mês só pela instância, e a cota gratuita de armazenamento de arquivos só vale em regiões dos Estados Unidos. Não traz vantagem sobre o Supabase.
- **Servidor próprio alugado (Fly.io, Railway ou um servidor virtual simples):** barato, mas a equipe passaria a cuidar de atualizações, cópias de segurança, contas de usuário e segurança do servidor. Para uma equipe pequena de estudantes que guarda dados de menores, é responsabilidade demais sem ganho real.

### 3.1 Tabela comparativa

| Critério | A: tudo Cloudflare | B: Supabase (recomendada) | C: Neon e Cloudflare |
| :--- | :--- | :--- | :--- |
| Dados em São Paulo | **Não.** O D1 não roda na América do Sul; o R2 também não tem opção na América do Sul. Só há regiões garantidas nos Estados Unidos, na União Europeia e em centros com certificação do governo americano | **Sim.** Região `sa-east-1` (São Paulo) para banco, contas e arquivos | **Parcial.** Banco e contas em São Paulo; fotos no R2 ficam fora do Brasil |
| Encaixe com dados relacionais | Bom (SQLite tem tabelas e ligações), mas o limite é de 10 gigabytes (GB) por banco e o SQLite tem menos recursos para relatórios | Excelente (Postgres completo) | Excelente (Postgres completo) |
| Isolamento entre escolas | Não há segurança por linha no D1. Ou o código filtra por escola em toda consulta, ou cria-se um banco por escola | Segurança por linha nativa do Postgres, integrada às contas de usuário: o banco recusa a consulta errada mesmo que o código erre | Segurança por linha nativa do Postgres, mas a ligação com as contas precisa ser montada à mão |
| Contas de usuário (escolas, professores, alunos) | Nenhum produto pronto; biblioteca de terceiros (Better Auth) dentro dos Workers | Pronto (Auth). 50 mil usuários ativos por mês no gratuito; 100 mil no Pro | Pronto (Better Auth gerenciada), 60 mil usuários ativos por mês no gratuito |
| Fotos da escrita à mão | R2: barato e sem cobrança por download | Storage, com regras de acesso escritas com a mesma segurança por linha do banco | R2 (fora do Brasil) |
| Tarefas em segundo plano (chamar o modelo de correção) | Excelente: Queues e Workflows (Workflows esperam um evento externo por até horas) | Bom: fila dentro do banco (pgmq) com entrega garantida, consumida por Edge Functions, que podem rodar até 150 segundos no gratuito e 400 segundos no pago | Queues e Workflows da Cloudflare (excelente) |
| Desenvolvimento local | Wrangler (ferramenta de linha de comando da Cloudflare) simula Workers, D1, R2 e filas no computador | Ferramenta de linha de comando do Supabase sobe banco, contas e armazenamento no computador; precisa de Docker (programa que roda serviços isolados) | Mistura das duas; o Neon não roda localmente, usa-se um Postgres comum ou uma cópia ("ramo") do banco na nuvem |
| Dependência do fornecedor | Alta: Workers, D1, filas e Workflows são próprios da Cloudflare | Média: o banco é Postgres comum (sai com uma exportação padrão); contas e armazenamento exigem adaptação para mudar | Baixa no banco; alta na parte Cloudflare |
| Maturidade | Grande empresa, produtos de dados mais novos (D1 e Workflows) | Muito usado por startups; produto maduro para este tipo de sistema | Neon é maduro; montagem com três peças de fornecedores diferentes |
| Linguagem | TypeScript (principal) | TypeScript nas funções do servidor; o banco aceita SQL (a linguagem de consulta de bancos relacionais) | TypeScript |
| Facilidade para um agente de programação | Boa: Wrangler, servidor MCP oficial (MCP é um padrão que permite a assistentes de inteligência artificial operar serviços) e pacote oficial de "skills" (instruções prontas para agentes) | Muito boa: ferramenta de linha de comando, servidor MCP oficial com modo só leitura e limitação a um projeto, e skills oficiais | Média: dois conjuntos de ferramentas para manter |
| Cópias de segurança | D1 guarda histórico de 30 dias no plano pago | Diárias por 7 dias no Pro; nenhuma automática no gratuito | Histórico de 6 horas no gratuito, configurável nos pagos |

### 3.2 Como ficaria o fluxo de correção na opção recomendada

1. O aluno tira a foto (ou escreve com caneta digital) no aplicativo. O arquivo vai direto para um compartimento privado do Storage, numa pasta da escola e da turma.
2. O aplicativo cria um registro de envio com situação "pendente". Um gatilho no banco coloca uma mensagem na fila.
3. Uma função do servidor pega a mensagem, gera um link temporário para a foto e chama o serviço de leitura da escrita e o modelo de correção, que rodam em outro lugar, em máquinas com placa de vídeo (GPU, sigla em inglês para unidade de processamento gráfico). A função **não fica esperando**: o serviço externo avisa quando terminar, chamando outra função com o resultado.
4. A função de retorno grava as linhas lidas, os erros e as dicas, e muda o envio para "corrigido". O Realtime avisa a tela do aluno na hora.
5. O painel do professor lê as mesmas tabelas; resumos por turma podem ser visões ou tabelas atualizadas de tempos em tempos pelo agendador do banco.

A espera nunca prende uma função, então o limite de 400 segundos das funções do Supabase não atrapalha. Se a fila dentro do banco ficar pequena para a demanda, dá para trocar só essa parte por Queues e Workflows da Cloudflare, ligados ao mesmo banco pelo Hyperdrive, sem mudar o resto.

## 4. Custos estimados

### 4.1 Premissas

| Premissa | Valor usado |
| :--- | :--- |
| Alunos | 300 (1 escola) e 15.000 (50 escolas) |
| Envios por aluno | 40 por mês (cerca de 10 por semana em época de treino) |
| Tamanho de uma foto, já reduzida no celular | 300 kilobytes (KB). Escrita com caneta digital ocupa bem menos (cerca de 20 KB) |
| Linhas corrigidas por envio | 8 |
| Fotos novas por mês | 3,6 GB (1 escola) e 180 GB (50 escolas) |
| Tempo que as fotos ficam guardadas | Cenário curto: 90 dias. Cenário longo: 12 meses |
| Downloads de fotos | O serviço de correção baixa cada foto uma vez e o professor abre cada foto em média uma vez |
| Fora da conta | Custo das máquinas com placa de vídeo, domínio, e-mail e o próprio modelo de correção |

### 4.2 Estimativas mensais

| Opção | 1 escola (300 alunos) | 50 escolas (15.000 alunos) | Observações |
| :--- | :--- | :--- | :--- |
| **B: Supabase** | **US$ 25** (plano Pro; tudo cabe nas cotas incluídas) | **US$ 50 a 130**: plano Pro US$ 25; máquina do banco maior que a incluída, de US$ 5 a 50 a mais; armazenamento de fotos de US$ 10 (90 dias, cerca de 540 GB) a US$ 46 (12 meses, cerca de 2,2 terabytes); tráfego de saída acima dos 250 GB incluídos, cerca de US$ 10 | Restauração para qualquer momento dos últimos 7 dias custa cerca de US$ 100 a mais; avaliar quando houver contratos maiores. O plano gratuito serve só para testes: pausa o projeto após 1 semana sem uso, tem 1 GB de arquivos e não faz cópias de segurança |
| **A: Cloudflare** | **US$ 0 a 5** (o gratuito cabe; o pago de US$ 5 tira o limite de 10 milissegundos de processamento por requisição) | **US$ 15 a 60**: base US$ 5; fotos no R2 de US$ 8 a 32; fila menos de US$ 1; Workflows até cerca de US$ 20 se cada correção usar 5 etapas | Sem cobrança por download de fotos. Contas de usuário: sem custo direto, mas com trabalho de programação e manutenção |
| **C: Neon e Cloudflare** | **US$ 0 a 15** (o gratuito do Neon dá 100 horas de processamento por mês) | **US$ 50 a 100**: processamento do banco de US$ 32 a 53 (cobrado por hora de uso, US$ 0,106 por unidade de processamento), armazenamento do banco de US$ 4 a 7, parte Cloudflare de US$ 15 a 40 | Três contas de fornecedores para acompanhar |

Conclusão sobre custo: as três opções custam pouco perto do que uma escola paga por ano. A diferença entre A e B, no cenário de 50 escolas, fica entre US$ 35 e 70 por mês, um valor que não deve decidir a escolha sozinho. O maior gasto real será a máquina com placa de vídeo para o modelo de correção, que fica fora deste documento.

## 5. Riscos

| Risco | Gravidade | Como reduzir |
| :--- | :--- | :--- |
| Regra de segurança por linha mal escrita deixar uma escola ver dados de outra | Alta (são dados de menores) | Ativar a segurança por linha em todas as tabelas desde o primeiro dia; escrever testes automáticos que tentam ler dados de outra escola; nunca usar a chave de serviço no aplicativo; rodar os avisos de segurança do próprio Supabase antes de cada publicação |
| Regras para dados de menores | Alta | A LGPD (Lei Geral de Proteção de Dados) exige agir no "melhor interesse" da criança e do adolescente. A ANPD (Autoridade Nacional de Proteção de Dados) aceita outras bases legais além do consentimento dos pais, desde que esse melhor interesse seja respeitado. O ECA Digital (Lei 15.211/2025, o Estatuto Digital da Criança e do Adolescente), em vigor desde 17 de março de 2026, exige, entre outras coisas, contas de menores de até 16 anos vinculadas a um responsável em plataformas on-line, com multas altas. Vale uma consulta jurídica para saber como isso se aplica a uma plataforma usada pela escola |
| Fotos de cadernos podem trazer nome, rosto ou outros dados por acidente | Média | Compartimento sempre privado; links temporários; apagar fotos após um prazo definido e guardar só o texto lido |
| Projeto criado na região errada | Média | A região não muda depois. Criar o projeto do produto já em São Paulo |
| Dependência de um único fornecedor | Média | O banco é Postgres comum; manter as regras de negócio em SQL e em TypeScript simples facilita sair se preciso |
| Plano gratuito em produção | Média | Pausa após 1 semana sem uso e não tem cópias de segurança. Assinar o Pro antes da primeira escola real |
| Aumento de preço ou mudança de plano | Baixa a média | O salto do Pro (US$ 25) para o Team (US$ 599) é grande; hoje nada exige o Team. Acompanhar o uso pelo painel |
| Chamadas ao modelo travarem ou falharem | Média | Fila com nova tentativa automática; serviço externo avisa quando termina; cada envio com identificador único para não corrigir duas vezes |

## 6. O que fica pendente de decisão do dono

1. **Aprovar a recomendação** (Supabase em São Paulo) ou preferir a Cloudflare inteira, aceitando dados fora do Brasil e mais código próprio para contas e isolamento.
2. **Projeto novo ou o atual:** verificar a região do projeto Supabase do formulário. Se não for São Paulo, criar um projeto novo para o produto (o gratuito permite 2 projetos ativos; no Pro, cada projeto a mais custa a partir de US$ 10 por mês).
3. **Quando assinar o Pro (US$ 25 por mês):** sugestão, assim que a primeira escola for usar com alunos de verdade.
4. **Por quanto tempo guardar as fotos:** 90 dias é bem mais barato e reduz riscos; 12 meses permite rever correções antigas.
5. **Como o aluno entra na conta:** e-mail próprio, login criado pela escola (usuário e senha), ou login da conta Google ou Microsoft da escola. Afeta o vínculo com os responsáveis exigido pelo ECA Digital.
6. **Consulta jurídica** sobre LGPD e ECA Digital para menores de 14 a 17 anos, incluindo o contrato com a escola (quem é o "controlador" e quem é o "operador" dos dados).
7. **Onde rodará o modelo de correção** (fornecedor das máquinas com placa de vídeo) e se ele também precisa ficar no Brasil, já que as fotos sairiam de São Paulo para serem lidas.
8. **Linguagem:** a recomendação assume TypeScript no servidor (é a linguagem das funções do Supabase) e Python no serviço do modelo.

## 7. Fontes

Páginas lidas nesta pesquisa:

- Preços do Supabase: https://supabase.com/pricing
- Regiões do Supabase: https://supabase.com/docs/guides/platform/regions
- Segurança por linha no Supabase: https://supabase.com/docs/guides/database/postgres/row-level-security
- Controle de acesso ao armazenamento do Supabase: https://supabase.com/docs/guides/storage/security/access-control
- Filas do Supabase: https://supabase.com/docs/guides/queues
- Limites das funções do Supabase: https://supabase.com/docs/guides/functions/limits
- Cópias de segurança do Supabase: https://supabase.com/docs/guides/platform/backups
- Desenvolvimento local do Supabase: https://supabase.com/docs/guides/local-development
- Servidor MCP do Supabase: https://supabase.com/docs/guides/getting-started/mcp
- Preços da Cloudflare (Workers, D1, R2, filas, Durable Objects, Workflows, Hyperdrive): https://developers.cloudflare.com/workers/platform/pricing/
- Limites do D1: https://developers.cloudflare.com/d1/platform/limits/
- Localização de dados do D1: https://developers.cloudflare.com/d1/configuration/data-location/
- Localização de dados do R2: https://developers.cloudflare.com/r2/reference/data-location/
- Posicionamento dos Workers perto do banco: https://developers.cloudflare.com/workers/configuration/placement/
- Hyperdrive: https://developers.cloudflare.com/hyperdrive/
- Workflows: https://developers.cloudflare.com/workflows/
- Servidores MCP da Cloudflare: https://developers.cloudflare.com/agents/model-context-protocol/mcp-servers-for-cloudflare/
- Preços do Neon: https://neon.com/pricing
- Regiões do Neon: https://neon.com/docs/introduction/regions
- Preços do Firebase: https://firebase.google.com/pricing
- Enunciado da ANPD sobre dados de crianças e adolescentes: https://www.mayerbrown.com/pt/insights/publications/2023/05/brazilian-anpd-publishes-statement-on-youth-data-processing
- ECA Digital em vigor (Agência Senado): https://www12.senado.leg.br/noticias/materias/2026/03/17/eca-digital-para-protecao-on-line-de-criancas-e-adolescentes-entra-em-vigor

Consultadas apenas pelos resumos de busca (não abertas por inteiro): orientação da Cloudflare sobre isolamento de dados entre clientes (https://developers.cloudflare.com/use-cases/saas/data-isolation) e guias da comunidade sobre Better Auth em Workers (https://flaviocopes.com/better-auth-astro-cloudflare/).
