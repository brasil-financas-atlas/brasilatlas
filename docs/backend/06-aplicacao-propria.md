# Aplicação própria: arquitetura e tecnologias do sistema do Brasil Atlas

Pesquisa feita em 4 de dezembro de 2026. Este documento **substitui o 01-plataforma.md**, que partia do Supabase. Ele segue as regras legais do 03-contas-e-lei.md e o fluxo de correção do 02-correcao-com-ia.md. Versões de programas conferidas nos registros oficiais de pacotes na data da pesquisa.

Siglas que não deu para evitar, explicadas também na primeira vez em que aparecem:

| Sigla | Por extenso | O que é, em uma frase |
| :--- | :--- | :--- |
| API | Application Programming Interface (interface de programação) | O conjunto de endereços que o aplicativo do aluno e do professor chama no nosso servidor para ler e gravar dados |
| SQL | Structured Query Language (linguagem estruturada de consulta) | A linguagem usada para conversar com o banco de dados Postgres |
| JSON | JavaScript Object Notation | O formato de texto em que o servidor e o aplicativo trocam dados |
| OpenAPI | (nome próprio) | Um arquivo-padrão que descreve todos os endereços da API, os dados que cada um aceita e devolve |
| HTTPS | HyperText Transfer Protocol Secure | A conexão criptografada entre navegador e servidor |
| OWASP | Open Worldwide Application Security Project | Fundação sem fins lucrativos que publica listas de verificação de segurança |
| ASVS | Application Security Verification Standard (padrão de verificação de segurança de aplicações) | A lista de requisitos de segurança da OWASP, versão 5.0 de maio de 2025 |
| PWA | Progressive Web App (aplicativo web progressivo) | Um site que se instala no tablet como aplicativo e funciona parcialmente sem internet |
| CI | Continuous Integration (integração contínua) | Robô que, a cada mudança no código, roda todos os testes e verificações automaticamente |
| LGPD | Lei Geral de Proteção de Dados Pessoais | Ver 03-contas-e-lei.md |
| CNE | Conselho Nacional de Educação | Ver 03-contas-e-lei.md |

## 1. Resumo e recomendação

1. **Uma linguagem principal, TypeScript, no servidor e no aplicativo**, com Python só onde é obrigatório (o corretor com SymPy e o modelo de dicas). Isso reduz o que os estudantes da equipe precisam aprender e permite que um erro de tipo entre servidor e tela seja pego antes de ir para produção.
2. **Servidor principal em Hono sobre Node.js 26** (a versão de suporte longo atual), com as regras de dados escritas em Zod. Do mesmo código saem a validação de cada pedido e o arquivo OpenAPI que descreve a API.
3. **Postgres puro, controlado por nós, como centro de tudo:** dados, isolamento por escola (segurança por linha do próprio banco), filas de trabalho (pgmq e pg-boss) e avisos em tempo real (o recurso LISTEN/NOTIFY do Postgres). Não há Redis nem outro serviço de fila para manter.
4. **Acesso ao banco com Kysely** (construtor de consultas tipadas) e **migrações em SQL puro com dbmate**: as regras de segurança ficam escritas em SQL legível, revisado em cada mudança.
5. **Login com a biblioteca Better Auth dentro do nosso servidor**, com as tabelas no nosso Postgres: Google, Microsoft, link mágico por e-mail e um módulo nosso de "código da turma mais código pessoal". Escolas, turmas e papéis ficam em tabelas nossas, não da biblioteca. Exige atualização rápida: houve 12 alertas de segurança só em novembro de 2026.
6. **Aplicativo web em React com Vite**, instalável no tablet (PWA), escrita com caneta por Pointer Events e perfect-freehand, rascunho salvo no próprio tablet quando a internet cai.
7. **Isolamento entre escolas provado por testes automáticos** com Postgres de verdade em contêiner, em toda mudança de código. É o teste mais importante do sistema.
8. Esforço estimado até o painel do professor: **28 a 41 semanas de trabalho de uma pessoa em tempo integral**, ou de 6 a 9 meses com 2 ou 3 estudantes em meio período.

## 2. Pilha recomendada

Uma escolha por camada, com o motivo em uma linha e a segunda colocada.

