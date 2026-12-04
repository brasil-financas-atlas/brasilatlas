/* Problemas de exemplo para o caderno. Mais tarde vêm das atividades que o professor cria.
   O gabarito nunca aparece na tela: serve só para conferir a resposta final. */

export interface Problema {
  id: string;
  tema: string;
  enunciado: string;
  gabarito: string;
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
    enunciado: "Um produto de R$ 250 teve um desconto de 10% e, depois, mais um desconto de 5% sobre o novo preço. Qual o preço final?",
    gabarito: "R$ 213,75",
  },
  {
    id: "juros-reais",
    tema: "Inflação",
    enunciado: "Uma aplicação rendeu 12% no ano e a inflação foi de 4%. Qual foi o rendimento real, descontada a inflação?",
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
];
