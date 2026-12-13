/* Problemas de exemplo para o caderno. Mais tarde vêm das atividades que o professor cria.
   O gabarito nunca aparece na tela: serve só para conferir a resposta final.
   Armadilhas: a resposta que cada erro de raciocínio comum produz, com uma pergunta que leva o aluno a
   perceber o erro sem dar a resposta (caderno/sentido.ts). */
import type { Armadilha } from "./caderno/sentido";

export interface Problema {
  id: string;
  tema: string;
  enunciado: string;
  gabarito: string;
  /** "desafio": contas de várias etapas ou com conceito novo (logaritmo, tabela Price). */
  nivel?: "desafio";
  armadilhas?: Armadilha[];
}

export const PROBLEMAS: Problema[] = [
  {
    id: "juros-compostos-1",
    tema: "Juros compostos",
    enunciado: "Quanto R$ 2.000 viram depois de 2 anos aplicados a juros compostos de 10% ao ano?",
    gabarito: "R$ 2.420,00",
    armadilhas: [
      { valor: 2400, texto: "R$ 2.400 é o que dá com juros simples, quando os dois anos rendem só sobre os R$ 2.000. Nos juros compostos, o segundo ano rende sobre qual valor?" },
      { valor: 400, texto: "R$ 400 são os juros simples de dois anos. Nos juros compostos, o segundo ano rende sobre qual valor? E a pergunta pede só os juros ou o total?" },
      { valor: 420, texto: "R$ 420 são só os juros. A pergunta pede quanto o dinheiro vira: o total ou só o que rendeu?" },
      { valor: 2200, texto: "R$ 2.200 é o valor depois de um ano. Quantos anos o dinheiro fica aplicado?" },
    ],
  },
  {
    id: "juros-compostos-2",
    tema: "Juros compostos",
    enunciado: "Um investimento de R$ 1.000 rende 1% ao mês durante 24 meses, com juros compostos. Qual o valor final?",
    gabarito: "R$ 1.269,73",
    armadilhas: [
      { valor: 1240, texto: "R$ 1.240 é o que dá com juros simples, quando cada mês rende só sobre os R$ 1.000. Nos juros compostos, cada mês rende sobre qual valor?" },
      { valor: 269.73, texto: "R$ 269,73 são só os juros. A pergunta pede o valor final: o total ou só o que rendeu?" },
      { valor: 1010, texto: "R$ 1.010 é o valor depois de um mês. Quantos meses o dinheiro fica aplicado?" },
    ],
  },
  {
    id: "desconto-sucessivo",
    tema: "Porcentagem",
    enunciado:
      "Um produto de R$ 250 teve um desconto de 10% e, depois, mais um desconto de 5% sobre o novo preço. Qual o preço final?",
    gabarito: "R$ 213,75",
    armadilhas: [
      { valor: 212.5, texto: "Somar os descontos (10% + 5%) e tirar 15% de R$ 250 dá R$ 212,50. O segundo desconto é sobre qual preço: o original ou o que sobrou depois do primeiro?" },
      { valor: 36.25, texto: "R$ 36,25 é o total descontado. A pergunta pede o desconto ou o preço final?" },
      { valor: 225, texto: "R$ 225 é o preço depois do primeiro desconto. E o segundo desconto de 5%?" },
    ],
  },
  {
    id: "juros-reais",
    tema: "Inflação",
    enunciado:
      "Uma aplicação rendeu 12% no ano e a inflação foi de 4%. Qual foi o rendimento real, descontada a inflação?",
    gabarito: "7,69%",
    armadilhas: [
      { valor: 8, texto: "Tirar 4 de 12 é só uma aproximação. Para descontar a inflação de verdade, o que se faz com os fatores 1,12 e 1,04?" },
      { valor: 1.0769, texto: "Esse número é o fator de rendimento real. Quanto por cento ele representa?" },
    ],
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
    armadilhas: [
      { valor: 10, texto: "10 anos é o tempo para dobrar com juros simples. Com juros compostos, o dinheiro dobra mais rápido ou mais devagar?" },
      { valor: 7.2, texto: "7,2 vem da regra do 72, que é uma aproximação. O enunciado pede o cálculo com logaritmo e duas casas: o que dá a conta exata?" },
      { valor: 8, texto: "Você arredondou para um ano inteiro? O enunciado pede duas casas decimais." },
    ],
    nivel: "desafio",
  },
  {
    id: "taxa-equivalente",
    tema: "Taxa equivalente",
    enunciado: "Uma taxa de 1% ao mês, com juros compostos, equivale a quantos por cento ao ano?",
    gabarito: "12,68%",
    armadilhas: [
      { valor: 12, texto: "Multiplicar 1% por 12 é como nos juros simples. Com juros compostos, a taxa de cada mês rende sobre o quê?" },
      { valor: 1.1268, texto: "1,1268 é o fator de um ano. Quanto por cento sobra tirando o 1?" },
      { valor: 112.68, texto: "112,68% é o valor final em relação ao inicial. Quanto disso é o rendimento?" },
    ],
    nivel: "desafio",
  },
  {
    id: "parcela-price",
    tema: "Financiamento",
    enunciado:
      "Um celular de R$ 1.200 é parcelado em 6 vezes iguais, com juros de 2% ao mês pela tabela Price. Qual o valor de cada parcela?",
    gabarito: "R$ 214,23",
    armadilhas: [
      { valor: 200, texto: "R$ 200 é a parcela sem juros. Onde os 2% ao mês entram na conta?" },
      { valor: 224, texto: "Somar 2% por mês sobre R$ 1.200 é juros simples. Na tabela Price, cada parcela paga juros sobre o quê?" },
      { valor: 1285.38, texto: "Esse valor é o total pago nas 6 parcelas. A pergunta pede o total ou cada parcela?" },
    ],
    nivel: "desafio",
  },
  {
    id: "inflacao-acumulada",
    tema: "Inflação acumulada",
    enunciado: "A inflação foi de 5% em um ano e de 6% no ano seguinte. Qual foi a inflação acumulada nos dois anos?",
    gabarito: "11,3%",
    armadilhas: [
      { valor: 11, texto: "Somar 5% e 6% ignora que a inflação do segundo ano incide sobre preços que já subiram. Como os fatores 1,05 e 1,06 se combinam?" },
      { valor: 1.113, texto: "1,113 é o fator acumulado. Quanto por cento ele representa?" },
      { valor: 111.3, texto: "111,3% é o preço final em relação ao inicial. Quanto disso é a inflação?" },
    ],
    nivel: "desafio",
  },
  {
    id: "simples-ou-compostos",
    tema: "Juros simples e compostos",
    enunciado:
      "R$ 5.000 ficam aplicados por 3 anos a 8% ao ano. Quanto os juros compostos rendem a mais que os juros simples?",
    gabarito: "R$ 98,56",
    armadilhas: [
      { valor: 1298.56, texto: "R$ 1.298,56 são os juros compostos. A pergunta pede quanto eles rendem a mais que os juros simples: o que falta comparar?" },
      { valor: 6298.56, texto: "R$ 6.298,56 é quanto o dinheiro vira com juros compostos. A pergunta pede a diferença entre os juros compostos e os simples." },
      { valor: 1200, texto: "R$ 1.200 são os juros simples. A pergunta pede a diferença entre os juros compostos e os simples." },
      { valor: 6200, texto: "R$ 6.200 é quanto o dinheiro vira com juros simples. A pergunta pede a diferença entre os juros compostos e os simples." },
    ],
    nivel: "desafio",
  },
  {
    id: "parcelado-no-cartao",
    tema: "Compra parcelada",
    enunciado:
      "Uma televisão custa R$ 2.400 à vista ou 10 parcelas de R$ 276 no cartão. Quanto se paga a mais escolhendo o parcelado?",
    gabarito: "R$ 360,00",
    armadilhas: [
      { valor: 2760, texto: "R$ 2.760 é o total pago no parcelado. A pergunta pede quanto se paga a mais que à vista." },
      { valor: -360, texto: "O resultado deu negativo: a conta foi à vista menos parcelado. Quanto se paga a mais no parcelado?" },
      { valor: 276, texto: "R$ 276 é uma parcela. Quanto se paga ao todo nas 10?" },
    ],
    nivel: "desafio",
  },
  {
    id: "rotativo-do-cartao",
    tema: "Cartão de crédito",
    enunciado:
      "Uma fatura de R$ 800 não foi paga e entrou no rotativo do cartão, com juros compostos de 14% ao mês. Quanto ela vira em 3 meses?",
    gabarito: "R$ 1.185,24",
    armadilhas: [
      { valor: 1136, texto: "Somar 14% três vezes sobre R$ 800 é juros simples. No rotativo, os juros do segundo mês incidem sobre qual valor?" },
      { valor: 385.24, texto: "R$ 385,24 são só os juros. A pergunta pede quanto a fatura vira: o total ou só os juros?" },
      { valor: 912, texto: "R$ 912 é a fatura depois de um mês. E os outros dois meses?" },
    ],
    nivel: "desafio",
  },
];