| Camada | Escolha | Por quê, em uma linha | Segunda colocada |
| :--- | :--- | :--- | :--- |
| Linguagem do servidor principal | TypeScript | A mesma do aplicativo web e da biblioteca de login; tipos compartilhados de ponta a ponta | Python com FastAPI (uma linguagem só com o corretor, mas não há biblioteca de login equivalente e o aplicativo web continua em TypeScript) |
| Ambiente de execução | Node.js 26 (suporte longo "Lithium") | O mais maduro e previsível; o Hono também roda no Bun, então trocar depois é barato | Bun |
| Estrutura do servidor | Hono 4 com `@hono/zod-openapi` | Leve, sem mágica, usa as interfaces padrão da web; rotas escritas em Zod geram validação e OpenAPI juntos | Fastify 5 (maduro e rápido, mas a validação nativa é em JSON Schema, mais verbosa) |
| Validação | Zod 4 | Uma regra escrita uma vez vale para o servidor, o aplicativo e, convertida, para o Python | Valibot |
| Contrato da API | Arquivo OpenAPI gerado e guardado no repositório; cliente tipado com `openapi-typescript` e `openapi-fetch` | Qualquer quebra de contrato aparece na revisão; serve para qualquer cliente futuro (Python, aplicativo de celular) | Cliente "RPC" do próprio Hono (mais simples, mas só TypeScript). tRPC descartado: não gera contrato público |
| Banco de dados | PostgreSQL 18 | Versão estável com um ano de correções; a 19 saiu em 19 de novembro de 2026 e pode esperar | PostgreSQL 19 depois do primeiro ciclo de correções |
| Acesso ao banco | Kysely 0.29 com tipos gerados do banco por `kysely-codegen` | Consultas próximas do SQL, sem esconder o que acontece; a própria Better Auth usa Kysely por dentro | Drizzle (bom, mas a versão 1.0 ainda está em "candidata a lançamento" em dezembro de 2026). Prisma descartado: mais pesado e desajeitado com segurança por linha |
| Migrações | dbmate, em arquivos SQL puros com subida e descida | Independe de linguagem; regras de segurança, gatilhos e funções ficam legíveis; gera um `schema.sql` para revisão | Migrações do próprio Kysely em TypeScript |
| Login e sessões | Better Auth 1.7 (licença MIT) dentro do servidor principal | Google, Microsoft, link mágico, chaves de acesso sem senha e limite de tentativas prontos; dados no nosso banco | Zitadel hospedado por nós (servidor de identidade completo, licença AGPL-3.0, mais operação) |
| Fila entre linguagens (correção) | pgmq (fila em SQL puro dentro do Postgres) | Funciona por funções SQL, então TypeScript e Python usam a mesma fila; cliente oficial em Python | Tabela própria com `FOR UPDATE SKIP LOCKED` |
| Tarefas internas do servidor (e-mails, exportações, limpeza por prazo de guarda) | pg-boss 12 | Tentativas com espera crescente, fila de falhas definitivas e agendamento tipo calendário, tudo no Postgres | Graphile Worker |
| Tempo real para a tela | Server-Sent Events (envio de eventos pelo servidor) alimentado por LISTEN/NOTIFY do Postgres | Só o servidor precisa falar com a tela; é HTTPS comum, reconecta sozinho, sem servidor extra | WebSockets (bidirecional, desnecessário aqui) |
| Trabalhador de correção | Python 3.13, psycopg 3, Pydantic 2, SymPy 1.14, gerenciado com `uv` | Python é obrigatório para o SymPy; 3.13 é a última versão que o SymPy declara suportar oficialmente | Python 3.14 depois de testar |
| Trabalhador de dicas (placa de vídeo) | Python, buscando tarefas no servidor principal por HTTPS | Nenhuma porta aberta e nenhum acesso direto ao banco a partir de uma máquina fora da nossa rede | Túnel da Cloudflare (descrito no documento 02) |
| Aplicativo web | React 19 com Vite, TanStack Router e TanStack Query, sem renderização no servidor | Página estática servida pela Cloudflare Pages, como o site; maior oferta de material e de pessoas que sabem React | React Router no modo de página única. SvelteKit é bom, mas tem menos gente no mercado |
| Escrita com caneta | Pointer Events do navegador e perfect-freehand (MIT) | Traço suave com pressão real da caneta, sem dependência de estrutura | Canvas puro sem biblioteca |
| Funcionar sem internet | `vite-plugin-pwa` (Workbox) e rascunhos no IndexedDB (banco do próprio navegador) | O iPad não tem sincronização em segundo plano; o envio pendente sai quando a internet volta ou o aplicativo abre | Sem modo offline (descartado: internet de escola cai) |
| Armazenamento de fotos | Serviço compatível com S3 (o padrão de armazenamento de arquivos da Amazon), com endereços assinados que expiram | Padrão aberto: troca de fornecedor sem reescrever código | (Fornecedor de produção a decidir; ver pendências) |
| Armazenamento no computador do desenvolvedor | SeaweedFS (licença Apache) em contêiner | O MinIO, antes padrão, parou de publicar imagens em 2025 e está em modo de manutenção | Garage (licença AGPL) |
| E-mail no computador do desenvolvedor | Mailpit em contêiner | Captura os links mágicos sem enviar e-mail de verdade | Nenhum |
| Registros de funcionamento | pino (TypeScript) e structlog (Python), em JSON, com campos pessoais apagados | Rápidos, estruturados, com redação automática de campos | OpenTelemetry completo, depois |
| Rastreamento de erros | GlitchTip hospedado por nós (aceita os pacotes oficiais do Sentry) | Erros com dados de menores ficam na nossa infraestrutura | Sentry na nuvem, com limpeza de dados pessoais ligada |
| Testes | Vitest e pytest (unidade); Testcontainers com Postgres real (integração e isolamento); Playwright (ponta a ponta no navegador) | Testar contra o banco de verdade é o único jeito de provar a segurança por linha | pgTAP para testes escritos dentro do banco |
| Repositório e automação | Um repositório único (pnpm para TypeScript, uv para Python), GitHub Actions, Renovate para atualizações | Uma mudança que mexe na API, no aplicativo e no corretor entra numa revisão só | Turborepo por cima do pnpm, quando a construção ficar lenta |
| Ambiente local | Docker Compose | Um comando sobe banco, armazenamento, e-mail, servidor e corretor | Nenhum |

Por que não as outras opções de servidor:

- **NestJS:** organiza projetos grandes com decoradores e injeção de dependências, mas é muita cerimônia para uma equipe pequena e a validação nativa não é Zod.
- **Go:** rápido e simples de operar, mas seria a terceira linguagem da equipe, e não tem uma biblioteca de login com escolas, Google, Microsoft e link mágico prontos como a Better Auth.
- **Django:** maduro e completo, mas obrigaria a escrever o aplicativo web e o servidor em linguagens diferentes, com tipos duplicados à mão.
- **Desempenho:** não é um critério decisivo. Com 50 escolas de 300 alunos, o gargalo é a leitura da letra e o modelo de dicas, não o servidor principal.

Por que não um servidor de identidade separado (Keycloak, Zitadel, Ory, Authentik):

| Opção | O que é | Por que não agora |
| :--- | :--- | :--- |
| Keycloak | Servidor de identidade em Java, licença Apache | Pesado de configurar e de ajustar; mais um serviço grande para manter |
| Zitadel | Servidor de identidade em Go, com organizações (escolas) prontas, licença AGPL-3.0 | É a segunda colocada. Serve se uma rede de ensino exigir login corporativo em escala. Mais um serviço para operar e atualizar |
| Ory Kratos | Serviço de identidade em Go, licença Apache | Segundo comparativos de 2026, organizações e múltiplos clientes só vêm na licença paga |
| Authentik | Portal de login para funcionários de empresas | Feito para login interno de equipe, não para alunos |
| Lucia | Biblioteca de sessões | Foi descontinuada em março de 2025; o site virou material de estudo, útil para entender sessões |

