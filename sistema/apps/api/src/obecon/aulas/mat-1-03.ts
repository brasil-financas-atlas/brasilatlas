import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "mat-1-03",
  titulo: "Porcentagem na vida real",
  chamada:
    "Uma loja anuncia 15% de desconto num produto de R$ 200; outra diz que uma taxa subiu de 10% para 12%. Sem perguntar \"porcentagem de quê?\", fica fácil confundir o desconto, o preço final e a mudança real.",
  minutosLeitura: 13,
  resumoParaIA:
    "Porcentagem significa partes em 100 (15% = 15/100 = 0,15) e depende sempre de um valor de referência (100% é o valor original). Três perguntas: (1) X% de Y -> multiplica (0,15×200 = 30); (2) X é quantos % de Y -> parte÷total (30÷200 = 15%); (3) X é p% de qual total -> parte÷taxa (30÷0,15 = 200). Desconto de 15% em R$ 200 deixa 85%: 0,85×200 = R$ 170. Aumento de 15% leva a 115%: 1,15×200 = R$ 230. Achar o preço antes do desconto: R$ 170 após 15% off representam 85%, então 170÷0,85 = R$ 200 (não dividir por 0,15). Na variação, a base é o valor antigo: de R$ 80 para R$ 100 é +25% (20÷80), mas de R$ 100 para R$ 80 é −20% (20÷100). Subir 20% e cair 20% sobre R$ 100 dá R$ 96. Ponto percentual é diferença direta entre taxas (10% para 12% = +2 p.p., mas +20% relativo).",
  diagramas: ["porcentagem"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Pergunte sempre: porcentagem de quê?",
          texto: [
            "\"Por cento\" quer dizer \"a cada 100\": 15% de um preço significa R$ 15 em cada R$ 100 daquele valor. Porcentagem não é uma fórmula decorada, é uma proporção em relação a uma referência.",
            "Antes de calcular, descubra qual valor representa 100% e se a pergunta quer o valor da mudança ou o resultado depois da mudança.",
          ],
        },
      ],
    },
    {
      titulo: "As três perguntas da porcentagem",
      blocos: [
        {
          tipo: "p",
          texto:
            "Em uma promoção, **100%** é o preço antes do desconto. Em um reajuste de salário, **100%** é o salário antes do aumento. Quando a referência muda, o mesmo percentual produz valores em reais completamente diferentes: 20% de R$ 50 são R$ 10, mas 20% de R$ 500 são R$ 100.",
        },
        {
          tipo: "passos",
          titulo: "As três contas básicas com o exemplo de R$ 200 e R$ 30",
          passos: [
            { texto: "**Pergunta 1 (achar a parte):** quanto é 15% de R$ 200? Converta $15\\% = 0{,}15$ e multiplique:", tex: "0{,}15 \\times 200 = 30 \\text{ reais}" },
            { texto: "**Pergunta 2 (achar a porcentagem):** R$ 30 correspondem a quantos por cento de R$ 200? Divida a parte pelo total:", tex: "30 \\div 200 = 0{,}15 = 15\\%" },
            { texto: "**Pergunta 3 (achar o total):** R$ 30 são 15% de qual preço? Divida a parte pela taxa em decimal:", tex: "30 \\div 0{,}15 = 200 \\text{ reais}" },
          ],
        },
        {
          tipo: "lista",
          itens: [
            "Sabe a **porcentagem e o total** -> multiplique para achar a parte.",
            "Sabe a **parte e o total** -> divida a parte pelo total para achar a porcentagem (dividir o total pela parte responde outra coisa: quantas vezes a parte cabe no total).",
            "Sabe a **parte e a porcentagem** -> divida a parte pela taxa decimal para achar o total.",
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "porcentagem",
          acao: "parte_do_todo",
          titulo: "Experimente: como a referência muda o valor em reais",
          legenda:
            "No modo \"Parte do todo\", arraste a Porcentagem até 15% e o Total até 200 para ver R$ 30. Depois suba o Total para 400 sem mexer nos 15% e note que a parte dobra para R$ 60.",
        },
        {
          tipo: "pare",
          pergunta: "Uma mochila custa R$ 180 e está com 10% de desconto. Quanto vale o desconto e quanto você paga?",
          opcoes: [
            { texto: "Desconto de R$ 10 e preço final de R$ 170", porQue: "10% não significa R$ 10 fixos; significa R$ 10 a cada R$ 100. Em R$ 180, o desconto é $0{,}10 \\times 180 = 18$." },
            { texto: "Desconto de R$ 18 e preço final de R$ 162", certa: true, porQue: "Dez por cento de R$ 180 são $0{,}10 \\times 180 = 18$ reais, e $180 - 18 = 162$ reais." },
            { texto: "Desconto de R$ 18 e preço final de R$ 198", porQue: "Você calculou o desconto certo (R$ 18), mas somou em vez de subtrair." },
          ],
        },
      ],
    },
    {
      titulo: "Desconto, aumento e volta ao preço original",
      blocos: [
        {
          tipo: "p",
          texto:
            "Há dois caminhos para calcular um preço após desconto ou aumento. O primeiro encontra o valor em reais da mudança e depois soma ou subtrai; o segundo vai direto ao preço final usando a porcentagem que resta.",
        },
        {
          tipo: "passos",
          titulo: "Desconto e aumento de 15% sobre R$ 200",
          passos: [
            { texto: "**Desconto de 15%:** tirando 15%, restam $100\\% - 15\\% = 85\\%$ ($0{,}85$). Nos dois caminhos:", tex: "200 - 30 = 170 \\qquad \\text{ou} \\qquad 0{,}85 \\times 200 = 170 \\text{ reais}" },
            { texto: "**Aumento de 15%:** somando 15%, o valor vira $100\\% + 15\\% = 115\\%$ ($1{,}15$). Nos dois caminhos:", tex: "200 + 30 = 230 \\qquad \\text{ou} \\qquad 1{,}15 \\times 200 = 230 \\text{ reais}" },
            { texto: "**Voltar ao preço original:** um tênis sai por R$ 170 *após* 15% de desconto. Como R$ 170 são os 85% que sobraram:", tex: "170 \\div 0{,}85 = 200 \\text{ reais}" },
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Dividir pela taxa do desconto em vez da parte que sobrou",
          texto: [
            "Quando o tênis custa R$ 170 depois de 15% de desconto, um erro comum é calcular $170 \\div 0{,}15$. Isso trata o preço pago como se fosse o valor do desconto. Pergunte sempre: o valor que eu conheço representa quantos por cento do original? Aqui, 85%.",
            "Outro engano clássico é achar que subir 20% e depois cair 20% volta ao começo. Em R$ 100, subir 20% leva a R$ 120; cair 20% sobre R$ 120 tira R$ 24 e termina em **R$ 96**, porque a segunda base é maior.",
          ],
        },
      ],
    },
    {
      titulo: "Referência na variação e ponto percentual",
      blocos: [
        {
          tipo: "p",
          texto:
            "Para saber quantos por cento um preço subiu ou caiu, a referência é sempre o **valor antigo** (ele vai embaixo na divisão). Por isso, subir e descer o mesmo valor em reais não dá a mesma porcentagem.",
        },
        {
          tipo: "passos",
          titulo: "Subir de R$ 80 para R$ 100 vs. cair de R$ 100 para R$ 80",
          passos: [
            { texto: "De R$ 80 para R$ 100, a diferença é R$ 20 e a referência é o preço antigo (R$ 80):", tex: "20 \\div 80 = 0{,}25 = 25\\% \\text{ de aumento}" },
            { texto: "De R$ 100 para R$ 80, a diferença continua R$ 20, mas a referência agora é R$ 100:", tex: "20 \\div 100 = 0{,}20 = 20\\% \\text{ de queda}" },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "porcentagem",
          acao: "aumento_desconto",
          titulo: "Experimente: subir e cair a mesma porcentagem",
          legenda:
            "Com \"Uma depois da outra\" aberto em +20% e -20%, veja que R$ 100 terminam em R$ 96. Arraste as duas mudanças para +10% e -10% e confira que o preço final também fica abaixo de R$ 100.",
        },
        {
          tipo: "p",
          texto:
            "Quando comparamos **duas taxas**, existe uma diferença entre **ponto percentual** (p.p.) e **aumento percentual**. Se uma taxa de exemplo (como a Selic) passa de 10% para 12%, a subtração direta é $12\\% - 10\\% = 2$ **pontos percentuais**, e não 2%. Em aumento relativo sobre os 10% iniciais, ela subiu $2 \\div 10 = 0{,}20 = 20\\%$.",
        },
        {
          tipo: "pare",
          pergunta: "Uma taxa de juros de exemplo passou de 10% para 12%. Qual frase está correta?",
          opcoes: [
            { texto: "Subiu 2% em relação à taxa anterior", porQue: "2% de 10% seria apenas $0{,}2$ ponto percentual (indo para 10,2%). De 10% para 12% são 2 pontos percentuais." },
            { texto: "Subiu 2 pontos percentuais, o que representa um aumento relativo de 20%", certa: true, porQue: "A diferença direta é $12 - 10 = 2$ p.p., e $2 \\div 10 = 0{,}20 = 20\\%$ de aumento sobre a taxa inicial." },
            { texto: "Subiu 20 pontos percentuais", porQue: "Subir 20 pontos percentuais levaria a taxa de 10% para 30%." },
          ],
        },
      ],
    },
    {
      titulo: "Comparando promoções na prática",
      blocos: [
        {
          tipo: "p",
          texto:
            "Duas lojas vendem o mesmo fone por R$ 250. A loja A oferece 20% de desconto; a loja B oferece R$ 45 de desconto. Uma anuncia taxa e a outra anuncia valor fixo: para decidir, coloque as duas em reais finais.",
        },
        {
          tipo: "passos",
          titulo: "Qual loja tem o menor preço?",
          passos: [
            { texto: "Desconto da loja A (20% de R$ 250):", tex: "0{,}20 \\times 250 = 50 \\text{ reais}" },
            { texto: "Preço final na loja A:", tex: "250 - 50 = 200 \\text{ reais}" },
            { texto: "Preço final na loja B:", tex: "250 - 45 = 205 \\text{ reais}" },
            { texto: "Diferença entre as lojas:", tex: "205 - 200 = 5 \\text{ reais mais barato na loja A}" },
          ],
        },
        {
          tipo: "p",
          texto:
            "Em anúncios e contratos, confira sempre duas coisas: sobre qual valor a porcentagem incide e se o número mostrado é a **mudança** (quanto será retirado) ou o **resultado** (quanto você vai pagar).",
        },
      ],
    },
    {
      titulo: "Resumo",
      blocos: [
        {
          tipo: "tabela",
          cabecalho: ["Conceito", "Significado"],
          linhas: [
            ["Porcentagem", "Parte de um total medida em relação a 100"],
            ["X% de um valor", "Multiplique o valor pela taxa em decimal ($0{,}15 \\times 200 = 30$)"],
            ["Aumento percentual", "Quanto subiu dividido pelo valor antigo"],
            ["Desconto percentual", "Quanto caiu dividido pelo valor antigo"],
            ["Ponto percentual (p.p.)", "Diferença direta entre duas taxas ($10\\% \\to 12\\% = +2$ p.p.)"],
          ],
        },
        {
          tipo: "lista",
          itens: [
            "Porcentagem é proporção com base 100; identifique quem é o 100% antes da conta.",
            "Para voltar ao valor antes de um desconto de $d\\%$, divida o preço final por $(100\\% - d\\%)$ em decimal.",
            "Subir $x\\%$ e cair $x\\%$ não volta ao valor inicial porque as bases mudam.",
            "Na próxima aula, você generaliza a ideia de proporção para qualquer grandeza com a regra de três.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "mat-1-03-x1",
      enunciado: [
        "Um teclado custa R$ 250 e está com 12% de desconto para pagamento no Pix.",
        "Quanto vale o desconto em reais e qual é o preço final?",
      ],
      alternativas: [
        { letra: "A", texto: "Desconto de R$ 12 e preço final de R$ 238", porQue: "12% não são R$ 12 fixos; são R$ 12 em cada R$ 100. Em R$ 250, o desconto é $0{,}12 \\times 250 = 30$." },
        { letra: "B", texto: "Desconto de R$ 30 e preço final de R$ 220", porQue: "Isso. $0{,}12 \\times 250 = 30$ reais de desconto, e $250 - 30 = 220$ reais para pagar." },
        { letra: "C", texto: "Desconto de R$ 30 e preço final de R$ 280", porQue: "Você calculou 12% corretamente (R$ 30), mas somou em vez de descontar." },
        { letra: "D", texto: "Desconto de R$ 25 e preço final de R$ 225", porQue: "R$ 25 seria um desconto de 10%, e não de 12%." },
        { letra: "E", texto: "Desconto de R$ 20 e preço final de R$ 230", porQue: "R$ 20 corresponde a 8% de R$ 250, não a 12%." },
      ],
      correta: "B",
      resolucao: [
        "Convertemos 12% para decimal: $12 \\div 100 = 0{,}12$.",
        "Valor do desconto: $0{,}12 \\times 250 = 30$ reais.",
        "Preço final: $250 - 30 = 220$ reais (ou $0{,}88 \\times 250 = 220$). Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-03-x2",
      enunciado: [
        "Em uma escola, 45 estudantes de um total de 300 se inscreveram na oficina de finanças.",
        "Qual porcentagem do total de estudantes se inscreveu?",
      ],
      alternativas: [
        { letra: "A", texto: "15%", porQue: "Isso. Dividimos a parte pelo total: $45 \\div 300 = 0{,}15 = 15\\%$." },
        { letra: "B", texto: "45%", porQue: "45 é o número de estudantes, não a porcentagem. Só seria 45% se o total fosse 100." },
        { letra: "C", texto: "6,67%", porQue: "Você dividiu o total pela parte ($300 \\div 45 \\approx 6{,}67$). Para achar porcentagem, divida a parte pelo total." },
        { letra: "D", texto: "13,5%", porQue: "Confira a divisão: $45 \\div 300 = 0{,}15$, que dá 15%, não 13,5%." },
        { letra: "E", texto: "85%", porQue: "85% são os estudantes que *não* se inscreveram (255 de 300)." },
      ],
      correta: "A",
      resolucao: [
        "Dividimos a parte pelo total: $45 \\div 300 = 0{,}15$.",
        "Passando para porcentagem: $0{,}15 \\times 100 = 15\\%$. Alternativa **A**.",
      ],
    },
    {
      id: "mat-1-03-x3",
      enunciado: [
        "Uma taxa de juros de exemplo subiu de 8% para 10% ao ano.",
        "Qual foi a mudança em pontos percentuais e qual foi o aumento percentual relativo?",
      ],
      alternativas: [
        { letra: "A", texto: "2 pontos percentuais e 2% de aumento relativo", porQue: "A diferença direta é 2 p.p., mas 2 sobre a base inicial de 8 não é 2%: $2 \\div 8 = 0{,}25 = 25\\%$." },
        { letra: "B", texto: "2 pontos percentuais e 20% de aumento relativo", porQue: "Você dividiu 2 pela taxa final (10) em vez da taxa inicial (8). A referência é sempre o valor antigo." },
        { letra: "C", texto: "2 pontos percentuais e 25% de aumento relativo", porQue: "Isso. $10\\% - 8\\% = 2$ p.p., e $2 \\div 8 = 0{,}25 = 25\\%$ em relação à taxa anterior." },
        { letra: "D", texto: "25 pontos percentuais e 2% de aumento relativo", porQue: "Os dois conceitos foram trocados: 2 é a diferença em p.p. e 25% é o aumento relativo." },
        { letra: "E", texto: "1,25 ponto percentual e 25% de aumento relativo", porQue: "$10 \\div 8 = 1{,}25$ é o fator multiplicativo, não a diferença em pontos percentuais." },
      ],
      correta: "C",
      resolucao: [
        "Diferença direta em pontos percentuais: $10\\% - 8\\% = 2$ p.p.",
        "Aumento relativo sobre a taxa inicial (8%): $2 \\div 8 = 0{,}25 = 25\\%$. Alternativa **C**.",
      ],
    },
    {
      id: "mat-1-03-x4",
      enunciado: [
        "Depois de um desconto de 15%, um livro passou a custar R$ 136.",
        "Qual era o preço original do livro antes da promoção?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 156,40", porQue: "Você somou 15% sobre R$ 136 ($136 \\times 1{,}15 = 156{,}40$). O desconto incidiu sobre o preço original, que era maior." },
        { letra: "B", texto: "R$ 151,00", porQue: "Você somou R$ 15 fixos a R$ 136 em vez de desfazer um desconto de 15%." },
        { letra: "C", texto: "R$ 160,00", porQue: "Isso. Com 15% de desconto, R$ 136 representam 85% do original: $136 \\div 0{,}85 = 160$." },
        { letra: "D", texto: "R$ 906,67", porQue: "Você dividiu 136 por $0{,}15$, tratando o preço pago como se fosse o valor do desconto." },
        { letra: "E", texto: "R$ 155,00", porQue: "Conferindo: 15% de R$ 155 são R$ 23,25, deixando R$ 131,75, diferente de R$ 136." },
      ],
      correta: "C",
      resolucao: [
        "Se houve 15% de desconto, o preço pago (R$ 136) corresponde a $100\\% - 15\\% = 85\\%$ ($0{,}85$) do preço original.",
        "Dividindo pela fração restante: $136 \\div 0{,}85 = 160$ reais.",
        "Conferência: $15\\%$ de 160 são R$ 24, e $160 - 24 = 136$. Alternativa **C**.",
      ],
    },
    {
      id: "mat-1-03-x5",
      enunciado: [
        "Uma conta mensal de R$ 300 teve um aumento de 10% em janeiro. Em fevereiro, a empresa deu um desconto de 10% sobre o valor já reajustado.",
        "Qual é o valor da conta em fevereiro e como ele se compara ao valor inicial?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 300, exatamente igual ao valor inicial", porQue: "Aumento de 10% e desconto de 10% não se anulam porque o desconto é calculado sobre um valor maior (R$ 330)." },
        { letra: "B", texto: "R$ 297, ficando R$ 3 (ou 1%) abaixo do valor inicial", porQue: "Isso. Em janeiro vai a $300 \\times 1{,}10 = 330$; em fevereiro cai 10% de 330 (R$ 33), indo a $330 - 33 = 297$." },
        { letra: "C", texto: "R$ 303, ficando R$ 3 acima do valor inicial", porQue: "O desconto incide sobre R$ 330 (base maior), então tira mais (R$ 33) do que o aumento acrescentou (R$ 30)." },
        { letra: "D", texto: "R$ 270, ficando R$ 30 abaixo do valor inicial", porQue: "R$ 270 seria aplicar só o desconto de 10% sobre R$ 300, esquecendo o aumento de janeiro." },
        { letra: "E", texto: "R$ 290, ficando R$ 10 abaixo do valor inicial", porQue: "10% de R$ 330 são R$ 33, e $330 - 33 = 297$, não 290." },
      ],
      correta: "B",
      resolucao: [
        "Após aumento de 10% em janeiro: $300 \\times 1{,}10 = 330$ reais (subiu R$ 30).",
        "Desconto de 10% em fevereiro sobre R$ 330: $0{,}10 \\times 330 = 33$ reais.",
        "Valor em fevereiro: $330 - 33 = 297$ reais, ou R$ 3 (1%) abaixo dos R$ 300 iniciais. Alternativa **B**.",
      ],
    },
  ],
};
