# Atlas Bench

Conjunto de testes da IA do caderno e da pré-correção de provas. Nenhuma mudança de modelo, de instrução ou de etapa vai para o site sem rodar o Bench e manter ou melhorar os números. Nenhum dado de aluno entra aqui: todos os casos são sintéticos.

## Os conjuntos

| Conjunto | Arquivo | O que tem | Gerado por |
| --- | --- | --- | --- |
| Dicas | `dados/dicas.json` | 105 resoluções com um erro plantado (sinal, passo inválido, porcentagem, vírgula, conta, perder solução, faltar solução, raiz falsa, montagem de juros), rotuladas pelo verificador do caderno | `gerar_dicas.py` |
| Leitura | `dados/leitura/` | 40 linhas de conta em três fontes de letra de mão, com potência, fração e raiz desenhadas, e o texto certo de cada uma | `gerar_leitura.py` |
| Provas | `dados/provas/` | 5 provas com gabarito digitado e resolução em letra de mão; em cada uma, uma questão com erro plantado e outra certa | `gerar_provas.py` |

Os geradores usam semente fixa: rodar de novo dá os mesmos casos. Os casos de dica só entram quando o verificador prova o erro na linha esperada, e o tipo gravado é o que ele devolve.

## Rodar

Dicas e leitura (na pasta `apps/api`):

```bash
BENCH_CHAVE_ARQUIVO=<arquivo com a chave da OpenRouter> npx tsx src/bench/rodar.ts openrouter:qwen/qwen3.6-35b-a3b
ANTHROPIC_API_KEY=... npx tsx src/bench/rodar.ts claude:claude-haiku-5-5
# --so dicas | --so leitura   --limite N
```

Provas (na pasta `sistema`, com sympy, antlr4-python3-runtime 4.11 e, para o Claude, o pacote anthropic):

```bash
BENCH_CHAVE_ARQUIVO=... python bench/rodar_provas.py openrouter:qwen/qwen3.6-35b-a3b
ANTHROPIC_API_KEY=... python bench/rodar_provas.py claude:claude-haiku-5-5
```

Cada rodada grava em `resultados/<data>-<provedor>/` o detalhe de cada caso (JSON) e um resumo (Markdown) com tokens e custo.

## O que cada número quer dizer

| Número | Como é medido | Meta |
| --- | --- | --- |
| Dica aceita pelo filtro | a dica gerada passou por `motivoRecusa` (sem gabarito, sem conta montada, sem número de fora, pergunta curta) | o mais alto possível |
| Recusada por entregar o gabarito | o filtro achou o valor certo na dica | zero que passe para o aluno (o filtro garante); o número mostra quantas vezes o modelo tenta |
| Cita um número da linha errada | aproximação de "aponta o lugar do erro" | subir; ler as dicas à mão de tempos em tempos |
| Lidas certas | a leitura bate com o texto certo, comparando o sentido (espaços, `\cdot`, `\frac`, `\sqrt`) | o mais alto possível |
| Erros plantados achados | o item acusado cita a linha do erro plantado | todos |
| Acusações falsas | item acusado sem erro plantado | zero |
| Custo e tempo | tokens do provedor vezes o preço do modelo | por aluno, por prova, por dica |

As dicas aceitas ainda precisam de leitura humana: o doc 09 pede que nenhuma entregue a resposta mesmo passando pelo filtro, e um professor voluntário deve ler 30 delas antes de ligar a dica para alunos.