## 3. Desenho dos componentes

```
                    NAVEGADOR / TABLET (aluno, professor, administrador, responsável)
   +------------------------------------------------------------------------------+
   | Aplicativo web (React, instalável)                                           |
   |  - área de escrita com caneta (uma faixa por linha), rascunho no IndexedDB   |
   |  - cliente tipado da API (gerado do OpenAPI)                                 |
   |  - recebe avisos em tempo real (Server-Sent Events)                          |
   +-----------+-------------------------------------+----------------------------+
               | HTTPS, cookie de sessão             | envio direto da foto/traços
               v                                     v com endereço assinado (expira em minutos)
   +-------------------------+          +----------------------------------+
   | Cloudflare (já usado)   |          | Armazenamento compatível com S3  |
   | - site e aplicativo     |          | pastas escola/turma/entrega      |
   |   (Pages, estáticos)    |          | (privado, sem link público)      |
   | - proteção e limites    |          +----------------^-----------------+
   +-----------+-------------+                           | lê a imagem com endereço assinado
               |                                         |
   ============|== REDE PRIVADA DO NOSSO SERVIDOR (São Paulo, a definir) ===========
               v                                         |
   +--------------------------------------------+        |
   | Servidor principal (TypeScript, Hono)      |        |
   |  - rotas da API, validação Zod, OpenAPI    |        |
   |  - login: Better Auth + código de aluno    |        |
   |  - autorização: papel + escola por pedido  |        |
   |  - abre transação, grava escola e pessoa   |        |
   |    na sessão do banco (segurança por linha)|        |
   |  - tarefas internas (pg-boss): e-mail,     |        |
   |    exportação, apagar por prazo de guarda  |        |
   |  - tempo real: escuta o banco e repassa    |        |
   |  - rota interna para o trabalhador de dicas|<----+  |
   +--------------------+-----------------------+     |  |
                        | papel "atlas_api"           |  |
                        v (sem poder de ignorar regras)|  |
   +--------------------------------------------+     |  |
   | PostgreSQL 18                              |     |  |
   |  - tabelas com segurança por linha forçada |     |  |
   |  - auditoria só de inserção                |     |  |
   |  - filas: pgmq (ler, verificar, dica)      |     |  |
   |           pg-boss (tarefas internas)       |     |  |
   |  - avisos: NOTIFY "entrega_mudou" (só id)  |     |  |
   +--------------------+-----------------------+     |  |
                        ^ papel "atlas_corretor"      |  |
                        | (só funções específicas)    |  |
   +--------------------+-----------------------+     |  |
   | Trabalhador de correção (Python)           |-----+--+
   |  - lê a fila, baixa a imagem, chama o      |  chama serviço de leitura (Mathpix)
   |    leitor de letra, roda o SymPy em        |  com dados sem nome do aluno
   |    processo isolado com tempo limite       |
   |  - grava resultado por função do banco     |
   +--------------------------------------------+
   =================================================================================
                                                       |
                       HTTPS de saída, com chave própria do trabalhador
                                                       |
   +---------------------------------------------------+-------------------------+
   | Trabalhador de dicas (Python, computador do fundador ou servidor alugado)     |
   |  - pergunta ao servidor principal "tem dica para gerar?" (espera longa)       |
   |  - recebe só enunciado, linhas, linha do erro e tipo de erro: sem nome,       |
   |    sem escola, sem foto                                                       |
   |  - devolve a dica; o filtro "não revela a resposta" roda no nosso lado        |
   +-------------------------------------------------------------------------------+
```

Fluxo de uma correção, em ordem:

1. O aluno escreve (ou fotografa). O aplicativo pede ao servidor um endereço assinado e envia o arquivo direto ao armazenamento. O servidor confere o limite de envios da escola **antes** de liberar.
2. O aplicativo confirma o envio. O servidor cria a `entrega` (estado `aguardando_leitura`) e põe uma mensagem na fila `ler`, **na mesma transação**: ou as duas coisas acontecem, ou nenhuma.
3. O trabalhador de correção lê a fila, transcreve as linhas, grava e muda o estado para `aguardando_confirmacao`. Ao gravar, o banco emite um aviso `entrega_mudou` contendo **só o identificador**.
4. O servidor principal, que está escutando, procura quem está conectado àquela entrega, relê a entrega **com as permissões daquela pessoa** e envia a atualização pela conexão de eventos. Os avisos do Postgres são visíveis a qualquer sessão conectada ao banco; por isso nunca carregam conteúdo.
5. O aluno confirma a transcrição. Vai para a fila `verificar`. O SymPy marca a linha do erro.
6. Se a etapa escolar e a atividade permitirem dica gerada por inteligência artificial (regra do CNE: no 6º ao 9º ano só em atividade aberta pelo professor), vai para a fila `dica`. Se não, usa uma dica pronta do banco de erros comuns.
7. O trabalhador de dicas pega a tarefa pelo servidor principal, devolve a frase, e o servidor aplica o filtro antes de gravar.
8. Estado `aguardando_professor`. A nota só existe quando o professor registra a avaliação.

Regras de fila (iguais ao documento 02, agora com pgmq): chave única por envio para não processar duas vezes; tempo de invisibilidade da mensagem maior que a soma dos tempos limite; até 3 tentativas usando o contador de leituras da própria mensagem; depois disso, estado `falhou` e aviso ao professor.

Conexões de eventos passam pela Cloudflare, que encerra conexões sem tráfego após 125 segundos. O servidor manda um comentário vazio a cada 30 segundos para manter a conexão viva. Se a conexão cair, o aplicativo pergunta o estado a cada 5 segundos até reconectar.

## 4. Modelo de dados inicial

