import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "eco-6-01",
  titulo: "PIB, inflação e desigualdade",
  chamada:
    "\"O PIB cresceu 3%\", \"a inflação do mês foi 0,4%\", \"o Gini caiu\". Três números abrem o noticiário de economia. Saber de onde eles vêm é o que separa quem repete a manchete de quem entende o que ela diz, e o que ela esconde.",
  minutosLeitura: 17,
  resumoParaIA:
    "PIB: valor de mercado dos bens e serviços finais produzidos no país num período. Só bens finais (ou soma dos valores adicionados) evitam dupla contagem: trigo 200, farinha 500, pão 900 -> PIB 900. Despesa: PIB = C + I + G + X - M (transferências não entram em G). PIB nominal usa preços do ano; real usa preços fixos: crescimento real = (1 + nominal)/(1 + inflação) - 1. Limites do PIB: informalidade, trabalho doméstico, meio ambiente, distribuição (IDH complementa). Inflação: variação de cesta de preços (IPCA/IBGE); acumula multiplicando (0,4%, 0,5% e 0,6% -> ~1,51%). Juro real (Fisher): (1 + i) = (1 + r)(1 + inflação). Desigualdade: curva de Lorenz, Gini de 0 a 1 (Brasil ~0,52); dobrar todas as rendas não muda o Gini.",
  diagramas: ["pib", "lorenz"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Medir é escolher o que contar",
          texto: [
            "O **PIB** mede quanto o país produz; a **inflação**, quanto os preços sobem; o **Gini**, quão desigual é a renda. Cada um é uma conta com regras, e cada regra deixa algo de fora. A prova cobra as duas coisas: a conta e o que ela não mostra.",
          ],
        },
      ],
    },
    {
      titulo: "O que é o PIB",
      blocos: [
        {
          tipo: "p",
          texto:
            "O **Produto Interno Bruto** é o valor de mercado de todos os **bens e serviços finais** produzidos **dentro do país** num período. Cada palavra conta:",
        },
        {
          tipo: "lista",
          itens: [
            "**Finais:** o pão vendido ao consumidor entra; a farinha comprada pela padaria, não, porque já está dentro do preço do pão.",
            "**Produzidos no período:** um carro usado revendido hoje não entra; foi contado no ano em que foi fabricado.",
            "**Dentro do país:** uma fábrica estrangeira em Manaus entra no PIB do Brasil.",
            "**Valor de mercado:** soma em reais. Serviço sem preço (cuidar da casa, trabalho voluntário) fica de fora.",
          ],
        },
        {
          tipo: "passos",
          titulo: "Exemplo: do trigo ao pão",
          passos: [
            { texto: "A fazenda vende trigo ao moinho por R$ 200. O moinho vende farinha à padaria por R$ 500. A padaria vende pão por R$ 900." },
            { texto: "Somar tudo (R$ 1.600) conta o trigo três vezes e a farinha duas." },
            { texto: "Pelo **valor adicionado** de cada etapa:", tex: "200 + (500 - 200) + (900 - 500) = 900" },
            { texto: "Dá o mesmo que o valor do bem final, o pão: **R$ 900**." },
          ],
        },
        {
          tipo: "pare",
          pergunta: "Um carro usado vendido hoje numa loja entra no PIB deste ano?",
          opcoes: [
              { texto: "Sim, pelo preço de venda", porQue: "O carro foi contado no ano em que foi fabricado. Contar de novo seria dupla contagem." },
              { texto: "Não o carro; só o serviço da loja que fez a venda", certa: true, porQue: "O carro já entrou no PIB do ano em que saiu da fábrica. O que se produziu agora foi o serviço de revenda." },
          ],
        },
      ],
    },
    {
      titulo: "A ótica da despesa",
      blocos: [
        {
          tipo: "p",
          texto: "Tudo o que se produz alguém compra. Somando os gastos de cada comprador:",
        },
        {
          tipo: "formula",
          tex: "\\text{PIB} = C + I + G + X - M",
          legenda:
            "$C$: consumo das famílias. $I$: investimento das empresas (máquinas, prédios, estoques). $G$: compras do governo. $X$: exportações. $M$: importações.",
        },
        {
          tipo: "p",
          texto:
            "Por que subtrair as importações? Porque o celular importado que você comprou já foi contado em $C$, mas não foi produzido aqui. O $- M$ tira o que veio de fora.",
        },
        {
          tipo: "diagrama",
          diagrama: "pib",
          acao: "pib_despesa",
          titulo: "Experimente: monte o PIB pelas despesas",
          legenda: "Mexa em cada componente. A barra de importações, tracejada, é descontada do fim. Repare: aumentar importações sem mudar o resto reduz o PIB.",
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Transferência não é G",
          texto: [
            "Bolsa Família e aposentadoria não entram em $G$: são transferências, dinheiro que passa do governo para as famílias sem comprar nada. Elas aparecem no PIB quando as famílias gastam, dentro de $C$.",
          ],
        },
      ],
    },
    {
      titulo: "Nominal e real",
      blocos: [
        {
          tipo: "p",
          texto:
            "O **PIB nominal** usa os preços de cada ano. Se ele sobe 10%, pode ser porque se produziu mais ou só porque os preços subiram. O **PIB real** usa preços de um ano fixo e mede só a quantidade produzida.",
        },
        {
          tipo: "formula",
          tex: "1 + g_{\\text{real}} = \\frac{1 + g_{\\text{nominal}}}{1 + \\pi}",
          legenda: "$\\pi$ é a inflação medida pelo deflator do PIB. Para números pequenos, $g_{\\text{real}} \\approx g_{\\text{nominal}} - \\pi$.",
        },
        {
          tipo: "diagrama",
          diagrama: "pib",
          acao: "pib_real",
          titulo: "Experimente: crescimento que é só preço",
          legenda: "Ponha a inflação acima do crescimento nominal e veja o PIB real cair.",
        },
        {
          tipo: "p",
          texto:
            "**PIB per capita** divide pela população. Um país pode ter PIB grande e per capita baixo (Índia) ou o contrário (Suíça). E nenhum dos dois diz como a renda se distribui, quanto se destrói de floresta para produzir ou quanto trabalho em casa deixou de ser contado. Por isso existem medidas complementares, como o **IDH**, que junta renda, educação e saúde.",
        },
      ],
    },
    {
      titulo: "Inflação",
      blocos: [
        {
          tipo: "p",
          texto:
            "**Inflação** é o aumento generalizado dos preços. Para medi-la, o IBGE acompanha uma **cesta** do que as famílias compram (comida, aluguel, transporte, energia, remédios) e calcula quanto ela custa a cada mês. O índice oficial é o **IPCA**, usado pela meta do Banco Central.",
        },
        {
          tipo: "formula",
          tex: "\\pi = \\frac{\\text{custo da cesta hoje}}{\\text{custo da cesta antes}} - 1",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: inflação acumulada se multiplica",
          passos: [
            { texto: "Três meses de inflação: 0,4%, 0,5% e 0,6%." },
            { texto: "Errado: somar e dizer 1,5%." },
            { texto: "Certo: acumular como juros compostos:", tex: "1{,}004 \\cdot 1{,}005 \\cdot 1{,}006 - 1 \\approx 1{,}51\\%" },
            { texto: "Com números pequenos a diferença é pequena. Em 12 meses de 1% a soma dá 12%, mas o certo é $1{,}01^{12} - 1 \\approx 12{,}68\\%$." },
          ],
        },
        {
          tipo: "p",
          texto:
            "Com inflação, importa o **juro real**: quanto o dinheiro rende acima da alta de preços. A **equação de Fisher** liga os três:",
        },
        {
          tipo: "formula",
          tex: "1 + i = (1 + r)(1 + \\pi)",
          legenda: "$i$: juro nominal. $r$: juro real. Uma aplicação que rende 10% com inflação de 4% tem juro real de $1{,}10/1{,}04 - 1 \\approx 5{,}8\\%$.",
        },
        {
          tipo: "pare",
          pergunta: "Se a inflação foi de 1% em cada um dos 12 meses do ano, a inflação acumulada no ano foi:",
          opcoes: [
            { texto: "Exatamente 12%", porQue: "12% é a soma simples. Cada mês aplica 1% sobre preços que já subiram nos meses anteriores." },
            { texto: "Cerca de 12,68%", certa: true, porQue: "Inflação acumula multiplicando fatores: $1{,}01^{12} - 1 \\approx 12{,}68\\%$." },
            { texto: "Cerca de 11,32%", porQue: "Como a inflação de cada mês incide sobre uma base maior, o acumulado fica *acima* da soma, não abaixo." },
          ],
        },
      ],
    },
    {
      titulo: "Desigualdade: Lorenz e Gini",
      blocos: [
        {
          tipo: "p",
          texto:
            "Ordene a população da mais pobre para a mais rica e marque, para cada fatia, quanto da renda total ela tem acumulada. Essa é a **curva de Lorenz**. Se todos ganhassem igual, ela seria a diagonal.",
        },
        {
          tipo: "formula",
          tex: "\\text{Gini} = \\frac{A}{A + B}",
          legenda: "$A$: área entre a diagonal e a curva. $B$: área abaixo da curva. Zero é igualdade total; um, uma pessoa com toda a renda.",
        },
        {
          tipo: "diagrama",
          diagrama: "lorenz",
          acao: "brasil",
          titulo: "Experimente: Brasil, país nórdico e igualdade",
          legenda:
            "A área rosada é $A$. Passe renda dos 20% mais ricos para os 20% mais pobres e veja o Gini cair. Com só cinco grupos, o valor sai abaixo do oficial (no Brasil, perto de 0,52).",
        },
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "O Gini olha proporções",
          texto: [
            "Se a renda de **todo mundo dobrar**, cada grupo continua com a mesma fatia do total e o Gini **não muda**, embora todos estejam melhor. Se só os ricos ganham, o Gini sobe mesmo que ninguém tenha ficado mais pobre. Por isso o Gini mede desigualdade, não pobreza.",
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
            "Somar bens intermediários no PIB.",
            "Esquecer o sinal de menos nas importações, ou pensar que importar \"diminui a economia\" por si só (o $- M$ só desconta o que já foi contado em C, I ou G).",
            "Somar inflações mensais em vez de multiplicar.",
            "Chamar de crescimento o aumento do PIB nominal.",
            "Ler Gini mais baixo como \"menos pobreza\".",
          ],
        },
      ],
    },
    {
      titulo: "Na OBECON",
      blocos: [
        {
          tipo: "quadro",
          estilo: "obecon",
          titulo: "Como o assunto aparece",
          texto: [
            "Tabelas com C, I, G, X e M de dois anos, pedindo a taxa de crescimento; contas de valor adicionado; comparação entre países com PIB, PIB per capita e Gini. Leia com atenção se a pergunta é nominal ou real, total ou per capita.",
            "Questões sobre os limites do PIB (o que ele não conta) também aparecem, muitas vezes ligadas a meio ambiente ou trabalho de cuidado.",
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
            "PIB: bens e serviços finais produzidos no país no período. Ótica da despesa: $C + I + G + X - M$.",
            "Valor adicionado evita contar duas vezes.",
            "Real tira o efeito dos preços: $(1 + g_n)/(1 + \\pi) - 1$.",
            "Inflação acumula multiplicando. Juro real pela equação de Fisher.",
            "Lorenz e Gini medem desigualdade; dobrar todas as rendas não muda o Gini.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "eco-6-01-x1",
      enunciado: [
        "O PIB nominal de um país passou de R$ 2.000 bilhões para R$ 2.310 bilhões em um ano. No mesmo período, o deflator do PIB subiu 10%.",
        "Qual foi o crescimento real?",
      ],
      alternativas: [
        { letra: "A", texto: "15,5%", porQue: "Esse é o crescimento nominal. Parte dele é só aumento de preço." },
        { letra: "B", texto: "5,5%", porQue: "É a aproximação $15{,}5\\% - 10\\%$. A conta exata divide: $1{,}155 / 1{,}10$." },
        { letra: "C", texto: "5%", porQue: "Isso. PIB real do ano 2 a preços do ano 1: $2310 / 1{,}10 = 2100$, e $2100 / 2000 - 1 = 5\\%$." },
        { letra: "D", texto: "25,5%", porQue: "A inflação se desconta do crescimento, não se soma." },
        { letra: "E", texto: "−5%", porQue: "O nominal (15,5%) cresceu mais que os preços (10%): o real é positivo." },
      ],
      correta: "C",
      resolucao: [
        "Crescimento nominal: $2310 / 2000 = 1{,}155$, ou 15,5%.",
        "Tirando os preços: $1{,}155 / 1{,}10 = 1{,}05$. Crescimento real de **5%**.",
        "Por outro caminho: PIB real do ano 2 é $2310 / 1{,}10 = 2100$ bilhões a preços do ano 1, 5% acima de 2.000. Alternativa **C**.",
      ],
    },
    {
      id: "eco-6-01-x2",
      enunciado: [
        "Uma fazenda vende algodão a uma tecelagem por R$ 300. A tecelagem vende o tecido a uma confecção por R$ 700. A confecção vende as camisetas aos consumidores por R$ 1.500.",
        "Quanto essa cadeia acrescenta ao PIB?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 2.500", porQue: "Somar todas as vendas conta o algodão três vezes e o tecido duas." },
        { letra: "B", texto: "R$ 1.500", porQue: "Isso. É o valor do bem final, igual à soma dos valores adicionados: $300 + 400 + 800$." },
        { letra: "C", texto: "R$ 800", porQue: "R$ 800 é só o valor adicionado pela confecção. Faltam as etapas de antes." },
        { letra: "D", texto: "R$ 1.200", porQue: "Isso desconta o algodão duas vezes. Some os valores adicionados: $300 + (700 - 300) + (1500 - 700)$." },
        { letra: "E", texto: "R$ 300", porQue: "R$ 300 é só a primeira etapa." },
      ],
      correta: "B",
      resolucao: [
        "Valores adicionados: fazenda 300; tecelagem $700 - 300 = 400$; confecção $1500 - 700 = 800$.",
        "Soma: $300 + 400 + 800 = 1500$, o mesmo valor do bem final. Alternativa **B**.",
      ],
    },
    {
      id: "eco-6-01-x3",
      enunciado: ["Num país, a renda de todas as pessoas dobra de um ano para o outro, sem nenhuma outra mudança. O que acontece com o índice de Gini?"],
      alternativas: [
        { letra: "A", texto: "Cai pela metade, porque os mais pobres agora ganham o dobro.", porQue: "Os mais ricos também dobraram. A fatia de cada grupo no total não mudou." },
        { letra: "B", texto: "Dobra, porque a diferença em reais entre ricos e pobres dobrou.", porQue: "O Gini compara proporções, não diferenças em reais." },
        { letra: "C", texto: "Não muda, porque cada grupo continua com a mesma fração da renda total.", porQue: "Isso. A curva de Lorenz usa frações do total; se todas as rendas dobram, as frações ficam iguais." },
        { letra: "D", texto: "Vai a zero, porque todos ficaram mais ricos.", porQue: "Zero seria todos com a mesma renda. A ordem e as proporções continuam as mesmas." },
        { letra: "E", texto: "Não dá para saber sem a inflação.", porQue: "A inflação afetaria todas as rendas na mesma proporção e também não mudaria as frações." },
      ],
      correta: "C",
      resolucao: [
        "A curva de Lorenz marca que fração da renda total cada fatia da população tem.",
        "Multiplicar todas as rendas por 2 multiplica o total por 2: as frações não mudam, nem a curva, nem o Gini. Alternativa **C**.",
      ],
    },
    {
      id: "eco-6-01-x4",
      enunciado: [
        "Num ano, uma economia registrou em bilhões de reais: consumo das famílias ($C$) = 600, investimento das empresas ($I$) = 180, compras do governo ($G$) = 220, transferências do governo às famílias (aposentadorias e auxílios) = 90, exportações ($X$) = 140 e importações ($M$) = 160.",
        "Qual é o PIB dessa economia pela ótica da despesa?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 980 bilhões", porQue: "Isso. $\\text{PIB} = C + I + G + X - M = 600 + 180 + 220 + 140 - 160 = 980$. Transferências não entram em $G$." },
        { letra: "B", texto: "R$ 1.070 bilhões", porQue: "Você somou os R$ 90 bilhões de transferências em $G$. Transferências não compram bens; entram no PIB só quando gastas em $C$." },
        { letra: "C", texto: "R$ 1.300 bilhões", porQue: "Você somou as importações ($+160$) em vez de subtrair ($-160$). Importações não foram produzidas no país." },
        { letra: "D", texto: "R$ 1.140 bilhões", porQue: "Você esqueceu de descontar as importações ($-160$). Elas já estão dentro de $C$, $I$ ou $G$ e precisam sair da conta." },
        { letra: "E", texto: "R$ 890 bilhões", porQue: "Você subtraiu as transferências (90) do PIB. Elas simplesmente não entram nem somando nem subtraindo na fórmula $C + I + G + X - M$." },
      ],
      correta: "A",
      resolucao: [
        "Pela ótica da despesa, $\\text{PIB} = C + I + G + X - M$.",
        "Transferências (R$ 90 bilhões) não entram em $G$ porque não são compra de bens ou serviços novos (aparecem em $C$ quando as famílias gastam).",
        "Logo: $\\text{PIB} = 600 + 180 + 220 + 140 - 160 = 980$ bilhões de reais. Alternativa **A**.",
      ],
    },
    {
      id: "eco-6-01-x5",
      enunciado: [
        "Em um país, o PIB real cresceu 2% em um ano, enquanto a população cresceu 3% no mesmo período. Além disso, o corte de árvores derrubou parte de uma floresta nativa para vender madeira, gerando receita registrada no PIB.",
        "O que se pode afirmar com segurança sobre o **PIB per capita** e sobre os **limites do PIB** nesse caso?",
      ],
      alternativas: [
        { letra: "A", texto: "O PIB per capita caiu cerca de 1%, e o PIB registrou a venda da madeira sem descontar a perda ambiental.", porQue: "Isso. Como a população cresceu mais que o PIB real ($1{,}02 / 1{,}03 - 1 \\approx -0{,}97\\%$), o per capita caiu; e o PIB não desconta degradação ambiental." },
        { letra: "B", texto: "O PIB per capita subiu 2%, porque a população não entra na conta do PIB real.", porQue: "PIB per capita divide o PIB pela população. Se o denominador (população) cresce mais que o numerador (PIB), o per capita cai." },
        { letra: "C", texto: "O PIB per capita caiu, mas o PIB já desconta automaticamente a destruição da floresta.", porQue: "O PIB mede produção de mercado e não desconta a perda de recursos naturais; esse é justamente um de seus limites." },
        { letra: "D", texto: "O PIB per capita subiu 5%, somando o crescimento da produção com o da população.", porQue: "População vai no denominador da divisão, não se soma ao crescimento do PIB." },
        { letra: "E", texto: "O IDH também caiu obrigatoriamente na mesma proporção do PIB per capita.", porQue: "O IDH combina renda, educação e saúde; mesmo com ligeira queda da renda per capita, avanços em saúde e educação podem compensar." },
      ],
      correta: "A",
      resolucao: [
        "Variação do PIB per capita real: $\\frac{1{,}02}{1{,}03} - 1 \\approx -0{,}0097$, ou queda próxima de **1%**.",
        "Além disso, o PIB soma o valor de mercado da madeira vendida sem descontar o custo ambiental da floresta derrubada, um dos limites clássicos do indicador. Alternativa **A**.",
      ],
    },
  ],
};
