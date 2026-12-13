import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "eco-2-01",
  titulo: "Oferta e demanda",
  chamada:
    "Por que o preço do tomate dobra depois de uma chuva forte e o da passagem de avião dispara no feriado? Quase toda questão de microeconomia começa com duas curvas e uma pergunta: qual delas mexeu, e para que lado?",
  minutosLeitura: 14,
  resumoParaIA:
    "Lei da demanda: preço maior, quantidade demandada menor (movimento ao longo da curva). A curva de demanda desloca com renda (bem normal ou inferior), preço de substitutos e complementares, gostos, expectativas e número de compradores. Lei da oferta: preço maior, quantidade ofertada maior. A oferta desloca com custo de insumos, tecnologia, número de vendedores, clima e expectativas. Equilíbrio onde quantidade demandada = quantidade ofertada; acima dele sobra produto, abaixo falta. Demanda sobe: preço e quantidade sobem. Oferta cai: preço sobe e quantidade cai. Quando as duas mexem, uma das variáveis fica indeterminada. Exemplo da aula: Qd = 120 - 4P e Qs = 20 + 6P dão P = 10 e Q = 80.",
  diagramas: ["mercado"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Preço é o ponto de encontro de dois grupos",
          texto: [
            "De um lado, quem quer comprar: quanto mais caro, menos querem levar. Do outro, quem quer vender: quanto mais caro, mais querem produzir. O preço de mercado é aquele em que as duas quantidades coincidem.",
            "Para prever o que acontece com um preço, pergunte em ordem: **1)** o fato mexe com quem compra ou com quem vende? **2)** a curva vai para a direita (aumenta) ou para a esquerda (diminui)? **3)** onde fica o novo encontro?",
          ],
        },
      ],
    },
    {
      titulo: "A demanda",
      blocos: [
        {
          tipo: "p",
          texto:
            "A **demanda** é a relação entre o preço de um bem e a quantidade que as pessoas querem e podem comprar, com todo o resto parado (os economistas dizem *ceteris paribus*). A **lei da demanda** diz que, se o preço sobe, a quantidade demandada cai. Quem pagava R$ 8 no quilo do tomate compra menos quando ele vai a R$ 15, troca por outra coisa ou desiste da salada.",
        },
        {
          tipo: "p",
          texto:
            "Aqui mora a distinção que mais derruba gente em prova. Se mudou **o preço do próprio bem**, andamos **sobre** a curva: muda a *quantidade demandada*. Se mudou **qualquer outra coisa**, a curva inteira se desloca: muda a *demanda*.",
        },
        {
          tipo: "tabela",
          legenda: "O que desloca a curva de demanda",
          cabecalho: ["Fator", "Exemplo", "A demanda vai para"],
          linhas: [
            ["Renda (bem normal)", "Salário sobe e as famílias compram mais carne", "direita"],
            ["Renda (bem inferior)", "Salário sobe e as famílias compram menos ovo e mais carne", "esquerda (no ovo)"],
            ["Preço de um substituto", "Café fica caro, e cresce a procura por chá", "direita (no chá)"],
            ["Preço de um complementar", "Impressora fica cara, e cai a procura por cartucho", "esquerda (no cartucho)"],
            ["Gostos e informação", "Estudo mostra que um alimento faz bem", "direita"],
            ["Expectativas", "Todos acham que a TV vai subir na semana que vem", "direita (hoje)"],
            ["Número de compradores", "Cidade turística na alta temporada", "direita"],
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Bem inferior não é bem ruim",
          texto: [
            "*Inferior* é só o nome técnico do bem cuja demanda cai quando a renda sobe. Ovo, pão de forma mais barato e ônibus costumam ser inferiores para muitas famílias: com mais renda, elas trocam por outras opções. O mesmo produto pode ser normal para uma família e inferior para outra.",
          ],
        },
        {
          tipo: "pare",
          pergunta: "O preço do sorvete sobe. A curva de demanda por sorvete se desloca?",
          opcoes: [
              { texto: "Sim, para a esquerda", porQue: "Mudou o preço do próprio bem: isso é andar sobre a curva, não deslocá-la." },
              { texto: "Não: anda-se sobre a curva e cai a quantidade demandada", certa: true, porQue: "O preço do próprio bem só move o ponto ao longo da curva. A curva desloca quando muda outra coisa, como a renda ou o preço do picolé." },
          ],
        },
      ],
    },
    {
      titulo: "A oferta",
      blocos: [
        {
          tipo: "p",
          texto:
            "A **oferta** relaciona o preço à quantidade que as empresas querem vender. A **lei da oferta** diz que preço maior leva a quantidade ofertada maior: vale a pena plantar mais, abrir mais um turno, trazer produto de mais longe.",
        },
        {
          tipo: "lista",
          itens: [
            "**Custo dos insumos:** fertilizante, energia, salário e frete mais caros levam a oferta para a esquerda.",
            "**Tecnologia:** uma máquina que colhe o dobro na mesma hora leva a oferta para a direita.",
            "**Número de vendedores:** novas empresas no mercado levam a oferta para a direita.",
            "**Clima e choques:** geada no café, seca na soja e guerra que fecha uma rota levam a oferta para a esquerda.",
            "**Impostos e subsídios sobre a produção:** imposto empurra para a esquerda; subsídio, para a direita (assunto da próxima aula).",
          ],
        },
      ],
    },
    {
      titulo: "O equilíbrio",
      blocos: [
        {
          tipo: "p",
          texto:
            "No **equilíbrio**, a quantidade que os compradores querem é igual à que os vendedores querem vender. Se o preço estiver acima, sobra mercadoria na prateleira e os vendedores baixam o preço. Se estiver abaixo, forma-se fila, falta produto e o preço sobe. O mercado tende ao ponto em que ninguém tem motivo para mudar.",
        },
        {
          tipo: "diagrama",
          diagrama: "mercado",
          acao: "demanda_aumenta",
          titulo: "Experimente: desloque a demanda e a oferta",
          legenda:
            "As linhas tracejadas são as curvas de antes. Com a demanda para a direita, o novo encontro fica mais acima e mais à direita: preço e quantidade sobem. Teste a oferta para a esquerda: o preço sobe, mas a quantidade cai.",
        },
        {
          tipo: "p",
          texto: "Com as curvas em forma de equação, o equilíbrio sai de igualar as duas quantidades.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: equilíbrio no mercado de açaí da feira",
          passos: [
            { texto: "Demanda e oferta, com $P$ em reais por litro e $Q$ em litros por dia:", tex: "Q_d = 120 - 4P \\qquad Q_s = 20 + 6P" },
            { texto: "No equilíbrio, $Q_d = Q_s$:", tex: "120 - 4P = 20 + 6P" },
            { texto: "Junte os termos com $P$ de um lado e os números do outro:", tex: "100 = 10P \\;\\Rightarrow\\; P = 10" },
            { texto: "Volte em qualquer uma das curvas para achar a quantidade:", tex: "Q = 120 - 4 \\cdot 10 = 80" },
            { texto: "Confira na outra: $20 + 6 \\cdot 10 = 80$. Equilíbrio: **R$ 10 o litro e 80 litros por dia**." },
            {
              texto: "E se o preço fosse tabelado em R$ 8? Quem compra quer $120 - 32 = 88$ litros; quem vende oferece $20 + 48 = 68$. Faltam **20 litros** por dia: fila e açaí acabando cedo.",
            },
          ],
        },
      ],
    },
    {
      titulo: "Quando as duas curvas mexem",
      blocos: [
        {
          tipo: "p",
          texto:
            "Se só uma curva se desloca, preço e quantidade têm direção certa. Se as duas mexem ao mesmo tempo, uma das duas variáveis depende de **qual deslocamento é maior**, e a resposta correta é dizer que ela fica indeterminada.",
        },
        {
          tipo: "tabela",
          cabecalho: ["Demanda", "Oferta", "Preço", "Quantidade"],
          linhas: [
            ["aumenta", "aumenta", "indeterminado", "sobe"],
            ["aumenta", "diminui", "sobe", "indeterminada"],
            ["diminui", "aumenta", "cai", "indeterminada"],
            ["diminui", "diminui", "indeterminado", "cai"],
          ],
        },
        {
          tipo: "quadro",
          estilo: "exemplo",
          titulo: "Inverno com geada no café",
          texto: [
            "O frio aumenta a vontade de tomar café (demanda para a direita). A geada queima parte da safra (oferta para a esquerda). Os dois efeitos empurram o preço **para cima**, então o preço sobe com certeza. Já a quantidade é puxada para cima pela demanda e para baixo pela oferta: **sem saber os tamanhos, não dá para dizer**.",
          ],
        },
        {
          tipo: "pare",
          pergunta: "Se uma tecnologia barateia a produção de pão (oferta sobe) e, ao mesmo tempo, a renda cai fazendo as pessoas comprarem menos pão (demanda cai), o que acontece com certeza?",
          opcoes: [
            { texto: "O preço cai, e a quantidade fica indeterminada", certa: true, porQue: "Tanto oferta maior quanto demanda menor empurram o preço para baixo; já na quantidade, elas puxam em sentidos opostos." },
            { texto: "A quantidade cai, e o preço fica indeterminado", porQue: "Demanda menor reduz a quantidade, mas oferta maior aumenta a quantidade: quem fica indeterminada é a quantidade, não o preço." },
            { texto: "Preço e quantidade caem com certeza", porQue: "Quando duas curvas se deslocam ao mesmo tempo, uma das duas variáveis sempre depende de qual deslocamento foi maior." },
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
            "Dizer que \"o preço subiu, então a demanda caiu\". O preço do próprio bem não desloca a demanda; cai a *quantidade demandada*.",
            "Achar que \"a demanda subiu, então o preço subiu, então a demanda caiu de novo\". Isso é contar o mesmo efeito duas vezes. O novo equilíbrio já leva tudo em conta.",
            "Esquecer que um mesmo fato pode mexer nas duas curvas (como a geada no inverno). Leia o enunciado procurando efeitos em quem compra **e** em quem vende.",
            "Confundir substituto com complementar. Substitutos competem (manteiga e margarina); complementares andam juntos (celular e capinha).",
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
            "A prova quase nunca pergunta \"o que é demanda\". Ela conta uma situação (uma notícia, uma letra de música, um dado do IBGE) e pede o efeito sobre preço e quantidade. Antes de olhar as alternativas, rabisque os dois eixos, marque qual curva mexe e para que lado.",
            "Desconfie das alternativas que dão direção certa para tudo quando duas curvas se movem: a resposta costuma ser a que admite a indeterminação. E repare nas palavras: \"demanda\" e \"quantidade demandada\" não são sinônimos na prova.",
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
            "Preço do próprio bem: movimento **ao longo** da curva. Qualquer outro fator: a curva **se desloca**.",
            "Demanda desloca com renda, substitutos, complementares, gostos, expectativas e número de compradores.",
            "Oferta desloca com custos, tecnologia, número de vendedores, clima, impostos e subsídios.",
            "Equilíbrio: $Q_d = Q_s$. Acima dele sobra produto; abaixo, falta.",
            "Duas curvas mexendo ao mesmo tempo: uma variável tem direção certa, a outra fica indeterminada.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "eco-2-01-x1",
      enunciado: [
        "Um estudo muito divulgado mostra que o açaí ajuda a prevenir doenças do coração. Na mesma época, uma praga atinge os açaizais do Pará e a colheita cai.",
        "O que se pode afirmar sobre o preço e a quantidade negociada de açaí?",
      ],
      alternativas: [
        {
          letra: "A",
          texto: "O preço e a quantidade sobem.",
          porQue:
            "A notícia do estudo leva a demanda para a direita, o que empurra a quantidade para cima. Mas a praga leva a oferta para a esquerda, o que empurra a quantidade para baixo. A quantidade não tem direção garantida.",
        },
        {
          letra: "B",
          texto: "O preço sobe; a quantidade pode subir ou cair, conforme o tamanho de cada deslocamento.",
          porQue:
            "Isso. Os dois choques empurram o preço para cima (mais gente querendo, menos açaí para vender). Na quantidade, eles puxam em sentidos opostos, então ela fica indeterminada.",
        },
        {
          letra: "C",
          texto: "O preço cai e a quantidade sobe.",
          porQue: "Nenhum dos dois fatos faz o preço cair: um aumenta a procura e o outro reduz o que há para vender.",
        },
        {
          letra: "D",
          texto: "O preço e a quantidade caem.",
          porQue:
            "A queda da colheita sozinha faria a quantidade cair, mas o preço subir. E o estudo aumenta a demanda, que também empurra o preço para cima.",
        },
        {
          letra: "E",
          texto: "O preço fica indeterminado e a quantidade sobe.",
          porQue:
            "A indeterminação está na variável errada. Demanda para a direita e oferta para a esquerda empurram o preço no mesmo sentido (para cima); é a quantidade que recebe forças opostas.",
        },
      ],
      correta: "B",
      resolucao: [
        "Fato 1 (estudo): mexe com quem compra. A demanda vai para a **direita**: preço sobe e quantidade sobe.",
        "Fato 2 (praga): mexe com quem vende. A oferta vai para a **esquerda**: preço sobe e quantidade cai.",
        "Somando: o preço sobe nos dois casos, então sobe com certeza. A quantidade sobe num e cai no outro, então depende de qual efeito é maior. Alternativa **B**.",
      ],
    },
    {
      id: "eco-2-01-x2",
      enunciado: [
        "No mercado de passagens de ônibus de uma cidade, $Q_d = 200 - 5P$ e $Q_s = 50 + 10P$, com $P$ em reais e $Q$ em milhares de passagens por mês.",
        "Com a renda maior no fim do ano, a demanda passa a ser $Q_d = 260 - 5P$ e a oferta não muda. Quais são o novo preço e a nova quantidade?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 10 e 150 mil passagens.", porQue: "Esse é o equilíbrio de antes, com $Q_d = 200 - 5P$. A demanda nova é outra." },
        { letra: "B", texto: "R$ 14 e 190 mil passagens.", porQue: "Isso: $260 - 5P = 50 + 10P$ dá $15P = 210$, $P = 14$ e $Q = 190$." },
        {
          letra: "C",
          texto: "R$ 12 e 200 mil passagens.",
          porQue: "A R$ 12, quem compra quer 200 mil, mas quem vende só oferece $50 + 120 = 170$ mil. Não é equilíbrio: faltam passagens.",
        },
        {
          letra: "D",
          texto: "R$ 21 e 155 mil passagens.",
          porQue: "Parece que $210$ foi dividido por 10 em vez de 15. Ao igualar, os termos com $P$ se somam: $5P + 10P = 15P$.",
        },
        {
          letra: "E",
          texto: "R$ 14 e 200 mil passagens.",
          porQue: "O preço está certo, mas a quantidade não. Substitua $P = 14$ em qualquer curva: $260 - 70 = 190$.",
        },
      ],
      correta: "B",
      resolucao: [
        "Iguale a demanda nova à oferta: $260 - 5P = 50 + 10P$.",
        "Passe os termos: $260 - 50 = 10P + 5P$, ou seja, $210 = 15P$ e $P = 14$.",
        "Quantidade: $Q = 50 + 10 \\cdot 14 = 190$ (confira: $260 - 5 \\cdot 14 = 190$). Como esperado, demanda para a direita fez preço e quantidade subirem: de R$ 10 e 150 mil para **R$ 14 e 190 mil**. Alternativa **B**.",
      ],
    },
    {
      id: "eco-2-01-x3",
      enunciado: [
        "A gasolina fica muito mais cara e todo mundo espera que continue cara pelos próximos anos.",
        "O que tende a acontecer com a demanda por carros a gasolina e com a demanda por carros elétricos?",
      ],
      alternativas: [
        {
          letra: "A",
          texto: "As duas aumentam, porque carro é bem normal.",
          porQue: "A renda das pessoas não mudou no enunciado; o que mudou foi o preço de um bem ligado aos carros.",
        },
        {
          letra: "B",
          texto: "A quantidade demandada de carros a gasolina cai, mas a demanda não muda.",
          porQue:
            "Isso seria verdade se o preço do próprio carro a gasolina tivesse subido. Aqui subiu o preço da gasolina, outro bem: a curva inteira de demanda por esses carros se desloca.",
        },
        {
          letra: "C",
          texto: "A demanda por carros a gasolina cai e a por elétricos aumenta.",
          porQue:
            "Isso. Gasolina e carro a gasolina são complementares (usados juntos), então gasolina cara desloca essa demanda para a esquerda. O carro elétrico é substituto do carro a gasolina, e a demanda por ele vai para a direita.",
        },
        {
          letra: "D",
          texto: "A demanda por carros a gasolina aumenta e a por elétricos cai.",
          porQue: "É o contrário: quem vai gastar mais para abastecer perde interesse no carro a gasolina.",
        },
        {
          letra: "E",
          texto: "A oferta de carros elétricos aumenta, e por isso o preço deles cai.",
          porQue:
            "O enunciado fala de quem compra (o custo de usar o carro), não do custo de produzir carros elétricos. O efeito direto é na demanda, que puxa o preço do elétrico para cima.",
        },
      ],
      correta: "C",
      resolucao: [
        "O preço que mudou é o da gasolina, não o dos carros. Então nada de movimento ao longo da curva: as curvas de demanda dos carros se deslocam.",
        "Carro a gasolina e gasolina são **complementares**: a demanda por esse carro vai para a **esquerda**.",
        "Carro elétrico é **substituto** do carro a gasolina: a demanda por ele vai para a **direita**. Alternativa **C**.",
      ],
    },
    {
      id: "eco-2-01-x4",
      enunciado: [
        "Uma nova máquina de colheita reduz pela metade o custo de produzir milho no Mato Grosso, sem mudar os gostos nem a renda dos compradores.",
        "No mercado de milho, o que tende a acontecer no novo equilíbrio?",
      ],
      alternativas: [
        { letra: "A", texto: "A oferta se desloca para a direita; o preço cai e a quantidade vendida sobe.", porQue: "Isso. Custo menor aumenta a oferta (curva para a direita), baixando o preço de equilíbrio e ampliando a quantidade negociada." },
        { letra: "B", texto: "A demanda se desloca para a direita; preço e quantidade sobem.", porQue: "A máquina mexe com o custo de quem produz (oferta), não com a disposição de quem compra (demanda)." },
        { letra: "C", texto: "A oferta se desloca para a esquerda; o preço sobe e a quantidade cai.", porQue: "Custo menor facilita produzir mais a cada preço: a oferta vai para a direita, não para a esquerda." },
        { letra: "D", texto: "A oferta sobe e a demanda também sobe, deixando o preço indeterminado.", porQue: "Quando o preço do milho cai, anda-se ao longo da curva de demanda (sobe a quantidade demandada), mas a curva de demanda não se desloca." },
        { letra: "E", texto: "Nada muda no equilíbrio, pois a máquina só altera o lucro das fazendas.", porQue: "Com custo menor, mais milho é ofertado a cada preço, pressionando o preço para baixo até um novo encontro com a demanda." },
      ],
      correta: "A",
      resolucao: [
        "Tecnologia que reduz custo de produção mexe com quem vende: a curva de **oferta** vai para a **direita**.",
        "Com a demanda parada, o novo encontro acontece num preço menor e numa quantidade maior. Alternativa **A**.",
      ],
    },
    {
      id: "eco-2-01-x5",
      enunciado: [
        "Num mercado de marmitas de um bairro, $Q_d = 150 - 5P$ e $Q_s = 30 + 10P$, com $P$ em reais e $Q$ em marmitas por dia.",
        "Se um restaurante tenta vender a R$ 10, qual é o equilíbrio desse mercado e o que acontece ao preço de R$ 10?",
      ],
      alternativas: [
        { letra: "A", texto: "Equilíbrio em R$ 8 e 110 marmitas; a R$ 10 sobram 30 marmitas.", porQue: "Isso. $150 - 5P = 30 + 10P \\Rightarrow P = 8, Q = 110$. A R$ 10, $Q_d = 100$ e $Q_s = 130$: sobram 30 marmitas." },
        { letra: "B", texto: "Equilíbrio em R$ 8 e 110 marmitas; a R$ 10 faltam 30 marmitas.", porQue: "O equilíbrio está certo, mas R$ 10 fica *acima* de R$ 8: acima do equilíbrio há sobra (excesso de oferta), não falta." },
        { letra: "C", texto: "Equilíbrio em R$ 12 e 90 marmitas; a R$ 10 faltam 30 marmitas.", porQue: "Ao igualar, soma-se $5P + 10P = 15P$, dando $120 / 15 = 8$, e não $120 / 10 = 12$." },
        { letra: "D", texto: "Equilíbrio em R$ 8 e 110 marmitas; a R$ 10 sobram 20 marmitas.", porQue: "Substitua $P = 10$ nas duas curvas: $Q_d = 100$ e $Q_s = 130$; a diferença é $130 - 100 = 30$, não 20." },
        { letra: "E", texto: "Equilíbrio em R$ 10 e 100 marmitas; não há sobra nem falta.", porQue: "A R$ 10, $Q_d = 100$, mas $Q_s = 30 + 100 = 130$: os dois lados não coincidem." },
      ],
      correta: "A",
      resolucao: [
        "Equilíbrio: $150 - 5P = 30 + 10P \\Rightarrow 120 = 15P \\Rightarrow P = 8$ reais e $Q = 150 - 5 \\cdot 8 = 110$ marmitas.",
        "Ao preço de R$ 10 (acima do equilíbrio): $Q_d = 150 - 50 = 100$ e $Q_s = 30 + 100 = 130$.",
        "Como $Q_s > Q_d$, há excesso de oferta (sobra) de $130 - 100 = 30$ marmitas por dia. Alternativa **A**.",
      ],
    },
  ],
};
