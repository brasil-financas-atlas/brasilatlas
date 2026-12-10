# 0007. Trilha personalizada com o IAguará: arquitetura

Escrito em 09/12/2026 a partir do pedido do time ("Prompt para o David"). Este documento é só o desenho: nenhum
código desta trilha entra antes da revisão. **Nada vai para o `main` de 10 a 13/12** (experimento com alunos).

Prazos: até 17/12 entra o que estiver pronto e testado; 18/12 o aplicativo congela; 20/12 é o Demo Day.

## 1. Regras que valem para tudo abaixo

1. **O código decide, a IA conversa.** Trilha, ordem, cronograma e domínio vêm de regra sobre o catálogo revisado.
   A IA só:
   - converte texto livre em parâmetros de uma lista fechada;
   - escreve falas do mascote;
   - responde dúvidas no estilo socrático.

   Toda saída da IA que aponta para conteúdo (aula, problema, desenho) é um id **conferido pelo código contra uma
   lista**. Id fora da lista é descartado.
2. **Dado de aluno:**
   - Ao modelo vão só texto do objetivo, códigos de opção e contagens.
   - Nunca nome, escola, turma, e-mail, idade exata ou cidade. Também não perguntamos isso.
   - O ano escolar basta.
3. **Imagens de aluno não saem do site** sem `IA_IMAGENS=ligado` (PR #24). Esta trilha não usa imagem de aluno.
4. **Sem modelo gratuito com dado de aluno.** O motor é o Claude Haiku 5.5 com chave de workspace.
5. **Transparência:** toda tela em que a IA fala diz isso numa linha curta.
6. **Falhou, segue:** cada chamada de IA tem um caminho pronto (padrão ou texto da equipe). Nenhum fluxo espera a IA
   para continuar.
7. **CNE/CP 1/2026:** do 6º ao 9º ano, IA só em atividade aberta pelo professor. Por isso, para esses anos, as falas
   do IAguará e o objetivo usam só o caminho pronto. A trilha e o cronograma, que são regra, valem para todos.

## 2. O que já existe e será reaproveitado

Situação em 09/12, no branch `antigravity/integracao` (que já contém o `main` com o PR #24):

| Peça | Onde | O que muda |
|---|---|---|
| Perguntas da primeira visita (perfil + 5 questões de diagnóstico corrigidas por código) | `apps/api/src/perguntas-iniciais.ts` | Ver seção 2.1. |
| Estado local das perguntas e envio para a conta | `apps/web/src/aluno/perguntas.ts` (`atlas.perguntas.respostas`, `enviarPerguntasPendentes`) | Nenhuma. O IAguará só troca a tela. |
| Tela de começo | `apps/web/src/aluno/PerguntasPage.tsx` (`#/comecar`) | Vira a conversa em botões com o IAguará (seção 6). |
| Jornada e tutor: resumo anônimo (códigos e contagens), plano automático, conferidor do resumo | `apps/api/src/jornada.ts`, `apps/web/src/aluno/jornada.ts` | A jornada vira a tela da trilha (`#/trilha`). O "próximo problema" passa a vir do cronograma. |
| Rota do tutor (plano da semana e dúvidas), com cota, filtro de dado pessoal e nota, e trava por ano | `apps/api/src/ia/tutor.ts`, `POST /v1/caderno/tutor` | O plano escrito pela IA vira fala do IAguará sobre a trilha já montada. A dúvida continua igual. |
| Conversa sobre a dica do caderno e desenhos de conceito ("Relembre") | `apps/api/src/ia/dica-conversa.ts`, `apps/api/src/visuais.ts`, `apps/web/src/caderno/Relembre.tsx` | Nenhuma. É o modelo para "IA escolhe de uma lista fechada". |
| Trilha BRHSIC fixa (6 etapas, aba Estudos) | `apps/web/src/estudos/trilha.ts`, `EstudosPage.tsx` | Deixa de ser lista fixa: vira regra (`pesoBrhsic`) sobre o catálogo. A aba Estudos passa a mostrar a trilha montada. |
| Cronograma semanal do professor | `apps/web/src/assistente/assistente.ts` (`montarCronograma`) | Reaproveita a ideia de encaixe por minutos. Ver a função nova na seção 5. |
| Guia de conceitos (explicação, fórmula KaTeX, exemplo) | `apps/web/src/conceitos/conceitos.ts` | As aulas ligam a conceitos por id. |
| Banco de problemas | `apps/web/src/problemas.ts` | `exercicios` da aula apontam para estes ids. |
| Segurança das rotas de IA: origem, sessão ou modo aberto, cota diária por usuário ou IP resumido, teto em dólar, registro só de metadados | `apps/api/src/ia/seguranca-pages.ts` | Ganha as rotas novas (seção 7). |
| Motivo da falha da IA no log e no cabeçalho `x-ia-falha` | `apps/api/src/ia/falha.ts` | Usado pelas rotas novas. |
| Leitura em voz alta | `apps/web/src/voz.tsx` (`Ouvir`) | Usado na página da aula ("Ouvir aula"). Custo zero. |

### 2.1 Perguntas da primeira visita: o que fica

A versão 2 de `PERFIL` (integração) acrescentou:
- objetivo;
- competição, como acompanhamento;
- onde trava;
- como aprende;
- tempo por semana.

Pela regra "só pergunta o que a trilha usa", proponho:

| Pergunta | Fica? | Uso |
|---|---|---|
| ano | Sim | Trava de IA por ano (regra 7) e nível inicial. |
| objetivo | Sim, mas sai do formulário | Vira o passo "Objetivo" (pré-selecionado BRHSIC + texto livre). |
| competição (acompanhamento) | Sim | Se for a primeira, mais peso no módulo 1. |
| minutos por dia (15, 30, 45, 60) | Novo | Cronograma. Substitui "tempo por semana". |
| dias por semana (2 a 7) | Novo | Cronograma. |
| data de prova (mês) | Novo, opcional | Prazo do cronograma. |
| onde trava, como aprende | Decisão do time | Hoje só mudam o texto do tutor, não a trilha. Ou saem, ou viram desempate de ordem (ex.: "esqueço a fórmula" puxa a aula de revisão antes). |
| como se sente com matemática, se cuida de dinheiro, o que quer aprender | Decisão do time | O nível é medido pelo diagnóstico. "O que quer aprender" pode virar ênfase. |

`VERSAO_PERGUNTAS` sobe para 3. As respostas da versão 2 continuam válidas: `limparPerfil` descarta o que sumiu.

## 3. Catálogo das aulas

### 3.1 Formato

Arquivo tipado e versionado: `apps/web/src/aulas/catalogo.ts`. Ele guarda só metadados.

```ts
export type Habilidade =
  | "porcentagem" | "desconto" | "juros_simples" | "juros_compostos" | "comparar_precos" // as 5 de hoje
  | "operacoes" | "fracoes" | "regra_de_tres" | "potencias" | "equacao_1grau"            // novas, Mat M1
  | "inflacao" | "rentabilidade" | "renda_fixa" | "acoes" | "fundos";                     // novas, Mat M2 e Fin M1

export interface Aula {
  id: string;                          // estável: "mat-m1-a04-regra-de-tres"
  trilha: "matematica" | "financas";
  modulo: number;
  ordem: number;
  titulo: string;
  status: "pronta" | "producao" | "rascunho";
  minutosVideo: number | null;
  minutosLeitura: number;              // calculado no import: palavras / 200, arredondado para cima
  video: { arquivo: string; legenda: string | null } | null;
  habilidades: Habilidade[];
  topicos: string[];
  prerequisitos: string[];
  nivel: 1 | 2 | 3;
  pesoBrhsic: 0 | 1 | 2 | 3;
  exercicios: string[];                // ids de PROBLEMAS
  conceitos: string[];                 // ids de CONCEITOS (guia)
}
```

O texto da aula fica fora do catálogo, em `apps/web/src/aulas/conteudo/<id>.json`. É carregado com `import()` só
quando a aula abre, e o catálogo continua pequeno no pacote inicial.

Testes do catálogo (vitest), no mesmo espírito de `trilha.test.ts`:
- ids únicos;
- pré-requisitos existem e não formam ciclo;
- exercícios existem em `PROBLEMAS`;
- conceitos existem em `CONCEITOS`;
- toda aula `pronta` tem arquivo de conteúdo.

### 3.2 Importação das 16 aulas prontas

O site antigo (`bfa-main`) já guarda as aulas como dados estruturados, não como página solta:
- `src/data/matematicaData.js`: 4 módulos, com 7, 5, 9 e 8 aulas.
- `src/data/financasData.js`: 3 módulos, com 9, 9 e 8 aulas.
- Campos de cada aula: `titulo, comeceAqui, ideiaCentral, conceitosEssenciais[], aplicacaoFinanceira, exemploResolvido {enunciado, passos[], resultado}, quiz {pergunta, opcoes[], respostaCorreta, explicacao}, pbl {cenario, solucao}, resumo`.

Plano:
1. Script `scripts/importar-aulas.mjs`:
   - lê os dois arquivos com `import()`;
   - escreve um JSON por aula com os mesmos campos;
   - calcula `minutosLeitura`;
   - imprime o esqueleto do catálogo com o que não dá para inferir em branco: `habilidades`, `prerequisitos`,
     `pesoBrhsic`, `exercicios`.
2. A equipe pedagógica preenche esses campos no `catalogo.ts`. A revisão é por PR.
3. Componentes React renderizam os campos. Não usamos MDX: o conteúdo já é estruturado, e MDX traria compilador e
   HTML livre (risco de CSP).
4. O quiz do site antigo vira "Confira" na página da aula: corrigido no aparelho, sem nota, como o diagnóstico.

O script roda uma vez. Depois o JSON é a fonte, e a edição acontece neste repositório.

## 4. Rotas novas (Pages Functions)

Todas seguem o padrão de `rotas-pages.ts`:
- `verificarOrigem`;
- `exigirSessao` (anônimo só com `IA_ABERTA=1`);
- `verificarCotaETeto`;
- `lerJsonLimitado`;
- `registrarChamadaIA` só com metadados;
- `x-ia-falha` na falha.

### 4.1 `POST /v1/trilha/objetivo`

- **Entrada:** `{ texto: string }`, até 500 caracteres. Nada mais: nem perfil, nem ano. O ano é conferido no aparelho,
  que nem chama a rota para o 6º ao 9º.
- **Modelo:** Haiku 5.5 com `messages.parse` + `zodOutputFormat` e o `pensamentoRapido` de `claude.ts`. O Haiku 5.5
  não aceita `temperature`. Prazo de 6 s.
- **Saída do modelo:** o schema `Parametros` do pedido, com `topicosDeInteresse` restrito a `z.enum` dos tópicos do
  catálogo, em vez de string livre. O próprio formato já fecha a lista.
- **Resposta da rota:** `{ parametros, resumoParaOAluno, origem: "ia" | "padrao" }`.
  - O código normaliza `prazo` para `AAAA-MM` e descarta prazo no passado.
  - `minutosPorDia` e `diasPorSemana` fora da faixa viram `null`.
  - `resumoParaOAluno` passa pelo filtro do tutor (dado pessoal, link, nota) e por um limite de 200 caracteres.
- **Falha, recusa ou sem chave:** `{ parametros: PADRAO, resumoParaOAluno: <texto pronto>, origem: "padrao" }`,
  com status 200, para o aparelho não ter caminho de erro.
- **Cota:** rota `"objetivo"` em `RotaIA`, 10 por dia por usuário e 5 por IP anônimo.

### 4.2 Rotas que já existem e entram na trilha

| Rota | Uso na trilha |
|---|---|
| `POST /v1/caderno/tutor` | Plano e fala do IAguará sobre a trilha montada (tipo `"plano"`) e dúvidas (`"pergunta"`). O "próximo problema" sai do cronograma e vai como único candidato. |
| `POST /v1/caderno/dica-conversa` | Dúvida sobre a dica dentro dos exercícios da aula. |

### 4.3 Vídeos

- **Formato:** MP4 720p H.264 no R2, bucket `atlas-aulas`.
- **Entrega:** binding na Function `functions/aulas/video/[[caminho]].ts`, que repassa `Range` e devolve
  `206 Partial Content`. Assim o vídeo sai do mesmo domínio: sem CORS a configurar, e o `<canvas>` da fase 2 pode
  ler o quadro.
- **Cache:** `Cache-Control: public, max-age=31536000, immutable`. O nome do arquivo leva hash.
- **Legenda:** `.vtt` ao lado do vídeo.
- **CSP:** `media-src 'self'` no `_headers`.

## 5. Funções puras (o coração da trilha)

Ficam em `apps/web/src/aulas/trilha.ts`, sem React e sem rede.

```ts
montarTrilha(catalogo: Aula[], perfil: Perfil, diagnostico: ResultadoQuestao[], p: Parametros): ItemTrilha[]
// ItemTrilha = { aula: Aula; modo: "estudar" | "revisao_rapida"; motivo: Motivo }
// Motivo = "diagnostico_fraco" | "prerequisito" | "objetivo" | "interesse" | "base"  (texto pronto por motivo)

montarCronograma(trilha: ItemTrilha[], minutosPorDia: number, diasPorSemana: number,
                 hoje: string /* AAAA-MM-DD */, feitos: Set<string>, prazo: string | null): Cronograma
// Cronograma = { dias: { data: string; itens: ItemDia[]; minutos: number }[]; aviso: "prazo_curto" | null }
```

Regras de `montarTrilha`:
1. Só aulas `pronta`.
2. Ordenação topológica por `prerequisitos`, com desempate por chave:
   - objetivo BRHSIC: `(-pesoBrhsic, modulo, ordem)`;
   - ênfase: a trilha escolhida primeiro.
3. Aula cujas habilidades o diagnóstico mostrou que o aluno domina vira `revisao_rapida`: só o resumo e o "Confira".
4. Tópico de interesse que bate com `topicos` sobe uma posição, sem furar pré-requisito.

Regras de `montarCronograma`:
- Cada aula ocupa `minutosVideo + minutosLeitura` mais 10 minutos por exercício.
- Aula maior que o dia é dividida em duas sessões: "parte 1: vídeo e leitura", "parte 2: exercícios".
- Dias de estudo distribuídos na semana.
- Com prazo e sem dias suficientes, o cronograma não espreme: devolve `aviso: "prazo_curto"` e o IAguará sugere
  mais minutos ou só as aulas de peso 3.
- "Atrasou": itens de dias passados não feitos vão para hoje e amanhã, em ordem, com a fala "tudo bem, joguei para
  amanhã".

Testes (vitest), no mínimo:
- catálogo vazio;
- aluno que já domina tudo (só revisões);
- 15 minutos por dia;
- aula sem vídeo;
- aula maior que o dia;
- prazo curto;
- ciclo de pré-requisito (o teste do catálogo pega antes);
- tópico de interesse sem furar pré-requisito;
- dias atrasados reorganizados;
- mesma entrada, mesma saída (função pura).

## 6. Front

### 6.1 Rotas

| Rota | Tela | Base |
|---|---|---|
| `#/comecar` | Conversa com o IAguará em botões: ano, diagnóstico, objetivo e tempo, depois a trilha | `PerguntasPage.tsx` |
| `#/trilha` | Trilha montada, motivo de cada aula e fala do IAguará | `JornadaPage.tsx` |
| `#/aula/<id>` | Vídeo (se houver), texto, "Confira" e exercícios no caderno | nova, lazy |
| `#/caderno?problema=<id>&aula=<id>` | O caderno de hoje. Com `aula`, ao conferir certo, marca o exercício como feito | `CadernoPage.tsx` |

### 6.2 Componentes

- **`IAguara`:**
  - SVG estático com 4 expressões (`atento`, `pensando`, `comemorando`, `orelhas_baixas`), com `aria-hidden`.
  - A fala vai ao lado, em texto real (`<p>`), com o selo "IA" quando a fala veio do modelo.
  - Contraste: o laranja (#E0711B, por exemplo) só no desenho. O texto fica no azul-escuro sobre branco.
- **`BalaoDoIAguara`:** fala, botões de resposta e campo livre opcional, com limite de 500 caracteres e o aviso
  "você está falando com uma IA" na primeira vez.
- **`Cronograma`:** aba lateral fixa no desktop e gaveta no celular, com botão "Hoje" no topo. Mostra hoje, amanhã
  e a semana. Cada item tem link e caixa "feito".
- **`AulaPage`:**
  - `<video preload="none" poster=...>` com `<track kind="captions">`;
  - texto em seções;
  - botão "Ouvir aula" (`voz.tsx`);
  - "Confira" (quiz sem nota);
  - lista de exercícios que abre o caderno.

### 6.3 Estado no aparelho

| Chave | Conteúdo | Versão |
|---|---|---|
| `atlas.perguntas.respostas` | Já existe: perfil e diagnóstico | `versao` dentro do valor |
| `atlas.trilha.v1` | `{ parametros, origemParametros, resumoParaOAluno, criadoEm }` | Sufixo na chave |
| `atlas.trilha.feitos.v1` | `{ [aulaId or "aula:exercicio"]: AAAA-MM-DD }` | Sufixo na chave |
| `atlas.historico.v1` | Já existe: conferências do caderno | — |

A trilha e o cronograma **não são guardados**: são recalculados das entradas a cada abertura. Funções puras e baratas,
e uma mudança no catálogo aparece sozinha.

### 6.4 Migração para o servidor

Quando `apps/api` voltar, o padrão é o mesmo de `enviarPerguntasPendentes`. Ao entrar com o código pessoal, o
aparelho envia o que ainda não foi enviado.

Tabelas novas, com RLS por escola como as outras:
- `app.trilha_parametros (aluno_id, parametros jsonb, origem, atualizado_em)`;
- `app.trilha_feito (aluno_id, item, feito_em)`, com chave `(aluno_id, item)`.

O texto livre do objetivo **não** é guardado. Só os parâmetros.

## 7. Limite de abuso

Duas camadas, das quais a primeira já está escrita:

1. **Contador por pessoa (código, KV):** `verificarCotaETeto` em `seguranca-pages.ts`.
   - Cota diária por rota, por usuário ou por IP resumido com sal (`SAL_COTA`; o IP nunca é gravado).
   - Teto global em dólar (`TETO_DIARIO_USD`).
   - Para valer em produção, falta criar o KV `IA_COTAS` e os segredos `SAL_COTA` e `TETO_DIARIO_USD` no projeto
     `brasilatlas-org`. Sem o KV, o contador fica só na memória de cada instância, o que não segura abuso.
2. **Regra de rate limiting da Cloudflare em `/v1/*`:** por exemplo, 30 pedidos a cada 10 s por IP, com bloqueio de
   1 minuto. O plano grátis tem uma regra. Ela barra rajadas antes de a Function rodar.

O limite de gasto do workspace da Anthropic continua como última trava.

## 8. Corte de escopo

Até 17/12, em branch, juntando na janela de 14 a 17/12:

1. Catálogo com as 16 aulas prontas, importadas, e os campos pedagógicos preenchidos pela equipe.
2. `montarTrilha` e `montarCronograma`, com testes.
3. `#/comecar` com o IAguará estático e as perguntas em botões, incluindo minutos por dia e dias por semana.
4. Objetivo com IA (`/v1/trilha/objetivo`), pré-selecionado BRHSIC e com caminho padrão.
5. `#/trilha` com o cronograma em gaveta.
6. `#/aula/<id>` com texto e "Confira" para as 16 aulas. MP4 sob demanda para as 3 com vídeo, **se os originais
   chegarem até 14/12**. Senão, as 3 aulas ficam com o vídeo do YouTube só como link, sem o recorte.

Depois do Demo Day:
- animação do IAguará;
- dúvida na videoaula com recorte de quadro (seção 9);
- data de prova com plano reverso;
- novos objetivos (vestibular, dia a dia);
- tabelas no servidor;
- aulas em produção entrando conforme ficarem prontas.

## 9. Fase 2: dúvida na videoaula

- O aluno pausa, arrasta um retângulo, e o `<canvas>` recorta o quadro do MP4 servido pela Function. Só funciona
  com vídeo do mesmo domínio. O YouTube embutido bloqueia a leitura do quadro.
- O recorte é reduzido para no máximo 1280 px e vai para uma rota própria, junto com uns 3 minutos de legenda antes
  do ponto pausado e a pergunta.
- O recorte não é imagem de aluno. Mesmo assim:
  - cota própria;
  - nada guardado;
  - filtro do tutor na resposta;
  - resposta socrática;
  - pode escolher um desenho de `VISUAIS`, como a conversa da dica.

## 10. Riscos e perguntas para o time

1. **Duração real de cada aula:** `minutosLeitura` sai do texto, mas o tempo de exercício (10 min) é chute. Medir no
   experimento de 10 a 13/12.
2. **Quem preenche `habilidades`, `prerequisitos` e `pesoBrhsic`** das 16 aulas, e até quando. Sem isso a trilha é
   só a ordem dos módulos.
3. **De onde vêm os MP4:** os originais de quem gravou, não baixados do YouTube. Quem tem os arquivos?
4. **Licença e autoria** do texto do site antigo: confirmar que é da equipe.
5. **Perguntas da versão 2 que não mudam a trilha** (seção 2.1): manter ou tirar?
6. **`IA_ABERTA=1` em produção:** sem ele, quem não tem conta não chega em nenhuma rota de IA. O objetivo cairia
   sempre no padrão.

## 11. Bugs do teste de 08/12 a não repetir

Estes não foram conferidos neste documento; ficam registrados para o fluxo novo:

1. O exemplo da linha 1 do caderno (`M = 2000(1 + 0,1)^2`) entrega a montagem do primeiro problema. O exemplo tem
   que ser de outro assunto ou com outros números.
2. O filtro de tema "Juros compostos" mostra 2 problemas, mas a busca por "juros" acha 7. O catálogo de aulas deve
   usar `topicos` normalizados, e o banco de problemas, o mesmo vocabulário.
3. O verificador reordena os termos na exibição, e o aluno não reconhece o que digitou. O que aparece ao aluno deve
   ser o texto dele, com a marca do erro.
4. A mensagem verde "nenhum erro" aparece ao lado do aviso de resposta final errada. Uma tela só pode ter um veredito.
