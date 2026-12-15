import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "mat-1-02",
  titulo: "Frações e decimais",
  chamada:
    "Você separou R$ 120 para material escolar e gastou R$ 30. Como escrever essa mesma parte como fração, decimal e porcentagem sem travar na hora de calcular uma taxa?",
  minutosLeitura: 11,
  resumoParaIA:
    "Fração m/n divide o todo em n partes iguais (denominador, nunca zero) e pega m partes (numerador). Equivalência central: 1/4 = 0,25 = 25/100 = 25%. Frações equivalentes representam a mesma parte do todo; simplificar divide numerador e denominador pelo mesmo número (30/120 = 1/4). O todo importa: R$ 30 é 1/4 de R$ 120, mas 1/2 de R$ 60. Frações e decimais podem ser maiores que 1 (100/80 = 5/4 = 1,25). Decimais: 0,5 = 5/10 = 0,50, diferente de 0,05 = 5/100. Converter fração em decimal: dividir numerador por denominador (3/8 = 0,375; 1/3 = 0,333... dízima periódica). Fração de uma quantia: 3/5 de R$ 200 = (200/5)×3 = R$ 120 = 0,6×200. Em finanças, 8% ao ano = 8/100 = 0,08 por real. Erros comuns: confundir 0,5 com 0,05, achar que 0,68 > 0,7, arredondar dízima cedo demais e confundir o valor em reais com a fração.",
  diagramas: ["fracoes", "porcentagem"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Três roupas para a mesma quantidade",
          texto: [
            "Os números $1/4$, $0{,}25$ e $25\\%$ são três formas de dizer exatamente a mesma coisa. Fração, decimal e porcentagem representam partes de um todo.",
            "Quem domina essa equivalência transforma qualquer taxa de juros ou desconto em uma conta direta, sem decorar regras soltas.",
          ],
        },
      ],
    },
    {
      titulo: "Frações: partes de um todo",
      blocos: [
        {
          tipo: "p",
          texto:
            "Escrever uma fração $\\frac{m}{n}$ significa dividir um total em $n$ partes iguais (**denominador**, o número de baixo) e pegar $m$ dessas partes (**numerador**, o número de cima). Se uma barra de chocolate tem 18 pedaços iguais e você come 5, comeu $\\frac{5}{18}$ e restaram $\\frac{13}{18}$.",
        },
        {
          tipo: "p",
          texto:
            "Antes de qualquer conta com fração, pergunte: **qual é o todo?** Os mesmos R$ 30 são $\\frac{1}{4}$ de R$ 120, mas são $\\frac{1}{2}$ de R$ 60. O valor em reais não mudou, mas a parte que ele representa muda quando o total muda.",
        },
        {
          tipo: "p",
          texto:
            "Uma fração também pode ser **maior que 1**. Se um projeto previa gastar R$ 80 e custou R$ 100, o gasto foi $\\frac{100}{80} = \\frac{5}{4}$ do previsto: um orçamento inteiro mais um quarto dele. E o denominador **nunca** pode ser zero, porque não existe dividir um todo em zero partes.",
        },
        {
          tipo: "passos",
          titulo: "Frações equivalentes e simplificação",
          passos: [
            { texto: "No material escolar, você gastou R$ 30 de R$ 120. Dividindo numerador e denominador por 30, a parte continua igual:", tex: "\\frac{30}{120} = \\frac{30 \\div 30}{120 \\div 30} = \\frac{1}{4}" },
            { texto: "O caminho contrário também vale: multiplicar cima e baixo por 25 leva ao denominador 100:", tex: "\\frac{1}{4} = \\frac{1 \\times 25}{4 \\times 25} = \\frac{25}{100}" },
            { texto: "Logo, $\\frac{30}{120}$, $\\frac{1}{4}$ e $\\frac{25}{100}$ são **frações equivalentes**: números diferentes escritos, mas a mesma fatia do total." },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "fracoes",
          acao: "equivalentes",
          titulo: "Experimente: a mesma fatia com outros números",
          legenda:
            "Deixe 1/4 e aumente o corte: 2/8, 3/12, 25/100. A faixa pintada não muda de tamanho. Depois ponha o numerador acima do denominador para ver uma fração maior que 1.",
        },
        {
          tipo: "pare",
          pergunta: "Se você gastou R$ 45 de um orçamento de R$ 180, qual fração simplificada representa o gasto?",
          opcoes: [
            { texto: "$\\frac{1}{4}$", certa: true, porQue: "Dividindo 45 e 180 por 45, obtemos $\\frac{1}{4}$ ($45 \\times 4 = 180$)." },
            { texto: "$\\frac{1}{3}$", porQue: "Um terço de R$ 180 seria R$ 60, e não R$ 45." },
            { texto: "$\\frac{3}{4}$", porQue: "$\\frac{3}{4}$ é o que sobrou (R$ 135), não o que foi gasto (R$ 45)." },
          ],
        },
      ],
    },
    {
      titulo: "Decimais e conversões",
      blocos: [
        {
          tipo: "p",
          texto:
            "Um **decimal** escreve a mesma parte usando posições depois da vírgula. Uma casa marca décimos ($0{,}5 = \\frac{5}{10}$); duas casas marcam centésimos ($0{,}05 = \\frac{5}{100}$); três marcam milésimos. Assim, $0{,}5 = 0{,}50 = \\frac{1}{2}$, mas $0{,}5 \\neq 0{,}05$: em dinheiro, é a diferença entre 50 centavos e 5 centavos.",
        },
        {
          tipo: "p",
          texto:
            "Decimais também passam de 1 inteiro: $1{,}25 = 1 + 0{,}25$ significa um inteiro e mais um quarto, assim como R$ 1,25 é um real e 25 centavos.",
        },
        {
          tipo: "passos",
          titulo: "Da fração para o decimal e de volta",
          passos: [
            { texto: "De fração para decimal, divida o numerador pelo denominador:", tex: "\\frac{3}{4} = 3 \\div 4 = 0{,}75 \\qquad \\text{e} \\qquad \\frac{3}{8} = 3 \\div 8 = 0{,}375" },
            { texto: "De decimal para fração, leia as casas depois da vírgula e simplifique:", tex: "0{,}6 = \\frac{6}{10} = \\frac{3}{5} \\qquad \\text{e} \\qquad 0{,}125 = \\frac{125}{1.000} = \\frac{1}{8}" },
            { texto: "Nem toda divisão termina: $\\frac{1}{3} = 0{,}333\\ldots$ é uma **dízima periódica**. Em contas longas, só arredonde no resultado final." },
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Mais casas depois da vírgula não é número maior",
          texto: [
            "Muita gente acha que $0{,}68$ é maior que $0{,}7$ porque 68 é maior que 7. Mas $0{,}7 = 0{,}70$: setenta centésimos valem mais que sessenta e oito centésimos.",
            "Cuidado também com $0{,}5$ e $0{,}05$, e evite trocar $\\frac{1}{3}$ por $0{,}3$ no meio de uma conta: esse corte cedo demais acumula erro no resultado final.",
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "porcentagem",
          acao: "parte_do_todo",
          titulo: "Experimente: fração, decimal e porcentagem na grade",
          legenda:
            "Mantenha o Total em 100 e arraste a Porcentagem para 25%, depois para 50% e para 75%. Observe os quadradinhos pintados: 25 de 100 é 1/4 e 0,25; 75 de 100 é 3/4 e 0,75.",
        },
        {
          tipo: "tabela",
          cabecalho: ["Fração", "Decimal", "Porcentagem"],
          linhas: [
            ["$1/2$", "$0{,}50$", "50%"],
            ["$1/4$", "$0{,}25$", "25%"],
            ["$3/4$", "$0{,}75$", "75%"],
            ["$1/5$", "$0{,}20$", "20%"],
            ["$1/10$", "$0{,}10$", "10%"],
            ["$1/100$", "$0{,}01$", "1%"],
          ],
          legenda: "Conversões que aparecem em quase toda conta de finanças.",
        },
      ],
    },
    {
      titulo: "Fração de uma quantia e uso em finanças",
      blocos: [
        {
          tipo: "p",
          texto:
            "Em finanças, taxas de juros são frações do capital. Quando uma aplicação rende 8% ao ano, ela rende $\\frac{8}{100} = 0{,}08$ por cada real aplicado. Passar para decimal transforma o texto da taxa num número pronto para multiplicar.",
        },
        {
          tipo: "passos",
          titulo: "Quanto é 3/5 de R$ 200?",
          passos: [
            { texto: "Divida o total em 5 partes iguais:", tex: "200 \\div 5 = 40" },
            { texto: "Pegue 3 dessas partes:", tex: "3 \\times 40 = 120" },
            { texto: "Conferência pelo decimal ($\\frac{3}{5} = 0{,}6$):", tex: "0{,}6 \\times 200 = 120 \\text{ reais}" },
          ],
        },
        {
          tipo: "passos",
          titulo: "Exemplo resolvido: o projeto do Lucas",
          passos: [
            { texto: "Lucas reservou R$ 240 para peças de um projeto e já usou $\\frac{3}{8}$. Quanto vale 1 oitavo?", tex: "240 \\div 8 = 30 \\text{ reais}" },
            { texto: "Quanto ele gastou (3 partes)?", tex: "3 \\times 30 = 90 \\text{ reais}" },
            { texto: "Quanto sobrou em reais?", tex: "240 - 90 = 150 \\text{ reais}" },
            { texto: "Que fração do orçamento ainda resta? De 8 partes, usou 3, então restam 5:", tex: "\\frac{150}{240} = \\frac{5}{8}" },
            { texto: "E como decimal?", tex: "5 \\div 8 = 0{,}625" },
          ],
        },
        {
          tipo: "p",
          texto:
            "Repare na diferença entre as respostas: **R$ 150** diz *quanto dinheiro* restou; **$\\frac{5}{8}$** e **$0{,}625$** dizem *que parte* do orçamento restou. Sempre confira qual das duas perguntas o problema está fazendo.",
        },
        {
          tipo: "pare",
          pergunta: "Entre $0{,}7$ e $0{,}68$, qual número é maior?",
          opcoes: [
            { texto: "$0{,}7$", certa: true, porQue: "Escrevendo com duas casas, $0{,}7 = 0{,}70$, que é maior que $0{,}68$ (70 centésimos contra 68)." },
            { texto: "$0{,}68$", porQue: "Comparar 68 com 7 ignora as casas decimais: 7 está nos décimos (70 centésimos), enquanto 68 são 68 centésimos." },
          ],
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
            ["Fração", "Parte de um todo: numerador ÷ denominador"],
            ["Numerador", "Número de cima: quantas partes você pegou"],
            ["Denominador", "Número de baixo: em quantas partes o todo foi dividido (nunca zero)"],
            ["Decimal", "Mesma quantidade escrita com vírgula ($0{,}25$, $1{,}25$, $0{,}08$)"],
            ["Simplificação", "Dividir numerador e denominador pelo mesmo número sem mudar o valor"],
          ],
        },
        {
          tipo: "lista",
          itens: [
            "Fração, decimal e porcentagem escrevem a mesma quantidade em formatos diferentes ($\\frac{1}{4} = 0{,}25 = 25\\%$).",
            "Para ir de fração a decimal, divida o numerador pelo denominador; de decimal a porcentagem, multiplique por 100.",
            "Antes de calcular uma fração, identifique qual é o todo de referência.",
            "A próxima aula usa essas conversões para lidar com porcentagem no dia a dia.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "mat-1-02-x1",
      enunciado: [
        "Uma aplicação rendeu $0{,}08$ por cada real investido.",
        "Qual é a fração simplificada equivalente a $0{,}08$?",
      ],
      alternativas: [
        { letra: "A", texto: "$\\frac{4}{5}$", porQue: "$\\frac{4}{5} = 0{,}8$, e não $0{,}08$. Você leu centésimos como décimos." },
        { letra: "B", texto: "$\\frac{2}{25}$", porQue: "Isso. $0{,}08 = \\frac{8}{100}$; dividindo numerador e denominador por 4, chegamos a $\\frac{2}{25}$." },
        { letra: "C", texto: "$\\frac{1}{8}$", porQue: "$\\frac{1}{8} = 0{,}125$. O algarismo 8 não vai no denominador: ele é o numerador sobre 100." },
        { letra: "D", texto: "$\\frac{8}{10}$", porQue: "$\\frac{8}{10} = 0{,}8$. Como há duas casas depois da vírgula, o denominador inicial é 100, não 10." },
        { letra: "E", texto: "$\\frac{1}{25}$", porQue: "$\\frac{1}{25} = 0{,}04$. Ao simplificar $\\frac{8}{100}$ por 4, o numerador fica 2, não 1." },
      ],
      correta: "B",
      resolucao: [
        "Como $0{,}08$ tem duas casas depois da vírgula, representa 8 centésimos: $\\frac{8}{100}$.",
        "Dividindo cima e baixo por 4: $\\frac{8 \\div 4}{100 \\div 4} = \\frac{2}{25}$. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-02-x2",
      enunciado: [
        "Uma turma planejou gastar R$ 80 na decoração de uma feira, mas acabou gastando R$ 100. A fração do orçamento previsto que foi gasta é $\\frac{100}{80} = \\frac{5}{4}$.",
        "Qual decimal representa $\\frac{5}{4}$ e o que ele indica?",
      ],
      alternativas: [
        { letra: "A", texto: "$0{,}80$, indicando que sobrou dinheiro do orçamento", porQue: "$0{,}80$ seria $\\frac{80}{100}$. Aqui o gasto (100) foi maior que o previsto (80)." },
        { letra: "B", texto: "$1{,}25$, indicando um orçamento inteiro mais um quarto dele", porQue: "Isso. $5 \\div 4 = 1{,}25 = 1 + 0{,}25$: a turma gastou o orçamento todo e mais um quarto." },
        { letra: "C", texto: "$1{,}20$, indicando um quinto acima do previsto", porQue: "Um quinto é $0{,}20$, mas $5 \\div 4 = 1{,}25$. Um quarto vale $0{,}25$, não $0{,}20$." },
        { letra: "D", texto: "$0{,}25$, indicando apenas um quarto do orçamento", porQue: "$0{,}25$ é só o que passou do orçamento ($\\frac{1}{4}$), não o gasto total em relação ao previsto." },
        { letra: "E", texto: "$5{,}4$, bastando colocar vírgula entre 5 e 4", porQue: "Fração é divisão ($5 \\div 4$), não junção dos dois algarismos com vírgula." },
      ],
      correta: "B",
      resolucao: [
        "Dividimos numerador pelo denominador: $5 \\div 4 = 1{,}25$.",
        "Como $1{,}25 = 1 + 0{,}25$, o gasto corresponde a um orçamento inteiro mais um quarto dele. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-02-x3",
      enunciado: [
        "Você separou R$ 160 para comprar ingressos e lanche num passeio e gastou $\\frac{3}{8}$ desse valor.",
        "Quanto você gastou e quanto sobrou?",
      ],
      alternativas: [
        { letra: "A", texto: "Gastou R$ 20 e sobraram R$ 140", porQue: "R$ 20 é apenas $\\frac{1}{8}$ de R$ 160. Faltou multiplicar por 3 para achar $\\frac{3}{8}$." },
        { letra: "B", texto: "Gastou R$ 60 e sobraram R$ 100", porQue: "Isso. Cada oitavo vale $160 \\div 8 = 20$; três partes dão $3 \\times 20 = 60$, sobrando $160 - 60 = 100$." },
        { letra: "C", texto: "Gastou R$ 100 e sobraram R$ 60", porQue: "Você inverteu o gasto com a sobra: $\\frac{3}{8}$ são R$ 60, e $\\frac{5}{8}$ são R$ 100." },
        { letra: "D", texto: "Gastou R$ 48 e sobraram R$ 112", porQue: "R$ 48 seria $0{,}30 \\times 160$, mas $\\frac{3}{8} = 0{,}375$, e não $0{,}30$." },
        { letra: "E", texto: "Gastou R$ 80 e sobraram R$ 80", porQue: "R$ 80 seria metade ($\\frac{4}{8}$), mas o gasto foi $\\frac{3}{8}$." },
      ],
      correta: "B",
      resolucao: [
        "Valor de uma das 8 partes: $160 \\div 8 = 20$ reais.",
        "Valor gasto (3 partes): $3 \\times 20 = 60$ reais.",
        "Valor que sobra: $160 - 60 = 100$ reais. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-02-x4",
      enunciado: [
        "De um orçamento mensal de R$ 240 para transporte, Beatriz gastou R$ 72 na primeira semana.",
        "Qual fração simplificada e qual decimal representam esse gasto?",
      ],
      alternativas: [
        { letra: "A", texto: "$\\frac{3}{10}$ e $0{,}3$", porQue: "Isso. $\\frac{72}{240}$ simplifica por 24 para $\\frac{3}{10}$, e $3 \\div 10 = 0{,}3$." },
        { letra: "B", texto: "$\\frac{7}{10}$ e $0{,}7$", porQue: "$\\frac{7}{10}$ (R$ 168) é a parte que ainda resta no orçamento, não o que Beatriz gastou." },
        { letra: "C", texto: "$\\frac{3}{10}$ e $0{,}03$", porQue: "A fração está certa, mas $3 \\div 10 = 0{,}3$ (três décimos), enquanto $0{,}03$ seria três centésimos ($\\frac{3}{100}$)." },
        { letra: "D", texto: "$\\frac{1}{3}$ e $0{,}333\\ldots$", porQue: "Um terço de R$ 240 seria R$ 80, não R$ 72." },
        { letra: "E", texto: "$\\frac{10}{3}$ e $3{,}333\\ldots$", porQue: "Você dividiu o todo pela parte ($240 \\div 72$). Para achar a fração do gasto, divida a parte pelo todo." },
      ],
      correta: "A",
      resolucao: [
        "Fração do gasto: $\\frac{72}{240}$. Dividindo numerador e denominador por 24, obtemos $\\frac{3}{10}$.",
        "Em decimal: $3 \\div 10 = 0{,}3$. Alternativa **A**.",
      ],
    },
    {
      id: "mat-1-02-x5",
      enunciado: [
        "Uma equipe reservou R$ 480 para construir um protótipo. Na primeira compra, gastou $\\frac{3}{8}$ do orçamento; na segunda, gastou mais $0{,}25$ do orçamento inicial.",
        "Qual é o saldo restante em reais e como decimal do orçamento inicial?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 300 e $0{,}625$", porQue: "R$ 300 é o total gasto nas duas compras ($180 + 120$), não o saldo que sobrou." },
        { letra: "B", texto: "R$ 180 e $0{,}375$", porQue: "Isso. Primeira compra: $\\frac{3}{8} \\times 480 = 180$; segunda: $0{,}25 \\times 480 = 120$; sobram $480 - 300 = 180$, que é $\\frac{180}{480} = \\frac{3}{8} = 0{,}375$." },
        { letra: "C", texto: "R$ 225 e $0{,}469$", porQue: "Você calculou $0{,}25$ sobre o que restou (R$ 300) em vez de sobre o orçamento inicial (R$ 480), como pediu o enunciado." },
        { letra: "D", texto: "R$ 180 e $0{,}38$", porQue: "O saldo em reais está certo, mas $\\frac{180}{480} = \\frac{3}{8} = 0{,}375$ é exato; não precisa arredondar para $0{,}38$." },
        { letra: "E", texto: "R$ 120 e $0{,}25$", porQue: "R$ 120 foi só a segunda compra ($0{,}25$ de R$ 480). Falta somar os R$ 180 da primeira e subtrair do total." },
      ],
      correta: "B",
      resolucao: [
        "Primeira compra ($\\frac{3}{8}$ de R$ 480): $480 \\div 8 = 60$, e $3 \\times 60 = 180$ reais.",
        "Segunda compra ($0{,}25 = \\frac{1}{4}$ de R$ 480): $480 \\div 4 = 120$ reais.",
        "Total gasto: $180 + 120 = 300$ reais. Saldo restante: $480 - 300 = 180$ reais.",
        "Como decimal do orçamento inicial: $180 \\div 480 = \\frac{3}{8} = 0{,}375$. Alternativa **B**.",
      ],
    },
  ],
};