Alinhado à seção 5 do 03-contas-e-lei.md. Nomes em português, sem acento. Toda tabela com dados de escola leva `escola_id`. Identificadores são do tipo UUID (identificador universal aleatório), para não revelar quantos registros existem nem permitir adivinhar o vizinho.

### 4.1 Contas de login (esquema `auth`, criado pela Better Auth, com nomes renomeados)

| Tabela | Conteúdo | Observação |
| :--- | :--- | :--- |
| `usuario` | id, e-mail (vazio para aluno com código), e-mail verificado, criado em | Só identidade. Nenhum dado escolar aqui |
| `sessao` | id, usuario_id, validade, endereço de origem, aparelho | Revogável na hora pelo administrador |
| `conta` | usuario_id, provedor (google, microsoft), id no provedor | Na Microsoft, guardar o identificador fixo `oid`, porque o e-mail nem sempre vem |
| `verificacao` | links mágicos e códigos de uso único, com validade curta | |
| `chave_acesso` | chaves de acesso sem senha ("passkeys") | Fase posterior, para administradores |

O esquema `auth` não tem segurança por linha (não há escola nele), mas só o papel do servidor principal tem acesso a ele.

### 4.2 Núcleo escolar (esquema `app`)

| Tabela | Campos principais | Observação |
| :--- | :--- | :--- |
| `escolas` | id, nome, tipo (pública, privada), rede, configurações, prazo de guarda, situação do contrato | Criada pela equipe Brasil Atlas depois do contrato |
| `pessoas` | id, usuario_id (pode ser vazio), nome de exibição | Uma pessoa pode estar em mais de uma escola |
| `membros_escola` | escola_id, pessoa_id, papel (administrador, coordenador, professor, aluno, responsável), situação | Papel por escola |
| `convites` | id, escola_id, e-mail, papel, resumo criptográfico do código do convite, validade, aceito em | Aceitar só com e-mail verificado (falha real da Better Auth em 2026 com convites; nós fazemos a nossa) |
| `turmas` | id, escola_id, nome, série, etapa (anos iniciais, anos finais, ensino médio), ano letivo, código da turma | A etapa liga ou desliga a inteligência artificial |
| `membros_turma` | turma_id, escola_id, pessoa_id, papel (professor, aluno), situação (pendente, ativo) | Entrada pelo código da turma fica pendente até o professor aprovar |
| `codigos_aluno` | pessoa_id, escola_id, seletor (parte pública), resumo Argon2id da parte secreta, criado em, revogado em | Padrão "seletor e verificador": o código `K4P9-27QX` tem uma parte para achar o registro e outra que só existe como resumo. Nunca guardado em texto puro |
| `responsaveis` | id, escola_id, pessoa_id (se tiver acesso), contato criptografado | |
| `aluno_responsavel` | aluno_id, responsavel_id, escola_id | |
| `consentimentos` | id, escola_id, aluno_id, responsavel_id, finalidade, versão do texto, resultado, canal, data, revogado em | Só inserção; revogar é uma nova linha |

### 4.3 Atividades e correção

| Tabela | Campos principais | Observação |
| :--- | :--- | :--- |
| `atividades` | id, escola_id, turma_id, autor, título, modo (treino, atividade conduzida), dicas por inteligência artificial permitidas, aberta em, fechada em, prazo | "Lista" no documento 03. Para o 6º ao 9º ano, dica gerada só entre "aberta em" e "fechada em" |
| `questoes` | id, atividade_id, escola_id, enunciado, resposta final, valores intermediários esperados | Gabarito usado pelo SymPy |
| `erros_comuns` | id, questao_id ou matéria, descrição, padrão do valor errado, dica pronta | Banco de dicas revisado por professores; também é a reserva quando a dica gerada é recusada |
| `arquivos` | id, escola_id, caminho no armazenamento, tipo, tamanho, resumo do conteúdo, enviado em, apagar em | Toda foto ou conjunto de traços. "Apagar em" controla o prazo de guarda |
| `entregas` | id, escola_id, questao_id, aluno_id, arquivo_id, chave única do envio, estado, enviada em | Estados: aguardando leitura, aguardando confirmação, verificando, aguardando dica, aguardando professor, validada, falhou |
| `linhas_entrega` | id, entrega_id, escola_id, ordem, texto lido, texto confirmado pelo aluno, posição | |
| `erros` | id, linha_id, escola_id, resultado (certa, errada, coerente com erro anterior, não verificável, ilegível), tipo, origem (verificador, modelo, professor), aceito pelo professor | Sugestão nunca vale sem o professor |
| `dicas` | id, escola_id, entrega_id, texto, origem (banco revisado, gerada), recusada pelo filtro, mostrada em | Tudo que o aluno viu fica registrado |
| `execucoes_corretor` | id, entrega_id, escola_id, etapa, versão do componente, duração, custo, erro | Explica ao professor por que saiu tal resultado; mede custo por escola |
| `avaliacoes_professor` | id, entrega_id, escola_id, professor_id, nota, comentário, leu a resolução inteira, validado em, versão da sugestão | Prova da validação humana exigida pelo CNE. Uma por vez, sem gravação em lote |
| `contestacoes` | id, avaliacao_id, escola_id, aluno_id, motivo, resposta, situação | |

### 4.4 Governança

| Tabela | Campos principais | Observação |
| :--- | :--- | :--- |
| `auditoria` | id, escola_id, pessoa_id, papel, ação, tabela, registro, quando, origem, identificador do pedido | Só inserção. Dividida por mês para apagar meses vencidos sem tocar no resto |
| `pedidos_titular` | id, escola_id, titular, tipo (acesso, correção, exclusão, exportação), recebido em, concluído em | |
| `limites_escola` | escola_id, cota mensal de correções, cota em dólares, limite por aluno por hora | Conferido antes de pôr na fila |
| `uso_mensal` | escola_id, mês, correções, custo | |

Esquemas auxiliares: `pgmq` (filas `ler`, `verificar`, `dica`) e `pgboss` (tarefas internas), criados pelas próprias ferramentas.

