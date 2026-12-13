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
};
