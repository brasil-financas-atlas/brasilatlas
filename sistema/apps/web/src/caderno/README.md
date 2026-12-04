# Caderno inteligente (etapa 1: digitado, sem inteligência artificial)

Rota `#/caderno` (resolução livre) e `#/caderno?problema=<id>` (problema de `src/problemas.ts`, com gabarito escondido).

O aluno escreve uma conta por linha. O verificador simbólico (`cas/cas.py`, SymPy) roda no próprio navegador pelo Pyodide, dentro de um Web Worker (`cas/casWorker.ts`), e confere cada linha contra a anterior. Nada é enviado para fora do aparelho; o rascunho fica no `localStorage`. O Pyodide vem do jsDelivr na primeira abertura.

O que ele prova:

- passo de álgebra inválido, com reconhecimento de erro de sinal ao passar um termo para o outro lado;
- passo que perde soluções (dividir por x, esquecer o negativo da raiz) e que ganha soluções (elevar ao quadrado; é só aviso);
- raiz falsa e solução esquecida na resposta final, comparando com a equação do começo;
- contas com dinheiro: vírgula decimal, `%`, `R$`, separador de milhar, tolerância de centavos, arredondamento cedo demais, porcentagem e vírgula trocadas;
- resposta final contra o gabarito do problema (sem mostrar o gabarito), o que pega erro de montagem como desconto somado em vez de sucessivo.

Uma linha que usa o resultado da linha de cima (`= 225` e depois `225 * 0,95`) vale como conta nova. Quando não consegue decidir, a linha fica como "não deu para conferir": nunca marca erro sem prova.

As dicas são perguntas prontas por tipo de erro (`dicas.ts`), sem dar a resposta. A explicação técnica fica recolhida, para o professor.

Próximos passos: escrita com caneta no canvas pautado, leitura da letra (leitor próprio da equipe), problemas vindos das atividades do professor, e o mesmo `cas.py` no trabalhador de correção do servidor.
