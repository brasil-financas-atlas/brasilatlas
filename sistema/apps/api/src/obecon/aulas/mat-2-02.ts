import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "mat-2-02",
  titulo: "Juros simples e compostos",
  chamada:
    "Por que uma dívida de cartão a 10% ao mês vira bola de neve enquanto um empréstimo a juros simples cresce em linha reta? Entender os regimes de juros muda como você compara investimentos, financiamentos e prazos.",
  minutosLeitura: 17,
  resumoParaIA:
    "Elementos: capital C (PV), montante M (FV), juros J = M − C, taxa i e prazo n (na mesma unidade). Juros simples (linear): J = Cin, M = C(1 + in), taxas proporcionais (ia = 12im). Ex.: R$ 4.000 a 1,5% a.m. por 8 meses -> M = R$ 4.480. Juros compostos (exponencial): M = C(1 + i)^n, taxas equivalentes (1 + ia) = (1 + im)^12 (1% a.m. = 12,68% a.a., não 12%). Ex.: R$ 2.500 a 2% a.m. por 5 meses -> M = R$ 2.760,20. Para n = 1 os regimes empatam; n > 1 compostos ganha; 0 < n < 1 simples ganha. Data focal independe no composto e depende no simples. Desconto racional A = N/(1+in) ou N/(1+i)^n vs comercial A = N(1−in). Contínua: M = Ce^(in), ief = e^i − 1. Taxa nominal vs efetiva, acumulada e Fisher. Séries uniformes (Price e depósitos): PMT = PV·i/[1−(1+i)^−n] e M = PMT·[(1+i)^n−1]/i. Erros: misturar unidades, multiplicar taxa mensal por 12 no composto, somar taxas.",
  diagramas: ["juros"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Um real hoje não vale o mesmo que um real amanhã",
          texto: [
            "O dinheiro muda de valor no tempo porque pode ser aplicado e render juros. Nos **juros simples**, o juro incide sempre sobre o capital inicial (crescimento em linha reta); nos **juros compostos**, o juro de cada período passa a render também (crescimento exponencial).",
            "Antes de aplicar qualquer fórmula, confira duas regras: taxa e prazo precisam estar na **mesma unidade de tempo**, e valores em datas diferentes nunca se somam sem ir para uma mesma **data focal**.",
          ],
        },
      ],
    },
    {
      titulo: "Elementos básicos e juros simples",
      blocos: [
        {
          tipo: "p",
          texto:
            "Todo problema de juros liga seis peças: **capital** ($C$ ou $PV$, o valor inicial), **montante** ($M$ ou $FV$, o valor final), **juros** ($J = M - C$), **taxa** ($i$, por período), **prazo** ($n$, na mesma unidade da taxa) e **regime de capitalização** (simples, composto ou contínuo). Representar entradas e saídas numa linha do tempo forma o **diagrama de fluxo de caixa**.",
        },
        {
          tipo: "formula",
          tex: "J = C \\cdot i \\cdot n \\qquad \\text{e} \\qquad M = C(1 + i \\cdot n)",
          legenda: "No regime simples, cada período gera exatamente o mesmo valor de juros. Isolando: $C = \\frac{M}{1+in}$, $i = \\frac{M-C}{Cn}$ e $n = \\frac{M-C}{Ci}$.",
        },
        {
          tipo: "p",
          texto:
            "Como o crescimento é linear, as taxas em juros simples são **proporcionais** aos prazos: $i_{\\text{anual}} = 12 \\times i_{\\text{mensal}}$. Assim, $0{,}8\\%$ ao mês equivale a $9{,}6\\%$ ao ano em juros simples.",
        },
        {
          tipo: "passos",
          titulo: "Exemplos em juros simples: montante e tempo para triplicar",
          passos: [
            { texto: "Capital de R$ 4.000 a $1{,}5\\%$ ao mês por 8 meses:", tex: "J = 4.000 \\times 0{,}015 \\times 8 = 480 \\;\\Rightarrow\\; M = 4.000 + 480 = 4.480 \\text{ reais}" },
            { texto: "Para triplicar um capital a 3% ao mês em juros simples, os juros precisam somar $2C$ ($Cin = 2C$):", tex: "n = \\frac{2}{0{,}03} \\approx 66{,}67 \\text{ meses (cerca de 5 anos e 7 meses)}" },
          ],
        },
        {
          tipo: "pare",
          pergunta: "Em juros simples, uma taxa de 1,5% ao mês aplicada durante 2 anos usa qual número para $n$ se você mantiver a taxa mensal?",
          opcoes: [
            { texto: "$n = 2$", porQue: "2 está em anos, mas a taxa está em meses. Misturar anos com meses é um dos erros mais comuns." },
            { texto: "$n = 24$", certa: true, porQue: "Taxa mensal exige prazo em meses: $2 \\text{ anos} = 24 \\text{ meses}$." },
            { texto: "$n = 12$", porQue: "12 meses é apenas 1 ano; dois anos somam 24 meses." },
          ],
        },
      ],
    },
    {
      titulo: "Juros compostos e comparação entre regimes",
      blocos: [
        {
          tipo: "p",
          texto:
            "Nos **juros compostos**, os juros de cada período se incorporam ao saldo e rendem juros no período seguinte. Por isso o crescimento é exponencial, e a conversão entre prazos usa **taxas equivalentes**, não multiplicação direta:",
        },
        {
          tipo: "formula",
          tex: "M = C(1 + i)^n \\qquad \\text{e} \\qquad (1 + i_{\\text{anual}}) = (1 + i_{\\text{mensal}})^{12}",
          legenda: "Isolando: $C = \\frac{M}{(1+i)^n}$, $i = (M/C)^{1/n} - 1$ e $n = \\frac{\\ln(M/C)}{\\ln(1+i)}$. Assim, 1% ao mês equivale a $1{,}01^{12} - 1 \\approx 12{,}68\\%$ ao ano, não 12%.",
        },
        {
          tipo: "passos",
          titulo: "Exemplos: montante composto e capital inicial necessário",
          passos: [
            { texto: "R$ 2.500 a 2% ao mês por 5 meses em juros compostos:", tex: "M = 2.500 \\times (1{,}02)^5 \\approx 2.500 \\times 1{,}10408 = 2.760{,}20 \\text{ reais}" },
            { texto: "Os juros compostos (R$ 260,20) já superam os simples (R$ 250,00) em R$ 10,20." },
            { texto: "Capital necessário para juntar R$ 1.000 em 4 anos a 8% ao ano: no simples $C = \\frac{1.000}{1{,}32} = 757{,}58$; no composto:", tex: "C = \\frac{1.000}{(1{,}08)^4} \\approx \\frac{1.000}{1{,}36049} = 735{,}03 \\text{ reais}" },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "juros",
          acao: "simples_compostos",
          titulo: "Experimente: reta dos juros simples contra curva dos compostos",
          legenda:
            "Arraste os Períodos de 10 até 30 mantendo a Taxa em 10% e veja a curva verde disparar sobre a reta laranja. Depois teste a taxa em 8% para conferir a regra de 72 (dobra perto de 72/8 = 9 períodos).",
        },
        {
          tipo: "tabela",
          cabecalho: ["Aspecto", "Juros simples", "Juros compostos"],
          linhas: [
            ["Incidência", "Sempre sobre o capital inicial $C$", "Sobre o saldo acumulado (juros sobre juros)"],
            ["Crescimento", "Linear (reta)", "Exponencial (curva)"],
            ["Conversão de taxa", "Proporcional: $i_a = 12 i_m$", "Equivalente: $(1 + i_a) = (1 + i_m)^{12}$"],
            ["Dobrar a 10%/período", "10 períodos ($1 / 0{,}10$)", "$7{,}27$ períodos ($\\ln 2 / \\ln 1{,}10$)"],
          ],
          legenda: "Regra prática: para $n = 1$ os regimes empatam; para $n > 1$ compostos rende mais; para $0 < n < 1$ (prazo fracionário) simples rende mais.",
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Multiplicar a taxa mensal por 12 em juros compostos",
          texto: [
            "Dizer que 1% ao mês equivale a 12% ao ano só vale em juros simples. No regime composto, o juro de janeiro rende em fevereiro e assim por diante, chegando a $1{,}01^{12} - 1 \\approx 12{,}68\\%$ ao ano.",
            "Cuidado também com misturar taxa mensal e prazo em anos, somar taxas de períodos sucessivos em vez de multiplicar fatores, ou usar $(1 + i \\cdot n)$ quando o regime é composto.",
          ],
        },
      ],
    },
    {
      titulo: "Data focal, descontos e capitalização contínua",
      blocos: [
        {
          tipo: "p",
          texto:
            "Uma **equação de valor** troca pagamentos em datas diferentes por outros equivalentes. Para montar a conta, leve todos os valores para uma única **data focal**: valores anteriores são capitalizados (levados para frente) e posteriores são descontados (trazidos para trás). No regime **composto**, o resultado independe da data focal; no **simples**, depende e precisa ser combinado no contrato.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: dívida de R$ 1.000 em 2 anos paga em 1 ano (10% ao ano)",
          passos: [
            { texto: "**Juros simples, data focal em 1 ou 2 anos:** descontando 1 ano (ou capitalizando $N'$ por 1 ano até a data 2):", tex: "N' = \\frac{1.000}{1 + 0{,}10 \\times 1} = 909{,}09 \\text{ reais}" },
            { texto: "**Juros simples, data focal hoje ($t = 0$):** desconta os dois lados até hoje ($\\frac{N'}{1{,}10} = \\frac{1.000}{1{,}20}$):", tex: "N' = \\frac{1.000}{1{,}20} \\times 1{,}10 = 916{,}67 \\text{ reais}" },
            { texto: "**Juros compostos (qualquer data focal):** sempre dá o mesmo valor:", tex: "N' = \\frac{1.000}{1{,}10} = 909{,}09 \\text{ reais}" },
          ],
        },
        {
          tipo: "p",
          texto:
            "Ao antecipar um título de **valor nominal** $N$, você recebe o **valor atual** $A$ e paga um **desconto** $D = N - A$. No **desconto racional** (por dentro), a taxa incide sobre $A$: $A = \\frac{N}{1+in}$ (simples) ou $A = \\frac{N}{(1+i)^n}$ (composto). No **desconto comercial** (por fora, bancário), a taxa incide sobre $N$: $A = N(1 - in)$, resultando sempre em desconto maior.",
        },
        {
          tipo: "passos",
          titulo: "Desconto comercial e capitalização contínua",
          passos: [
            { texto: "**Desconto comercial:** promissória de R$ 12.000 descontada 2 meses antes a 2,5% ao mês ($i \\cdot n = 0{,}05$):", tex: "A = 12.000 \\times (1 - 0{,}05) = 11.400 \\;\\Rightarrow\\; D = 600 \\text{ reais}" },
            { texto: "**Capitalização contínua** (limite com infinitas capitalizações: $M = C e^{in}$, $i_{\\text{ef}} = e^i - 1$, dobra em $\\frac{\\ln 2}{i} = 6{,}93$ períodos a 10%): R$ 25.000 a 9% ao ano por 3 anos:", tex: "M = 25.000 \\times e^{0{,}27} \\approx 32.749{,}11 \\text{ reais} \\qquad (i_{\\text{ef}} = e^{0{,}09} - 1 \\approx 9{,}42\\%)" },
          ],
        },
        {
          tipo: "pare",
          pergunta: "Para o mesmo valor nominal $N$, taxa $i$ e prazo $n$, qual desconto tira mais dinheiro do título: o comercial ou o racional?",
          opcoes: [
            { texto: "O desconto comercial (por fora)", certa: true, porQue: "O comercial aplica a taxa sobre o valor nominal $N$, que é maior que o valor atual $A$ usado no racional." },
            { texto: "O desconto racional (por dentro)", porQue: "Como $A < N$, aplicar a mesma taxa sobre $A$ produz um desconto menor em reais." },
            { texto: "Os dois dão exatamente o mesmo valor", porQue: "Eles incidem sobre bases diferentes ($N$ contra $A$), por isso o comercial é sempre maior." },
          ],
        },
      ],
    },
    {
      titulo: "Taxas e séries uniformes",
      blocos: [
        {
          tipo: "p",
          texto:
            "A **taxa nominal** anuncia um prazo longo mas capitaliza em prazo menor: \"12% ao ano capitalizados mensalmente\" tem **taxa efetiva** de $12\\% / 12 = 1\\%$ ao mês, que equivale a $12{,}68\\%$ ao ano efetivos. Já quando a taxa varia de período para período, multiplicamos os fatores: $1\\%$, $1{,}5\\%$ e $2\\%$ acumulam $1{,}01 \\times 1{,}015 \\times 1{,}02 - 1 = 4{,}5653\\%$. E pela **equação de Fisher**, um ganho nominal de 5% com inflação acumulada de $3{,}64\\%$ (de $1{,}2\\%$, $0{,}9\\%$ e $1{,}5\\%$) dá juro real de $1{,}05 / 1{,}0364 - 1 \\approx 1{,}31\\%$.",
        },
        {
          tipo: "p",
          texto:
            "Uma **série uniforme** reúne $n$ pagamentos ou depósitos iguais ($PMT$) em intervalos regulares. No financiamento em parcelas fixas (**Tabela Price**), isolamos $PMT$ a partir do valor presente $PV$; na poupança programada, calculamos o montante $M$ ao final dos depósitos:",
        },
        {
          tipo: "formula",
          tex: "PMT = \\frac{PV \\cdot i}{1 - (1 + i)^{-n}} \\qquad \\text{e} \\qquad M = PMT \\cdot \\frac{(1 + i)^n - 1}{i}",
        },
        {
          tipo: "passos",
          titulo: "Exemplos: financiamento na Tabela Price e depósitos mensais",
          passos: [
            { texto: "**Financiamento:** R$ 100.000 a $1{,}4\\%$ ao mês em 36 parcelas iguais:", tex: "PMT = \\frac{100.000 \\times 0{,}014}{1 - (1{,}014)^{-36}} = \\frac{1.400}{1 - 0{,}60622} \\approx 3.555{,}33 \\text{ reais por mês}" },
            { texto: "**Poupança programada:** depósitos de R$ 2.000 por 24 meses a 1% ao mês:", tex: "M = 2.000 \\times \\frac{(1{,}01)^{24} - 1}{0{,}01} \\approx 2.000 \\times 26{,}97346 = 53.946{,}93 \\text{ reais}" },
          ],
        },
      ],
    },
    {
      titulo: "Resumo",
      blocos: [
        {
          tipo: "tabela",
          cabecalho: ["Grandeza", "Simples", "Compostos", "Contínua"],
          linhas: [
            ["Montante", "$C(1 + in)$", "$C(1 + i)^n$", "$Ce^{in}$"],
            ["Capital inicial", "$\\frac{M}{1 + in}$", "$\\frac{M}{(1 + i)^n}$", "$Me^{-in}$"],
            ["Taxa", "$\\frac{M - C}{Cn}$", "$(M/C)^{1/n} - 1$", "$\\frac{\\ln(M/C)}{n}$"],
            ["Prazo", "$\\frac{M - C}{Ci}$", "$\\frac{\\ln(M/C)}{\\ln(1 + i)}$", "$\\frac{\\ln(M/C)}{i}$"],
          ],
        },
        {
          tipo: "lista",
          numerada: true,
          itens: [
            "**Identifique o regime:** simples, composto, desconto comercial/racional ou contínuo.",
            "**Uniformize taxa e prazo** na mesma unidade de tempo.",
            "**Desenhe o fluxo de caixa** marcando valores e datas.",
            "**Fixe a data focal** para transportar capitais antes de somar ou igualar.",
            "**Confira a ordem de grandeza:** montante maior que capital, valor descontado menor que nominal.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "mat-2-02-x1",
      enunciado: [
        "Você aplica R$ 3.000 em um título a **juros simples** de 2% ao mês durante 10 meses.",
        "Qual é o montante ao final do prazo?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 3.600,00", porQue: "Isso. Em juros simples, $J = 3.000 \\times 0{,}02 \\times 10 = 600$ reais, e $M = 3.000 + 600 = 3.600$ reais." },
        { letra: "B", texto: "R$ 3.656,98", porQue: "Esse é o montante em juros compostos ($3.000 \\times 1{,}02^{10}$). O enunciado pediu juros simples." },
        { letra: "C", texto: "R$ 3.060,00", porQue: "R$ 60 são os juros de apenas 1 mês. Em 10 meses, são R$ 600." },
        { letra: "D", texto: "R$ 600,00", porQue: "R$ 600 são apenas os juros ($J$); o montante ($M$) inclui o capital inicial de R$ 3.000." },
        { letra: "E", texto: "R$ 3.200,00", porQue: "Confira o cálculo: $2\\%$ de 3.000 são R$ 60 por mês, totalizando R$ 600 em 10 meses, não R$ 200." },
      ],
      correta: "A",
      resolucao: [
        "Juros simples: $J = C \\cdot i \\cdot n = 3.000 \\times 0{,}02 \\times 10 = 600$ reais.",
        "Montante: $M = C + J = 3.000 + 600 = 3.600$ reais. Alternativa **A**.",
      ],
    },
    {
      id: "mat-2-02-x2",
      enunciado: [
        "Um capital de R$ 2.000 é aplicado a **juros compostos** de 10% ao ano por 3 anos.",
        "Qual é o montante ao final dos 3 anos?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 2.600,00", porQue: "R$ 2.600 é juros simples ($2.000 \\times 1{,}30$). No composto, o juro de cada ano rende no seguinte." },
        { letra: "B", texto: "R$ 2.662,00", porQue: "Isso. $M = 2.000 \\times (1{,}10)^3 = 2.000 \\times 1{,}331 = 2.662$ reais." },
        { letra: "C", texto: "R$ 2.420,00", porQue: "R$ 2.420 é o montante após 2 anos ($2.000 \\times 1{,}10^2$). Falta o 3º ano." },
        { letra: "D", texto: "R$ 2.200,00", porQue: "R$ 2.200 é o valor após apenas 1 ano." },
        { letra: "E", texto: "R$ 2.660,00", porQue: "Quase: $1{,}10^3 = 1{,}331$, e $2.000 \\times 1{,}331 = 2.662$, não $2.660$." },
      ],
      correta: "B",
      resolucao: [
        "Em juros compostos, $M = C(1 + i)^n = 2.000 \\times (1{,}10)^3$.",
        "Como $1{,}10^3 = 1{,}331$, temos $M = 2.000 \\times 1{,}331 = 2.662$ reais. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-02-x3",
      enunciado: [
        "Um cartão anuncia taxa de juros compostos de 2% ao mês.",
        "Qual é a taxa efetiva equivalente em 6 meses (semestre)?",
      ],
      alternativas: [
        { letra: "A", texto: "12,00% ao semestre", porQue: "Multiplicar $2\\% \\times 6 = 12\\%$ só vale em juros simples. No regime composto, os fatores se multiplicam." },
        { letra: "B", texto: "12,62% ao semestre", porQue: "Isso. $(1{,}02)^6 - 1 \\approx 1{,}12616 - 1 = 12{,}62\\%$ ao semestre." },
        { letra: "C", texto: "24,00% ao semestre", porQue: "24% seria a aproximação simples de 12 meses, não de 6 meses." },
        { letra: "D", texto: "26,82% ao semestre", porQue: "Esse valor é a taxa equivalente de 12 meses ($(1{,}02)^{12} - 1$), não de 6 meses." },
        { letra: "E", texto: "10,41% ao semestre", porQue: "Esse é o acumulado de 5 meses ($(1{,}02)^5 - 1$), faltando o 6º mês." },
      ],
      correta: "B",
      resolucao: [
        "Em juros compostos, a taxa semestral equivalente é $i_s = (1 + i_m)^6 - 1$.",
        "Calculando: $(1{,}02)^6 - 1 \\approx 1{,}12616 - 1 = 0{,}12616$, ou **12,62%** ao semestre. Alternativa **B**.",
      ],
    },
    {
      id: "mat-2-02-x4",
      enunciado: [
        "Uma duplicata com valor nominal de R$ 10.000, vencível em 2 meses, é antecipada em um banco que cobra **desconto comercial simples** de 3% ao mês.",
        "Quanto a empresa recebe hoje (valor atual) e quanto receberia se o desconto fosse **racional simples** à mesma taxa?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 9.400,00 no comercial e R$ 9.433,96 no racional", porQue: "Isso. Comercial: $10.000(1 - 0{,}06) = 9.400$; racional: $10.000 / 1{,}06 \\approx 9.433{,}96$. O comercial desconta mais." },
        { letra: "B", texto: "R$ 9.433,96 no comercial e R$ 9.400,00 no racional", porQue: "Os dois foram trocados: o desconto comercial incide sobre $N$, então desconta mais e entrega menos dinheiro." },
        { letra: "C", texto: "R$ 9.400,00 nos dois casos", porQue: "Os dois descontos usam bases diferentes ($N$ contra $A$), por isso o valor atual nunca empata quando $i, n > 0$." },
        { letra: "D", texto: "R$ 9.700,00 no comercial e R$ 9.708,74 no racional", porQue: "Você usou apenas 1 mês ($3\\%$) em vez de 2 meses ($6\\%$)." },
        { letra: "E", texto: "R$ 9.409,00 no comercial e R$ 9.425,96 no racional", porQue: "Você usou desconto composto em vez de desconto simples ($1 - 0{,}06 = 0{,}94$ e $1 / 1{,}06$)." },
      ],
      correta: "A",
      resolucao: [
        "Com $i = 0{,}03$ e $n = 2$, temos $i \\cdot n = 0{,}06$.",
        "Desconto comercial simples: $A = 10.000(1 - 0{,}06) = 9.400{,}00$ reais.",
        "Desconto racional simples: $A = 10.000 / (1 + 0{,}06) \\approx 9.433{,}96$ reais. Alternativa **A**.",
      ],
    },
    {
      id: "mat-2-02-x5",
      enunciado: [
        "Uma pessoa deposita R$ 1.000 no final de cada mês durante 3 meses em uma aplicação que rende 10% ao mês em juros compostos (taxa de exemplo).",
        "Qual é o montante acumulado exatamente na data do 3º depósito?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 3.000,00", porQue: "R$ 3.000 é apenas a soma dos três depósitos sem nenhum rendimento." },
        { letra: "B", texto: "R$ 3.300,00", porQue: "Você aplicou 10% sobre o total de R$ 3.000. Mas o 1º depósito rende 2 meses, o 2º rende 1 mês e o 3º acabou de entrar." },
        { letra: "C", texto: "R$ 3.310,00", porQue: "Isso. $M = 1.000 \\times \\frac{1{,}10^3 - 1}{0{,}10} = 1.000 \\times 3{,}31 = 3.310$ reais (ou $1.210 + 1.100 + 1.000$)." },
        { letra: "D", texto: "R$ 3.641,00", porQue: "Você capitalizou todos os depósitos por um mês extra (como se os depósitos fossem no início de cada mês, e não no final)." },
        { letra: "E", texto: "R$ 3.993,00", porQue: "Você aplicou $(1{,}10)^3$ sobre os R$ 3.000 inteiros, como se todo o dinheiro estivesse lá desde o começo." },
      ],
      correta: "C",
      resolucao: [
        "Pela fórmula do montante de série uniforme: $M = PMT \\cdot \\frac{(1 + i)^n - 1}{i}$.",
        "Substituindo: $M = 1.000 \\times \\frac{(1{,}10)^3 - 1}{0{,}10} = 1.000 \\times \\frac{0{,}331}{0{,}10} = 3.310{,}00$ reais.",
        "Conferindo data por data: o 1º depósito rende 2 meses ($1.210$), o 2º rende 1 mês ($1.100$) e o 3º entra na data focal ($1.000$): $1.210 + 1.100 + 1.000 = 3.310$. Alternativa **C**.",
      ],
    },
  ],
};