### 4.5 Como a segurança por linha funciona com um servidor nosso

Papéis no banco:

| Papel | Quem usa | O que pode |
| :--- | :--- | :--- |
| `atlas_dono` | Só as migrações, no momento da implantação | Dono das tabelas. Nunca usado pelo servidor em funcionamento |
| `atlas_api` | Servidor principal | Ler e gravar nas tabelas, **sempre** sujeito às regras por linha. Sem o atributo que ignora regras |
| `atlas_corretor` | Trabalhador Python | Só a fila e umas poucas funções do banco ("registrar leitura", "registrar verificação"). Nenhum acesso direto a tabelas |

Cada pedido que chega ao servidor:

1. A Better Auth confirma quem é a pessoa pelo cookie de sessão.
2. O servidor descobre a escola do pedido e confere que a pessoa é membro dela, com o papel exigido pela rota.
3. Abre uma transação e grava duas variáveis que só valem dentro dela:

```ts
// Todas as consultas de um pedido passam por aqui. Valores enviados como parâmetros, nunca colados no texto.
export function comEscopo<T>(escopo: { pessoaId: string; escolaId: string },
                             trabalho: (tx: Transaction<DB>) => Promise<T>) {
  return db.transaction().execute(async (tx) => {
    await sql`select set_config('app.pessoa_id', ${escopo.pessoaId}, true),
                     set_config('app.escola_id', ${escopo.escolaId}, true)`.execute(tx);
    return trabalho(tx);
  });
}
```

4. No banco, cada tabela tem regras que leem essas variáveis:

```sql
create function app.escola_atual() returns uuid language sql stable
  as $$ select nullif(current_setting('app.escola_id', true), '')::uuid $$;

alter table app.turmas enable row level security;
alter table app.turmas force row level security;   -- vale até para o dono da tabela

create policy turmas_da_escola on app.turmas to atlas_api
  using      (escola_id = (select app.escola_atual()))
  with check (escola_id = (select app.escola_atual()));
```

Por cima dessa regra básica vêm regras por papel: professor só vê as turmas em que está em `membros_turma`; aluno só vê as próprias entregas; responsável só vê o filho ou filha, sem gravar nada.

Por que isso é seguro mesmo se alguém esquecer algo no código:

- Se a variável não for gravada (pedido fora da transação, rota nova mal escrita), `escola_atual()` devolve vazio e **nenhuma linha aparece**: o erro é "não mostrou nada", nunca "mostrou a escola errada".
- Com regras ligadas e nenhuma regra escrita para uma tabela, o Postgres nega tudo por padrão.
- O dono da tabela normalmente ignora as regras; por isso o `force row level security` e o fato de o servidor não usar o papel dono.
- A variável vale só até o fim da transação, então um agrupador de conexões no modo "por transação" não vaza a escola de um pedido para o seguinte.
- `(select app.escola_atual())` entre parênteses faz o Postgres calcular o valor uma vez por consulta, não uma vez por linha. Índice em `escola_id` em todas as tabelas.

Testes de isolamento, rodados a cada mudança, contra um Postgres real em contêiner:

1. **Teste do catálogo:** uma consulta às tabelas internas do Postgres lista toda tabela do esquema `app` sem regra por linha ligada **e** forçada. O teste falha se a lista não estiver vazia. Assim, uma tabela nova sem proteção não passa.
2. **Teste das duas escolas:** cria escolas A e B com dados em todas as tabelas; para cada tabela, com o escopo da escola A, tenta ler, alterar e apagar linhas da B e tenta inserir uma linha com `escola_id` da B. Tudo precisa falhar ou voltar vazio. A lista de tabelas vem do catálogo, não de uma lista escrita à mão.
3. **Testes por papel:** professor da turma 1 não vê a turma 2 da mesma escola; aluno não vê a entrega do colega; responsável não grava.
4. **Teste de rota:** para cada rota que recebe um identificador, chamar com o identificador de outra escola e esperar "não encontrado" (é o erro mais comum de vazamento em sistemas web, chamado em inglês de IDOR).

## 5. Segurança

Meta: **nível 2 do ASVS 5.0 da OWASP**, o nível indicado para sistemas com dados pessoais sensíveis. O ASVS tem 17 capítulos; estes são os itens que mais pesam aqui:

| Capítulo do ASVS 5.0 | O que fazemos |
| :--- | :--- |
| V1 Codificação e limpeza de entradas | Consultas sempre com parâmetros (Kysely faz por padrão); texto do aluno nunca vai para `eval` do Python; SymPy só com o leitor de LaTeX "Lark", em processo isolado com tempo limite (documento 02) |
| V2 Validação e regras de negócio | Zod em toda entrada; restrições no banco como última barreira (nota entre 0 e 10, estado só muda na ordem certa); limite de envios conferido no servidor |
| V3 Segurança do aplicativo web | Política de conteúdo do navegador restritiva (bloqueia scripts de fora); cookies `HttpOnly`, `Secure`, `SameSite=Lax`; nenhuma chave secreta no aplicativo |
| V4 API | Só HTTPS; origens permitidas listadas (aplicativo em `app.` e API em `api.` do mesmo domínio); respostas de erro sem detalhes internos |
| V5 Arquivos | Envio direto ao armazenamento com endereço assinado que expira em minutos, tamanho máximo e tipo conferidos; depois o trabalhador **reprocessa a imagem e apaga os metadados**, porque a foto do celular pode trazer a localização do aluno |
| V6 Autenticação | Sem senha (Google, Microsoft, link mágico, código); código do aluno com cerca de 40 bits de aleatoriedade, resumo Argon2id, bloqueio por tentativas por turma e por endereço; confirmação em duas etapas para administradores numa fase seguinte |
| V7 Sessões | Sessão guardada no banco e revogável; tablets compartilhados: sessão de aluno termina no fim do dia letivo, botão "sair" visível, rascunhos e cache apagados ao sair |
| V8 Autorização | Duas camadas: conferência de papel na rota e segurança por linha no banco; testes da seção 4.5 |
| V9 e V10 Fichas e OAuth (protocolo do "Entrar com Google") | Somos só clientes do Google e da Microsoft; a Better Auth cuida dos códigos de verificação; não usamos fichas autocontidas como sessão |
| V11 Criptografia | Argon2id para códigos; contatos de responsáveis criptografados no banco; chaves fora do código |
| V12 Comunicação | HTTPS em tudo, inclusive entre trabalhador de dicas e servidor; banco sem acesso pela internet |
| V13 Configuração | Segredos em variáveis do ambiente de produção, nunca no repositório; um papel de banco por componente |
| V14 Proteção de dados | Só os dados da seção 5 do documento 03; nada de nome ou escola enviado aos serviços de leitura e de dicas; apagamento automático por prazo de guarda (tarefa diária do pg-boss) |
| V15 Código e arquitetura | Atualizações de dependências pelo Renovate; alertas de segurança do GitHub ligados; **regra interna: correção de segurança da Better Auth aplicada em até 72 horas** |
| V16 Registros e erros | Auditoria só de inserção no banco; registros de funcionamento sem dados pessoais (abaixo) |
| V17 WebRTC (chamadas de vídeo) | Não se aplica |

