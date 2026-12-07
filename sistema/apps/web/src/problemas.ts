/* Problemas de exemplo para o caderno. Mais tarde vêm das atividades que o professor cria.
   O gabarito nunca aparece na tela: serve só para conferir a resposta final. */

export interface Problema {
  id: string;
  tema: string;
  enunciado: string;
  gabarito: string;
  /** "desafio": contas de várias etapas ou com conceito novo (logaritmo, tabela Price). */
  nivel?: "desafio";
}

export const PROBLEMAS: Problema[] = [
  {
    id: "juros-compostos-1",
    tema: "Juros compostos",
    enunciado: "Quanto R$ 2.000 viram depois de 2 anos aplicados a juros compostos de 10% ao ano?",
    gabarito: "R$ 2.420,00",
  },
  {
    id: "juros-compostos-2",
    tema: "Juros compostos",
    enunciado: "Um investimento de R$ 1.000 rende 1% ao mês durante 24 meses, com juros compostos. Qual o valor final?",
    gabarito: "R$ 1.269,73",
  },
  {
    id: "desconto-sucessivo",
    tema: "Porcentagem",
    enunciado:
      "Um produto de R$ 250 teve um desconto de 10% e, depois, mais um desconto de 5% sobre o novo preço. Qual o preço final?",
    gabarito: "R$ 213,75",
  },
  {
    id: "juros-reais",
    tema: "Inflação",
    enunciado:
      "Uma aplicação rendeu 12% no ano e a inflação foi de 4%. Qual foi o rendimento real, descontada a inflação?",
    gabarito: "7,69%",
  },
  {
    id: "equacao-1",
    tema: "Equações",
    enunciado: "Resolva: 5x - 2 = 3x + 8.",
    gabarito: "x = 5",
  },
  {
    id: "equacao-raiz",
    tema: "Equações",
    enunciado: "Resolva: raiz quadrada de (x + 2) = x.",
    gabarito: "x = 2",
  },
  {
    id: "segundo-grau",
    tema: "Equação do 2º grau",
    enunciado: "Resolva: x² - 5x + 6 = 0.",
    gabarito: "x = 2 ou x = 3",
    nivel: "desafio",
  },
  {
    id: "juros-dobrar",
    tema: "Logaritmo e juros",
    enunciado:
      "Em quantos anos um dinheiro aplicado a juros compostos de 10% ao ano dobra de valor? Use logaritmo e arredonde para duas casas.",
    gabarito: "7,27",
    nivel: "desafio",
  },
  {
    id: "taxa-equivalente",
    tema: "Taxa equivalente",
    enunciado: "Uma taxa de 1% ao mês, com juros compostos, equivale a quantos por cento ao ano?",
    gabarito: "12,68%",
    nivel: "desafio",
  },
  {
    id: "parcela-price",
    tema: "Financiamento",
    enunciado:
      "Um celular de R$ 1.200 é parcelado em 6 vezes iguais, com juros de 2% ao mês pela tabela Price. Qual o valor de cada parcela?",
    gabarito: "R$ 214,23",
    nivel: "desafio",
  },
  {
    id: "inflacao-acumulada",
    tema: "Inflação acumulada",
    enunciado: "A inflação foi de 5% em um ano e de 6% no ano seguinte. Qual foi a inflação acumulada nos dois anos?",
    gabarito: "11,3%",
    nivel: "desafio",
  },
  {
    id: "simples-ou-compostos",
    tema: "Juros simples e compostos",
    enunciado:
      "R$ 5.000 ficam aplicados por 3 anos a 8% ao ano. Quanto os juros compostos rendem a mais que os juros simples?",
    gabarito: "R$ 98,56",
    nivel: "desafio",
  },
  {
    id: "parcelado-no-cartao",
    tema: "Compra parcelada",
    enunciado:
      "Uma televisão custa R$ 2.400 à vista ou 10 parcelas de R$ 276 no cartão. Quanto se paga a mais escolhendo o parcelado?",
    gabarito: "R$ 360,00",
    nivel: "desafio",
  },
  {
    id: "rotativo-do-cartao",
    tema: "Cartão de crédito",
    enunciado:
      "Uma fatura de R$ 800 não foi paga e entrou no rotativo do cartão, com juros compostos de 14% ao mês. Quanto ela vira em 3 meses?",
    gabarito: "R$ 1.185,24",
    nivel: "desafio",
  },
];
