/*
 * Conceitos que aparecem nos problemas e na correção. Cada um tem uma explicação curta,
 * em linguagem de sala de aula, a fórmula (em LaTeX, mostrada com o KaTeX) e um exemplo
 * com números. Os termos são achados no texto pelos "padroes" (sem diferenciar
 * maiúscula de minúscula).
 */

export interface Conceito {
  id: string;
  titulo: string;
  padroes: RegExp[];
  explicacao: string;
  formula?: string;
  exemplo: string;
}

export const CONCEITOS: Conceito[] = [
  {
    id: "juros-compostos",
    titulo: "Juros compostos",
    padroes: [/juros compostos/i],
    explicacao:
      "Os juros de cada período entram na conta do período seguinte: o dinheiro rende sobre o que já rendeu. Por isso se multiplica pelo fator (1 + taxa) uma vez para cada período.",
    formula: "M = C \\cdot (1 + i)^{t}",
    exemplo: "R$ 1.000 a 6% ao ano por 3 anos: 1000 · 1,06³ = 1000 · 1,191016 ≈ R$ 1.191,02.",
  },
  {
    id: "juros-simples",
    titulo: "Juros simples",
    padroes: [/juros simples/i],
    explicacao:
      "Os juros são calculados sempre sobre o valor inicial: todo período rende a mesma quantia. Por isso, com o tempo, ficam abaixo dos juros compostos.",
    formula: "M = C \\cdot (1 + i \\cdot t)",
    exemplo: "R$ 5.000 a 8% ao ano por 3 anos: 5000 · (1 + 0,08 · 3) = 5000 · 1,24 = R$ 6.200.",
  },
  {
    id: "rotativo",
    titulo: "Rotativo do cartão",
    padroes: [/rotativo/i],
    explicacao:
      "Quando a fatura não é paga inteira, o que sobra vira uma dívida com juros altos, que se acumulam mês a mês como juros compostos. É um dos créditos mais caros do Brasil.",
    formula: "D = F \\cdot (1 + i)^{n}",
    exemplo: "R$ 800 a 14% ao mês por 3 meses: 800 · 1,14³ = 800 · 1,4815 ≈ R$ 1.185,24.",
  },
  {
    id: "a-vista-ou-parcelado",
    titulo: "À vista ou parcelado",
    padroes: [/à vista/i],
    explicacao:
      "Para comparar, some todas as parcelas e veja quanto passa do preço à vista. A diferença é o custo de pagar depois, mesmo quando a loja diz que não há juros.",
    formula: "\\text{a mais} = n \\cdot P - V",
    exemplo: "10 parcelas de R$ 276 somam R$ 2.760; à vista são R$ 2.400; a mais: R$ 360.",
  },
  {
    id: "porcentagem",
    titulo: "Porcentagem",
    padroes: [/por ?cento/i, /\d+(,\d+)?\s?%/],
    explicacao: "Porcentagem é uma fração de 100. Para fazer contas, troque o número por um decimal: 10% vira 0,10.",
    formula: "p\\% = \\frac{p}{100}",
    exemplo: "10% de R$ 250 é 0,10 · 250 = R$ 25.",
  },
  {
    id: "desconto-sucessivo",
    titulo: "Descontos em sequência",
    padroes: [/mais um desconto/i, /descontos? sucessivos?/i],
    explicacao:
      "O segundo desconto é calculado sobre o preço que sobrou depois do primeiro, não sobre o preço original. Por isso 10% e depois 5% não é o mesmo que 15%.",
    formula: "P = P_0 \\cdot (1 - d_1)(1 - d_2)",
    exemplo: "R$ 250 com 10% e depois 5%: 250 · 0,90 · 0,95 = R$ 213,75 (com 15% de uma vez seria R$ 212,50).",
  },
  {
    id: "rendimento-real",
    titulo: "Rendimento real",
    padroes: [/rendimento real/i, /descontada a infla[cç][aã]o/i],
    explicacao:
      "É quanto o dinheiro ganhou de poder de compra. Não basta subtrair a inflação: divide-se o fator do rendimento pelo fator da inflação.",
    formula: "r = \\frac{1 + i}{1 + \\pi} - 1",
    exemplo: "Rendeu 12% com inflação de 4%: 1,12 ÷ 1,04 − 1 = 0,0769, ou seja, 7,69% (e não 8%).",
  },
  {
    id: "inflacao-acumulada",
    titulo: "Inflação acumulada",
    padroes: [/infla[cç][aã]o acumulada/i],
    explicacao:
      "Cada ano de inflação aumenta os preços sobre os preços do ano anterior. Para juntar vários anos, multiplicam-se os fatores; somar as taxas dá um valor menor que o certo.",
    formula: "\\pi_{\\text{total}} = (1 + \\pi_1)(1 + \\pi_2) - 1",
    exemplo: "5% e depois 6%: 1,05 · 1,06 − 1 = 0,113, ou seja, 11,3% (e não 11%).",
  },
  {
    id: "inflacao",
    titulo: "Inflação",
    padroes: [/infla[cç][aã]o(?! acumulada)/i],
    explicacao: "Inflação é o aumento geral dos preços num período. Com inflação de 4%, o que custava R$ 100 passa a custar R$ 104.",
    exemplo: "Inflação de 4% ao ano: um lanche de R$ 20 vai para 20 · 1,04 = R$ 20,80.",
  },
  {
    id: "taxa-equivalente",
    titulo: "Taxa equivalente",
    padroes: [/equivale a quantos/i, /taxa equivalente/i],
    explicacao:
      "Duas taxas são equivalentes quando levam ao mesmo valor no mesmo tempo. Com juros compostos, 1% ao mês não é 12% ao ano: os juros de cada mês também rendem.",
    formula: "i_{\\text{ano}} = (1 + i_{\\text{mês}})^{12} - 1",
    exemplo: "1% ao mês: 1,01¹² − 1 = 0,1268, ou seja, 12,68% ao ano.",
  },
  {
    id: "tabela-price",
    titulo: "Tabela Price",
    padroes: [/tabela price/i, /parcelas? iguais/i, /vezes iguais/i],
    explicacao:
      "É o jeito mais comum de parcelar com juros no Brasil: todas as parcelas têm o mesmo valor, e cada uma paga um pouco dos juros e um pouco da dívida. Dividir o preço pelo número de parcelas esquece os juros.",
    formula: "P = \\frac{V \\cdot i}{1 - (1 + i)^{-n}}",
    exemplo: "R$ 1.200 em 6 vezes a 2% ao mês: 1200 · 0,02 ÷ (1 − 1,02⁻⁶) = R$ 214,23 por mês.",
  },
  {
    id: "logaritmo",
    titulo: "Logaritmo",
    padroes: [/logaritmo/i, /em quantos anos/i],
    explicacao:
      "O logaritmo descobre o expoente. Quando a incógnita está no expoente (como o tempo nos juros compostos), aplica-se o logaritmo dos dois lados para trazê-la para baixo.",
    formula: "a^{n} = b \\;\\Rightarrow\\; n = \\frac{\\log b}{\\log a}",
    exemplo: "1,1ⁿ = 2: n = log 2 ÷ log 1,1 ≈ 7,27 anos.",
  },
  {
    id: "segundo-grau",
    titulo: "Equação do 2º grau",
    padroes: [/x²/, /2º grau/i, /x\^2/],
    explicacao:
      "Tem o x ao quadrado e pode ter até duas soluções. Dá para fatorar (achar dois números com a soma e o produto certos) ou usar a fórmula de Bhaskara. Não esqueça de escrever as duas.",
    formula: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}",
    exemplo: "x² − 5x + 6 = 0: dois números com soma 5 e produto 6 são 2 e 3, então (x − 2)(x − 3) = 0 e x = 2 ou x = 3.",
  },
  {
    id: "raiz-falsa",
    titulo: "Raiz falsa",
    padroes: [/raiz quadrada/i, /raiz falsa/i],
    explicacao:
      "Elevar os dois lados ao quadrado pode criar uma solução que não serve na equação original. Por isso toda resposta deve ser testada no enunciado.",
    exemplo: "√(x + 2) = x leva a x = 2 ou x = −1. Testando x = −1: √1 = 1, que não é −1. Só x = 2 serve.",
  },
];