Limite de pedidos:

- Rotas de login: limite da própria Better Auth, guardado no banco (não na memória), para funcionar com mais de uma cópia do servidor.
- Código de aluno: no máximo 10 tentativas por turma a cada 15 minutos, e bloqueio do código após erros seguidos, com aviso ao professor.
- Envios: limite por aluno por hora e cota por escola (tabela `limites_escola`).
- Cloudflare na frente como primeira barreira contra excesso de pedidos.

Registros sem dados pessoais:

- Registrar identificadores (`pessoa_id`, `escola_id`, identificador do pedido), nunca nome, e-mail, texto da resolução ou foto.
- Lista de campos apagados automaticamente pelo pino e pelo structlog: cabeçalhos de cookie e autorização, e-mail, nome, texto, código.
- O mesmo identificador de pedido passa do servidor para a fila e para o trabalhador, para seguir uma correção de ponta a ponta.
- O rastreador de erros recebe o erro com os mesmos campos apagados, e fica hospedado por nós.

Antes da primeira escola: teste de invasão feito por empresa ou pessoa de fora (1 a 2 semanas, contratado), focado em login, isolamento entre escolas e envio de arquivos.

## 6. Repositório, ambiente local e automação

Repositório novo e privado, separado do site de divulgação:

```
brasilatlas-app/
  apps/
    api/                 servidor principal (TypeScript, Hono, Better Auth, pg-boss)
    web/                 aplicativo do aluno, professor e administrador (React, Vite)
  trabalhadores/
    correcao/            leitura da letra e SymPy (Python, uv)
    dicas/               cliente que busca tarefas de dica e chama o modelo (Python)
  pacotes/
    contratos/           regras Zod: geram o OpenAPI, o cliente tipado e, via JSON Schema,
                         os modelos Pydantic do Python (mensagens das filas)
    banco/               tipos gerados pelo kysely-codegen e a função comEscopo
  banco/
    migracoes/           arquivos SQL do dbmate (tabelas, regras por linha, funções)
    schema.sql           retrato do banco, gerado e revisado a cada mudança
    sementes/            escolas, turmas e alunos fictícios para desenvolvimento
  infra/
    compose.yaml         Postgres 18 com pgmq, SeaweedFS, Mailpit, GlitchTip opcional
    docker/              receitas de contêiner da API e dos trabalhadores
  docs/                  decisões de arquitetura (um arquivo curto por decisão)
  .github/workflows/     automação
```

Contrato entre linguagens: as mensagens das filas são definidas uma vez em Zod, convertidas para JSON Schema (o Zod 4 faz isso sozinho) e daí para modelos Pydantic com `datamodel-code-generator`. Se alguém mudar uma mensagem de um lado sem o outro, a automação falha.

Ambiente local: `docker compose up` sobe banco, armazenamento e e-mail falso; `pnpm dev` sobe API e aplicativo; `uv run` sobe o corretor. As sementes criam duas escolas fictícias para que o isolamento seja visível desde o primeiro dia. Nunca usar dados reais de alunos no ambiente local.

Automação a cada mudança (GitHub Actions):

1. Verificação de tipos e de estilo: `tsc`, ESLint, Ruff e Pyright.
2. Migrações aplicadas num Postgres vazio; conferência de que o `schema.sql` guardado bate com o banco; teste do catálogo de segurança por linha.
3. Testes de unidade (Vitest e pytest) e de integração com Postgres real (Testcontainers), incluindo os testes de isolamento.
4. Conferência de que o arquivo OpenAPI e os modelos Python gerados estão atualizados.
5. Ponta a ponta com Playwright: aluno entra com código, escreve, envia, professor valida. O trabalhador de dicas é substituído por um falso que devolve uma frase fixa.
6. Auditoria de dependências (`pnpm audit`, `pip-audit`) e construção dos contêineres.

A escrita com caneta precisa também de teste manual em iPad e em tablet Android a cada versão: os navegadores dos tablets variam, e o Playwright não imita bem pressão de caneta.

## 7. Aplicativo web: decisões específicas

- **Página única estática** servida pela Cloudflare Pages, como o site. Não há renderização no servidor: o conteúdo é todo privado, não precisa aparecer no Google.
- **Escrita com caneta:** área de escrita com `touch-action: none`; eventos de ponteiro com `getCoalescedEvents()` quando o navegador oferece, para traço suave em movimentos rápidos, e sem ele quando não oferece (não é suportado em todos os navegadores); `perfect-freehand` com `simulatePressure: false` quando o ponteiro é caneta (pressão real) e `true` quando é dedo; quando aparece uma caneta, toques de dedo na área de escrita são ignorados (a palma da mão apoiada não risca). Guardar os traços como pontos (x, y, pressão, tempo) por faixa de linha, como pede o documento 02.
- **Sem internet:** o rascunho é salvo no IndexedDB a cada traço; o envio fica numa fila local e sai quando o navegador avisa que voltou a conexão ou quando o aplicativo abre. O iPad não tem sincronização em segundo plano, então não dá para prometer envio com o aplicativo fechado. A correção precisa de internet.
- **Tablet compartilhado:** ao sair, apagar rascunhos, cache e dados guardados. Nada de "lembrar de mim" para alunos.
- **Acessibilidade e etapa escolar:** textos simples, botões grandes, contraste alto; rótulo fixo "sugestão automática, a nota é do professor" em toda saída da inteligência artificial.

