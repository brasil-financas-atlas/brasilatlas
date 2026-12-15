# 0009. Trilha OBECON e trilha pessoal montada pelo questionário

Data: 11 de dezembro de 2026. Situação: no branch `claude/trilha-obecon`, cortado de `trilha-brhsic`. Nada vai para o `main` antes de
14/12 (experimento com alunos). O aplicativo congela em 18/12.

## O que foi pedido

1. No fim das perguntas de Começar, usar a IA para montar uma trilha personalizada, só com aulas OBECON e BRHSIC, por enquanto.
2. Criar a trilha OBECON (Olimpíada Brasileira de Economia):
   - syllabus tirado das provas antigas;
   - aulas no estilo das da BRHSIC;
   - integração com IA;
   - o máximo de diagramas.
3. Decisão do dono: **8 aulas impecáveis** até o congelamento; o resto aparece como "em produção".

## Fontes e escolha dos temas

- **Fontes:** syllabus 2026 e provas de 2024 a 2026 (primeira e segunda fase) com gabaritos, mais a Seletiva 2026. Todas tiradas de
  obecon.org.br/downloads.
- **Licença:** as provas são CC BY-NC-ND. **Nada foi copiado.** Textos, exemplos e exercícios são originais. As provas serviram só
  para medir o que cai.
- **Contagem por área**, da tabela no topo de cada prova:

  | Prova | Conceitos | Micro | Macro | Finanças | Outras áreas |
  |---|---|---|---|---|---|
  | 1ª fase 2026 | 9 | 6 | 7 | 4 | atualidades 4 |
  | 1ª fase 2025 | — | 9 | 8 | 7 | comportamental, história e atualidades com 2 cada |
  | 2ª fase 2026 | — | 14 | 8 | 3 | — |

- **Temas que voltam todo ano:**
  - micro: oferta e demanda, impostos e incidência, estruturas de mercado e jogos, externalidades e bens públicos, informação
    assimétrica;
  - comportamental: vieses e aversão à perda;
  - macro: PIB, inflação e Gini, Banco Central e Selic.

As 8 aulas prontas cobrem exatamente esses temas:

| Id | Aula | Desenhos |
|---|---|---|
| eco-2-01 | Oferta e demanda | mercado (deslocar curvas) |
| eco-2-02 | Impostos, subsídios e preços tabelados | mercado (imposto, preço máximo) |
| eco-3-01 | Monopólio, oligopólio e teoria dos jogos | mercado (monopólio), jogo 2x2 |
| eco-4-01 | Externalidades e bens públicos | mercado (externalidade e Pigou), tipos de bem |
| eco-4-02 | Informação assimétrica | mercado de limões |
| eco-5-01 | Vieses, aversão à perda e nudges | curva da teoria da perspectiva |
| eco-6-01 | PIB, inflação e desigualdade | PIB pela despesa, PIB real, Lorenz e Gini |
| eco-7-01 | Banco Central, Selic e inflação | transmissão da Selic e regra de Taylor |

- A trilha OBECON tem 9 módulos de economia (`apps/web/src/trilhas/catalogo-obecon.ts`).
- No fim, ela reaproveita `mat-2` (matemática financeira) e `fin-1` (fundamentos de finanças) da BRHSIC.

## Onde fica cada coisa

| Peça | Arquivo |
|---|---|
| Tipos da aula (blocos, exercício, alternativa com "por quê") | `apps/api/src/obecon/tipos.ts` |
| Lista fechada de desenhos e ações | `apps/api/src/obecon/diagramas.ts` |
| Aulas | `apps/api/src/obecon/aulas/eco-*.ts` e `index.ts` |
| Desenhos interativos (React + SVG, sem gradiente, leitura em texto) | `apps/web/src/trilhas/diagramas/` |
| Página da aula no formato rico | `apps/web/src/trilhas/obecon/AulaRica.tsx` |
| Aba Trilhas, trilha completa e minha trilha | `TrilhasPage.tsx`, `TrilhaPage.tsx`, `MinhaTrilhaPage.tsx` |
| Regra da trilha pessoal (pura, testada) | `apps/web/src/trilhas/minha.ts` |
| IA das aulas e da trilha | `apps/api/src/ia/obecon-ia.ts` |
| Rotas | `rotas-pages.ts`, `functions/v1/aula/ia.ts` e `functions/v1/trilha/personalizar.ts` |

