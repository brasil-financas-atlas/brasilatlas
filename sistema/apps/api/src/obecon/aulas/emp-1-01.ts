import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "emp-1-01",
  titulo: "Do preço ao lucro: as contas de quem empreende",
  chamada:
    "Vender bastante não garante lucro. Quem vende brigadeiro, capinha de celular ou aula particular precisa saber três números: quanto custa cada unidade, quanto custa manter o negócio aberto e quantas unidades precisa vender para começar a ganhar.",
  minutosLeitura: 14,
  resumoParaIA:
    "Custo fixo não muda com a quantidade vendida no mês (MEI, aluguel, divulgação); custo variável cresce por unidade (ingredientes, embalagem, taxa da maquininha). Margem de contribuição = preço - custo variável. Ponto de equilíbrio Q* = custo fixo / (preço - custo variável), arredondado para cima. Ex.: brigadeiro a R$ 3, custo variável R$ 1,20, custo fixo R$ 300/mês -> margem R$ 1,80, Q* = 167; vendendo 300, lucro = 300×1,80 - 300 = R$ 240. Markup é sobre o custo; margem é sobre o preço (R$ 3 com custo R$ 1,20 -> markup 150%, margem 60%). Para margem m sobre o preço: preço = custo / (1 - m). Desconto reduz a margem de contribuição e eleva Q* (a R$ 2,50, Q* = 231). Erros: confundir faturamento com lucro, esquecer pró-labore e custos invisíveis.",
  diagramas: ["equilibrio"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Cada venda paga uma parte da conta fixa",
          texto: [
            "Cada unidade vendida deixa uma sobra: o preço menos o que ela custou para fazer. Essa sobra vai juntando até pagar os custos fixos do mês. Até ali, o negócio está no prejuízo. Depois dali, cada venda é lucro.",
            "O ponto em que a sobra acumulada empata com o custo fixo é o **ponto de equilíbrio**. É o primeiro número que todo negócio precisa saber.",
          ],
        },
      ],
    },
    {
      titulo: "Custo fixo e custo variável",
      blocos: [
        {
          tipo: "tabela",
          cabecalho: ["Tipo", "O que é", "No negócio de brigadeiro"],
          linhas: [
            ["Custo variável", "cresce com cada unidade feita", "chocolate, leite condensado, granulado, forminha: R$ 1,20 por brigadeiro"],
            ["Custo fixo", "é o mesmo no mês, vendendo pouco ou muito", "gás, divulgação, taxa mensal do MEI: R$ 300 por mês"],
          ],
        },
        {
          tipo: "p",
          texto:
            "A diferença entre o preço e o custo variável tem nome: **margem de contribuição**. É quanto cada unidade contribui para pagar o custo fixo.",
        },
        {
          tipo: "formula",
          tex: "\\text{margem de contribuição} = \\text{preço} - \\text{custo variável} = 3{,}00 - 1{,}20 = 1{,}80",
        },
        {
          tipo: "pare",
          pergunta: "O aluguel da cozinha onde os brigadeiros são feitos é custo fixo ou variável?",
          opcoes: [
            { texto: "Fixo", certa: true, porQue: "O aluguel é o mesmo vendendo 50 ou 500 brigadeiros no mês." },
            { texto: "Variável", porQue: "Variável é o que cresce com cada unidade, como o chocolate. O aluguel não muda com a quantidade." },
          ],
        },
      ],
    },
    {
      titulo: "O ponto de equilíbrio",
      blocos: [
        {
          tipo: "formula",
          tex: "Q^* = \\frac{\\text{custo fixo}}{\\text{preço} - \\text{custo variável}}",
          legenda: "Quantas unidades por mês pagam exatamente o custo fixo. Arredonde para cima: meia unidade não se vende.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: o negócio de brigadeiro",
          passos: [
            { texto: "Cada brigadeiro deixa R$ 1,80. O custo fixo é R$ 300 por mês." },
            { texto: "Ponto de equilíbrio:", tex: "Q^* = \\frac{300}{1{,}80} \\approx 166{,}7 \\;\\Rightarrow\\; 167 \\text{ brigadeiros por mês}" },
            { texto: "Vendendo 300 brigadeiros no mês:", tex: "300 \\times 1{,}80 - 300 = 540 - 300 = 240 \\text{ reais de lucro}" },
            { texto: "Vendendo 100: $100 \\times 1{,}80 - 300 = -120$. Prejuízo de R$ 120, mesmo com 100 clientes felizes." },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "equilibrio",
          acao: "ponto_equilibrio",
          titulo: "Experimente: preço, custo e o ponto de equilíbrio",
          legenda:
            "A reta verde é a receita; a laranja, o custo total, que começa no custo fixo. Onde elas se cruzam está o ponto de equilíbrio. Baixe o preço para perto do custo por unidade e veja o ponto de equilíbrio disparar.",
        },
      ],
    },
    {
      titulo: "Markup não é margem",
      blocos: [
        {
          tipo: "p",
          texto:
            "Dois números parecidos confundem muita gente que começa a vender:",
        },
        {
          tipo: "lista",
          itens: [
            "**Markup** é quanto se soma **sobre o custo**: $(3{,}00 - 1{,}20) / 1{,}20 = 150\\%$.",
            "**Margem** é quanto do **preço** sobra: $(3{,}00 - 1{,}20) / 3{,}00 = 60\\%$.",
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "O erro de quem quer 50% de margem",
          texto: [
            "Para ter 50% de margem, muita gente multiplica o custo por 1,5. Com custo de R$ 1,20, isso dá R$ 1,80. Mas aí sobram R$ 0,60 de R$ 1,80: a margem é só 33%.",
            "O certo é dividir: $\\text{preço} = \\text{custo} / (1 - \\text{margem}) = 1{,}20 / 0{,}5 = 2{,}40$. Confira: sobram R$ 1,20 de R$ 2,40, ou seja, 50%.",
          ],
        },
      ],
    },
    {
      titulo: "Desconto custa mais do que parece",
      blocos: [
        {
          tipo: "p",
          texto:
            "Baixar o preço de R$ 3,00 para R$ 2,50 parece só 17% de desconto. Mas a margem de contribuição cai de R$ 1,80 para R$ 1,30, quase 28% a menos. O ponto de equilíbrio vai de 167 para $300 / 1{,}30 \\approx 230{,}8$, ou seja, 231 brigadeiros. O desconto só vale a pena se trouxer clientes suficientes para cobrir essa diferença.",
        },
        {
          tipo: "pare",
          pergunta: "Se o custo do chocolate sobe e o custo variável passa de R$ 1,20 para R$ 1,50, sem mudar o preço, o ponto de equilíbrio:",
          opcoes: [
            { texto: "Sobe", certa: true, porQue: "A margem de contribuição cai para R$ 1,50, então é preciso vender mais: $300 / 1{,}50 = 200$ brigadeiros." },
            { texto: "Cai", porQue: "Custo maior por unidade deixa menos sobra por venda: é preciso vender mais, não menos." },
            { texto: "Não muda, porque o custo fixo é o mesmo", porQue: "O ponto de equilíbrio depende também da margem de contribuição, que caiu." },
          ],
        },
      ],
    },
    {
      titulo: "Cuidado comum",
      blocos: [
        {
          tipo: "lista",
          itens: [
            "Esquecer custos \"invisíveis\": o gás, a embalagem, a taxa da maquininha de cartão (que é custo variável, uma porcentagem de cada venda).",
            "Não pagar o próprio trabalho. Se você não entra no custo, o negócio parece lucrar quando só está pagando você mal.",
            "Confundir faturamento (tudo que entrou) com lucro (o que sobrou depois de todos os custos).",
            "Usar markup achando que é margem.",
          ],
        },
      ],
    },
    {
      titulo: "Resumo",
      blocos: [
        {
          tipo: "lista",
          itens: [
            "Custo fixo não muda com a quantidade; custo variável cresce com cada unidade.",
            "Margem de contribuição = preço − custo variável.",
            "Ponto de equilíbrio = custo fixo ÷ margem de contribuição, arredondado para cima.",
            "Markup é sobre o custo; margem é sobre o preço. Para margem m: preço = custo ÷ (1 − m).",
            "Desconto e alta de custo aumentam o ponto de equilíbrio.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "emp-1-01-x1",
      enunciado: [
        "Bia vende pulseiras. Cada uma custa R$ 4 de material e sai por R$ 10. Os custos fixos (divulgação, taxa do MEI e frete das compras) somam R$ 450 por mês.",
        "Quantas pulseiras ela precisa vender por mês para não ter prejuízo?",
      ],
      alternativas: [
        { letra: "A", texto: "45", porQue: "Isso divide o custo fixo pelo preço. Mas cada pulseira só deixa R$ 6 depois do material." },
        { letra: "B", texto: "75", porQue: "Isso. Cada pulseira deixa $10 - 4 = 6$, e $450 / 6 = 75$." },
        { letra: "C", texto: "113", porQue: "Isso dividiria o custo fixo por R$ 4, que é o custo do material, não a sobra por pulseira." },
        { letra: "D", texto: "30", porQue: "Com 30 pulseiras a sobra é $30 \\times 6 = 180$, bem menos que os R$ 450 de custo fixo." },
        { letra: "E", texto: "150", porQue: "Isso seria com sobra de R$ 3 por pulseira. Ela sobra R$ 6." },
      ],
      correta: "B",
      resolucao: [
        "Margem de contribuição: $10 - 4 = 6$ reais por pulseira.",
        "Ponto de equilíbrio: $450 / 6 = 75$ pulseiras por mês. Alternativa **B**.",
      ],
    },
    {
      id: "emp-1-01-x2",
      enunciado: ["Um produto custa R$ 6 para fazer. A dona do negócio quer **40% de margem sobre o preço de venda**. Qual deve ser o preço?"],
      alternativas: [
        { letra: "A", texto: "R$ 8,40", porQue: "Isso é markup de 40% ($6 \\times 1{,}4$). A margem fica $2{,}40 / 8{,}40 \\approx 29\\%$." },
        { letra: "B", texto: "R$ 10,00", porQue: "Isso. $6 / (1 - 0{,}4) = 10$. Confira: sobram R$ 4 de R$ 10, ou 40%." },
        { letra: "C", texto: "R$ 9,60", porQue: "Não vem de nenhuma das contas corretas. A margem seria $3{,}60 / 9{,}60 = 37{,}5\\%$." },
        { letra: "D", texto: "R$ 2,40", porQue: "R$ 2,40 é 40% do custo, um valor abaixo do próprio custo." },
        { letra: "E", texto: "R$ 15,00", porQue: "Isso daria margem de $9 / 15 = 60\\%$." },
      ],
      correta: "B",
      resolucao: [
        "Margem sobre o preço: $(\\text{preço} - 6) / \\text{preço} = 0{,}4$, então $\\text{preço} = 6 / 0{,}6 = 10$.",
        "Conferindo: $10 - 6 = 4$, e $4 / 10 = 40\\%$. Alternativa **B**.",
      ],
    },
    {
      id: "emp-1-01-x3",
      enunciado: [
        "Voltando à Bia (pulseira a R$ 10, material R$ 4, custo fixo R$ 450 por mês), ela pensa em fazer uma promoção e vender a R$ 8.",
        "Qual passa a ser o ponto de equilíbrio?",
      ],
      alternativas: [
        { letra: "A", texto: "75 pulseiras, porque o custo fixo não mudou.", porQue: "O custo fixo é o mesmo, mas cada pulseira agora deixa só R$ 4: é preciso vender mais." },
        { letra: "B", texto: "57 pulseiras", porQue: "Isso dividiria R$ 450 pelo preço novo (R$ 8). O que paga o custo fixo é a sobra, $8 - 4$." },
        { letra: "C", texto: "113 pulseiras", porQue: "Isso. A sobra cai para $8 - 4 = 4$, e $450 / 4 = 112{,}5$, ou 113 pulseiras: 38 a mais que antes." },
        { letra: "D", texto: "90 pulseiras", porQue: "Um desconto de 20% no preço não aumenta o ponto de equilíbrio só 20%: a sobra por pulseira caiu de 6 para 4, um terço a menos." },
        { letra: "E", texto: "225 pulseiras", porQue: "Isso seria com sobra de R$ 2. A sobra é $8 - 4 = 4$." },
      ],
      correta: "C",
      resolucao: [
        "Nova margem de contribuição: $8 - 4 = 4$ reais.",
        "Ponto de equilíbrio: $450 / 4 = 112{,}5$, arredondando para cima, **113** pulseiras (antes eram 75).",
        "Um desconto de 20% no preço exigiu vender 50% a mais só para empatar. Alternativa **C**.",
      ],
    },
    {
      id: "emp-1-01-x4",
      enunciado: [
        "Diego vende sanduíches naturais a R$ 15 cada. Os ingredientes e a embalagem custam R$ 7 por sanduíche, e a maquininha de cartão cobra 5% sobre cada venda (R$ 0,75 por sanduíche). Os custos fixos do mês são R$ 580. Num mês ele vendeu 100 sanduíches.",
        "Qual foi o **faturamento** e qual foi o **lucro** de Diego nesse mês?",
      ],
      alternativas: [
        { letra: "A", texto: "Faturamento de R$ 1.500 e lucro de R$ 145.", porQue: "Isso. Faturamento: $100 \\times 15 = 1.500$. Custo variável por unidade: $7 + 0{,}75 = 7{,}75$ (margem R$ 7,25). Lucro: $100 \\times 7{,}25 - 580 = 145$." },
        { letra: "B", texto: "Faturamento de R$ 1.500 e lucro de R$ 220.", porQue: "Você esqueceu de incluir a taxa da maquininha (R$ 0,75 por sanduíche = R$ 75 no mês) nos custos variáveis." },
        { letra: "C", texto: "Faturamento de R$ 1.500 e lucro de R$ 725.", porQue: "R$ 725 ($100 \\times 7{,}25$) é a margem de contribuição total; ainda falta descontar os R$ 580 de custos fixos." },
        { letra: "D", texto: "Faturamento de R$ 1.500 e lucro de R$ 920.", porQue: "Você descontou só o custo fixo (R$ 580) e esqueceu os custos variáveis dos 100 sanduíches." },
        { letra: "E", texto: "Faturamento de R$ 725 e lucro de R$ 145.", porQue: "O lucro está certo, mas faturamento é tudo o que entrou das vendas ($100 \\times 15 = 1.500$), antes de descontar qualquer custo." },
      ],
      correta: "A",
      resolucao: [
        "Faturamento: $100 \\times 15 = 1.500$ reais.",
        "Custo variável por unidade (ingredientes + taxa da maquininha): $7{,}00 + 0{,}75 = 7{,}75$ reais.",
        "Margem de contribuição por unidade: $15{,}00 - 7{,}75 = 7{,}25$ reais.",
        "Lucro mensal: $100 \\times 7{,}25 - 580 = 725 - 580 = 145$ reais. Alternativa **A**.",
      ],
    },
    {
      id: "emp-1-01-x5",
      enunciado: [
        "Clara vende velas artesanais a R$ 25 cada. O custo variável por vela (cera, pavio, pote e etiqueta) é R$ 10, e os custos fixos mensais somam R$ 600.",
        "Quantas velas Clara precisa vender no mês para pagar os custos fixos e ter **R$ 900 de lucro**?",
      ],
      alternativas: [
        { letra: "A", texto: "40 velas", porQue: "40 velas ($600 / 15$) é o ponto de equilíbrio (lucro zero). Para lucrar R$ 900, é preciso cobrir $600 + 900 = 1.500$." },
        { letra: "B", texto: "60 velas", porQue: "60 velas ($900 / 15$) geram R$ 900 de margem de contribuição, mas R$ 600 vão para o custo fixo e o lucro fica em só R$ 300." },
        { letra: "C", texto: "100 velas", porQue: "Isso. Cada vela deixa $25 - 10 = 15$ reais; para pagar R$ 600 fixos e sobrar R$ 900, precisa de $(600 + 900) / 15 = 100$ velas." },
        { letra: "D", texto: "60 velas para o fixo e 36 para o lucro, totalizando 96 velas", porQue: "Com 96 velas, o lucro é $96 \\times 15 - 600 = 840$ reais, abaixo da meta de R$ 900." },
        { letra: "E", texto: "150 velas", porQue: "Você dividiu R$ 1.500 pelo custo variável (R$ 10) em vez de dividir pela margem de contribuição (R$ 15)." },
      ],
      correta: "C",
      resolucao: [
        "Margem de contribuição por vela: $25 - 10 = 15$ reais.",
        "Total que a margem acumulada precisa cobrir (custo fixo + lucro desejado): $600 + 900 = 1.500$ reais.",
        "Quantidade necessária: $1.500 / 15 = 100$ velas. Conferência: $100 \\times 15 - 600 = 900$ reais de lucro. Alternativa **C**.",
      ],
    },
  ],
};