export interface Pedaco {
  texto: string;
  conceito?: Conceito;
}

/** Divide o texto em pedaços, marcando a primeira vez que cada conceito aparece. */
export function acharConceitos(texto: string, so?: string[]): Pedaco[] {
  const achados: { inicio: number; fim: number; conceito: Conceito }[] = [];
  for (const c of CONCEITOS) {
    if (so && !so.includes(c.id)) continue;
    for (const p of c.padroes) {
      const m = new RegExp(p.source, p.flags.replace("g", "")).exec(texto);
      if (m) {
        const inicio = m.index;
        const fim = inicio + m[0].length;
        if (!achados.some((a) => inicio < a.fim && fim > a.inicio)) achados.push({ inicio, fim, conceito: c });
        break;
      }
    }
  }
  achados.sort((a, b) => a.inicio - b.inicio);
  const pedacos: Pedaco[] = [];
  let pos = 0;
  for (const a of achados) {
    if (a.inicio > pos) pedacos.push({ texto: texto.slice(pos, a.inicio) });
    pedacos.push({ texto: texto.slice(a.inicio, a.fim), conceito: a.conceito });
    pos = a.fim;
  }
  if (pos < texto.length) pedacos.push({ texto: texto.slice(pos) });
  return pedacos;
}

export const conceitoPorId = (id: string) => CONCEITOS.find((c) => c.id === id);
