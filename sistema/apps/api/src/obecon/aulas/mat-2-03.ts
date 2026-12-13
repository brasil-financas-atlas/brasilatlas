import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "mat-2-03",
  titulo: "Inflação e juros reais",
  chamada:
    "Seu investimento rendeu 7,5% no ano, mas os preços subiram 9,2%. O saldo em reais cresceu, porém o que você consegue comprar encolheu: como separar ganho nominal de ganho real?",
  minutosLeitura: 13,
  resumoParaIA:
    "Inflação é alta generalizada e persistente dos preços (deflação é queda). Índice de preços (IPCA, INPC, IGP-DI, IGP-M, IPC-Fipe): I = Pn/P(n-1) − 1. Acumulada multiplica fatores: I_acum = prod(1+Ik) − 1 (2,8%, 1,4% e 3,0% dão 7,37%; equivalente mensal Iq = (1+I)^(1/q) − 1 ≈ 2,40%). Deflação entra como fator < 1. Indexar: VF = VP(1+I); deflacionar: VP = VF/(1+I). Taxa de desvalorização da moeda: TDM = I/(1+I) (inflação de 40% dá TDM = 28,57%; de 100%, TDM = 50%). Equação de Fisher: (1 + i) = (1 + r)(1 + I), r = (1+i)/(1+I) − 1 (12,8% nominal e 9,2% inflação -> r ≈ 3,30%; 7,5% e 9,2% -> r ≈ −1,56%). Ex ante usa inflação esperada; ex post, a realizada. Fisher generalizada multiplica riscos: (1+i) = prod(1+qk)(1+r). Títulos indexados (Tesouro IPCA+, TIPS) e breakeven ≈ y_nom − y_real. Erros: somar inflações, subtrair em vez de usar Fisher, confundir inflação com TDM.",
  diagramas: ["inflacao"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Mais reais na conta nem sempre compram mais coisas",
          texto: [
            "**Inflação** é a alta generalizada e persistente dos preços; **deflação** é a queda generalizada. Um ganho em reais é apenas **nominal**.",
            "Para saber se seu poder de compra cresceu, você precisa dividir o fator do rendimento pelo fator da inflação usando a **equação de Fisher**, e não apenas subtrair as duas taxas.",
          ],
        },
      ],
    },
    {
      titulo: "Índices, inflação acumulada e taxas equivalentes",
      blocos: [
        {
          tipo: "p",
          texto:
            "Uma taxa de juros costuma remunerar três coisas: o risco de crédito, a inflação esperada e o custo de oportunidade do capital. O juro real **ex ante** usa a inflação esperada na hora da decisão; o **ex post** usa a inflação que de fato ocorreu.",
        },
        {
          tipo: "p",
          texto:
            "Um **índice de preços** acompanha o custo de uma cesta de bens e serviços. No Brasil, os principais são **IPCA** e **INPC** (IBGE), **IGP-DI** e **IGP-M** (FGV) e **IPC-Fipe**. Cada um usa cesta, região e público próprios; escolha sempre o índice previsto no contrato.",
        },
        {
          tipo: "formula",
          tex: "I = \\frac{P_n}{P_{n-1}} - 1 \\qquad \\text{e} \\qquad I_{\\text{acum}} = (1 + I_1)(1 + I_2)\\cdots(1 + I_n) - 1",
          legenda: "A taxa equivalente em $q$ subperíodos iguais é $I_q = (1 + I)^{1/q} - 1$. Em caso de deflação, a taxa negativa entra como fator menor que 1.",
        },
        {
          tipo: "passos",
          titulo: "Exemplos: variação do índice, trimestre acumulado e deflação",
          passos: [
            { texto: "Um índice sobe de $1.009{,}67$ para $1.152{,}63$:", tex: "I = \\frac{1.152{,}63}{1.009{,}67} - 1 \\approx 0{,}1416 = 14{,}16\\%" },
            { texto: "Inflações mensais de $2{,}8\\%$, $1{,}4\\%$ e $3{,}0\\%$ acumuladas no trimestre:", tex: "(1{,}028)(1{,}014)(1{,}03) - 1 \\approx 7{,}37\\% \\quad (\\text{taxa mensal equivalente: } 1{,}0737^{1/3} - 1 \\approx 2{,}40\\%)" },
            { texto: "Com um mês de deflação ($7{,}2\\%$, $2{,}9\\%$ e $-1{,}2\\%$):", tex: "(1{,}072)(1{,}029)(0{,}988) - 1 \\approx 8{,}99\\%" },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "inflacao",
          acao: "acumulada",
          titulo: "Experimente: acumular multiplicando contra somar os meses",
          legenda:
            "No modo \"Inflação acumulada\", suba a Inflação por mês até 1,5% e os Meses até 24. Compare a barra cinza (soma simples) com a barra verde (acumulada) e veja a distância crescer quanto mais meses passam.",
        },
        {
          tipo: "pare",
          pergunta: "Se a inflação foi de 1% em cada um de dois meses seguidos, qual é a inflação acumulada no bimestre?",
          opcoes: [
            { texto: "Exatamente 2,00%", porQue: "2,00% é a soma simples. Os preços do segundo mês sobem 1% sobre preços que já tinham subido 1%." },
            { texto: "2,01%", certa: true, porQue: "Multiplicando os fatores: $1{,}01 \\times 1{,}01 - 1 = 1{,}0201 - 1 = 2{,}01\\%$." },
            { texto: "1,01%", porQue: "$1{,}01$ é o fator de apenas um mês (1%). Em dois meses, elevamos ao quadrado." },
          ],
        },
      ],
    },
    {
      titulo: "Indexação, deflacionamento e desvalorização da moeda",
      blocos: [
        {
          tipo: "p",
          texto:
            "**Indexar** é corrigir um valor passado para preços de hoje: $VF_{\\text{indexado}} = VP(1 + I)$. **Deflacionar** é trazer um valor futuro para a moeda de uma data-base: $VP = \\frac{VF}{1 + I}$. Só assim dá para comparar valores de datas diferentes em poder de compra constante.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: imóvel comprado por R$ 60.000 e vendido por R$ 80.000 com 40% de inflação",
          passos: [
            { texto: "Ganho nominal em reais:", tex: "\\frac{80.000}{60.000} - 1 \\approx 33{,}33\\%" },
            { texto: "Custo corrigido pela inflação de 40% (na moeda da venda):", tex: "60.000 \\times 1{,}40 = 84.000 \\text{ reais}" },
            { texto: "Ganho real:", tex: "\\frac{80.000}{84.000} - 1 \\approx -4{,}76\\%" },
            { texto: "Houve lucro nominal de R$ 20.000, mas perda real de R$ 4.000 na moeda da venda (ou R$ 2.857,14 na moeda da compra, pois $80.000 / 1{,}40 \\approx 57.142{,}86$)." },
          ],
        },
        {
          tipo: "p",
          texto:
            "Não confunda inflação com **taxa de desvalorização da moeda (TDM)**. A inflação mede quanto os preços sobem; a TDM mede que fração do poder de compra original se perdeu:",
        },
        {
          tipo: "formula",
          tex: "TDM = \\frac{I}{1 + I}",
          legenda: "Com inflação de 40%, $TDM = 0{,}40 / 1{,}40 \\approx 28{,}57\\%$. Com inflação de 100%, os preços dobram e cada real compra metade ($TDM = 50\\%$).",
        },
        {
          tipo: "passos",
          titulo: "Exemplo salarial: salário de R$ 1.000 e inflação de 40%",
          passos: [
            { texto: "Para manter o mesmo poder de compra, o salário precisaria ir para $1.000 \\times 1{,}40 = 1.400$ reais." },
            { texto: "Com reajuste de 50% (vai a R$ 1.500), o ganho real é:", tex: "\\frac{1.500}{1.400} - 1 \\approx +7{,}14\\%" },
            { texto: "Com reajuste de 25% (vai a R$ 1.250), a perda real é:", tex: "\\frac{1.250}{1.400} - 1 \\approx -10{,}71\\%" },
          ],
        },
      ],
    },
    {
      titulo: "Equação de Fisher, riscos e títulos indexados",
      blocos: [
        {
          tipo: "p",
          texto:
            "A **equação de Fisher** liga a taxa nominal ($i$), a taxa real ($r$) e a inflação ($I$) no mesmo período. A aproximação $r \\approx i - I$ ignora o termo cruzado $r \\cdot I$: serve só para taxas bem baixas e erra cada vez mais quando as taxas sobem.",
        },
        {
          tipo: "formula",
          tex: "1 + i = (1 + r)(1 + I) \\quad \\Rightarrow \\quad r = \\frac{1 + i}{1 + I} - 1",
        },
        {
          tipo: "passos",
          titulo: "Juro real positivo, negativo e Fisher generalizada",
          passos: [
            { texto: "Rendimento nominal de $12{,}8\\%$ com inflação de $9{,}2\\%$:", tex: "r = \\frac{1{,}128}{1{,}092} - 1 \\approx +3{,}30\\%" },
            { texto: "Rendimento nominal de $7{,}5\\%$ com inflação de $9{,}2\\%$ (juro real negativo):", tex: "r = \\frac{1{,}075}{1{,}092} - 1 \\approx -1{,}56\\%" },
            { texto: "**Fisher generalizada** (múltiplos riscos: $0{,}5\\%$ inflação, $2\\%$ inadimplência, $1\\%$ atraso e $0{,}5\\%$ retorno real):", tex: "1 + i = (1{,}005)(1{,}02)(1{,}01)(1{,}005) \\;\\Rightarrow\\; i \\approx 4{,}05\\% \\text{ ao mês}" },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "inflacao",
          acao: "juro_real_positivo",
          titulo: "Experimente: reais na conta contra poder de compra",
          legenda:
            "No modo \"Juro real\", arraste o Rendimento no ano para 3% e a Inflação no ano para 6%. Veja a barra \"Daqui a 1 ano\" ficar acima de R$ 1.000, enquanto \"Em preços de hoje\" cai abaixo de R$ 1.000 e fica vermelha.",
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Subtrair a inflação e confundir inflação com TDM",
          texto: [
            "No exemplo do imóvel (+33,33% nominal com 40% de inflação), subtrair daria $-6{,}67\\%$, mas a perda real exata pela equação de Fisher é $-4{,}76\\%$. Sempre divida $(1 + i)$ por $(1 + I)$.",
            "E lembre: inflação de 100% não zera o dinheiro — ela reduz o poder de compra à metade ($TDM = 1 / 2 = 50\\%$).",
          ],
        },
        {
          tipo: "p",
          texto:
            "Títulos **nominais** prometem um valor fixo em reais e sofrem se a inflação surpreender para cima. Títulos **indexados**, como o **Tesouro IPCA+** (NTN-B) no Brasil e os **TIPS** nos EUA, corrigem o valor pela inflação e pagam uma taxa real contratada (na venda antecipada, o retorno também depende da marcação a mercado).",
        },
        {
          tipo: "p",
          texto:
            "A **inflação implícita** (*breakeven inflation*) é aproximadamente a diferença entre a taxa de um título nominal e a taxa real de um título indexado de prazo parecido: $\\pi_{\\text{breakeven}} \\approx y_{\\text{nominal}} - y_{\\text{real}}$. Com taxas de exemplo de $11{,}5\\%$ (nominal) e $6{,}0\\%$ (indexado), o *breakeven* fica perto de $5{,}5\\%$. Se a inflação realizada passar disso, o indexado tende a vencer; abaixo, o nominal tende a vencer. Essa diferença também embute prêmios de risco, liquidez e tributação, então não é uma previsão pura.",
        },
        {
          tipo: "pare",
          pergunta: "Se um título nominal de exemplo paga 11,5% ao ano e um título indexado de mesmo prazo paga IPCA + 6,0% ao ano, o que tende a acontecer se a inflação ficar em 7% ao ano?",
          opcoes: [
            { texto: "O título indexado tende a render mais", certa: true, porQue: "Com inflação de 7%, acima do breakeven aproximado de 5,5%, o indexado entrega cerca de $1{,}07 \\times 1{,}06 - 1 = 13{,}42\\%$, acima de 11,5%." },
            { texto: "O título nominal tende a render mais", porQue: "O nominal fica travado em 11,5%; como a inflação superou o breakeven, o indexado passa na frente." },
            { texto: "Os dois rendem exatamente igual", porQue: "Eles empatariam perto do breakeven (aproximadamente 5,2% exatos pela equação de Fisher, ou 5,5% na aproximação)." },
          ],
        },
      ],
    },
    {
      titulo: "Resumo",
      blocos: [
        {
          tipo: "tabela",
          cabecalho: ["Conceito", "Fórmula"],
          linhas: [
            ["Taxa de inflação", "$I = P_n / P_{n-1} - 1$"],
            ["Inflação acumulada e equivalente", "$I_{\\text{acum}} = \\prod (1+I_k) - 1$ e $I_q = (1+I)^{1/q} - 1$"],
            ["Indexação e deflacionamento", "$VF = VP(1+I)$ e $VP = VF / (1+I)$"],
            ["Desvalorização da moeda (TDM)", "$TDM = I / (1+I)$"],
            ["Equação de Fisher (exata)", "$1+i = (1+r)(1+I) \\;\\Rightarrow\\; r = \\frac{1+i}{1+I} - 1$"],
            ["Fisher generalizada", "$1+i = \\prod (1+q_k)(1+r)$"],
            ["Breakeven aproximado", "$\\pi_{\\text{breakeven}} \\approx y_{\\text{nominal}} - y_{\\text{real}}$"],
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "mat-2-03-x1",
      enunciado: [
        "Um índice de preços passou de 200 pontos para 216 pontos em um ano.",
        "Qual foi a taxa de inflação medida por esse índice no período?",
      ],
      alternativas: [
        { letra: "A", texto: "8%", porQue: "Isso. $I = 216 / 200 - 1 = 1{,}08 - 1 = 0{,}08 = 8\\%$." },
        { letra: "B", texto: "16%", porQue: "16 é a diferença em pontos do índice, não a porcentagem. Dividindo 16 pela base 200, dá 8%." },
        { letra: "C", texto: "7,41%", porQue: "Você dividiu 16 pelo índice final (216) em vez do índice inicial (200)." },
        { letra: "D", texto: "108%", porQue: "$108\\%$ ($1{,}08$) é o fator acumulado; a taxa de inflação desconta 1: 8%." },
        { letra: "E", texto: "4%", porQue: "Confira: $216 - 200 = 16$, e $16 \\div 200 = 0{,}08$, ou 8%." },
      ],
      correta: "A",
      resolucao: [
        "Aplicamos $I = \\frac{P_n}{P_{n-1}} - 1 = \\frac{216}{200} - 1 = 1{,}08 - 1 = 0{,}08 = 8\\%$. Alternativa **A**.",
      ],
    },
    {
      id: "mat-2-03-x2",
      enunciado: [
        "Uma aplicação rendeu 10% no ano (taxa nominal de exemplo), enquanto a inflação do mesmo período foi de 5%.",
        "Qual foi o juro real exato pela equação de Fisher?",
      ],
      alternativas: [
        { letra: "A", texto: "5,00%", porQue: "5,00% é a subtração aproximada ($10\\% - 5\\%$). A equação de Fisher divide os fatores: $1{,}10 / 1{,}05 - 1$." },
        { letra: "B", texto: "4,76%", porQue: "Isso. $r = 1{,}10 / 1{,}05 - 1 \\approx 1{,}04762 - 1 = 4{,}76\\%$." },
        { letra: "C", texto: "5,25%", porQue: "O juro real é menor que $i - I$ quando ambos são positivos, porque a inflação também corrói os juros ganhos." },
        { letra: "D", texto: "15,50%", porQue: "Você multiplicou $(1{,}10)(1{,}05) - 1$ em vez de dividir. A inflação desconta do retorno nominal." },
        { letra: "E", texto: "−4,55%", porQue: "Você inverteu a fração ($1{,}05 / 1{,}10 - 1$). Como o nominal (10%) superou a inflação (5%), o real é positivo." },
      ],
      correta: "B",
      resolucao: [
        "Pela equação de Fisher: $r = \\frac{1 + i}{1 + I} - 1 = \\frac{1{,}10}{1{,}05} - 1 \\approx 0{,}04762$, ou **4,76%**. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-03-x3",
      enunciado: [
        "Em um país com inflação acumulada de 25% em um período, qual é a **taxa de desvalorização da moeda (TDM)**?",
      ],
      alternativas: [
        { letra: "A", texto: "25%", porQue: "25% é a alta dos preços ($I$), não a queda do poder de compra ($TDM = I / (1 + I)$)." },
        { letra: "B", texto: "20%", porQue: "Isso. $TDM = 0{,}25 / 1{,}25 = 0{,}20 = 20\\%$. Com preços 25% mais altos, cada real compra $1/1{,}25 = 80\\%$ do que comprava antes." },
        { letra: "C", texto: "80%", porQue: "80% é o poder de compra que *restou* ($1 / 1{,}25$), e não a parcela que se perdeu (20%)." },
        { letra: "D", texto: "33,33%", porQue: "33,33% seria a TDM se a inflação fosse de 50% ($0{,}50 / 1{,}50$)." },
        { letra: "E", texto: "12,5%", porQue: "A TDM não é metade da inflação; ela é $I / (1 + I) = 0{,}25 / 1{,}25 = 20\\%$." },
      ],
      correta: "B",
      resolucao: [
        "Usamos $TDM = \\frac{I}{1 + I} = \\frac{0{,}25}{1{,}25} = 0{,}20 = 20\\%$.",
        "Na prática, o que custava R$ 100 passou a custar R$ 125; com R$ 100 hoje você compra $100 / 125 = 80\\%$ da cesta, perdendo **20%**. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-03-x4",
      enunciado: [
        "Em três meses seguidos, um índice de preços variou $+2\\%$, $+3\\%$ e $-1\\%$ (deflação no terceiro mês).",
        "Qual foi a variação acumulada aproximada no trimestre?",
      ],
      alternativas: [
        { letra: "A", texto: "4,00%", porQue: "4,00% é a soma simples ($2 + 3 - 1$). Mesmo com deflação, os fatores se multiplicam." },
        { letra: "B", texto: "4,01%", porQue: "Isso. $(1{,}02)(1{,}03)(0{,}99) - 1 = 1{,}040094 - 1 \\approx 4{,}01\\%$." },
        { letra: "C", texto: "6,11%", porQue: "Você usou $+1\\%$ ($1{,}01$) em vez de $-1\\%$ ($0{,}99$) no terceiro mês." },
        { letra: "D", texto: "5,06%", porQue: "5,06% é o acumulado só dos dois primeiros meses ($1{,}02 \\times 1{,}03 - 1$); faltou aplicar o mês de deflação." },
        { letra: "E", texto: "3,95%", porQue: "Confira o produto: $1{,}02 \\times 1{,}03 = 1{,}0506$, e $1{,}0506 \\times 0{,}99 = 1{,}040094$, logo $4{,}01\\%$." },
      ],
      correta: "B",
      resolucao: [
        "Fatores mensais: $1{,}02$, $1{,}03$ e $1 - 0{,}01 = 0{,}99$.",
        "Produto: $1{,}02 \\times 1{,}03 \\times 0{,}99 = 1{,}040094$.",
        "Acumulada: $1{,}040094 - 1 = 0{,}040094 \\approx 4{,}01\\%$. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-03-x5",
      enunciado: [
        "Um trabalhador ganhava R$ 2.000 e, após um período com inflação acumulada de 20%, recebeu reajuste e passou a ganhar R$ 2.340.",
        "Qual foi a variação **real** do salário dele?",
      ],
      alternativas: [
        { letra: "A", texto: "Ganho real de 17%", porQue: "17% ($2.340 / 2.000 - 1$) é o reajuste nominal, antes de descontar os 20% de inflação." },
        { letra: "B", texto: "Perda real de 3,00%", porQue: "$-3\\%$ vem da subtração aproximada ($17\\% - 20\\%$). Pela equação de Fisher (ou deflacionamento), o valor exato é diferente." },
        { letra: "C", texto: "Perda real de 2,50%", porQue: "Isso. Para empatar com 20% de inflação precisaria de R$ 2.400; recebendo R$ 2.340, a variação real é $2.340 / 2.400 - 1 = -2{,}50\\%$." },
        { letra: "D", texto: "Ganho real de 2,56%", porQue: "Como o reajuste (17%) foi menor que a inflação (20%), houve perda de poder de compra, não ganho." },
        { letra: "E", texto: "Perda real de 14,53%", porQue: "Você comparou os valores sem ajustar a referência corretamente. O salário corrigido seria R$ 2.400, e $2.340$ fica $2{,}50\\%$ abaixo." },
      ],
      correta: "C",
      resolucao: [
        "Salário corrigido pela inflação de 20%: $2.000 \\times 1{,}20 = 2.400$ reais.",
        "Comparando o salário novo (R$ 2.340) com o corrigido (R$ 2.400): $\\frac{2.340}{2.400} - 1 = 0{,}975 - 1 = -0{,}025 = -2{,}50\\%$.",
        "Pela equação de Fisher (reajuste nominal $17\\%$): $r = \\frac{1{,}17}{1{,}20} - 1 = -2{,}50\\%$. Alternativa **C**.",
      ],
    },
  ],
};