## 8. Plano em fases

Unidade: "pessoa-semana" é uma pessoa trabalhando uma semana em tempo integral. Para 2 a 3 estudantes em meio período (cerca de 1,5 pessoa em tempo integral), divida por 1,5 para ter semanas de calendário. As estimativas são nossas, não medidas.

| Fase | O que entrega | Pronto quando | Esforço |
| :--- | :--- | :--- | :--- |
| **0. Fundações** | Repositório, Docker Compose, automação, Postgres com papéis, primeira migração (escolas, pessoas, membros), função `comEscopo`, teste do catálogo e das duas escolas, registros sem dados pessoais, rastreador de erros, OpenAPI gerado, aplicativo vazio com rotas e cliente tipado, ambiente de testes publicado | Uma rota de exemplo protegida passa nos testes de isolamento; um estudante novo sobe tudo em menos de 30 minutos seguindo o guia | 4 a 6 pessoa-semanas |
| **1. Contas e turmas** | Better Auth com Google, Microsoft e link mágico; código de turma e código pessoal; convites de professores; turmas e aprovação de alunos pendentes; importação da planilha da secretaria com folha de códigos para imprimir; papéis; auditoria; exportar e apagar um aluno; aviso aos responsáveis (consentimento digital e acesso do responsável podem ficar para depois) | Uma escola de teste é configurada do zero sem ajuda da equipe; teste ponta a ponta de cada forma de login | 8 a 12 pessoa-semanas |
| **2. Correções** | Atividades e questões com gabarito e erros comuns; envio por foto e por caneta com endereço assinado; filas pgmq; trabalhador de correção (leitura e SymPy); confirmação da transcrição; trabalhador de dicas buscando pelo servidor, com reserva hospedada e filtro; regras por etapa escolar; tempo real; limites e custos por escola; prazo de guarda automático | 200 resoluções do conjunto de teste do documento 02 passam pelo fluxo inteiro; nenhuma dica gerada para turmas de anos iniciais; teste de falha do trabalhador de dicas cai na reserva | 10 a 14 pessoa-semanas (a avaliação de leitores e modelos do documento 02 corre em paralelo) |
| **3. Painel do professor** | Fila de entregas para validar, uma por vez, com a foto inteira e as linhas; aceitar ou recusar cada erro; nota e comentário com "li a resolução inteira"; contestação do aluno; visão da turma por questão e por tipo de erro; exportação de notas | Um professor voluntário valida uma turma inteira sem ajuda; não existe nenhuma forma de validar em lote | 6 a 9 pessoa-semanas |
| Antes da primeira escola real | Teste de invasão externo, revisão jurídica (documento 03), plano de resposta a incidentes, cópias de segurança testadas com restauração | | 2 a 3 pessoa-semanas mais o contratado |

Total até o fim da fase 3: **28 a 41 pessoa-semanas**, ou cerca de **6 a 9 meses** com a equipe de estudantes descrita. Para chegar mais cedo a um piloto, a fase 3 pode começar numa versão mínima (validar e dar nota) logo depois da fase 2.

## 9. Riscos

| Risco | Gravidade | Como reduzir |
| :--- | :--- | :--- |
| **Ritmo de alertas de segurança da Better Auth** (uma versão com 12 alertas em 3 de novembro de 2026, um deles no módulo de organizações) | Alta | Usar só o núcleo e os módulos necessários; escolas e convites em tabelas nossas; Renovate e alertas do GitHub ligados; regra de 72 horas para aplicar correções; pessoa nomeada responsável. Se o ritmo continuar ruim, migrar para Zitadel |
| **Segurança por linha mal configurada** (servidor usando o papel dono, tabela nova sem regra, consulta fora da transação) | Alta | Papéis separados, `force row level security`, teste do catálogo, testes das duas escolas automáticos e obrigatórios para juntar código |
| **Construir login "nosso" sem experiência** | Alta | Não escrever criptografia nem sessões à mão: biblioteca para isso; teste de invasão externo antes da primeira escola |
| **Rotatividade de estudantes na equipe** | Média | Uma linguagem principal, decisões registradas em `docs/`, guia de ambiente local, revisão obrigatória de cada mudança por outra pessoa |
| **Drizzle e Prisma em versões de transição** | Baixa (não escolhidos) | Kysely mais SQL puro não dependem disso |
| **pgmq instalado como SQL e não como extensão** | Baixa | Atualizar a cópia do SQL junto com as migrações; testes da fila na automação |
| **Limitações do iPad** (sem sincronização em segundo plano, eventos de caneta variando entre versões) | Média | Envio ao abrir o aplicativo; testes manuais em aparelhos reais a cada versão |
| **Operação por nossa conta** (cópias de segurança, atualizações do Postgres, monitoramento) | Média | Postgres gerenciado em São Paulo em vez de máquina própria (ver pendências); restauração testada todo mês |
| **Mensagens de aviso do banco visíveis a qualquer sessão** | Baixa | Avisos só com identificadores; a tela recebe dados só depois de reler com as permissões da pessoa |
| **Trabalhador de dicas fora da nossa rede** | Média | Ele não toca no banco; recebe dados sem nome; chave própria, revogável; tudo por HTTPS de saída |

## 10. Pendências para o dono

