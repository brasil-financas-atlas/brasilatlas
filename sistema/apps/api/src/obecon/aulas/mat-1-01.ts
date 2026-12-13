import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "mat-1-01",
  titulo: "Números e operações",
  chamada:
    "Uma loja anuncia \"12x de R$ 89,90 sem juros\" e cobra R$ 899 à vista. Você sabe fazer conta, mas sabe olhar esse anúncio e dizer quanto o produto custa de verdade e qual operação revela a diferença?",
  minutosLeitura: 13,
  resumoParaIA:
    "Cada operação responde a uma pergunta sobre dinheiro: soma junta entradas ou saídas; subtração tira (o que sobra) ou compara (diferença, base de toda variação); multiplicação repete somas (gasto pequeno recorrente vira valor grande; aportes mensais constroem patrimônio); divisão reparte, mede quantas vezes cabe (meses até uma meta) e cria taxa (rendimento/capital, que compara tamanhos diferentes: R$ 80 em R$ 1.000 é 8%). Ordem das operações: parênteses, depois × e ÷, por último + e − (1.000 + 1.000 × 0,10 = 1.100, não 200). Negativos são dívida; zero é quitado; pagar dívida avança para a direita na reta (−300 + 180 = −120). Erros comuns: somar antes de multiplicar, olhar reais sem taxa, ignorar gasto repetido, achar que \"sem juros\" significa o mesmo preço do à vista.",
  diagramas: ["porcentagem", "reta"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Cada operação responde a uma pergunta",
          texto: [
            "As quatro operações não são só contas mecânicas: cada uma responde a uma pergunta diferente sobre dinheiro. Antes de pegar a calculadora, descubra o que você quer saber.",
            "Saber qual pergunta está fazendo, e qual operação responde a ela, evita a maioria dos erros em finanças.",
          ],
        },
      ],
    },
    {
      titulo: "Soma, subtração e multiplicação",
      blocos: [
        {
          tipo: "p",
          texto:
            "**Soma** responde a *quanto dá no total?* Em finanças, você soma para reunir entradas (fontes de renda) ou saídas (gastos do mês). Se Ana recebe R$ 150 de mesada e vende R$ 80 de geladinho, a entrada do mês é $150 + 80 = 230$ reais.",
        },
        {
          tipo: "p",
          texto:
            "**Subtração** tem dois usos diferentes. O primeiro é **tirar** (*o que sobra?*): entrou R$ 230, gastou R$ 180, sobram $230 - 180 = 50$ reais. O segundo é **comparar** (*qual a diferença?*): um fone custa R$ 45 numa loja e R$ 38 na outra, diferença de $45 - 38 = 7$ reais.",
        },
        {
          tipo: "p",
          texto:
            "Guarde esse segundo uso da subtração: toda variação de preço, lucro ou inflação começa com uma subtração de comparação, que depois vira porcentagem.",
        },
        {
          tipo: "passos",
          titulo: "Multiplicação: o efeito do que se repete",
          passos: [
            { texto: "Multiplicar responde a *e se isso acontecer muitas vezes?*. Um café de R$ 7 em 22 dias úteis por mês custa:", tex: "7 \\times 22 = 154 \\text{ reais por mês}" },
            { texto: "Em 12 meses, esse mesmo hábito vira:", tex: "154 \\times 12 = 1.848 \\text{ reais no ano}" },
            { texto: "A multiplicação funciona nos dois sentidos: contra você no gasto diário e a seu favor quando você guarda R$ 100 todo mês." },
          ],
        },
        {
          tipo: "pare",
          pergunta: "Uma assinatura de streaming custa R$ 35 por mês. Em um ano, qual operação mostra o peso real dela no orçamento e quanto dá?",
          opcoes: [
            { texto: "Soma: $35 + 12 = 47$ reais", porQue: "Somar o preço com o número de meses mistura coisas diferentes. O valor se repete 12 vezes." },
            { texto: "Multiplicação: $35 \\times 12 = 420$ reais", certa: true, porQue: "Como o mesmo gasto acontece 12 vezes no ano, multiplicar revela o total anual de R$ 420." },
            { texto: "Divisão: $35 \\div 12 \\approx 2{,}92$ reais", porQue: "Dividir por 12 repartiria uma única mensalidade em 12 pedaços, quando você quer juntar 12 mensalidades." },
          ],
        },
      ],
    },
    {
      titulo: "Divisão: repartir, medir e criar taxa",
      blocos: [
        {
          tipo: "p",
          texto:
            "A divisão tem três usos em finanças. Os dois primeiros aparecem no dia a dia; o terceiro é a base de quase todo indicador financeiro:",
        },
        {
          tipo: "lista",
          itens: [
            "**Repartir** (*quanto fica para cada um?*): conta de R$ 120 entre 4 amigos dá $120 \\div 4 = 30$ reais cada. É o caminho inverso de multiplicar $4 \\times 30 = 120$.",
            "**Medir quantas vezes cabe** (*quantos meses ou parcelas?*): juntar R$ 1.200 guardando R$ 100 por mês leva $1.200 \\div 100 = 12$ meses.",
            "**Criar taxa** (*quanto representa do total?*): investir R$ 1.000 e receber R$ 80 de rendimento dá $80 \\div 1.000 = 0{,}08$, ou **8%**.",
          ],
        },
        {
          tipo: "p",
          texto:
            "Sem a divisão que cria taxa, um ganho em reais não diz se o investimento foi bom. Render R$ 80 sobre R$ 1.000 é 8%; sobre R$ 100.000 é só 0,08%. A taxa coloca investimentos de tamanhos diferentes na mesma régua.",
        },
        {
          tipo: "diagrama",
          diagrama: "porcentagem",
          acao: "parte_do_todo",
          titulo: "Experimente: como a divisão cria uma taxa",
          legenda:
            "Mantenha em \"Parte do todo\", arraste a Porcentagem para 8% e o Total para 500. Veja que R$ 40 em R$ 500 dá a mesma taxa (0,08) que R$ 80 em R$ 1.000: a taxa compara totais diferentes na mesma escala.",
        },
        {
          tipo: "tabela",
          cabecalho: ["Se você quer saber...", "Operação", "Exemplo"],
          linhas: [
            ["o total de várias entradas ou saídas", "Soma (+)", "$150 + 80 = 230$"],
            ["o que sobra depois de gastar", "Subtração (−)", "$230 - 180 = 50$"],
            ["a diferença entre dois valores", "Subtração (−)", "$45 - 38 = 7$"],
            ["o efeito de algo que se repete", "Multiplicação (×)", "$7 \\times 22 = 154$"],
            ["quanto cabe para cada pessoa", "Divisão (÷)", "$120 \\div 4 = 30$"],
            ["quantos meses até atingir uma meta", "Divisão (÷)", "$1.200 \\div 100 = 12$"],
            ["quanto algo representa do total (taxa)", "Divisão (÷)", "$80 \\div 1.000 = 0{,}08$"],
          ],
          legenda: "Mapa das quatro operações em finanças.",
        },
      ],
    },
    {
      titulo: "Ordem das operações e números negativos",
      blocos: [
        {
          tipo: "p",
          texto:
            "Em qualquer conta com mais de uma operação, a ordem tem regra fixa: primeiro o que está dentro dos **parênteses**, depois **multiplicação e divisão**, e por último **soma e subtração**.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: por que a ordem muda o dinheiro",
          passos: [
            { texto: "Você aplica R$ 1.000 com rendimento de 10%. A expressão é $1.000 + 1.000 \\times 0{,}10$." },
            { texto: "Na ordem certa, primeiro multiplica e depois soma:", tex: "1.000 \\times 0{,}10 = 100 \\;\\Rightarrow\\; 1.000 + 100 = 1.100" },
            { texto: "Se houver parênteses, eles mandam primeiro:", tex: "(1.000 + 500) \\times 0{,}10 = 1.500 \\times 0{,}10 = 150" },
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Somar antes de multiplicar",
          texto: [
            "Se você fizer $1.000 + 1.000 \\times 0{,}10$ da esquerda para a direita, soma $1.000 + 1.000 = 2.000$ e multiplica por $0{,}10$, chegando a R$ 200. Esse erro transforma um saldo de R$ 1.100 num prejuízo absurdo.",
            "Outro descuido frequente é olhar o lucro em reais sem dividir pelo capital, ou achar que \"sem juros\" na vitrine significa o mesmo preço do pagamento à vista.",
          ],
        },
        {
          tipo: "p",
          texto:
            "Em finanças, o **sinal negativo** tem significado concreto: dívida ou prejuízo. Saldo $+250$ significa que você tem R$ 250; saldo $-250$ significa que você **deve** R$ 250; e zero significa quitado, sem dívida e sem sobra.",
        },
        {
          tipo: "passos",
          titulo: "Pagar dívida na reta numérica",
          passos: [
            { texto: "Imagine uma reta: à esquerda do zero fica a dívida; à direita, o dinheiro seu. Pagar dívida é andar para a direita." },
            { texto: "Quem deve R$ 300 e paga R$ 180 ainda fica devendo:", tex: "-300 + 180 = -120" },
            { texto: "Chegar ao zero quita a dívida, mas ainda não é o mesmo que ter dinheiro sobrando." },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "reta",
          acao: "pagar_divida",
          titulo: "Experimente: o saldo andando na reta",
          legenda:
            "Comece em −R$ 300 e pague R$ 180: o ponto anda para a direita, mas para antes do zero. Depois troque para \"Sai (gasto)\", comece em R$ 200 e gaste R$ 350: o ponto atravessa o zero e vira dívida.",
        },
        {
          tipo: "pare",
          pergunta: "Sua conta estava em $-240$ reais e você depositou R$ 150. Qual é o novo saldo?",
          opcoes: [
            { texto: "$-90$ reais", certa: true, porQue: "Você andou 150 para a direita a partir de $-240$: pagou parte da dívida e ainda deve R$ 90." },
            { texto: "$+90$ reais", porQue: "Para ficar positivo, o depósito precisaria ser maior que os R$ 240 devidos." },
            { texto: "$-390$ reais", porQue: "Isso somaria o depósito à dívida, como se você tivesse gasto R$ 150 em vez de pagar." },
          ],
        },
      ],
    },
    {
      titulo: "Na prática: a meta da Ana e o anúncio da loja",
      blocos: [
        {
          tipo: "p",
          texto:
            "Veja as quatro operações trabalhando juntas. Ana recebe R$ 200 de mesada e vende 90 geladinhos por mês a R$ 2 cada. Ela gasta R$ 8 de lanche em 20 dias, R$ 90 de transporte e R$ 25 de streaming. Quer juntar R$ 900 para um curso.",
        },
        {
          tipo: "passos",
          titulo: "Em quantos meses Ana chega a R$ 900?",
          passos: [
            { texto: "Ganho com geladinhos (multiplicação):", tex: "2 \\times 90 = 180" },
            { texto: "Total de entradas no mês (soma):", tex: "200 + 180 = 380" },
            { texto: "Gasto mensal com lanche (multiplicação):", tex: "8 \\times 20 = 160" },
            { texto: "Total de saídas no mês (soma):", tex: "160 + 90 + 25 = 275" },
            { texto: "Quanto sobra por mês (subtração de tirar):", tex: "380 - 275 = 105" },
            { texto: "Meses até R$ 900 (divisão de quantas vezes cabe):", tex: "900 \\div 105 \\approx 8{,}57 \\;\\Rightarrow\\; 9 \\text{ meses}" },
          ],
        },
        {
          tipo: "p",
          texto:
            "Agora veja as duas alavancas que encurtam a meta, ambas usando multiplicação. Se Ana levar lanche de casa metade dos dias, o lanche cai para $8 \\times 10 = 80$, as saídas caem para R$ 195 e a sobra sobe para R$ 185: $900 \\div 185 \\approx 4{,}86$, ou **5 meses**. Se preferir manter o lanche e vender 130 geladinhos ($2 \\times 130 = 260$), a entrada vai a R$ 460 e a sobra também vira R$ 185, chegando nos mesmos **5 meses**.",
        },
        {
          tipo: "passos",
          titulo: "Voltando ao anúncio: 12x de R$ 89,90 sem juros",
          passos: [
            { texto: "Preço total parcelado (multiplicação):", tex: "12 \\times 89{,}90 = 1.078{,}80 \\text{ reais}" },
            { texto: "Comparação com o preço à vista de R$ 899 (subtração de comparar):", tex: "1.078{,}80 - 899 = 179{,}80 \\text{ reais}" },
            { texto: "\"Sem juros\" só diz que a parcela não cresce mês a mês. O parcelado ainda custa R$ 179,80 a mais que o à vista." },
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
            "Todo indicador financeiro que você vai encontrar adiante (rentabilidade, margem, endividamento) combina essas quatro operações. A divisão que cria taxa quase sempre dá número com vírgula ou fração, que é o assunto da próxima aula.",
        },
        {
          tipo: "lista",
          itens: [
            "Soma junta; subtração tira ou compara; multiplicação repete; divisão reparte, mede prazo ou cria taxa.",
            "Ordem das operações: parênteses, depois × e ÷, por último + e −.",
            "Taxa: $\\text{taxa} = (\\text{rendimento} \\div \\text{investido}) \\times 100$.",
            "Número negativo representa dívida; zero é saldo quitado.",
            "\"Sem juros\" no parcelamento não garante o mesmo preço do pagamento à vista.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "mat-1-01-x1",
      enunciado: [
        "Um investimento de R$ 600 rendeu 5% em um período, e o valor final foi escrito como $600 + 600 \\times 0{,}05$.",
        "Qual é o resultado correto dessa expressão?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 60", porQue: "Você somou $600 + 600 = 1.200$ antes de multiplicar por $0{,}05$. Multiplicação vem antes da soma." },
        { letra: "B", texto: "R$ 630", porQue: "Isso. Primeiro $600 \\times 0{,}05 = 30$, depois $600 + 30 = 630$." },
        { letra: "C", texto: "R$ 605", porQue: "Você somou 5 reais em vez de 5% de 600. Cinco por cento de 600 são R$ 30." },
        { letra: "D", texto: "R$ 30", porQue: "R$ 30 é só o rendimento ($600 \\times 0{,}05$). Falta somar os R$ 600 iniciais." },
        { letra: "E", texto: "R$ 900", porQue: "Isso seria um rendimento de 50% ($0{,}50$), e não de 5% ($0{,}05$)." },
      ],
      correta: "B",
      resolucao: [
        "Respeitando a ordem das operações, fazemos primeiro a multiplicação: $600 \\times 0{,}05 = 30$.",
        "Depois somamos o valor inicial: $600 + 30 = 630$ reais. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-01-x2",
      enunciado: [
        "Lucas estava com saldo de $-450$ reais no cartão. Ele pagou R$ 200 numa semana e mais R$ 150 na semana seguinte, sem fazer novas compras.",
        "Qual passou a ser o saldo dele?",
      ],
      alternativas: [
        { letra: "A", texto: "$-800$ reais", porQue: "Pagar dívida reduz o saldo negativo, não aumenta. Você somou os pagamentos como novas dívidas." },
        { letra: "B", texto: "$+100$ reais", porQue: "Os pagamentos somam R$ 350, que ainda é menos que os R$ 450 devidos." },
        { letra: "C", texto: "$-100$ reais", porQue: "Isso. $-450 + 200 = -250$, e $-250 + 150 = -100$. Ainda faltam R$ 100 para zerar." },
        { letra: "D", texto: "$-250$ reais", porQue: "Esse era o saldo depois só do primeiro pagamento. Falta somar os R$ 150 da semana seguinte." },
        { letra: "E", texto: "R$ 0", porQue: "Para zerar a dívida de R$ 450, seria preciso pagar R$ 450 no total, não R$ 350." },
      ],
      correta: "C",
      resolucao: [
        "Total pago: $200 + 150 = 350$ reais.",
        "Novo saldo: $-450 + 350 = -100$ reais (ainda deve R$ 100). Alternativa **C**.",
      ],
    },
    {
      id: "mat-1-01-x3",
      enunciado: [
        "Carlos recebe R$ 250 por mês. Ele gasta R$ 12 de transporte em 18 dias do mês e paga R$ 40 de celular.",
        "Como Carlos fecha o mês?",
      ],
      alternativas: [
        { letra: "A", texto: "Com sobra de R$ 6", porQue: "As saídas (R$ 256) passaram das entradas (R$ 250). A diferença é negativa, não sobra." },
        { letra: "B", texto: "Devendo R$ 6 (saldo de $-6$ reais)", porQue: "Isso. Transporte: $12 \\times 18 = 216$; total de saídas: $216 + 40 = 256$; saldo: $250 - 256 = -6$." },
        { letra: "C", texto: "Com sobra de R$ 198", porQue: "Você subtraiu apenas um dia de transporte ($12 + 40 = 52$) em vez de multiplicar por 18 dias." },
        { letra: "D", texto: "Com sobra de R$ 34", porQue: "Você esqueceu de incluir os R$ 40 do celular na conta das saídas ($250 - 216 = 34$)." },
        { letra: "E", texto: "Devendo R$ 46", porQue: "Confira o transporte: $12 \\times 18 = 216$, não $256$. Com os R$ 40 do celular, a saída total é R$ 256." },
      ],
      correta: "B",
      resolucao: [
        "Transporte no mês: $12 \\times 18 = 216$ reais.",
        "Total de saídas: $216 + 40 = 256$ reais.",
        "Saldo final: $250 - 256 = -6$ reais. Carlos fecha o mês devendo R$ 6. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-01-x4",
      enunciado: [
        "A aplicação A rendeu R$ 150 sobre um valor investido de R$ 2.500. A aplicação B rendeu R$ 200 sobre um valor investido de R$ 4.000.",
        "Qual aplicação teve maior taxa de retorno e qual foi essa taxa?",
      ],
      alternativas: [
        { letra: "A", texto: "Aplicação B, porque rendeu R$ 50 a mais", porQue: "Rendimento em reais sem dividir pelo valor investido engana: B usou um capital bem maior." },
        { letra: "B", texto: "Aplicação A, com taxa de 6%", porQue: "Isso. A rendeu $150 \\div 2.500 = 0{,}06 = 6\\%$, enquanto B rendeu $200 \\div 4.000 = 0{,}05 = 5\\%$." },
        { letra: "C", texto: "Aplicação B, com taxa de 5%", porQue: "5% é a taxa certa de B, mas A teve taxa maior (6%)." },
        { letra: "D", texto: "Empate, porque as duas renderam valores parecidos", porQue: "Dividindo rendimento pelo capital, A dá 6% e B dá 5%: não há empate." },
        { letra: "E", texto: "Aplicação A, com taxa de 16,7%", porQue: "Você dividiu o capital pelo rendimento ($2.500 \\div 150 \\approx 16{,}7$). Para criar taxa, divide-se o rendimento pelo capital." },
      ],
      correta: "B",
      resolucao: [
        "Taxa de A: $150 \\div 2.500 = 0{,}06$, ou **6%**.",
        "Taxa de B: $200 \\div 4.000 = 0{,}05$, ou **5%**.",
        "Apesar de render menos em reais, A teve a maior taxa de retorno. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-01-x5",
      enunciado: [
        "Marina quer comprar uma bicicleta que custa R$ 1.120 à vista, mas a loja também oferece em 12x de R$ 105 sem juros. Para pagar à vista, ela consegue guardar R$ 150 por mês depois de todos os gastos.",
        "Qual é a diferença entre o preço parcelado e o à vista, e quantos meses inteiros Marina leva para juntar o valor à vista?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 0 de diferença e 7 meses", porQue: "O anúncio diz \"sem juros\", mas $12 \\times 105 = 1.260$, que é maior que R$ 1.120. Além disso, 7 meses juntam só R$ 1.050." },
        { letra: "B", texto: "R$ 140 de diferença e 7 meses", porQue: "A diferença de R$ 140 está certa, mas em 7 meses ela junta $7 \\times 150 = 1.050$, ainda faltando R$ 70." },
        { letra: "C", texto: "R$ 140 de diferença e 8 meses", porQue: "Isso. Parcelado: $12 \\times 105 = 1.260$, diferença $1.260 - 1.120 = 140$. Prazo: $1.120 \\div 150 \\approx 7{,}47$, logo 8 meses inteiros." },
        { letra: "D", texto: "R$ 240 de diferença e 8 meses", porQue: "O prazo de 8 meses está certo, mas $12 \\times 105 = 1.260$, e $1.260 - 1.120 = 140$, não 240." },
        { letra: "E", texto: "R$ 140 de diferença e 9 meses", porQue: "Com 8 meses ela já junta $8 \\times 150 = 1.200$, que passa dos R$ 1.120; não precisa do 9º mês." },
      ],
      correta: "C",
      resolucao: [
        "Total parcelado: $12 \\times 105 = 1.260$ reais.",
        "Diferença para o preço à vista: $1.260 - 1.120 = 140$ reais.",
        "Meses para juntar R$ 1.120 guardando R$ 150 por mês: $1.120 \\div 150 \\approx 7{,}47$. Arredondando para cima, são **8 meses**. Alternativa **C**.",
      ],
    },
  ],
};
