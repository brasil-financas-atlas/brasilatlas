import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "mat-2-05",
  titulo: "CDI, Selic e como comparar investimentos",
  chamada:
    "Quase todo aplicativo de banco anuncia \"rende 100% do CDI\" ou \"110% do CDI\". O que é o CDI, como ele se relaciona com a Selic e como comparar duas ofertas sem cair na armadilha da taxa bruta?",
  minutosLeitura: 12,
  resumoParaIA:
    "Selic é a taxa básica definida pelo Copom (meta Selic vs Selic efetiva diária em compromissadas com títulos públicos). Taxa DI (CDI) vem de depósitos interfinanceiros entre bancos: acompanha de perto a Selic, sem ser idêntica nem ter diferença fixa. \"110% do CDI\" multiplica o CDI por 1,10 (com CDI de exemplo de 10%, dá 11% bruto, não 20%). Acumulação diária multiplica fatores: i_acum = prod(1+ik) − 1. Base de 252 dias úteis: i_DU = (1+ia)^(DU/252) − 1 e ia = (1+i_per)^(252/DU) − 1. Benchmark serve de régua, mas comparar exige mesmo período, retorno líquido, risco de crédito, liquidez/carência e volatilidade. Ex.: com CDI de 10% a.a. e IR 15%, CDB 110% CDI dá 11%(0,85) = 9,35% líquido, superando LCI isenta a 92% CDI (9,20%). Ganho real usa Fisher: r = (1+i)/(1+I) − 1 (10% nominal e 4% inflação -> 5,77%). Erros: somar 10 p.p. em 110% CDI, somar taxas diárias, comparar bruto com líquido.",
  diagramas: ["investimentos", "inflacao"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Comparar exige mesma régua, líquido de imposto e ajustado ao risco",
          texto: [
            "**Selic** e **CDI** são referências (*benchmarks*) que mostram quanto o dinheiro rende em operações de curtíssimo prazo no Brasil. Dizer \"110% do CDI\" multiplica a taxa DI por $1{,}10$, e não soma 10 pontos percentuais.",
            "Para saber qual investimento é melhor para você, compare sempre no **mesmo período**, já descontando impostos e custos, e verifique risco de crédito, liquidez e poder de compra acima da inflação.",
          ],
        },
      ],
    },
    {
      titulo: "Selic, CDI e o significado de 100% do CDI",
      blocos: [
        {
          tipo: "p",
          texto:
            "A **Selic** é a taxa básica de juros definida pelo Comitê de Política Monetária (**Copom**). A *meta Selic* orienta a política monetária; já a *Selic efetiva diária* é apurada no mercado de operações compromissadas com títulos públicos federais.",
        },
        {
          tipo: "p",
          texto:
            "A **taxa DI** (conhecida como **CDI**) nasce de empréstimos de curtíssimo prazo entre bancos (depósitos interfinanceiros). Ela acompanha a Selic muito de perto, mas **não é idêntica** a ela e não existe uma diferença fixa garantida: use sempre as taxas efetivas do período analisado.",
        },
        {
          tipo: "passos",
          titulo: "O que significa \"110% do CDI\"?",
          passos: [
            { texto: "Considere um CDI de **10% ao ano** (um valor de exemplo) em uma conta simplificada de um único período." },
            { texto: "110% do CDI significa multiplicar o CDI por $1{,}10$, e **não** somar 10 pontos percentuais:", tex: "110\\% \\text{ do CDI} \\approx 1{,}10 \\times 10\\% = 11\\% \\text{ ao ano (bruto)}" },
            { texto: "Na prática, o produto aplica o percentual à regra diária do contrato e acumula os fatores dia útil a dia útil." },
          ],
        },
        {
          tipo: "pare",
          pergunta: "Com um CDI de exemplo de 10% ao ano, quanto rende aproximadamente (bruto) um CDB que paga 120% do CDI em um ano?",
          opcoes: [
            { texto: "30% ao ano", porQue: "Você somou 20 pontos percentuais ($10\\% + 20\\%$). O percentual multiplica o CDI, não soma." },
            { texto: "12% ao ano", certa: true, porQue: "$120\\%$ de $10\\%$ é $1{,}20 \\times 10\\% = 12\\%$ ao ano bruto." },
            { texto: "20% ao ano", porQue: "20% seria 200% do CDI ($2 \\times 10\\%$), não 120% do CDI." },
          ],
        },
      ],
    },
    {
      titulo: "Acumulação diária e base de 252 dias úteis",
      blocos: [
        {
          tipo: "p",
          texto:
            "Taxas de dias consecutivos se acumulam **multiplicando fatores**, exatamente como juros compostos. Somar taxas diárias ou multiplicar a taxa de um dia pelo número de dias é uma aproximação simples que gera erro quanto maior o prazo.",
        },
        {
          tipo: "formula",
          tex: "i_{\\text{acum}} = \\prod_{k=1}^{n}(1 + i_k) - 1",
        },
        {
          tipo: "p",
          texto:
            "No mercado brasileiro, taxas anuais de renda fixa costumam usar a convenção de **252 dias úteis** por ano. Para levar uma taxa efetiva anual ($i_a$) para $DU$ dias úteis, ou anualizar a taxa de um período de $DU$ dias úteis:",
        },
        {
          tipo: "formula",
          tex: "i_{DU} = (1 + i_a)^{DU/252} - 1 \\qquad \\text{e} \\qquad i_a = (1 + i_{\\text{período}})^{252/DU} - 1",
          legenda: "Confira sempre a convenção do contrato: taxa nominal com capitalização diferente, dias corridos e dias úteis não são intercambiáveis.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: taxa de 126 dias úteis (meio ano útil) com taxa de exemplo de 10% ao ano",
          passos: [
            { texto: "Em juros compostos na base de 252 dias úteis, $126 / 252 = 0{,}5$:" },
            { texto: "Aplicando a fórmula exponencial:", tex: "i_{126} = (1{,}10)^{126/252} - 1 = (1{,}10)^{0{,}5} - 1 \\approx 4{,}88\\%" },
            { texto: "Note que dá $4{,}88\\%$, e não metade exata ($5\\%$), porque o segundo semestre rende sobre os juros do primeiro." },
          ],
        },
      ],
    },
    {
      titulo: "Comparando investimentos na prática e olhando o retorno real",
      blocos: [
        {
          tipo: "p",
          texto:
            "Um **benchmark** é a régua de desempenho. Saber que um fundo \"rendeu 100% do CDI\" não basta sozinho: compare períodos coincidentes olhando **retorno líquido** (após impostos e taxas), **risco de crédito** (e limites do FGC), **liquidez e carência**, **prazo e indexador**, e **volatilidade / marcação a mercado**.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo comparativo: CDB a 110% do CDI contra LCI isenta a 92% do CDI",
          passos: [
            { texto: "Suponha CDI de **10% ao ano** (valor de exemplo) e prazo com IR de **15%** sobre o CDB." },
            { texto: "CDB bruto ($1{,}10 \\times 10\\% = 11\\%$) passando para líquido:", tex: "11\\% \\times (1 - 0{,}15) = 9{,}35\\% \\text{ ao ano (líquido)}" },
            { texto: "LCI isenta a 92% do CDI (bruto e líquido):", tex: "0{,}92 \\times 10\\% = 9{,}20\\% \\text{ ao ano (líquido)}" },
            { texto: "Nesse exemplo, o **CDB** entrega retorno nominal líquido maior ($9{,}35\\%$ contra $9{,}20\\%$, diferença de $0{,}15$ p.p.), mas a decisão ainda pesa risco do emissor, carência, liquidez e regra vigente." },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "investimentos",
          acao: "comparar",
          titulo: "Experimente: poupança, CDB e LCI lado a lado",
          legenda:
            "Com o CDI de exemplo em 10% ao ano e prazo de 365 dias, compare as três barras líquidas. Depois arraste o CDI para 6% ao ano e veja como a regra da poupança muda e qual opção passa a vencer.",
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Sete erros comuns ao comparar investimentos",
          texto: [
            "Evite tratar CDI e Selic como idênticos ou com diferença fixa; ler \"110% do CDI\" como CDI mais 10 p.p.; comparar taxa bruta de CDB com taxa líquida de LCI/LCA; e somar taxas diárias em vez de multiplicar fatores.",
            "Cuidado também com comparar períodos diferentes (ou ignorar 252 dias úteis), esquecer risco de crédito/carência/marcação a mercado e confundir retorno nominal com ganho real acima da inflação.",
          ],
        },
        {
          tipo: "passos",
          titulo: "Do retorno nominal ao retorno real (equação de Fisher)",
          passos: [
            { texto: "Se o retorno nominal efetivo foi de **10%** (exemplo) e a inflação do mesmo período foi de **4%**:" },
            { texto: "Divida os fatores pela equação de Fisher:", tex: "r_{\\text{real}} = \\frac{1 + i_{\\text{nominal}}}{1 + I} - 1 = \\frac{1{,}10}{1{,}04} - 1 \\approx 5{,}77\\% \\quad (\\text{não } 6\\%)" },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "inflacao",
          acao: "juro_real_positivo",
          titulo: "Experimente: retorno nominal contra inflação no mesmo período",
          legenda:
            "Arraste o Rendimento no ano para 10% e a Inflação no ano para 4% para conferir o juro real de 5,77%. Depois suba a Inflação para 10% e veja o ganho real zerar mesmo com saldo maior em reais.",
        },
        {
          tipo: "pare",
          pergunta: "Com CDI de exemplo de 10% ao ano e IR de 20% (prazo de 1 ano), um CDB a 105% do CDI rende mais ou menos líquido do que uma LCI isenta a 86% do CDI?",
          opcoes: [
            { texto: "O CDB rende mais (10,5% contra 8,6%)", porQue: "10,5% é a taxa bruta do CDB, antes do IR de 20%. Líquido, o CDB fica em $10{,}5\\% \\times 0{,}80 = 8{,}40\\%$." },
            { texto: "A LCI rende mais (8,60% contra 8,40% líquidos)", certa: true, porQue: "CDB bruto: $1{,}05 \\times 10\\% = 10{,}5\\%$; líquido após 20% de IR: $10{,}5\\% \\times 0{,}80 = 8{,}40\\%$, abaixo dos $8{,}60\\%$ da LCI." },
            { texto: "Empatam exatamente em 8,50%", porQue: "Fazendo a conta exata: CDB líquido dá $8{,}40\\%$ e LCI dá $8{,}60\\%$." },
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
            "Antes de escolher um investimento ou um benchmark, confira este checklist de seis perguntas:",
        },
        {
          tipo: "lista",
          numerada: true,
          itens: [
            "Qual índice o produto acompanha: CDI/DI, Selic, IPCA ou taxa prefixada?",
            "O percentual incide sobre qual fator e em qual calendário (dias úteis ou corridos)?",
            "Os retornos comparados estão exatamente no mesmo período e na mesma base?",
            "Qual é a rentabilidade líquida depois de IR, IOF e taxas?",
            "O benchmark e o produto têm risco de crédito, liquidez e carência compatíveis?",
            "Qual é o retorno real acima da inflação pela equação de Fisher?",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "mat-2-05-x1",
      enunciado: [
        "Suponha um CDI de 10% ao ano (taxa de exemplo). Um banco anuncia um CDB pagando 115% do CDI.",
        "Qual é a taxa **bruta** aproximada desse CDB em um ano?",
      ],
      alternativas: [
        { letra: "A", texto: "25,0% ao ano", porQue: "Você somou 15 pontos percentuais ao CDI ($10\\% + 15\\%$). \"115% do CDI\" multiplica a taxa por $1{,}15$." },
        { letra: "B", texto: "11,5% ao ano", porQue: "Isso. $115\\%$ de $10\\%$ é $1{,}15 \\times 10\\% = 11{,}5\\%$ ao ano bruto." },
        { letra: "C", texto: "15,0% ao ano", porQue: "15% seria 150% do CDI ($1{,}50 \\times 10\\%$), não 115%." },
        { letra: "D", texto: "10,15% ao ano", porQue: "Você somou $0{,}15$ ponto percentual em vez de multiplicar por $1{,}15$." },
        { letra: "E", texto: "8,70% ao ano", porQue: "Você dividiu $10\\%$ por $1{,}15$ em vez de multiplicar." },
      ],
      correta: "B",
      resolucao: [
        "Multiplicamos o percentual em decimal pela taxa do CDI: $1{,}15 \\times 10\\% = 11{,}5\\%$ ao ano (bruto). Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-05-x2",
      enunciado: [
        "Sobre a relação entre a **taxa Selic** e a **taxa DI (CDI)** no Brasil, qual afirmação é correta?",
      ],
      alternativas: [
        { letra: "A", texto: "São nomes diferentes para a mesma taxa oficial definida pelo Copom", porQue: "A Selic é definida pelo Copom (operações com títulos públicos); a taxa DI vem de operações interfinanceiras entre bancos." },
        { letra: "B", texto: "O CDI fica sempre exatamente 0,5 ponto percentual abaixo da Selic", porQue: "Não há diferença fixa garantida entre CDI e Selic; use sempre as taxas efetivas do período." },
        { letra: "C", texto: "O CDI nasce de depósitos interfinanceiros entre bancos e costuma acompanhar de perto a Selic, sem ser idêntico a ela", porQue: "Isso. São referências distintas ligadas ao mercado interbancário (DI) e a títulos públicos (Selic), que andam muito próximas." },
        { letra: "D", texto: "A Selic é usada apenas em ações na bolsa e o CDI apenas na poupança", porQue: "Ambas são referências de juros de curtíssimo prazo na renda fixa brasileira." },
        { letra: "E", texto: "Um produto a 100% do CDI garante automaticamente ganho acima da inflação", porQue: "O CDI é uma taxa nominal; se a inflação superar o retorno líquido do produto, o ganho real pode ser negativo." },
      ],
      correta: "C",
      resolucao: [
        "A Selic é a taxa básica ligada a operações com títulos públicos federais e à meta do Copom; o CDI (taxa DI) é apurado em depósitos interfinanceiros entre bancos.",
        "Eles andam muito próximos, mas não são a mesma taxa nem têm diferencial fixo. Alternativa **C**.",
      ],
    },
    {
      id: "mat-2-05-x3",
      enunciado: [
        "Um investimento rendeu 4% em 126 dias úteis (exatamente metade do ano-base de 252 dias úteis).",
        "Qual é a taxa efetiva anual equivalente na base de 252 dias úteis?",
      ],
      alternativas: [
        { letra: "A", texto: "8,00% ao ano", porQue: "Multiplicar $4\\% \\times 2 = 8\\%$ é conta linear (juros simples). Na base de 252 dias úteis, os juros se compõem." },
        { letra: "B", texto: "8,16% ao ano", porQue: "Isso. $i_a = (1{,}04)^{252/126} - 1 = (1{,}04)^2 - 1 = 1{,}0816 - 1 = 8{,}16\\%$ ao ano." },
        { letra: "C", texto: "2,00% ao ano", porQue: "Você dividiu por 2 em vez de anualizar. Um ano inteiro (252 DU) acumula mais que 126 DU." },
        { letra: "D", texto: "4,08% ao ano", porQue: "Esse valor não anualiza os dois semestres úteis: $(1{,}04)^2 - 1 = 8{,}16\\%$." },
        { letra: "E", texto: "16,00% ao ano", porQue: "Você elevou 4 ao quadrado em vez de elevar o fator $1{,}04$ ao quadrado." },
      ],
      correta: "B",
      resolucao: [
        "Pela fórmula de anualização em 252 dias úteis: $i_a = (1 + i_{\\text{período}})^{252/DU} - 1$.",
        "Com $DU = 126$, o expoente é $252 / 126 = 2$: $i_a = (1{,}04)^2 - 1 = 1{,}0816 - 1 = 8{,}16\\%$ ao ano. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-05-x4",
      enunciado: [
        "Com um CDI de exemplo de 10% ao ano e prazo acima de 720 dias (IR de 15%), você compara um CDB pagando 108% do CDI com uma LCI isenta pagando 93% do CDI, ambos do mesmo banco e com liquidez apenas no vencimento.",
        "Qual entrega maior retorno líquido aproximado?",
      ],
      alternativas: [
        { letra: "A", texto: "O CDB, com 10,80% contra 9,30% da LCI", porQue: "10,80% é o retorno bruto do CDB. Falta descontar os 15% de Imposto de Renda." },
        { letra: "B", texto: "O CDB, com 9,18% contra 9,30% da LCI", porQue: "A conta de 9,18% para o CDB está certa, mas 9,18% é menor que 9,30%, então a LCI vence." },
        { letra: "C", texto: "A LCI, com 9,30% contra 9,18% líquidos do CDB", porQue: "Isso. CDB bruto: $1{,}08 \\times 10\\% = 10{,}8\\%$; líquido: $10{,}8\\% \\times 0{,}85 = 9{,}18\\%$. A LCI entrega $9{,}30\\%$ isentos." },
        { letra: "D", texto: "Empatam em 9,30%", porQue: "Para empatar com 9,30% isentos a 15% de IR, o CDB precisaria pagar $93\\% / 0{,}85 \\approx 109{,}41\\%$ do CDI." },
        { letra: "E", texto: "O CDB, com 9,30% após descontar 1,5 ponto percentual de IR", porQue: "O imposto é 15% sobre o rendimento ($10{,}8\\% \\times 0{,}15 = 1{,}62$ p.p.), não 1,5 p.p. fixos." },
      ],
      correta: "C",
      resolucao: [
        "CDB bruto: $1{,}08 \\times 10\\% = 10{,}80\\%$ ao ano.",
        "CDB líquido (IR de 15%): $10{,}80\\% \\times (1 - 0{,}15) = 9{,}18\\%$ ao ano.",
        "LCI isenta: $0{,}93 \\times 10\\% = 9{,}30\\%$ ao ano. A LCI entrega $0{,}12$ p.p. a mais. Alternativa **C**.",
      ],
    },
    {
      id: "mat-2-05-x5",
      enunciado: [
        "Em um ano, o CDI de exemplo foi de 10%, e um CDB pagou 110% do CDI (com IR de 20% no resgate em 360 dias). No mesmo ano, a inflação medida pelo IPCA foi de 5%.",
        "Qual foi o **retorno real líquido** aproximado do investidor?",
      ],
      alternativas: [
        { letra: "A", texto: "6,00%", porQue: "Você subtraiu a inflação (5%) do retorno bruto (11%), esquecendo tanto o IR quanto a equação de Fisher." },
        { letra: "B", texto: "3,80%", porQue: "3,80% vem de subtrair 5% dos 8,80% líquidos ($8{,}80\\% - 5\\%$). Pela equação de Fisher, divida $(1 + i_{\\text{liq}})$ por $(1 + I)$." },
        { letra: "C", texto: "3,62%", porQue: "Isso. Bruto: $11\\%$; líquido após 20% de IR: $11\\% \\times 0{,}80 = 8{,}80\\%$; real por Fisher: $1{,}088 / 1{,}05 - 1 \\approx 3{,}62\\%$." },
        { letra: "D", texto: "5,71%", porQue: "5,71% ($1{,}11 / 1{,}05 - 1$) é o retorno real *bruto*, antes de descontar o IR de 20%." },
        { letra: "E", texto: "4,40%", porQue: "Você calculou o IR sobre o juro real em vez de sobre o rendimento nominal. O IR no Brasil incide sobre o rendimento nominal." },
      ],
      correta: "C",
      resolucao: [
        "Retorno bruto do CDB: $1{,}10 \\times 10\\% = 11{,}0\\%$.",
        "Retorno nominal líquido (IR de 20% sobre o rendimento nominal): $11{,}0\\% \\times (1 - 0{,}20) = 8{,}80\\%$.",
        "Retorno real líquido pela equação de Fisher: $r = \\frac{1{,}088}{1{,}05} - 1 \\approx 0{,}03619 = 3{,}62\\%$. Alternativa **C**.",
      ],
    },
  ],
};
