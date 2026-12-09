# Caderno inteligente (caneta e teclado, inteligência artificial desligada)

Rota `#/caderno` (resolução livre) e `#/caderno?problema=<id>` (problema de `src/problemas.ts`, com gabarito escondido).

O aluno escreve uma conta por linha, com a caneta numa folha pautada ou pelo teclado. O verificador simbólico (`cas/cas.py`, SymPy) roda no próprio navegador pelo Pyodide, dentro de um Web Worker (`cas/casWorker.ts`), e confere cada linha contra a anterior. Nada é enviado para fora do aparelho; o rascunho e a tinta ficam no `localStorage`. O Pyodide vem do jsDelivr na primeira abertura.

## Caneta

`caneta/FolhaCaneta.tsx` desenha a folha em três camadas de canvas: papel com a tinta seca, marcas da conferência e tinta molhada (o traço em andamento). A escrita nunca espera o verificador.

- Traço fluido: `getCoalescedEvents`, `getPredictedEvents` e desenho por `requestAnimationFrame`; curva por pontos médios (a do protótipo Atlas Ink).
- Rejeição de palma enquanto a caneta está na tela; a ponta de trás da caneta apaga.
- Linhas de 86 px, ou 130 px em tela de toque e no botão "Linhas maiores".
- Borracha, Desfazer e Ctrl+Z.
- A folha prende todo toque para escrever; a coluna dos números de linha serve para rolar a página com o dedo.
- A tinta é guardada em `atlas-caderno:tinta:<problema|livre>` (ou `:questao:<id>` nas atividades) e nunca vai para o servidor. O modelo da tinta está em `caneta/tinta.ts`.

Conferência ao vivo (`CadernoPage.tsx`): a linha é conferida quando a caneta passa para outra linha ou fica parada por cerca de 2,2 s, nunca a linha que está embaixo da caneta. O resultado só aparece quando a caneta sobe.

Por enquanto o caderno não lê a letra. Embaixo da folha há a lista "O que está escrito em cada linha": o aluno toca numa linha e digita o que escreveu. É esse texto que vai para a conferência, mostrado com KaTeX (o aluno nunca vê LaTeX cru).

## O que o verificador prova

- passo de álgebra inválido, com reconhecimento de erro de sinal ao passar um termo para o outro lado;
- passo que perde soluções (dividir por x, esquecer o negativo da raiz) e que ganha soluções (elevar ao quadrado; é só aviso);
- raiz falsa e solução esquecida na resposta final, comparando com a equação do começo;
- contas com dinheiro e taxas: vírgula decimal, `%`, `R$`, separador de milhar, arredondamento cedo demais, porcentagem e vírgula trocadas; a tolerância absoluta de meio centavo (`0,005`) vale só para dinheiro/valores a partir de 1, nunca para taxas (`%`) nem números menores que 1, que são conferidos pelas casas decimais escritas (meia unidade da última casa ou truncamento);
- integrais conferidas derivando o resultado (aceita falta do `dx`, `\ln|x| + C`, frações parciais);
- linha que começa com `=` continua a expressão de antes, inclusive com resultados de contas feitas ao lado;
- linha 1 contra a equação do enunciado (cópia errada vira erro com dica própria);
- resposta final contra o gabarito do problema (sem mostrar o gabarito).

Quando não consegue decidir (letra nova que não veio de lugar nenhum, linha ilegível), a linha fica como "não deu para conferir", e as linhas de baixo de uma linha ilegível não recebem veredito. Nunca marca erro sem prova, e o sistema não dá nota.

As dicas são perguntas prontas por tipo de erro (`dicas.ts`), sem dar a resposta. A explicação técnica fica recolhida, para o professor.

Testes: `python -m pytest -q apps/web/src/caderno/cas` (em `sistema/`) e `vitest run src/caderno` (em `apps/web`).

## Inteligência artificial: pronta no servidor, desligada por padrão

Tudo é ligado por variável no servidor (`sistema/.env.exemplo`); sem elas, o caderno funciona como antes (dica pronta, o aluno digita o que escreveu com a caneta).

