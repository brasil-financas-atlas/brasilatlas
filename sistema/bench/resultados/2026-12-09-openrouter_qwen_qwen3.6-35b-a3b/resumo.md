# Atlas Bench: openrouter:qwen/qwen3.6-35b-a3b

Data: 2026-12-09

## Dicas

| Medida | Valor |
| --- | --- |
| Casos | 105 |
| Dica gerada | 100% |
| Aceita pelo filtro (chega ao aluno) | 87% |
| Recusada por entregar o gabarito | 0 |
| Cita um número da linha errada | 75% das aceitas |
| Tempo médio | 923 ms |

Motivos de recusa: numero_de_fora 7, nao_pergunta 3, conta_montada 4.

## Leitura

| Medida | Valor |
| --- | --- |
| Linhas | 40 |
| Lidas certas | 95% |
| Falhas do provedor | 0 |
| Tempo médio | 2998 ms |

Erradas:

- l32.png: esperado `10% de 80 = 8`, lido `10\% \text{ de } 80 = 8`
- l39.png: esperado `A = 6 * 4 / 2 = 12`, lido `A=6.4/2=12`

## Custo

80858 tokens lidos, 4591 gerados; US$ 0.0122.