As aulas ficam em `apps/api` porque o servidor precisa delas para dar contexto à IA e conferir ids, como já acontece com
`visuais.ts`.

## Rotas

- **Para entrar:** a aba "Trilha BRHSIC" virou "Trilhas" (`#/trilhas`), com o mesmo número de itens no menu do celular.
- **Rotas novas:** `#/trilhas/obecon`, `#/trilhas/brhsic`, `#/trilhas/minha` e `#/trilhas/aula?id=...&t=...`.
- **Rotas antigas:** `#/trilha-brhsic` e `#/trilha-brhsic/aula` continuam valendo.

## Questionário (versão 3)

- **Pergunta nova:** "Qual competição?" (OBECON, BRHSIC, as duas, não sei). Só aparece quando o objetivo é competição.
- **Diagnóstico de economia:**
  - 3 questões de múltipla escolha, corrigidas por código: oferta e demanda, custo de oportunidade, juros e inflação;
  - só aparecem para OBECON, "as duas" ou "não sei";
  - `corrigirDiagnostico` conta só as questões que valem para o perfil, também no servidor.
- **Frase livre opcional:** "o que você quer aprender".
  - Fica só na memória da tela e vai à IA da trilha.
  - Não é gravada nem enviada ao servidor de contas.
  - O servidor tira e-mail, telefone, documento e link antes de mandar ao modelo.

## Trilha pessoal

1. **No fim do questionário, a regra (`montarPorRegra`) monta a trilha na hora, sem rede.**
   - Competição pelo perfil.
   - Tropeço no diagnóstico põe o módulo na frente.
   - Acerto total em porcentagem ou juros vira "revisão rápida".
   - Interesse dá ênfase.
   - A ordem sempre respeita `PRE_REQUISITOS`.
2. **Se o ano permite IA (1º EM em diante) e a IA está ligada, `POST /v1/trilha/personalizar` ajusta a trilha.**
   - Ao modelo vão só os códigos das opções, acerto ou erro por habilidade e a frase livre limpa.
   - O modelo devolve, em saída estruturada, só ids de uma lista fechada: competições, módulo de começo, até 3 de ênfase e até 3 de
     revisão. Devolve também a fala.
   - `aplicarEscolha` ignora id fora da lista e não deixa a IA apagar um tropeço do diagnóstico.
3. **A trilha guarda módulos, não aulas.** Aula nova que fica pronta entra sozinha. Fica só no aparelho
   (`atlas.trilha.minha.v1`).

## IA nas aulas (`POST /v1/aula/ia`)

| Tipo | O que o aluno faz | O que a IA devolve | Sem IA |
|---|---|---|---|
| `no-dia` | conta uma notícia ou situação | explicação; desenho e ação da lista fechada (o desenho mexe na tela) | a seção não aparece; um aviso explica por quê |
| `erro` | marca uma alternativa errada e, se quiser, diz por quê | explicação do raciocínio e uma pergunta, **sem a letra nem o texto da alternativa certa** (`revelaGabarito`) | o "por quê" da equipe para a alternativa |
| `duvida` | pergunta sobre a aula | resposta socrática; desenho opcional | a seção não aparece |

Regras herdadas do doc 0007:

- Só o Claude Haiku 5.5.
- Origem, sessão (anônimo só com `IA_ABERTA=1`), cota (`aula`: 60 por dia; `trilha`: 10), teto em dólar e registro só de
  metadados.
- Filtro de dado pessoal, nota e link na resposta.
- Do 6º ao 9º ano, só o caminho pronto (CNE/CP 1/2026).
- Toda fala de IA vem com a linha "O IAguará usa inteligência artificial...".

## Testes

- **API** (`testes/obecon-ia.test.ts`):
  - integridade das aulas: 5 alternativas, correta existente, "por quê" em todas, resolução cita a letra, cifrões pareados e
    nada de HTML;
  - pedidos válidos e inválidos;
  - filtro de gabarito, limpeza de dado pessoal e normalização da escolha;
  - as duas rotas com o modelo simulado.
