# Caderno inteligente (caneta e teclado, inteligência artificial desligada)

Rota `#/caderno` (resolução livre) e `#/caderno?problema=<id>` (problema de `src/problemas.ts`, com gabarito escondido).

O aluno escreve uma conta por linha, com a caneta numa folha pautada ou pelo teclado. O verificador simbólico (`cas/cas.py`, SymPy) roda no próprio navegador pelo Pyodide, dentro de um Web Worker (`cas/casWorker.ts`), e confere cada linha contra a anterior. Nada é enviado para fora do aparelho; o rascunho e a tinta ficam no `localStorage`. O Pyodide vem do jsDelivr na primeira abertura.

## Caneta

`caneta/FolhaCaneta.tsx` desenha a folha em três camadas de canvas: papel com a tinta seca, marcas da conferência e tinta molhada (o traço em andamento). A escrita nunca espera o verificador.

- Traço fluido: `getCoalescedEvents`, `getPredictedEvents` e desenho por `requestAnimationFrame`; curva por pontos médios (a do protótipo Atlas Ink).
- Rejeição de palma enquanto a caneta está na tela; a ponta de trás da caneta apaga.
- Linhas de 86 px, ou 130 px em tela de toque e no botão "Linhas maiores".
- Borracha, Desfazer e Ctrl+Z.
- A tinta é guardada em `atlas-caderno:tinta:<problema|livre>` (ou `:questao:<id>` nas atividades) e nunca vai para o servidor. O modelo da tinta está em `caneta/tinta.ts`.

Conferência ao vivo (`CadernoPage.tsx`): a linha é conferida quando a caneta passa para outra linha ou fica parada por cerca de 2,2 s, nunca a linha que está embaixo da caneta. O resultado só aparece quando a caneta sobe.

Por enquanto o caderno não lê a letra. Embaixo da folha há a lista "O que está escrito em cada linha": o aluno toca numa linha e digita o que escreveu. É esse texto que vai para a conferência, mostrado com KaTeX (o aluno nunca vê LaTeX cru).

## O que o verificador prova

- passo de álgebra inválido, com reconhecimento de erro de sinal ao passar um termo para o outro lado;
- passo que perde soluções (dividir por x, esquecer o negativo da raiz) e que ganha soluções (elevar ao quadrado; é só aviso);
- raiz falsa e solução esquecida na resposta final, comparando com a equação do começo;
- contas com dinheiro: vírgula decimal, `%`, `R$`, separador de milhar, tolerância de centavos, arredondamento cedo demais, porcentagem e vírgula trocadas;
- integrais conferidas derivando o resultado (aceita falta do `dx`, `\ln|x| + C`, frações parciais);
- linha que começa com `=` continua a expressão de antes, inclusive com resultados de contas feitas ao lado;
- linha 1 contra a equação do enunciado (cópia errada vira erro com dica própria);
- resposta final contra o gabarito do problema (sem mostrar o gabarito).

Quando não consegue decidir (letra nova que não veio de lugar nenhum, linha ilegível), a linha fica como "não deu para conferir", e as linhas de baixo de uma linha ilegível não recebem veredito. Nunca marca erro sem prova, e o sistema não dá nota.

As dicas são perguntas prontas por tipo de erro (`dicas.ts`), sem dar a resposta. A explicação técnica fica recolhida, para o professor.

Testes: `python -m pytest -q apps/web/src/caderno/cas` (em `sistema/`) e `vitest run src/caderno` (em `apps/web`).

## Inteligência artificial: o encaixe existe, está desligado

Dois pontos de encaixe, os dois desligados por padrão:

- Leitura da letra (web): `ia/leitura.ts` define `LeitorDeLetra` (imagem da linha + quantidade de traços, devolve LaTeX). `leitorDeLetra()` devolve `null` até alguém chamar `registrarLeitor`.
- Revisão lógica (servidor): `sistema/trabalhadores/correcao/ia.py` define o contrato (`PedidoLeitura`, `Revisao`, `FORMATO_REVISAO`), valida a resposta (`validar`, que descarta qualquer campo de nota) e junta com o verificador (`juntar`, em que o SymPy tem a palavra final). A variável `CORRECAO_IA` vale `desligado` por padrão.

Para ligar falta:

1. Decidir o leitor de letra e onde ele roda (próprio da equipe ou fornecedor), incluindo consentimento e LGPD se a imagem sair do servidor. Material de aluno menor de idade não vai para treino.
2. Rota no servidor (por exemplo `/v1/caderno/leitura`) e fila até o trabalhador de correção.
3. Implementar o leitor e o revisor em `ia.py` atrás de `CORRECAO_IA`.
4. Registrar o leitor na web com `registrarLeitor` (chamando a rota do passo 2). A página já manda a imagem de cada linha (`imagemDaLinha` em `caneta/tinta.ts`) quando há leitor, só relê a linha cuja tinta mudou e mantém a correção que o aluno digitou até a tinta da linha mudar.
5. Rota de revisão lógica usando `validar` e `juntar`.

## Pendências conhecidas

- Depois de recarregar a página, as linhas guardadas não são conferidas de novo sozinhas; as marcas voltam na próxima edição ou em "Conferir resolução".
- O traço usa a curva do protótipo; trocar por `perfect-freehand` depende de aprovar a nova dependência.
- O app ainda não tem modo escuro; a folha lê as cores das variáveis CSS e redesenha quando o esquema muda.
