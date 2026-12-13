import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "mat-2-04",
  titulo: "Rentabilidade líquida",
  chamada:
    "Um banco oferece um CDB pagando 103% do CDI e uma LCI pagando 90% do CDI para o mesmo prazo de um ano e meio. Por que a taxa menor no anúncio pode colocar mais dinheiro no seu bolso?",
  minutosLeitura: 13,
  resumoParaIA:
    "Rentabilidade bruta é antes de custos e tributos; líquida é o que sobra. O IR incide só sobre o rendimento, não sobre o capital: r_liq = r_bruta(1 − τ). Tabela regressiva de IR em renda fixa tributável: 22,5% até 180 dias; 20% até 360; 17,5% até 720; 15% acima de 720. IOF regressivo antes de 30 dias (IR vem depois). Tributável vs isento: r_trib ≈ r_isenta/(1 − τ) (fatores 1,2903; 1,2500; 1,2121; 1,1765). Ex.: CDB 103% CDI com IR 17,5% ≈ 84,975% CDI líquido, abaixo de LCI a 90% CDI; CDB 13% a.a. com IR 15% ≈ 11,05% vs LCA 11%. Fundos cobram taxa de administração, performance e come-cotas, sem FGC. Produtos: CDB/RDB, LCI/LCA (carência), poupança (aniversário), Tesouro Direto (marcação a mercado). FGC tem limites por CPF/instituição e teto global; não cobre fundos, títulos públicos, debêntures, CRI/CRA.",
  diagramas: ["investimentos"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "O que entra na sua conta é a taxa líquida",
          texto: [
            "**Rentabilidade bruta** é o retorno antes de impostos e despesas; **rentabilidade líquida** é o que sobra de verdade no resgate.",
            "Para escolher entre dois investimentos, coloque os dois na mesma régua: mesmo prazo, mesma unidade, já descontando tributos e custos, além de conferir risco e liquidez.",
          ],
        },
      ],
    },
    {
      titulo: "Imposto de Renda regressivo e IOF",
      blocos: [
        {
          tipo: "p",
          texto:
            "O Imposto de Renda (IR) incide **apenas sobre o rendimento tributável**, nunca sobre o capital que você aplicou. Para uma taxa efetiva de um único período, a aproximação é direta (em prazos longos com capitalização, calcule o montante bruto e aplique o IR sobre o ganho no resgate):",
        },
        {
          tipo: "formula",
          tex: "r_{\\text{líquida}} = r_{\\text{bruta}}(1 - \\tau)",
          legenda: "$\\tau$ é a alíquota de IR em decimal. Exemplo: com $\\tau = 0{,}15$, você fica com $85\\%$ do rendimento.",
        },
        {
          tipo: "tabela",
          cabecalho: ["Prazo da aplicação", "Alíquota de IR sobre o rendimento", "Fator para taxa bruta equivalente"],
          linhas: [
            ["Até 180 dias", "22,5%", "$1{,}2903$"],
            ["De 181 a 360 dias", "20,0%", "$1{,}2500$"],
            ["De 361 a 720 dias", "17,5%", "$1{,}2121$"],
            ["Acima de 720 dias", "15,0%", "$1{,}1765$"],
          ],
          legenda: "Tabela regressiva tradicional do IR na renda fixa tributável para pessoa física e fator aproximado $1 / (1 - \\tau)$.",
        },
        {
          tipo: "p",
          texto:
            "Em resgates feitos **antes de 30 dias** em aplicações tributáveis, pode incidir também o **IOF** sobre o rendimento, com alíquota decrescente até zerar no 30º dia; o IR entra depois do IOF. Lembre que regras tributárias podem mudar por lei e variam por produto e titular: confirme sempre a regra vigente antes de investir.",
        },
        {
          tipo: "diagrama",
          diagrama: "investimentos",
          acao: "prazo_ir",
          titulo: "Experimente: como o prazo derruba a fatia do imposto",
          legenda:
            "Arraste o Prazo de 180 dias até 750 dias mantendo o CDI de exemplo em 10% ao ano. Observe a tabela de IR descer de 22,5% para 15%, o trecho vermelho do CDB encolher e a diferença em relação à LCI diminuir.",
        },
        {
          tipo: "pare",
          pergunta: "Se você aplica R$ 1.000 em um CDB e ele rende R$ 100 em 400 dias (IR de 17,5%), quanto você paga de imposto?",
          opcoes: [
            { texto: "R$ 17,50", certa: true, porQue: "O IR incide só sobre o rendimento de R$ 100: $100 \\times 0{,}175 = 17{,}50$, deixando R$ 1.082,50 líquidos." },
            { texto: "R$ 192,50", porQue: "Você aplicou 17,5% sobre o montante total (R$ 1.100). O imposto nunca incide sobre o capital que já era seu." },
            { texto: "R$ 22,50", porQue: "22,5% é a alíquota para até 180 dias. Com 400 dias (entre 361 e 720), a alíquota cai para 17,5%." },
          ],
        },
      ],
    },
    {
      titulo: "Comparar produto tributável com isento",
      blocos: [
        {
          tipo: "p",
          texto:
            "Para saber qual taxa bruta de um papel tributável empata com um papel isento no mesmo prazo (aproximação de período único), dividimos a taxa isenta por $(1 - \\tau)$:",
        },
        {
          tipo: "formula",
          tex: "r_{\\text{tributável, bruta}} \\approx \\frac{r_{\\text{isenta}}}{1 - \\tau}",
          legenda: "Para investimentos com várias datas de incidência ou prazos longos no CDI, calcule o resgate líquido em reais no prazo exato.",
        },
        {
          tipo: "passos",
          titulo: "Dois exemplos de comparação: CDB contra LCI e LCA",
          passos: [
            { texto: "**Exemplo 1 (CDI):** CDB a 103% do CDI com IR de 17,5% versus LCI isenta a 90% do CDI:", tex: "103\\% \\times (1 - 0{,}175) = 84{,}975\\% \\text{ do CDI líquido} < 90\\% \\text{ da LCI}" },
            { texto: "Nesse prazo, a LCI a 90% do CDI entrega mais retorno líquido (antes de pesar risco e liquidez)." },
            { texto: "**Exemplo 2 (taxas de exemplo em % ao ano):** CDB a 13% ao ano com IR de 15% versus LCA isenta a 11% ao ano:", tex: "13\\% \\times (1 - 0{,}15) = 11{,}05\\% \\text{ líquido} \\approx 11\\% \\text{ da LCA}" },
            { texto: "Como os dois ficam muito próximos, a decisão passa a depender de prazo, risco do emissor, cobertura e liquidez." },
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Comparar taxa bruta com isenta e achar que o IR come o capital",
          texto: [
            "Olhar só o número grande da vitrine (103% do CDI contra 90% do CDI) engana porque um paga imposto e o outro pode ser isento. Sempre passe o tributável para líquido antes de comparar.",
            "E não caia em dois outros enganos: achar que o IR incide sobre o capital todo, ou presumir que qualquer título com nome parecido é isento ou tem garantia do FGC.",
          ],
        },
      ],
    },
    {
      titulo: "Custos de fundos, produtos de renda fixa e FGC",
      blocos: [
        {
          tipo: "p",
          texto:
            "**Fundos de investimento** podem cobrar **taxa de administração** e **taxa de performance**, que reduzem o patrimônio e a capitalização composta. Além disso, muitos fundos sofrem **come-cotas**, um recolhimento periódico antecipado de IR que diminui a quantidade de cotas antes do resgate. Ao olhar o histórico de um fundo, confira se o retorno já está líquido de taxas (normalmente ainda vem antes do IR do investidor) e não subtraia porcentagens sem checar a ordem e a base.",
        },
        {
          tipo: "tabela",
          cabecalho: ["Produto", "Tributação e custos principais", "Cobertura do FGC"],
          linhas: [
            ["**CDB / RDB**", "IR regressivo (e IOF até 30 dias); pode ser pré, pós ou híbrido", "Sim, dentro dos limites"],
            ["**LCI / LCA**", "Ligados a imóveis e agro; podem ter isenção para PF e carência", "Sim, dentro dos limites"],
            ["**Poupança**", "Isenta para PF; rende por data de aniversário conforme regra da Selic", "Sim, dentro dos limites"],
            ["**Tesouro Direto**", "IR regressivo e custos próprios; venda antecipada tem marcação a mercado", "Não (garantia do Tesouro Nacional)"],
            ["**Fundos DI / RF**", "Taxa de administração, eventual performance e come-cotas", "Não (fundo não é depósito bancário)"],
          ],
          legenda: "Principais características de renda fixa (confirme sempre regras e limites vigentes).",
        },
        {
          tipo: "p",
          texto:
            "O **FGC (Fundo Garantidor de Créditos)** protege determinados títulos bancários de instituições associadas, com limite por CPF/CNPJ por instituição ou conglomerado e teto global em uma janela de tempo. Ele **não** elimina o risco de crédito, **não** garante liquidez imediata e **não** cobre fundos, títulos públicos, debêntures, CRI nem CRA.",
        },
        {
          tipo: "pare",
          pergunta: "Qual destes investimentos **não** conta com cobertura do Fundo Garantidor de Créditos (FGC)?",
          opcoes: [
            { texto: "CDB de um banco associado", porQue: "CDB é um título bancário tradicionalmente elegível à cobertura do FGC, respeitados os limites vigentes." },
            { texto: "Fundo de investimento de renda fixa", certa: true, porQue: "Fundo de investimento não é depósito bancário e não tem cobertura do FGC (assim como debêntures, CRI e CRA)." },
            { texto: "LCI de um banco associado", porQue: "LCI emitida por instituição associada entra na cobertura do FGC dentro dos limites por CPF e teto global." },
          ],
        },
      ],
    },
    {
      titulo: "Resumo",
      blocos: [
        {
          tipo: "p",
          texto:
            "Regra prática: escolha pela rentabilidade líquida esperada ajustada ao risco e à liquidez, nunca pela maior taxa bruta anunciada. Antes de comparar dois produtos, passe por este checklist:",
        },
        {
          tipo: "lista",
          numerada: true,
          itens: [
            "As taxas estão no mesmo prazo e no mesmo regime de capitalização?",
            "Qual imposto incide e sobre qual base? Há IOF ou come-cotas?",
            "Quais taxas (administração, custódia, performance) ainda serão descontadas?",
            "Qual é o risco de crédito do emissor e existe cobertura aplicável dentro dos limites?",
            "Qual é a carência, a liquidez e o efeito de vender antes do vencimento?",
            "O retorno informado é bruto, líquido de despesas ou líquido de tributos?",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "mat-2-04-x1",
      enunciado: [
        "Um investidor aplica R$ 5.000 em um CDB por 500 dias (alíquota de IR de 17,5%) e obtém um rendimento bruto de R$ 800 no resgate.",
        "Quanto ele paga de Imposto de Renda e qual é o valor líquido resgatado?",
      ],
      alternativas: [
        { letra: "A", texto: "IR de R$ 140 e resgate líquido de R$ 5.660", porQue: "Isso. O IR incide só sobre os R$ 800 de rendimento: $800 \\times 0{,}175 = 140$, sobrando $5.800 - 140 = 5.660$ reais." },
        { letra: "B", texto: "IR de R$ 1.015 e resgate líquido de R$ 4.785", porQue: "Você aplicou 17,5% sobre o total (R$ 5.800), tributando o próprio capital inicial de R$ 5.000." },
        { letra: "C", texto: "IR de R$ 160 e resgate líquido de R$ 5.640", porQue: "Você usou a alíquota de 20% (181 a 360 dias). Para 500 dias (361 a 720), a alíquota é 17,5%." },
        { letra: "D", texto: "IR de R$ 120 e resgate líquido de R$ 5.680", porQue: "Você usou 15%, que só vale acima de 720 dias. Em 500 dias, a alíquota é 17,5%." },
        { letra: "E", texto: "IR de R$ 180 e resgate líquido de R$ 5.620", porQue: "Você usou 22,5%, que é a alíquota para até 180 dias." },
      ],
      correta: "A",
      resolucao: [
        "Para 500 dias (faixa de 361 a 720 dias), a alíquota regressiva de IR é **17,5%**.",
        "O IR incide apenas sobre o rendimento: $800 \\times 0{,}175 = 140$ reais.",
        "Valor líquido resgatado: $5.000 + 800 - 140 = 5.660$ reais. Alternativa **A**.",
      ],
    },
    {
      id: "mat-2-04-x2",
      enunciado: [
        "Para um prazo de 1 ano (360 dias, IR de 20%), um banco oferece uma LCA isenta pagando 10% ao ano (taxa de exemplo).",
        "Pela aproximação de período único, qual taxa bruta anual um CDB precisaria pagar para empatar com essa LCA?",
      ],
      alternativas: [
        { letra: "A", texto: "12,00% ao ano", porQue: "Você multiplicou $10\\% \\times 1{,}20$. Mas 20% de imposto sobre 12% deixa $12\\% \\times 0{,}80 = 9{,}60\\%$, abaixo de 10%." },
        { letra: "B", texto: "12,50% ao ano", porQue: "Isso. $r_{\\text{bruta}} = 10\\% / (1 - 0{,}20) = 10\\% / 0{,}80 = 12{,}50\\%$ ao ano." },
        { letra: "C", texto: "8,00% ao ano", porQue: "Você multiplicou por $0{,}80$ em vez de dividir. O CDB tributável precisa de taxa bruta *maior* que a LCA isenta." },
        { letra: "D", texto: "11,76% ao ano", porQue: "Esse valor usa IR de 15% ($10\\% / 0{,}85$). Para 360 dias, a alíquota é 20%." },
        { letra: "E", texto: "12,90% ao ano", porQue: "Esse valor usa IR de 22,5% (até 180 dias). Para 360 dias, a alíquota é 20%." },
      ],
      correta: "B",
      resolucao: [
        "Para 360 dias, a alíquota de IR é $20\\%$ ($\\tau = 0{,}20$).",
        "Taxa bruta equivalente: $r_{\\text{bruta}} = \\frac{10\\%}{1 - 0{,}20} = \\frac{10\\%}{0{,}80} = 12{,}50\\%$ ao ano.",
        "Conferindo: $12{,}50\\% \\times 0{,}80 = 10\\%$. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-04-x3",
      enunciado: [
        "Você quer investir por 150 dias (IR de 22,5%) e compara dois títulos do mesmo banco: um CDB pagando 110% do CDI e uma LCI isenta pagando 88% do CDI.",
        "Qual oferece maior retorno líquido aproximado?",
      ],
      alternativas: [
        { letra: "A", texto: "O CDB, porque 110% do CDI é bem maior que 88% do CDI", porQue: "Você comparou taxa bruta com taxa isenta. Depois dos 22,5% de IR, o CDB rende cerca de $85{,}25\\%$ do CDI." },
        { letra: "B", texto: "A LCI, porque o CDB líquido fica perto de 85,25% do CDI", porQue: "Isso. $110\\% \\times (1 - 0{,}225) = 110\\% \\times 0{,}775 = 85{,}25\\%$ do CDI, abaixo dos 88% isentos da LCI." },
        { letra: "C", texto: "O CDB, porque 110% menos 22,5% dá 87,5% e empata na prática", porQue: "O imposto não se subtrai em pontos percentuais: multiplica-se por $(1 - 0{,}225) = 0{,}775$, dando $85{,}25\\%$ (e mesmo 87,5% perderia para 88%)." },
        { letra: "D", texto: "A LCI, porque o CDB também paga come-cotas", porQue: "A LCI realmente vence, mas pelo IR regressivo; CDB não tem come-cotas (come-cotas existe em certos fundos)." },
        { letra: "E", texto: "Empate, porque os dois pagam exatamente 88% do CDI líquidos", porQue: "Para empatar com 88% isentos a 22,5% de IR, o CDB precisaria pagar $88\\% / 0{,}775 \\approx 113{,}55\\%$ do CDI." },
      ],
      correta: "B",
      resolucao: [
        "Em 150 dias (até 180 dias), o IR do CDB é 22,5%.",
        "Retorno líquido aproximado do CDB: $110\\% \\times (1 - 0{,}225) = 85{,}25\\%$ do CDI.",
        "Como a LCI entrega 88% do CDI isentos, a LCI oferece maior retorno líquido. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-04-x4",
      enunciado: [
        "Dois fundos de renda fixa investem na mesma carteira de títulos. O fundo A tem come-cotas semestral e taxa de administração de 1% ao ano; o fundo B é um CDB bancário sem taxa de administração, com IR cobrado apenas no resgate após 3 anos.",
        "Por que o **come-cotas** prejudica o retorno composto de longo prazo?",
      ],
      alternativas: [
        { letra: "A", texto: "Porque cobra imposto sobre todo o capital inicial a cada seis meses", porQue: "O come-cotas incide sobre o rendimento do período, não sobre todo o capital investido." },
        { letra: "B", texto: "Porque antecipa o recolhimento de IR reduzindo a quantidade de cotas que continuam rendendo", porQue: "Isso. Pagar imposto antes do resgate tira dinheiro que ficaria rendendo juros compostos até o final." },
        { letra: "C", texto: "Porque faz o fundo perder a cobertura do FGC", porQue: "Fundos de investimento nunca têm cobertura do FGC, com ou sem come-cotas." },
        { letra: "D", texto: "Porque aplica alíquota fixa de 22,5% mesmo acima de 2 anos", porQue: "O come-cotas antecipa a menor alíquota da classificação do fundo (por exemplo, 15% em longo prazo), e o problema central é a antecipação que reduz a base de capitalização." },
        { letra: "E", texto: "Porque impede o investidor de resgatar antes de 720 dias", porQue: "Come-cotas é uma cobrança periódica de imposto, não uma carência de resgate." },
      ],
      correta: "B",
      resolucao: [
        "O come-cotas recolhe o IR antecipadamente reduzindo o número de cotas do investidor.",
        "Com menos cotas, o valor que foi pago em imposto deixa de render juros compostos nos semestres seguintes. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-04-x5",
      enunciado: [
        "Um investidor compara duas aplicações para exatamente 2 anos (730 dias, IR de 15%): um CDB de um banco pequeno pagando 12% ao ano (taxa de exemplo, coberto pelo FGC dentro do limite) e uma debênture de uma empresa pagando 12,2% ao ano (também com IR de 15%, mas sem FGC e sem liquidez antes do vencimento).",
        "Qual é a rentabilidade líquida aproximada de cada um e o que pesa na escolha?",
      ],
      alternativas: [
        { letra: "A", texto: "CDB rende 10,20% e debênture 10,37%; a debênture é sempre melhor porque rende 0,17 p.p. a mais", porQue: "As contas estão certas, mas ignorar risco de crédito sem FGC e falta de liquidez por apenas 0,17 p.p. desconsidera o ajuste ao risco." },
        { letra: "B", texto: "CDB rende 10,20% e debênture 10,37%; é preciso avaliar se 0,17 p.p. extras compensam maior risco sem FGC e menor liquidez", porQue: "Isso. $12\\% \\times 0{,}85 = 10{,}20\\%$ e $12{,}2\\% \\times 0{,}85 = 10{,}37\\%$; a diferença pequena exige ponderar risco de crédito e liquidez." },
        { letra: "C", texto: "CDB rende 10,20% e debênture 12,20%, porque debêntures nunca pagam IR", porQue: "O enunciado informou explicitamente que essa debênture paga 15% de IR (nem toda debênture é incentivada)." },
        { letra: "D", texto: "CDB rende 9,90% e debênture 10,07%, usando alíquota de 17,5%", porQue: "Em 730 dias (acima de 720 dias), a alíquota já caiu para 15%, e não 17,5%." },
        { letra: "E", texto: "Ambos têm o mesmo risco porque o FGC cobre debêntures e CDBs igualmente", porQue: "Debêntures não têm cobertura do FGC; o risco de crédito depende inteiramente da empresa emissora." },
      ],
      correta: "B",
      resolucao: [
        "Para 730 dias (acima de 720 dias), a alíquota de IR é 15%.",
        "CDB líquido aproximado: $12\\% \\times (1 - 0{,}15) = 10{,}20\\%$ ao ano.",
        "Debênture líquida aproximada: $12{,}2\\% \\times (1 - 0{,}15) = 10{,}37\\%$ ao ano.",
        "A diferença é de apenas $0{,}17$ p.p., então o investidor precisa avaliar se ela compensa abrir mão do FGC e da liquidez. Alternativa **B**.",
      ],
    },
  ],
};
