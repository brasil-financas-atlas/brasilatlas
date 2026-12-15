import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "mat-2-01",
  titulo: "Porcentagem e variação",
  chamada:
    "Um preço sobe 10% num mês e mais 20% no seguinte; outro sobe 20% e depois cai 20%. Por que somar porcentagens erra o resultado, e como os fatores multiplicativos resolvem tudo em uma linha?",
  minutosLeitura: 13,
  resumoParaIA:
    "Porcentagem é razão de base 100 (25% = 0,25 = 1/4). Fator multiplicativo: acréscimo usa (1 + i); desconto usa (1 − i). Relação básica: P = base × i; i = parte/base; base = parte/i. Variações sucessivas multiplicam fatores: +10% e +20% dão 1,10 × 1,20 = 1,32 (+32%, não +30%); +20% e −20% dão 0,96 (−4%). Variação percentual: Δ% = (Vf − Vi)/Vi × 100, sempre pela base inicial. Variação média: im = (1 + i_acum)^(1/n) − 1 (+21% em 2 períodos = 10% ao período). Ponto percentual (p.p.) é diferença direta entre taxas (10% para 12% = +2 p.p., +20% relativo; 8% para 6% = −2 p.p., −25% relativo). Porcentagem de porcentagem: x% de y% = (xy/100)%. Markup incide sobre custo; margem sobre preço (custo R$ 200, markup 35% -> preço R$ 270, margem 25,93%). Inflação acumulada multiplica fatores (0,5%, 0,6%, 0,4% -> 1,51%).",
  diagramas: ["porcentagem"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Troque a soma de taxas pela multiplicação de fatores",
          texto: [
            "Em matemática financeira, toda taxa de aumento ou queda vira um **fator multiplicativo**: subir $i$ multiplica por $(1 + i)$, cair $i$ multiplica por $(1 - i)$.",
            "Quando várias variações ocorrem em sequência, você multiplica os fatores um pelo outro. É essa mesma regra que vai governar juros compostos, inflação acumulada e rentabilidade.",
          ],
        },
      ],
    },
    {
      titulo: "Fator multiplicativo e cálculo básico",
      blocos: [
        {
          tipo: "p",
          texto:
            "Porcentagem é uma razão com base 100: $25\\% = \\frac{25}{100} = 0{,}25 = \\frac{1}{4}$. Para ir ao decimal, divida por 100 (ande a vírgula duas casas para a esquerda); para voltar a porcentagem, multiplique por 100.",
        },
        {
          tipo: "p",
          texto:
            "Na forma unitária, a taxa $i$ (em decimal) entra no **fator multiplicativo**: um acréscimo de 30% usa o fator $1 + 0{,}30 = 1{,}30$; um desconto de 30% usa o fator $1 - 0{,}30 = 0{,}70$. Já a relação básica liga **parte**, **base** e **taxa** ($P = \\text{base} \\times i$).",
        },
        {
          tipo: "formula",
          tex: "VF = VP \\times (1 + i) \\qquad \\text{e} \\qquad VF = VP \\times (1 - i)",
          legenda: "$VP$ é o valor presente (inicial), $VF$ é o valor final e $i$ é a taxa em decimal.",
        },
        {
          tipo: "passos",
          titulo: "Exemplos: parte, taxa, base e variação única",
          passos: [
            { texto: "**Achar a parte:** 15% de R$ 2.400:", tex: "P = 2.400 \\times 0{,}15 = 360 \\text{ reais}" },
            { texto: "**Achar a taxa:** 12 reprovados em uma turma de 80 alunos:", tex: "i = \\frac{12}{80} = 0{,}15 = 15\\%" },
            { texto: "**Achar a base:** um desconto de 20% valeu R$ 54; qual era o preço original?", tex: "\\text{base} = \\frac{54}{0{,}20} = 270 \\text{ reais}" },
            { texto: "**Acréscimo e desconto únicos:** salário de R$ 3.000 com $+10\\%$ e mercadoria de R$ 500 com $-8\\%$:", tex: "3.000 \\times 1{,}10 = 3.300 \\qquad \\text{e} \\qquad 500 \\times 0{,}92 = 460" },
          ],
        },
        {
          tipo: "pare",
          pergunta: "Uma loja deu 25% de desconto em uma cadeira e o abatimento foi de R$ 60. Qual era o preço original?",
          opcoes: [
            { texto: "R$ 240", certa: true, porQue: "Os R$ 60 são a parte correspondente a 25% ($0{,}25$): a base é $60 \\div 0{,}25 = 240$ reais." },
            { texto: "R$ 80", porQue: "Você dividiu 60 por $0{,}75$, como se R$ 60 fosse o preço final em vez do valor do desconto." },
            { texto: "R$ 180", porQue: "R$ 180 é o preço final com desconto ($240 - 60$), não o preço original." },
          ],
        },
      ],
    },
    {
      titulo: "Variações sucessivas, variação percentual e taxa média",
      blocos: [
        {
          tipo: "p",
          texto:
            "Quando várias taxas são aplicadas em sequência, o **fator acumulado** é o produto dos fatores individuais: $(1 \\pm i_1)(1 \\pm i_2)\\cdots(1 \\pm i_n)$. Com taxas pequenas e poucos períodos a soma aproxima o resultado, mas quanto maiores as taxas e o número de períodos, mais a soma erra.",
        },
        {
          tipo: "passos",
          titulo: "Por que +10% e +20% dão 32%, e +20% e −20% não se anulam",
          passos: [
            { texto: "R$ 1.000 com aumentos de 10% e 20%:", tex: "1.000 \\times 1{,}10 \\times 1{,}20 = 1.000 \\times 1{,}32 = 1.320 \\quad (+32\\%, \\text{ não } 30\\%)" },
            { texto: "R$ 1.000 com aumento de 20% e depois desconto de 20%:", tex: "1.000 \\times 1{,}20 \\times 0{,}80 = 1.000 \\times 0{,}96 = 960 \\quad (-4\\% \\text{ líquido})" },
            { texto: "No segundo passo, o desconto de 20% incide sobre R$ 1.200 (tira R$ 240), superando o aumento de R$ 200." },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "porcentagem",
          acao: "descontos_sucessivos",
          titulo: "Experimente: variações encadeadas sobre R$ 100",
          legenda:
            "Observe dois descontos de 10% terminarem em R$ 81 (queda acumulada de 19%, não 20%). Depois arraste a 1ª mudança para +10% e a 2ª para +20% e veja o valor chegar a R$ 132.",
        },
        {
          tipo: "p",
          texto:
            "A **variação percentual** ($\\Delta\\%$) compara o valor final com o valor inicial, tomando sempre o inicial como base. Se $\\Delta\\% > 0$, houve aumento; se $< 0$, redução; se $= 0$, ficou estável.",
        },
        {
          tipo: "formula",
          tex: "\\Delta\\% = \\frac{V_{\\text{final}} - V_{\\text{inicial}}}{V_{\\text{inicial}}} \\times 100 = \\left(\\frac{V_{\\text{final}}}{V_{\\text{inicial}}} - 1\\right) \\times 100",
        },
        {
          tipo: "passos",
          titulo: "Exemplos de variação percentual e variação média",
          passos: [
            { texto: "Preço sobe de R$ 80 para R$ 92:", tex: "\\Delta\\% = \\frac{92 - 80}{80} \\times 100 = \\frac{12}{80} \\times 100 = +15\\%" },
            { texto: "Receita cai de R$ 250.000 para R$ 225.000 (e produção sobe de 400 para 460: $+15\\%$):", tex: "\\Delta\\% = \\frac{225.000 - 250.000}{250.000} \\times 100 = -10\\%" },
            { texto: "**Variação média** (taxa equivalente por período) de um acúmulo de 21% em 2 períodos:", tex: "i_m = (1 + i_{\\text{acum}})^{1/n} - 1 = (1{,}21)^{1/2} - 1 = 0{,}10 = 10\\% \\text{ ao período}" },
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Cinco erros que mais derrubam contas de variação",
          texto: [
            "1) **Somar taxas sucessivas** em vez de multiplicar fatores ($10\\% + 20\\%$ dá $32\\%$, não $30\\%$). 2) **Achar que $+x\\%$ e $-x\\%$ se cancelam**. 3) **Dividir pela base final** em $\\Delta\\%$ (de 80 para 92, fazer $12/92 = 13{,}04\\%$ está errado; o certo é $12/80 = 15\\%$).",
            "4) **Trocar a base** em descontos sucessivos ou em markup versus margem. 5) **Confundir ponto percentual com variação percentual**.",
          ],
        },
      ],
    },
    {
      titulo: "Pontos percentuais, markup, margem e finanças",
      blocos: [
        {
          tipo: "p",
          texto:
            "**Ponto percentual (p.p.)** é a diferença direta entre duas taxas; **variação percentual** divide essa diferença pela taxa inicial. Quando a taxa inicial é pequena, a variação relativa é muito maior do que a diferença em pontos percentuais.",
        },
        {
          tipo: "passos",
          titulo: "Comparando pontos percentuais e variação relativa",
          passos: [
            { texto: "Uma taxa sobe de 10% para 12%:", tex: "12\\% - 10\\% = +2 \\text{ p.p.} \\qquad \\text{e} \\qquad \\frac{2\\%}{10\\%} \\times 100 = +20\\%" },
            { texto: "A inadimplência cai de 8% para 6%:", tex: "6\\% - 8\\% = -2 \\text{ p.p.} \\qquad \\text{e} \\qquad \\frac{-2\\%}{8\\%} \\times 100 = -25\\%" },
          ],
        },
        {
          tipo: "p",
          texto:
            "Para calcular **porcentagem de porcentagem**, multiplique as taxas em decimal: $x\\%$ de $y\\%$ vale $\\frac{x \\times y}{100}\\%$. Assim, $50\\%$ de $40\\%$ de 200 é $0{,}50 \\times 0{,}40 \\times 200 = 40$. E atenção a **markup** versus **margem**: o markup incide sobre o custo, enquanto a margem incide sobre o preço de venda. Um produto de R$ 40 com markup de 60% sai por R$ 64, dando margem de $24 / 64 = 37{,}5\\%$.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: markup de 35% sobre custo de R$ 200",
          passos: [
            { texto: "Preço de venda (fator $1{,}35$ sobre o custo):", tex: "200 \\times 1{,}35 = 270 \\text{ reais}" },
            { texto: "Lucro por unidade:", tex: "270 - 200 = 70 \\text{ reais}" },
            { texto: "Margem sobre o preço de venda:", tex: "\\frac{70}{270} \\approx 0{,}2593 = 25{,}93\\%" },
          ],
        },
        {
          tipo: "pare",
          pergunta: "Se uma taxa de inadimplência cai de 8% para 6%, qual foi a queda em pontos percentuais e a queda relativa?",
          opcoes: [
            { texto: "Queda de 2 p.p. e queda relativa de 25%", certa: true, porQue: "$6 - 8 = -2$ p.p., e $-2 \\div 8 = -0{,}25 = -25\\%$ sobre a taxa inicial de 8%." },
            { texto: "Queda de 2 p.p. e queda relativa de 2%", porQue: "2% de 8% seria apenas $0{,}16$ ponto percentual, não 2 pontos inteiros." },
            { texto: "Queda de 2 p.p. e queda relativa de 33,3%", porQue: "Você dividiu 2 pela taxa final (6) em vez da taxa inicial (8)." },
          ],
        },
        {
          tipo: "p",
          texto:
            "Em finanças, os fatores aparecem em todo lugar: juros compostos de 5% ao mês multiplicam o saldo por $1{,}05$ a cada mês; rentabilidade é a variação percentual do capital (ganhar R$ 12.000 sobre R$ 100.000 é 12%); e a inflação de vários meses se acumula multiplicando os fatores mensais.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo integrado: inflação acumulada no trimestre",
          passos: [
            { texto: "Inflações mensais de 0,50%, 0,60% e 0,40% viram fatores $1{,}005$, $1{,}006$ e $1{,}004$." },
            { texto: "Multiplique os três fatores:", tex: "1{,}005 \\times 1{,}006 \\times 1{,}004 = 1{,}01507412" },
            { texto: "Subtraia 1 e passe para porcentagem:", tex: "(1{,}01507412 - 1) \\times 100 \\approx 1{,}51\\% \\quad (\\text{não } 1{,}50\\%)" },
          ],
        },
      ],
    },
    {
      titulo: "Resumo",
      blocos: [
        {
          tipo: "tabela",
          cabecalho: ["Conceito", "Fórmula (com taxa i em decimal)"],
          linhas: [
            ["Parte, taxa e base", "$P = \\text{base} \\times i$, $\\; i = \\text{parte}/\\text{base}$, $\\; \\text{base} = \\text{parte}/i$"],
            ["Acréscimo / desconto", "$VF = VP(1 + i)$ e $VF = VP(1 - i)$"],
            ["Fator acumulado", "$(1 \\pm i_1)(1 \\pm i_2)\\cdots(1 \\pm i_n)$"],
            ["Variação percentual", "$\\Delta\\% = \\frac{V_f - V_i}{V_i} \\times 100$"],
            ["Variação acumulada", "$[(1 + i_1)\\cdots(1 + i_n) - 1] \\times 100$"],
            ["Variação média por período", "$i_m = (1 + i_{\\text{acum}})^{1/n} - 1$"],
            ["Pontos percentuais", "$\\Delta\\text{ p.p.} = \\text{taxa final} - \\text{taxa inicial}$"],
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "mat-2-01-x1",
      enunciado: [
        "O preço de um fone subiu de R$ 120 para R$ 138.",
        "Qual foi a variação percentual do preço?",
      ],
      alternativas: [
        { letra: "A", texto: "13,04%", porQue: "Você dividiu o aumento (R$ 18) pelo preço final (R$ 138). A variação percentual sempre divide pelo valor inicial." },
        { letra: "B", texto: "15%", porQue: "Isso. Aumento de $138 - 120 = 18$; dividindo pela base inicial: $18 \\div 120 = 0{,}15 = 15\\%$." },
        { letra: "C", texto: "18%", porQue: "R$ 18 é o aumento em reais, não a porcentagem. Só seria 18% se o preço inicial fosse R$ 100." },
        { letra: "D", texto: "115%", porQue: "115% ($1{,}15$) é o fator multiplicativo total. A variação é o fator menos 1: 15%." },
        { letra: "E", texto: "12%", porQue: "Confira a conta: $12\\%$ de 120 seria R$ 14,40 (preço R$ 134,40), menor que R$ 138." },
      ],
      correta: "B",
      resolucao: [
        "Variação absoluta: $138 - 120 = 18$ reais.",
        "Dividindo pelo valor inicial: $\\Delta\\% = \\frac{18}{120} \\times 100 = 15\\%$. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-01-x2",
      enunciado: [
        "Uma jaqueta de R$ 500 recebe um desconto de 20% na liquidação e, no caixa, mais 10% de desconto por pagamento no Pix.",
        "Qual é o preço final e qual foi o desconto acumulado?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 350, com desconto acumulado de 30%", porQue: "Você somou $20\\% + 10\\% = 30\\%$. O segundo desconto incide sobre R$ 400, não sobre R$ 500." },
        { letra: "B", texto: "R$ 360, com desconto acumulado de 28%", porQue: "Isso. Fator acumulado: $0{,}80 \\times 0{,}90 = 0{,}72$, desconto de $28\\%$. Preço: $500 \\times 0{,}72 = 360$ reais." },
        { letra: "C", texto: "R$ 360, com desconto acumulado de 30%", porQue: "O preço R$ 360 está certo, mas o desconto foi R$ 140 sobre R$ 500, que equivale a 28%, não 30%." },
        { letra: "D", texto: "R$ 400, com desconto acumulado de 20%", porQue: "R$ 400 considera apenas o primeiro desconto de 20%; faltou aplicar os 10% do Pix." },
        { letra: "E", texto: "R$ 340, com desconto acumulado de 32%", porQue: "O fator é $0{,}80 \\times 0{,}90 = 0{,}72$ (28% de desconto), não $0{,}68$." },
      ],
      correta: "B",
      resolucao: [
        "Fatores de desconto: $1 - 0{,}20 = 0{,}80$ e $1 - 0{,}10 = 0{,}90$.",
        "Fator acumulado: $0{,}80 \\times 0{,}90 = 0{,}72$, o que representa queda de $1 - 0{,}72 = 0{,}28 = 28\\%$.",
        "Preço final: $500 \\times 0{,}72 = 360$ reais. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-01-x3",
      enunciado: [
        "Uma loja compra uma mochila por R$ 160 e aplica um markup de 25% sobre o custo para definir o preço de venda.",
        "Qual é o preço de venda e qual é a margem de lucro sobre o preço?",
      ],
      alternativas: [
        { letra: "A", texto: "Preço de R$ 200 e margem de 25%", porQue: "25% é o markup (sobre o custo R$ 160). Sobre o preço de venda (R$ 200), a margem é $40 \\div 200 = 20\\%$." },
        { letra: "B", texto: "Preço de R$ 200 e margem de 20%", porQue: "Isso. Preço: $160 \\times 1{,}25 = 200$; lucro: R$ 40; margem sobre o preço: $40 \\div 200 = 20\\%$." },
        { letra: "C", texto: "Preço de R$ 213,33 e margem de 25%", porQue: "R$ 213,33 seria o preço se a loja buscasse 25% de margem sobre o preço ($160 / 0{,}75$), não 25% de markup sobre o custo." },
        { letra: "D", texto: "Preço de R$ 185 e margem de 13,5%", porQue: "Você somou R$ 25 ao custo em vez de multiplicar por $1{,}25$." },
        { letra: "E", texto: "Preço de R$ 200 e margem de 80%", porQue: "80% ($160 / 200$) é o peso do custo no preço de venda; a margem é a fatia do lucro ($40 / 200 = 20\\%$)." },
      ],
      correta: "B",
      resolucao: [
        "Preço de venda com markup de 25%: $160 \\times 1{,}25 = 200$ reais.",
        "Lucro por mochila: $200 - 160 = 40$ reais.",
        "Margem sobre o preço de venda: $40 \\div 200 = 0{,}20 = 20\\%$. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-01-x4",
      enunciado: [
        "A taxa de juros de um financiamento de exemplo caiu de 12% para 9% ao ano.",
        "Essa redução corresponde a:",
      ],
      alternativas: [
        { letra: "A", texto: "3 pontos percentuais e queda relativa de 3%", porQue: "A diferença direta é 3 p.p., mas 3 em relação a 12 não é 3%: $3 \\div 12 = 25\\%$." },
        { letra: "B", texto: "3 pontos percentuais e queda relativa de 33,3%", porQue: "Você dividiu 3 pela taxa final (9) em vez da taxa inicial (12)." },
        { letra: "C", texto: "3 pontos percentuais e queda relativa de 25%", porQue: "Isso. $9\\% - 12\\% = -3$ p.p., e $-3 \\div 12 = -0{,}25 = -25\\%$ em relação à taxa inicial." },
        { letra: "D", texto: "25 pontos percentuais e queda relativa de 3%", porQue: "Os dois valores foram trocados: a diferença absoluta é 3 p.p. e a variação relativa é 25%." },
        { letra: "E", texto: "0,75 ponto percentual e queda relativa de 25%", porQue: "$9 \\div 12 = 0{,}75$ é o fator multiplicativo (sobraram 75% da taxa anterior), não a diferença em p.p." },
      ],
      correta: "C",
      resolucao: [
        "Diferença em pontos percentuais: $9\\% - 12\\% = -3$ p.p. (queda de 3 p.p.).",
        "Variação percentual relativa sobre a taxa inicial (12%): $\\frac{-3}{12} \\times 100 = -25\\%$. Alternativa **C**.",
      ],
    },
    {
      id: "mat-2-01-x5",
      enunciado: [
        "Um fundo de ações de R$ 1.000 subiu 30% no primeiro ano e caiu 20% no segundo ano.",
        "Qual é o saldo ao final dos dois anos e qual foi a variação acumulada?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 1.100, variação acumulada de +10%", porQue: "Você somou $+30\\% - 20\\% = +10\\%$. A queda de 20% incidiu sobre R$ 1.300, não sobre R$ 1.000." },
        { letra: "B", texto: "R$ 1.040, variação acumulada de +4%", porQue: "Isso. Fator acumulado: $1{,}30 \\times 0{,}80 = 1{,}04 \\Rightarrow +4\\%$. Saldo: $1.000 \\times 1{,}04 = 1.040$ reais." },
        { letra: "C", texto: "R$ 1.060, variação acumulada de +6%", porQue: "Confira o produto dos fatores: $1{,}30 \\times 0{,}80 = 1{,}04$, não $1{,}06$." },
        { letra: "D", texto: "R$ 940, variação acumulada de −6%", porQue: "O saldo do 1º ano (R$ 1.300) cai 20% (R$ 260), ficando em R$ 1.040, ainda acima dos R$ 1.000 iniciais." },
        { letra: "E", texto: "R$ 1.560, variação acumulada de +56%", porQue: "Você usou $1{,}20$ (alta de 20%) em vez de $0{,}80$ (queda de 20%) no segundo ano." },
      ],
      correta: "B",
      resolucao: [
        "Fator do 1º ano (alta de 30%): $1 + 0{,}30 = 1{,}30$.",
        "Fator do 2º ano (queda de 20%): $1 - 0{,}20 = 0{,}80$.",
        "Fator acumulado: $1{,}30 \\times 0{,}80 = 1{,}04$, ou seja, variação acumulada de $+4\\%$ e saldo de $1.000 \\times 1{,}04 = 1.040$ reais. Alternativa **B**.",
      ],
    },
  ],
};