- **Web** (`src/trilhas/obecon.test.ts`):
  - modelos dos desenhos: equilíbrio, imposto, teto, Pigou, monopólio, Gini, limões, Taylor, PIB e jogos;
  - texto rico ("R$" não abre fórmula);
  - lista de módulos da IA igual ao catálogo;
  - pré-requisitos sem ciclo;
  - questionário;
  - trilha pessoal (regra, IA, função pura).
- **e2e** (`e2e/trilhas.spec.ts`): menu e rota antiga; questionário OBECON até a trilha ajustada; exercício com "explicar o erro"
  e "economia no seu dia" mexendo no desenho; aluno do 9º ano sem nenhum pedido à IA.

## Para ligar a IA na prévia e na produção

- **Produção** (`brasilatlas-org`): já tem a chave. A IA nas aulas funciona para quem estiver logado, quando o login da escola
  for publicado (doc 0003 e memória de 10/12).
- **Prévia:** o projeto não tem chave. Para ver a IA lá, o dono põe a chave no ambiente Preview do projeto. Para quem não está
  logado, precisa também de `IA_ABERTA=1`, `SAL_COTA` e o KV `IA_COTAS`, como no doc 0007, seção 7.

## Como escrever a próxima aula

1. Copie uma aula de `apps/api/src/obecon/aulas/` e troque o id (`eco-M-NN`).
2. Seções na ordem das outras: Ideia central, conteúdo, Exemplo, Cuidado comum, Na OBECON, Resumo.
3. Texto aceita `**negrito**`, `*itálico*` e `$TeX$`. "R$" é dinheiro.
4. Três exercícios originais com 5 alternativas. Cada uma com o "por quê"; a resolução termina com "Alternativa **X**".
5. Ponha a aula em `index.ts`. O catálogo a marca como pronta sozinho, e os testes conferem o resto.

## Atualização de 11/12: objetivos, formulário adaptativo e trilhas por objetivo

- **Questionário versão 4:**
  - "objetivo" aceita até 3 escolhas, guardadas separadas por espaço; respostas antigas, de um valor só, continuam válidas;
  - cada objetivo puxa só as perguntas dele:
    - mercado: área e contabilidade;
    - investir: se já investe;
    - política: tema;
    - empreender: negócio e contabilidade;
    - vestibular: prova;
  - "onde trava" só aparece para quem disse "tanto faz" ou "tenho dificuldade" com matemática;
  - "mesada" e "o que aprender primeiro" só aparecem para os objetivos em que servem;
  - o perfil gravado aceita até 60 caracteres por resposta (`openapi.json`).
- **Frase livre** ("quero trabalhar em IB"):
  - a regra por palavras-chave (`apps/api/src/objetivos.ts`) lê a frase na hora, para todos os anos;
  - do 1º ano do médio em diante, a IA refina (`POST /v1/trilha/objetivos`, lista fechada de objetivos e respostas);
  - o aluno confirma "Entendi: ..." antes de valer;
  - o que a frase já respondeu (área, tema ou competição) não é perguntado de novo.
- **Trilhas por objetivo** (`trilhas.ts`): mercado financeiro e IB, investir, economia e política, negócio próprio, cuidar do
  dinheiro e base para escola, ENEM e vestibular. A trilha pessoal junta as trilhas dos objetivos e puxa para a frente o
  módulo de cada resposta (por exemplo, IB puxa `car-1` e impostos puxa `pol-1`). A IA da trilha escolhe entre essas 8 trilhas.
- **Três aulas novas**, só do que BRHSIC e OBECON não cobrem:
  - `car-1-01` O que faz um banco de investimento;
  - `pol-1-01` Como avaliar uma proposta econômica;
  - `emp-1-01` Do preço ao lucro, com o desenho novo `equilibrio` (ponto de equilíbrio).
- **Menos parede de texto:**
  - bloco "Pare e pense" (pergunta rápida no meio da aula) em todas as aulas de formato rico;
  - aulas de texto da BRHSIC abrem inteiras, sem botão de continuar (15/12/2026); quem tem a versão desenhada mostra as duas.
- **Logo Brasil Atlas:** o símbolo vai no topo e a logo completa no rodapé (`public/marcas/brasil-atlas.svg`). O IAguará segue
  como mascote dentro das telas.
