/*
 * "Depois do vídeo": três perguntas rápidas e uma pergunta para responder com as próprias palavras,
 * escritas pela equipe a partir do texto de cada aula. Valem para qualquer ano (sem IA). Do ensino
 * médio em diante, a resposta aberta e os erros viram conversa com o IAguará.
 * fin-1-02 e fin-1-03 só têm o vídeo: as perguntas saíram da transcrição (public/legendas/<id>.json).
 */

export interface OpcaoVideo {
  texto: string;
  certa?: boolean;
  porQue: string;
}

export interface PerguntaVideo {
  pergunta: string;
  opcoes: OpcaoVideo[];
}

export interface DepoisDoVideo {
  rapidas: PerguntaVideo[];
  aberta: { pergunta: string; respostaPossivel: string };
}

export const DEPOIS_DO_VIDEO: Record<string, DepoisDoVideo> = {
  "fin-1-01": {
    rapidas: [
      {
        pergunta: "O que o mercado financeiro conecta?",
        opcoes: [
          { texto: "Quem tem dinheiro sobrando com quem precisa de dinheiro", certa: true, porQue: "Isso. De um lado, investidores querendo retorno; do outro, empresas, pessoas e governo precisando de recursos." },
          { texto: "Só as empresas com o governo", porQue: "Pessoas também entram dos dois lados: quem guarda dinheiro e quem pega empréstimo." },
          { texto: "Só quem compra ações", porQue: "Ações são uma parte. Tem também câmbio, crédito e o mercado de curto prazo." },
        ],
      },
      {
        pergunta: "Liquidez é...",
        opcoes: [
          { texto: "Quanto o investimento rende", porQue: "Isso é o retorno." },
          { texto: "A facilidade e a rapidez de transformar o investimento em dinheiro", certa: true, porQue: "Isso. Um investimento que você saca no mesmo dia tem muita liquidez." },
          { texto: "A chance de perder dinheiro", porQue: "Isso é o risco." },
        ],
      },
      {
        pergunta: "Uma empresa vende ações a investidores para abrir fábricas. Em que parte do mercado isso acontece?",
        opcoes: [
          { texto: "Mercado de câmbio", porQue: "No câmbio se trocam moedas de países diferentes." },
          { texto: "Mercado monetário", porQue: "O monetário negocia crédito de curto prazo, em geral até um ano." },
          { texto: "Mercado de capitais", certa: true, porQue: "Isso. É onde empresas que buscam dinheiro encontram investidores." },
        ],
      },
    ],
    aberta: {
      pergunta: "Com as suas palavras: por que quem quer mais retorno precisa aceitar mais risco?",
      respostaPossivel:
        "Ninguém paga mais à toa. Quem oferece um retorno alto costuma ter mais chance de não pagar ou de o negócio dar errado. Para aceitar essa chance, o investidor exige ganhar mais.",
    },
  },
  "fin-1-02": {
    rapidas: [
      {
        pergunta: "No Sistema Financeiro Nacional, quem cria as regras gerais da moeda e do crédito?",
        opcoes: [
          { texto: "O Conselho Monetário Nacional (CMN)", certa: true, porQue: "Isso. O CMN é órgão normativo: define as diretrizes, e o Banco Central executa." },
          { texto: "O Banco Central", porQue: "O Banco Central executa a política monetária e fiscaliza os bancos. As diretrizes vêm do CMN." },
          { texto: "A CVM", porQue: "A CVM cuida do mercado de valores mobiliários, como as ações. Moeda e crédito são do CMN." },
        ],
      },
      {
        pergunta: "Uma empresa vai vender ações na bolsa. Quem fiscaliza se ela segue as regras?",
        opcoes: [
          { texto: "O Banco Central", porQue: "O Banco Central supervisiona bancos e outras instituições financeiras. Ações ficam com a CVM." },
          { texto: "A Comissão de Valores Mobiliários (CVM)", certa: true, porQue: "Isso. A CVM regula e fiscaliza o mercado de valores mobiliários, que inclui as ações." },
          { texto: "A Susep", porQue: "A Susep cuida de seguros, capitalização e previdência aberta." },
        ],
      },
      {
        pergunta: "Seu tio entrou num fundo de previdência que só os funcionários da empresa dele podem ter. Quem supervisiona esse fundo?",
        opcoes: [
          { texto: "A Susep", porQue: "A Susep supervisiona a previdência aberta, que qualquer pessoa pode contratar." },
          { texto: "O Banco Central", porQue: "Previdência não fica com o Banco Central. A fechada é com a Previc." },
          { texto: "A Previc", certa: true, porQue: "Isso. Previdência só para um grupo específico é previdência complementar fechada, e quem supervisiona é a Previc." },
        ],
      },
    ],
    aberta: {
      pergunta: "Qual a diferença entre quem faz as regras, quem fiscaliza e quem opera no sistema financeiro? Dê um exemplo de cada.",
      respostaPossivel:
        "Quem faz as regras gerais é o órgão normativo: o CMN define as diretrizes da moeda e do crédito. Quem fiscaliza é a entidade supervisora: o Banco Central acompanha os bancos, e a CVM acompanha a bolsa. Quem opera atende as pessoas na prática: o banco onde você abre conta ou a corretora por onde você investe.",
    },
  },
  "fin-1-03": {
    rapidas: [
      {
        pergunta: "Quem compra um título do Tesouro Direto está...",
        opcoes: [
          { texto: "Emprestando dinheiro ao governo federal", certa: true, porQue: "Isso. O título público é uma dívida do governo, que devolve com juros no vencimento." },
          { texto: "Emprestando dinheiro a um banco", porQue: "Esse é o CDB. No Tesouro Direto quem pega o dinheiro é o governo." },
          { texto: "Comprando um pedaço de uma empresa", porQue: "Isso é comprar ações. O Tesouro Direto é empréstimo." },
        ],
      },
      {
        pergunta: "A inflação do período foi 6% e o Tesouro IPCA+ paga 4% acima dela. Qual a rentabilidade nominal?",
        opcoes: [
          { texto: "10%", porQue: "Quase. As taxas se multiplicam, não se somam: 1,06 × 1,04 = 1,1024." },
          { texto: "10,24%", certa: true, porQue: "Isso: 1,06 × 1,04 = 1,1024, ou seja, 10,24% no período." },
          { texto: "24%", porQue: "Não se multiplica 6 por 4. Multiplica-se 1,06 por 1,04." },
        ],
      },
      {
        pergunta: "Você tem um Tesouro Prefixado e os juros do mercado sobem. Se vender antes do vencimento, o preço do seu título tende a...",
        opcoes: [
          { texto: "Cair", certa: true, porQue: "Isso. Os títulos novos passam a pagar mais. Para alguém aceitar o seu, que paga menos, ele precisa ficar mais barato. Isso é a marcação a mercado." },
          { texto: "Subir", porQue: "Sobe quando os juros do mercado caem: aí o seu título paga mais que os novos." },
          { texto: "Ficar igual", porQue: "A taxa combinada só fica garantida se você esperar o vencimento. Antes disso o preço muda com o mercado." },
        ],
      },
    ],
    aberta: {
      pergunta: "Por que o Tesouro Selic é o título que menos oscila de preço? Explique como se fosse para um amigo.",
      respostaPossivel:
        "Porque ele rende a própria Selic acumulada. Se os juros sobem, o rendimento dele sobe junto, então ninguém precisa pagar menos por ele para compensar. O prefixado fica preso à taxa combinada na compra e perde valor quando os juros sobem. Por isso o Tesouro Selic serve para a reserva de emergência, quando pode ser preciso tirar o dinheiro antes.",
    },
  },
  "fin-1-04": {
    rapidas: [
      {
        pergunta: "Quando você compra um CDB, você está...",
        opcoes: [
          { texto: "Emprestando dinheiro ao banco", certa: true, porQue: "Isso. O banco devolve com juros na data combinada." },
          { texto: "Virando sócio do banco", porQue: "Sócio é quem compra ações. No CDB você empresta." },
          { texto: "Emprestando dinheiro ao governo", porQue: "Esse é o Tesouro Direto. No CDB quem pega o dinheiro é o banco." },
        ],
      },
      {
        pergunta: "Com o CDI a 10% ao ano, quanto rende um CDB a 110% do CDI?",
        opcoes: [
          { texto: "Cerca de 20% ao ano", porQue: "110% do CDI não é o CDI mais 10 pontos. É 1,1 vez o CDI." },
          { texto: "Cerca de 11% ao ano", certa: true, porQue: "Isso: 1,1 × 10% = 11%, antes do imposto." },
          { texto: "Cerca de 10,1% ao ano", porQue: "Seria somar 0,1 ponto. O certo é multiplicar o CDI por 1,1." },
        ],
      },
      {
        pergunta: "Por 1 ano, uma LCI a 90% do CDI pode render mais que um CDB a 100% do CDI. Por quê?",
        opcoes: [
          { texto: "Porque a LCI não paga Imposto de Renda e o CDB paga 17,5% sobre o ganho", certa: true, porQue: "Isso. Com o CDI a 10%: o CDB deixa 10% × 0,825 = 8,25% líquidos, e a LCI fica com 9%." },
          { texto: "Porque só a LCI tem garantia do FGC", porQue: "CDB, LCI e LCA têm FGC, dentro do limite." },
          { texto: "Porque o CDB cobra taxa de administração", porQue: "Quem cobra taxa de administração são os fundos. A diferença aqui é o imposto." },
        ],
      },
    ],
    aberta: {
      pergunta: "Explique para um amigo o que é o spread do banco.",
      respostaPossivel:
        "O banco pega o seu dinheiro pagando uma taxa e empresta para outras pessoas cobrando juros maiores. A diferença entre o que ele cobra e o que paga a você é o spread, o lucro dele.",
    },
  },
  "fin-1-05": {
    rapidas: [
      {
        pergunta: "Quem compra uma ação...",
        opcoes: [
          { texto: "Vira sócio da empresa", certa: true, porQue: "Isso. Ganha quando a empresa vai bem e perde quando ela vai mal." },
          { texto: "Empresta para a empresa com juros combinados", porQue: "Isso é renda fixa. Na ação não há rendimento combinado." },
          { texto: "Tem garantia do FGC", porQue: "Ação não tem garantia nenhuma." },
        ],
      },
      {
        pergunta: "Depois do IPO, você compra uma ação de outro investidor na bolsa. Para quem vai o seu dinheiro?",
        opcoes: [
          { texto: "Para a empresa", porQue: "A empresa só recebe no IPO e em novas ofertas. Depois, as ações passam de um investidor para outro." },
          { texto: "Para o investidor que vendeu", certa: true, porQue: "Isso. A bolsa só encontra comprador e vendedor." },
          { texto: "Para a CVM", porQue: "A CVM cria as regras e fiscaliza. Ela não recebe o dinheiro da compra." },
        ],
      },
      {
        pergunta: "Qual é a diferença entre PETR3 e PETR4?",
        opcoes: [
          { texto: "PETR4 vale quatro vezes mais", porQue: "O número mostra o tipo da ação, não o preço." },
          { texto: "PETR3 dá direito a voto; PETR4 recebe o dividendo antes, mas não vota", certa: true, porQue: "Isso. Final 3 é ordinária (ON), final 4 é preferencial (PN)." },
          { texto: "PETR3 é de outra empresa", porQue: "As 4 letras mostram a empresa: as duas são da Petrobras." },
        ],
      },
    ],
    aberta: {
      pergunta: "Por que a ação não tem rendimento combinado, como o CDB?",
      respostaPossivel:
        "Porque quem tem a ação é sócio, não credor. Ganha se a empresa lucra e se valoriza e perde se ela vai mal. Ninguém promete pagar um valor nem há data para acabar.",
    },
  },
  "fin-1-06": {
    rapidas: [
      {
        pergunta: "A cota de um fundo é...",
        opcoes: [
          { texto: "A parte do fundo que é sua, do tamanho do que você colocou", certa: true, porQue: "Isso. O valor da cota é o dinheiro total do fundo dividido pelo número de cotas." },
          { texto: "A taxa que o gestor cobra", porQue: "Essa é a taxa de administração." },
          { texto: "O prazo para o dinheiro voltar", porQue: "Esse prazo é o D+0, D+30 e assim por diante." },
        ],
      },
      {
        pergunta: "Um fundo D+30 serve para a reserva de emergência?",
        opcoes: [
          { texto: "Sim, porque tem FGC", porQue: "Fundo não tem FGC. E o problema aqui é o prazo." },
          { texto: "Não: o dinheiro só volta 30 dias depois do pedido", certa: true, porQue: "Isso. Emergência não espera um mês." },
          { texto: "Sim, se for de renda fixa", porQue: "Mesmo de renda fixa, o dinheiro demora 30 dias para voltar." },
        ],
      },
      {
        pergunta: "Um ETF é...",
        opcoes: [
          { texto: "A ação de uma única empresa", porQue: "O ETF é um fundo: junta várias aplicações." },
          { texto: "Um fundo em que o gestor tenta ganhar do índice", porQue: "Isso é gestão ativa. O ETF só copia o índice." },
          { texto: "Um fundo que copia um índice e é comprado na bolsa", certa: true, porQue: "Isso. Gestão passiva, por isso a taxa é bem mais baixa." },
        ],
      },
    ],
    aberta: {
      pergunta: "Por que uma taxa de 2% ao ano faz tanta diferença em 10 anos?",
      respostaPossivel:
        "A taxa é cobrada todo ano sobre todo o dinheiro, inclusive o que já rendeu, e come um pedaço dos juros sobre juros. No exemplo da aula, R$ 10.000 chegam a cerca de R$ 25.700 com taxa de 0,1% e a cerca de R$ 21.590 com taxa de 2%.",
    },
  },
  "mat-1-05": {
    rapidas: [
      {
        pergunta: "Quanto vale 3⁴?",
        opcoes: [
          { texto: "12", porQue: "Isso é 3 × 4. O expoente conta quantas vezes o 3 aparece: 3 × 3 × 3 × 3." },
          { texto: "81", certa: true, porQue: "Isso: 3 × 3 × 3 × 3 = 81." },
          { texto: "64", porQue: "64 é 4³. Aqui a base é 3 e o expoente é 4." },
        ],
      },
      {
        pergunta: "Um piso quadrado tem 49 ladrilhos. Quantos há em cada lado?",
        opcoes: [
          { texto: "24,5", porQue: "Isso é 49 ÷ 2. O lado é o número que, vezes ele mesmo, dá 49." },
          { texto: "2.401", porQue: "Isso é 49². Aqui o caminho é o inverso: a raiz." },
          { texto: "7", certa: true, porQue: "Isso: √49 = 7, porque 7 × 7 = 49." },
        ],
      },
      {
        pergunta: "Quanto vale 7⁰?",
        opcoes: [
          { texto: "1", certa: true, porQue: "Isso. Qualquer base diferente de zero elevada a 0 dá 1." },
          { texto: "0", porQue: "É um erro comum. O expoente 0 dá 1, não 0." },
          { texto: "7", porQue: "7 é 7¹. Com expoente 0, o resultado é 1." },
        ],
      },
    ],
    aberta: {
      pergunta: "R$ 1.000 rendem 10% ao ano. Por que depois de 2 anos o total é 1.000 × 1,1² e não 1.000 + 2 × 100?",
      respostaPossivel:
        "No segundo ano os 10% são calculados sobre R$ 1.100, não sobre R$ 1.000: rendem R$ 110. Multiplicar por 1,1 duas vezes é 1,1², e o total fica R$ 1.210, não R$ 1.200.",
    },
  },
  "mat-1-06": {
    rapidas: [
      {
        pergunta: "Qual destas está na forma padrão da notação científica?",
        opcoes: [
          { texto: "54 × 10²", porQue: "Vale 5.400, mas 54 é maior que 10. Na forma padrão fica 5,4 × 10³." },
          { texto: "5,4 × 10³", certa: true, porQue: "Isso. O 5,4 está entre 1 e 10." },
          { texto: "0,54 × 10⁴", porQue: "Vale 5.400, mas 0,54 é menor que 1." },
        ],
      },
      {
        pergunta: "Quanto vale 6,2 × 10⁻⁴?",
        opcoes: [
          { texto: "62.000", porQue: "Esse é 6,2 × 10⁴. O expoente negativo anda a vírgula para a esquerda." },
          { texto: "−62.000", porQue: "O sinal do expoente não deixa o número negativo: só muda a escala." },
          { texto: "0,00062", certa: true, porQue: "Isso: a vírgula anda 4 casas para a esquerda." },
        ],
      },
      {
        pergunta: "Como fica R$ 11.000.000.000.000 em notação científica?",
        opcoes: [
          { texto: "1,1 × 10¹³", certa: true, porQue: "Isso. Da vírgula depois do primeiro 1 até o fim são 13 casas." },
          { texto: "1,1 × 10¹²", porQue: "Conte de novo: são 13 casas depois do primeiro algarismo." },
          { texto: "11 × 10¹²", porQue: "Vale o mesmo, mas 11 não está entre 1 e 10: não é a forma padrão." },
        ],
      },
    ],
    aberta: {
      pergunta: "Em −4,2 × 10³, o que diz o sinal da frente e o que diz o expoente?",
      respostaPossivel:
        "O sinal da frente diz que o número é negativo: −4.200. O expoente positivo diz só que ele é grande: a vírgula anda 3 casas para a direita.",
    },
  },
  "mat-1-02": {
    rapidas: [
      {
        pergunta: "Comer 2/8 de uma pizza é o mesmo que comer...",
        opcoes: [
          { texto: "1/8 da pizza", porQue: "1/8 é um pedaço só. Aqui são dois." },
          { texto: "1/4 da pizza", certa: true, porQue: "Isso. Dividindo em cima e embaixo por 2, 2/8 vira 1/4: são frações equivalentes." },
          { texto: "4/8 da pizza", porQue: "4/8 é a metade. Simplifique 2/8 dividindo em cima e embaixo por 2." },
        ],
      },
      {
        pergunta: "Quanto é 3/5 de R$ 200?",
        opcoes: [
          { texto: "R$ 120", certa: true, porQue: "Isso: 200 ÷ 5 = 40, e 3 × 40 = 120. Com decimal dá igual: 0,6 × 200." },
          { texto: "R$ 40", porQue: "R$ 40 é 1/5. Faltou pegar três dessas partes." },
          { texto: "R$ 60", porQue: "Confira: 1/5 de 200 é 40, então 3/5 são três vezes isso." },
        ],
      },
      {
        pergunta: "Como se escreve 8% em número decimal?",
        opcoes: [
          { texto: "0,8", porQue: "0,8 é 80%. Dividir por 100 anda a vírgula duas casas." },
          { texto: "8,0", porQue: "8,0 é o número 8 inteiro. O por cento quer dizer dividido por 100." },
          { texto: "0,08", certa: true, porQue: "Isso: 8 ÷ 100 = 0,08." },
        ],
      },
    ],
    aberta: {
      pergunta: "Lucas tinha R$ 240 e gastou 3/8. Explique como descobrir quanto sobrou.",
      respostaPossivel:
        "Um oitavo de 240 é 240 ÷ 8 = 30. Ele gastou três partes dessas, R$ 90, e sobraram cinco: 5 × 30 = R$ 150, que é 5/8 do dinheiro.",
    },
  },
  "mat-1-04": {
    rapidas: [
      {
        pergunta: "Quatro amigos dividem a gasolina e cada um paga R$ 90. Se forem seis, com o mesmo gasto total, quanto paga cada um?",
        opcoes: [
          { texto: "R$ 135", porQue: "Essa conta trata a relação como direta. Com mais gente dividindo, cada um paga menos." },
          { texto: "R$ 60", certa: true, porQue: "Isso. O total é 4 × 90 = 360, e 360 ÷ 6 = 60: relação inversa." },
          { texto: "R$ 90", porQue: "O total não mudou. São 360 reais divididos por mais pessoas." },
        ],
      },
      {
        pergunta: "R$ 100 rendem R$ 8 em um período. No mesmo período e à mesma taxa, quanto rendem R$ 450?",
        opcoes: [
          { texto: "R$ 36", certa: true, porQue: "Isso: 100 · x = 8 · 450, então x = 36." },
          { texto: "R$ 358", porQue: "Aqui se somou a diferença entre os valores. Na proporção a gente multiplica: 450 é 4,5 vezes 100." },
          { texto: "R$ 1,78", porQue: "Essa conta trata a relação como inversa. Mais dinheiro aplicado rende mais." },
        ],
      },
      {
        pergunta: "Em qual situação a regra de três NÃO funciona?",
        opcoes: [
          { texto: "Preço de 3 e de 5 cadernos iguais, sem desconto", porQue: "Funciona: o preço de cada caderno não muda." },
          { texto: "Altura de uma pessoa aos 10 e aos 20 anos", certa: true, porQue: "Isso. Com o dobro da idade ninguém tem o dobro da altura: não é proporcional." },
          { texto: "Dólares e reais, com o mesmo câmbio", porQue: "Funciona: cada dólar vale a mesma quantidade de reais." },
        ],
      },
    ],
    aberta: {
      pergunta: "Antes de fazer a conta, como você descobre se duas grandezas são diretas ou inversas?",
      respostaPossivel:
        "Penso no que acontece quando uma delas dobra. Se a outra também dobra, é direta, como quantidade e preço. Se a outra cai pela metade, é inversa, como velocidade e tempo de viagem. Se não acontece nenhuma das duas, a regra de três não serve.",
    },
  },
  "mat-1-07": {
    rapidas: [
      {
        pergunta: "Quanto vale x em 2x + 3 = 11?",
        opcoes: [
          { texto: "7", porQue: "Aqui o 3 passou somando. Ele está somando, então sai subtraindo: 11 − 3." },
          { texto: "2,5", porQue: "Aqui o 11 foi dividido por 2 antes de tirar o 3. Primeiro sai a soma, depois a multiplicação." },
          { texto: "4", certa: true, porQue: "Isso: 2x = 8, então x = 4. Conferindo: 2 × 4 + 3 = 11." },
        ],
      },
      {
        pergunta: "Quanto vale x em 3(x − 2) = 18?",
        opcoes: [
          { texto: "8", certa: true, porQue: "Isso: x − 2 = 6, então x = 8. Conferindo: 3 × 6 = 18." },
          { texto: "4", porQue: "Depois de x − 2 = 6, o 2 passa somando, porque estava subtraindo." },
          { texto: "20/3", porQue: "O 3 multiplica tudo o que está nos parênteses: 3x − 6, e não 3x − 2." },
        ],
      },
      {
        pergunta: "Você tem R$ 800 e guarda R$ 150 por mês. Qual equação mostra em quantos meses chega a R$ 2.000?",
        opcoes: [
          { texto: "800x + 150 = 2.000", porQue: "O que se repete todo mês são os R$ 150. Os R$ 800 entram uma vez só." },
          { texto: "150x + 800 = 2.000", certa: true, porQue: "Isso. Dá 150x = 1.200, então x = 8 meses." },
          { texto: "150x = 2.000 + 800", porQue: "Os R$ 800 você já tem: eles diminuem o que falta guardar." },
        ],
      },
    ],
    aberta: {
      pergunta:
        "Pedro tem R$ 600 e guarda R$ 150 por mês. João tem R$ 200 e guarda R$ 250 por mês. Monte a equação e diga quando os dois terão o mesmo valor.",
      respostaPossivel:
        "Depois de x meses, Pedro tem 600 + 150x e João tem 200 + 250x. Igualando: 600 − 200 = 250x − 150x, ou 400 = 100x, então x = 4. Depois de 4 meses, os dois têm R$ 1.200.",
    },
  },
  "mat-2-04": {
    rapidas: [
      {
        pergunta: "R$ 10.000 em um CDB de 12% ao ano viram R$ 11.200 em 1 ano. Com imposto de renda de 17,5%, quanto se paga de imposto?",
        opcoes: [
          { texto: "R$ 1.960", porQue: "Isso é 17,5% de R$ 11.200. O imposto é só sobre o rendimento, não sobre o que você investiu." },
          { texto: "R$ 1.750", porQue: "Isso é 17,5% de R$ 10.000, que é o seu dinheiro. O imposto é só sobre o rendimento." },
          { texto: "R$ 210", certa: true, porQue: "Isso: o rendimento foi R$ 1.200, e 17,5% de 1.200 = 210." },
        ],
      },
      {
        pergunta: "No mesmo prazo, uma LCI isenta paga 90% do CDI, e um CDB paga 103% do CDI com imposto de 17,5%. Qual rende mais no seu bolso?",
        opcoes: [
          { texto: "A LCI", certa: true, porQue: "Isso. O CDB líquido fica em 103% × 0,825 = 84,975% do CDI, menos que os 90% da LCI." },
          { texto: "O CDB", porQue: "Antes do imposto, sim. Depois dele, o CDB fica em 84,975% do CDI." },
          { texto: "Os dois rendem igual", porQue: "Para empatar com 90% isentos, o CDB teria que pagar cerca de 109% do CDI." },
        ],
      },
      {
        pergunta: "Um investimento rendeu R$ 40 e foi resgatado no 15º dia: IOF de 50% e, depois, imposto de renda de 22,5%. Quanto sobra do rendimento?",
        opcoes: [
          { texto: "R$ 11,00", porQue: "Aqui as duas taxas foram somadas. O imposto de renda é sobre o que sobra depois do IOF." },
          { texto: "R$ 15,50", certa: true, porQue: "Isso: 40 − 20 de IOF = 20, e 22,5% de 20 = 4,50. Sobram 15,50." },
          { texto: "R$ 31,00", porQue: "Faltou o IOF, que é cobrado em resgates antes de 30 dias." },
        ],
      },
    ],
    aberta: {
      pergunta: "Com as suas palavras: por que a maior taxa do anúncio pode não ser o melhor investimento?",
      respostaPossivel:
        "O anúncio mostra a taxa bruta. Do rendimento ainda podem sair imposto de renda, IOF e taxas do produto. Só dá para comparar o que sobra no fim, no mesmo prazo, olhando também o risco e quando o dinheiro fica livre.",
    },
  },
};