- **Leitura da letra.** Ao abrir, a página pergunta `GET /v1/caderno/ia`. Se a leitura estiver ligada, `ia/leitura.ts` registra o leitor do servidor, que manda a imagem de cada linha (`imagemDaLinha` em `caneta/tinta.ts`) para `POST /v1/caderno/leitura?tracos=N`. Só relê a linha cuja tinta mudou e mantém a correção que o aluno digitou até a tinta mudar. Uma linha que falhar fica como estava, e a conferência segue. Sem sessão (401) ou com a leitura desligada (503), o aparelho para de ler.
  - No servidor (`apps/api/src/ia/leitura.ts`): `LEITURA_IA=proprio` usa o modelo da equipe por um servidor llama-server ou vLLM (`LEITURA_URL`), como no protótipo Atlas Ink e na decisão 8. `LEITURA_IA=claude` usa o Claude, e aí a imagem sai do Brasil. Uma leitura com muito mais símbolos do que a tinta comporta (um "8" lido como "1/1024") é feita de novo, e fica a mais curta. A imagem não é guardada. Há um limite por pessoa por hora (`LEITURAS_POR_HORA`).
- **Dica escrita pela IA** (`apps/api/src/ia/dica-gerada.ts`, passo 2 do doc 09). Vale na mesma rota de dica das atividades, então a tela não muda. Só é gerada quando:
  - o servidor tem `DICAS_IA=ligado`;
  - o professor marcou "Dica escrita pela IA" na atividade;
  - a turma não é dos anos iniciais;
  - o aluno não passou de `DICAS_POR_HORA`.

  O Claude recebe só o enunciado, as linhas e o tipo de erro. O filtro troca pela pronta a dica que:
  - traz o gabarito;
  - traz um sinal de igual;
  - traz um número de fora do enunciado e das linhas;
  - não é pergunta;
  - passa de 280 caracteres.

  O prazo é de 6 s, e qualquer falha cai na dica pronta. O professor vê no painel o que o Claude escreveu, inclusive o que o filtro recusou. O registro do servidor guarda modelo, tokens e custo, sem dados do aluno.
- **Revisão lógica** (erros que a álgebra não vê): o contrato continua em `sistema/trabalhadores/correcao/ia.py` (`validar`, `juntar`), ainda sem rota.

**Testar com o modelo da equipe no próprio computador** (sem banco, sem login, só desenvolvimento):

1. Suba o modelo do protótipo Atlas Ink (llama-server na porta 8081; `C:\codigos\atlas-ink\start_demo.ps1` faz isso).
2. `pnpm --filter @atlas/api teste-ia`: o servidor de teste (`apps/api/src/servidor-teste-ia.ts`) responde em 127.0.0.1:3000 às rotas de IA do caderno com os mesmos módulos do servidor de verdade. Ele não entra no pacote de produção.
3. `pnpm --filter web dev`: o Vite encaminha `/v1` para a porta 3000. No caderno livre, a leitura da caneta e a dica do erro passam a vir do modelo. O terminal do servidor de teste mostra cada leitura e cada dica, com o tempo e a recusa do filtro.

No servidor de verdade, `DICAS_IA=proprio` com `DICAS_URL` usa o mesmo modelo nas dicas das atividades, no lugar do Claude.

Para ligar falta (decisão do dono):

1. Conta na Anthropic e `ANTHROPIC_API_KEY` nos segredos do servidor.
2. Parecer do advogado sobre mandar linhas e imagens de alunos para fora do Brasil, e texto para escola e responsáveis.
3. O conjunto de teste de cerca de 100 linhas erradas do doc 09, para medir quantas dicas o filtro recusa e confirmar que nenhuma entrega a resposta.
4. Para a leitura própria: o leitor da equipe no ar num servidor com GPU (`LEITURA_URL`).

## Pendências conhecidas

- O traço usa a curva do protótipo; trocar por `perfect-freehand` depende de aprovar a nova dependência.
- O app ainda não tem modo escuro; a folha lê as cores das variáveis CSS e redesenha quando o esquema muda.