1. **Aprovar a pilha** da seção 2, em especial Better Auth no lugar de um servidor de identidade separado.
2. **Criar o repositório privado** `brasilatlas-app` e decidir quem tem acesso.
3. **Onde hospedar em São Paulo:** Postgres gerenciado (por exemplo, o serviço de banco da Amazon na região de São Paulo ou um provedor brasileiro) ou máquina própria; e o armazenamento compatível com S3. Vale um documento próprio de infraestrutura com custos.
4. **Nomes de endereço:** confirmar o domínio e usar `app.` para o aplicativo e `api.` para o servidor.
5. **Registrar o aplicativo no Google Cloud e no Microsoft Entra** (necessário para "Entrar com Google" e "Entrar com Microsoft"). Precisa ser feito pelo dono, com conta da empresa.
6. **Fornecedor de envio de e-mail** para os links mágicos, com acordo de tratamento de dados (entra na lista de suboperadores do documento 03).
7. **Rastreador de erros:** hospedar o GlitchTip (mais trabalho, dados conosco) ou usar o Sentry na nuvem (menos trabalho, dados fora).
8. **Nomear a pessoa responsável pelas atualizações de segurança** e pela regra das 72 horas.
9. **Orçamento para o teste de invasão externo** antes da primeira escola.
10. **Consentimento digital e acesso do responsável:** na fase 1 ou depois (pendências 4 e 5 do documento 03).

O que muda nos documentos anteriores: no 02, "fila do Supabase" vira pgmq no nosso Postgres, "Supabase Realtime" vira Server-Sent Events, e o computador do fundador busca tarefas pelo nosso servidor, não direto no banco. No 03, "Supabase Auth" vira Better Auth, e a lista de suboperadores deixa de ter o Supabase.

## 11. Fontes

Páginas lidas nesta pesquisa:

- Better Auth, introdução: https://www.better-auth.com/docs/introduction
- Better Auth, como escrever módulos próprios (criação de sessão e limite de pedidos): https://www.better-auth.com/docs/concepts/plugins
- Better Auth, banco de dados (tabelas, adaptadores, renomear tabelas): https://www.better-auth.com/docs/concepts/database
- Better Auth, login com Microsoft: https://www.better-auth.com/docs/authentication/microsoft
- Better Auth, versão de segurança de 3 de novembro de 2026: https://better-auth.com/blog/security-release-2026-11-03
- Lucia, aviso de descontinuação: https://lucia-auth.com/
- Hono com Zod e OpenAPI: https://hono.dev/examples/zod-openapi
- Hono, envio de eventos: https://hono.dev/docs/helpers/streaming
- Drizzle, segurança por linha: https://orm.drizzle.team/docs/rls
- PostgreSQL, segurança por linha: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- PostgreSQL, NOTIFY: https://www.postgresql.org/docs/current/sql-notify.html
- pgmq: https://github.com/pgmq/pgmq
- pg-boss: https://github.com/timgit/pg-boss
- dbmate: https://github.com/amacneil/dbmate
- kysely-codegen: https://github.com/RobinBlomberg/kysely-codegen
- Zod, conversão para JSON Schema: https://zod.dev/json-schema
- perfect-freehand: https://github.com/steveruizok/perfect-freehand
- MDN, `getCoalescedEvents`: https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getCoalescedEvents
- OWASP ASVS 5.0, capítulos: https://github.com/OWASP/ASVS/tree/master/5.0/en
- O que mudou no ASVS 5.0: https://softwaremill.com/whats-new-in-asvs-5-0/
- Keycloak e Zitadel comparados (junho de 2026): https://cerbos.dev/blog/keycloak-vs-zitadel
- Licença do Zitadel (AGPL-3.0): https://raw.githubusercontent.com/zitadel/zitadel/main/LICENSE
- GlitchTip: https://glitchtip.com/
- Cloudflare, limites de conexão (125 segundos): https://developers.cloudflare.com/fundamentals/reference/connection-limits/

Versões e licenças conferidas diretamente nos registros oficiais (4 de dezembro de 2026): registro de pacotes do npm (https://registry.npmjs.org) para better-auth 1.7.29, hono 4.13, @hono/zod-openapi 1.6, kysely 0.29, drizzle-orm 0.45 (1.0 ainda candidata), pg-boss 12.41, zod 4.6, fastify 5.12, @nestjs/core 12.6, perfect-freehand 1.2, vite-plugin-pwa 2.0, vitest 5.1, @playwright/test 1.65, testcontainers 12.2, dbmate 2.38; registro de pacotes do Python (https://pypi.org) para sympy 1.14 (suporte declarado até Python 3.13), psycopg 3.3, pydantic 2.14, pgmq 1.1, fastapi 0.165, sqlalchemy 2.1; versões do Node.js em https://nodejs.org/dist/index.json (26 é a de suporte longo atual); ciclos de vida em https://endoflife.date (PostgreSQL 19 lançado em 19/11/2026; Python 3.15 em 09/10/2026).

Vistas apenas pelo resumo da busca (não abertas por inteiro):

- Alerta CVE-2026-53514 no módulo de organizações da Better Auth: https://advisories.gitlab.com/npm/better-auth/CVE-2026-53514/
- Atualização de segurança da Better Auth de junho de 2026: https://better-auth.com/blog/security-update-june-2026
- Comparativo de Hono, Fastify e NestJS (publicado por empresa concorrente): https://encore.dev/articles/nestjs-vs-fastify-vs-hono
- Comparativos de servidores de identidade de 2026, inclusive a informação de que organizações no Ory exigem licença paga: https://www.authgear.com/post/best-open-source-identity-providers e https://tech-insider.org/keycloak-vs-ory-vs-zitadel-2026/
- MinIO em modo de manutenção e alternativas: https://www.infoq.com/news/2025/12/minio-s3-api-alternatives e https://rmoff.net/2026/01/14/alternatives-to-minio-for-single-node-local-s3/
- Sincronização em segundo plano sem suporte no Safari do iPad: https://caniuse.com/background-sync e https://firt.dev/notes/pwa-ios/
