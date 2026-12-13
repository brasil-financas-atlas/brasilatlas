import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "eco-3-01",
  titulo: "Monopólio, oligopólio e teoria dos jogos",
  chamada:
    "Com muitas empresas, nenhuma escolhe o preço. Com uma só, ela escolhe, e cobra mais do que custa produzir. Com duas ou três, cada uma precisa adivinhar o que a outra vai fazer: aí entra a teoria dos jogos.",
  minutosLeitura: 17,
  resumoParaIA:
    "Estruturas de mercado: concorrência perfeita (muitas empresas, preço = custo marginal), concorrência monopolística, oligopólio (poucas empresas interdependentes), monopólio (uma empresa, barreiras à entrada). Monopolista produz onde receita marginal = custo marginal; com demanda linear P = a - bQ a receita marginal é a - 2bQ; o preço sai da demanda e fica acima do custo marginal, com peso morto. Exemplo: P = 100 - 2Q, CMg = 20 dá Q = 20, P = 60, lucro 800, peso morto 400 (concorrência teria Q = 40, P = 20). Monopólio natural: custo fixo alto, regulação. Teoria dos jogos: estratégia dominante, equilíbrio de Nash (ninguém ganha mudando sozinho), dilema dos prisioneiros, cartel é instável porque trair compensa, jogo repetido pode sustentar cooperação, acordo de leniência do CADE usa o dilema contra o cartel.",
  diagramas: ["mercado", "jogo"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Poder de mercado e interdependência",
          texto: [
            "**Poder de mercado** é a capacidade de cobrar acima do custo marginal sem perder todos os clientes. Quanto menos concorrentes e mais difícil entrar no mercado, maior esse poder.",
            "No **oligopólio**, o lucro de cada empresa depende do que as outras fazem. Para prever o resultado, procure a situação em que **ninguém ganha mudando sozinho**: o equilíbrio de Nash.",
          ],
        },
      ],
    },
    {
      titulo: "Do muitos ao um",
      blocos: [
        {
          tipo: "tabela",
          cabecalho: ["Estrutura", "Empresas", "Produto", "Entrar é fácil?", "Exemplo"],
          linhas: [
            ["Concorrência perfeita", "muitas", "igual", "sim", "banca de laranja na feira"],
            ["Concorrência monopolística", "muitas", "diferente", "sim", "lanchonetes de um bairro"],
            ["Oligopólio", "poucas", "igual ou diferente", "difícil", "aviação, telefonia celular"],
            ["Monopólio", "uma", "sem substituto próximo", "bloqueada", "água e esgoto de uma cidade"],
          ],
        },
        {
          tipo: "p",
          texto:
            "O que bloqueia a entrada: **patentes** (remédio novo), **licenças** do governo, **custo fixo enorme** (rede de água, linha de metrô), **controle de um recurso** e **efeito de rede** (ninguém quer a rede social onde não tem ninguém).",
        },
      ],
    },
    {
      titulo: "O monopolista",
      blocos: [
        {
          tipo: "p",
          texto:
            "A empresa que vende sozinha enfrenta a curva de demanda inteira. Se quiser vender mais uma unidade, precisa baixar o preço **de todas** as unidades, não só da última. Por isso a **receita marginal** (o que entra a mais com uma unidade a mais) fica abaixo do preço.",
        },
        {
          tipo: "formula",
          tex: "P = a - bQ \\;\\Longrightarrow\\; \\text{RMg} = a - 2bQ",
          legenda: "Com demanda em linha reta, a receita marginal começa no mesmo ponto e cai duas vezes mais rápido.",
        },
        {
          tipo: "p",
          texto:
            "A regra de ouro de qualquer empresa: produzir enquanto a unidade a mais render mais do que custa. Ela para onde **RMg = CMg**. O preço sai da curva de demanda nessa quantidade, e fica **acima** do custo marginal.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: a única empresa de internet de uma cidade pequena",
          passos: [
            { texto: "Demanda e custo marginal constante:", tex: "P = 100 - 2Q \\qquad \\text{CMg} = 20" },
            { texto: "Receita marginal pela regra da reta:", tex: "\\text{RMg} = 100 - 4Q" },
            { texto: "Iguale ao custo marginal:", tex: "100 - 4Q = 20 \\;\\Rightarrow\\; Q = 20" },
            { texto: "Preço na demanda:", tex: "P = 100 - 2 \\cdot 20 = 60" },
            { texto: "Lucro (sem custo fixo): $(60 - 20) \\cdot 20 = 800$." },
            {
              texto:
                "Com concorrência, o preço cairia até o custo marginal: $100 - 2Q = 20$, $Q = 40$. O monopólio vende metade. Peso morto: $\\tfrac{1}{2} \\cdot (60 - 20) \\cdot (40 - 20) = 400$.",
            },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "mercado",
          acao: "monopolio",
          titulo: "Experimente: muitas empresas contra uma só",
          legenda: "A linha pontilhada é a receita marginal. Troque entre \"Muitas empresas\" e \"Uma só empresa\" e veja o preço subir, a quantidade cair e o peso morto aparecer.",
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "O monopolista não cobra \"o preço que quiser\"",
          texto: [
            "Ele escolhe um ponto da demanda. Preço alto demais espanta tanto cliente que o lucro cai. É por isso que a quantidade de lucro máximo existe e se calcula.",
          ],
        },
        {
          tipo: "p",
          texto:
            "**Monopólio natural.** Quando o custo fixo é enorme e o custo de atender mais um cliente é baixo, uma empresa só produz mais barato que várias (imagine três redes de esgoto na mesma rua). A saída comum é deixar uma empresa e **regular** preço e qualidade, por meio de agências como a ANEEL, para energia, e as agências estaduais de saneamento.",
        },
        {
          tipo: "pare",
          pergunta: "Para vender uma unidade a mais, o monopolista precisa baixar o preço de quantas unidades?",
          opcoes: [
              { texto: "Só da última", porQue: "Ele cobra um preço único: baixar o preço vale para todas as unidades vendidas." },
              { texto: "De todas", certa: true, porQue: "Por isso a receita marginal fica abaixo do preço: o ganho com a unidade nova vem descontado da perda nas outras." },
          ],
        },
      ],
    },
    {
      titulo: "Teoria dos jogos",
      blocos: [
        {
          tipo: "p",
          texto:
            "Um **jogo** tem jogadores, estratégias e pagamentos. Numa matriz 2 x 2, o primeiro número de cada célula é de quem escolhe a linha e o segundo, de quem escolhe a coluna.",
        },
        {
          tipo: "lista",
          itens: [
            "**Estratégia dominante:** é a melhor para você, qualquer que seja a escolha do outro.",
            "**Equilíbrio de Nash:** um par de estratégias em que nenhum jogador ganha mudando **sozinho**. Nash recebeu o Nobel de 1994.",
            "**Como achar:** para cada escolha do outro, sublinhe o seu melhor pagamento. A célula com os dois números sublinhados é equilíbrio de Nash.",
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "jogo",
          acao: "dilema_prisioneiros",
          titulo: "Experimente: teste cada célula",
          legenda:
            "Toque numa célula e veja se alguém quer mudar. Depois peça as melhores respostas (destaque em verde) e o equilíbrio. Troque para o jogo do cartel e o de coordenação.",
        },
        {
          tipo: "p",
          texto:
            "No **dilema dos prisioneiros**, delatar é dominante para os dois, e o equilíbrio (delatar, delatar) é pior para ambos do que (calado, calado). O que é racional para cada um não é o melhor para o grupo.",
        },
        {
          tipo: "pare",
          pergunta: "Em um jogo de coordenação (como duas pessoas decidindo se usam o mesmo aplicativo de mensagens), existe estratégia dominante?",
          opcoes: [
            { texto: "Não: a melhor escolha depende do que o outro escolhe, e há dois equilíbrios de Nash", certa: true, porQue: "Se o outro escolhe o app A, sua melhor resposta é A; se escolhe B, é B. Não há estratégia dominante, mas tanto (A, A) quanto (B, B) são equilíbrios de Nash." },
            { texto: "Sim: todo equilíbrio de Nash vem de uma estratégia dominante", porQue: "Estratégia dominante garante equilíbrio, mas muitos jogos (como o de coordenação) têm equilíbrios de Nash sem nenhuma estratégia dominante." },
            { texto: "Não, e por isso o jogo não tem equilíbrio de Nash", porQue: "Mesmo sem estratégia dominante, sempre que nenhum jogador ganha mudando sozinho há equilíbrio de Nash." },
          ],
        },
      ],
    },
    {
      titulo: "Oligopólio e cartel",
      blocos: [
        {
          tipo: "p",
          texto:
            "Duas empresas que combinam preço alto lucram como um monopólio. Mas cada uma ganha ainda mais se cobrar um pouco menos e roubar os clientes da outra. É o mesmo dilema: o acordo é bom para as duas e instável para cada uma.",
        },
        {
          tipo: "lista",
          itens: [
            "**Por que alguns cartéis duram:** o jogo se repete todo mês. Quem trai hoje é punido amanhã com guerra de preços. Se o futuro pesa, cooperar compensa.",
            "**O que derruba:** muitas empresas, produto difícil de comparar, preços que não se veem (fica fácil trair sem ser pego).",
            "**Acordo de leniência:** o CADE, que no Brasil vigia a concorrência, reduz a pena da primeira empresa do cartel que confessar e entregar provas. Isso transforma o cartel num dilema dos prisioneiros: cada empresa teme que a outra delate primeiro.",
          ],
        },
        {
          tipo: "quadro",
          estilo: "historia",
          titulo: "A OPEP e o petróleo",
          texto: [
            "A OPEP é um cartel de países que combinam quanto petróleo produzir. Nos anos 1970, cortes de produção multiplicaram o preço do barril. Desde então, a história da OPEP é cheia de países produzindo acima da cota combinada, exatamente como o jogo prevê.",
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
            "Achar que equilíbrio de Nash é o melhor resultado para todos. Ele só garante que ninguém quer mudar sozinho.",
            "Confundir estratégia dominante com equilíbrio. Um jogo pode ter equilíbrio sem estratégia dominante (o de coordenação tem dois equilíbrios).",
            "Usar a demanda no lugar da receita marginal para achar a quantidade do monopolista. A receita marginal dá a quantidade; a demanda dá o preço.",
            "Dizer que monopólio sempre dá prejuízo à sociedade sem citar o peso morto: é ele que mede a perda.",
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
            "Matrizes de jogos aparecem com histórias do dia a dia (dois vizinhos, dois países, duas empresas de entrega) e pedem o equilíbrio ou se ele é eficiente. Faça o método de sublinhar, sem pular etapa.",
            "Questões de monopólio cobram a regra $\\text{RMg} = \\text{CMg}$ com demanda linear e o cálculo de lucro e peso morto. A prova não exige derivada: a regra da reta (dobro da inclinação) basta.",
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
            "Menos concorrência e mais barreiras, mais poder de mercado: preço acima do custo marginal.",
            "Monopolista: $\\text{RMg} = \\text{CMg}$ dá a quantidade; a demanda dá o preço. Há peso morto.",
            "Monopólio natural: uma empresa é mais barata que várias; regular é a saída comum.",
            "Equilíbrio de Nash: ninguém ganha mudando sozinho. Pode ser ruim para todos (dilema dos prisioneiros).",
            "Cartel é instável; repetição sustenta, leniência derruba.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "eco-3-01-x1",
      enunciado: [
        "Uma empresa é a única a vender um remédio protegido por patente. A demanda é $P = 120 - 3Q$, com $Q$ em milhares de caixas, e o custo marginal é constante, R$ 30 por caixa.",
        "Que quantidade e que preço maximizam o lucro da empresa?",
      ],
      alternativas: [
        { letra: "A", texto: "30 mil caixas a R$ 30.", porQue: "Esse é o resultado de concorrência perfeita (preço igual ao custo marginal). O monopolista vende menos e cobra mais." },
        { letra: "B", texto: "15 mil caixas a R$ 75.", porQue: "Isso. $\\text{RMg} = 120 - 6Q = 30$ dá $Q = 15$, e a demanda dá $P = 120 - 45 = 75$." },
        { letra: "C", texto: "15 mil caixas a R$ 30.", porQue: "A quantidade está certa, mas o preço não sai do custo marginal: o monopolista cobra o máximo que a demanda aceita nessa quantidade." },
        { letra: "D", texto: "7,5 mil caixas a R$ 97,50.", porQue: "A receita marginal tem o dobro da inclinação da demanda ($6Q$), não o quádruplo." },
        { letra: "E", texto: "20 mil caixas a R$ 60.", porQue: "Nessa quantidade a receita marginal é $120 - 120 = 0$, abaixo do custo de 30: a empresa ganharia mais produzindo menos." },
      ],
      correta: "B",
      resolucao: [
        "Receita marginal pela regra da reta: $\\text{RMg} = 120 - 6Q$.",
        "Lucro máximo onde $\\text{RMg} = \\text{CMg}$: $120 - 6Q = 30$, então $Q = 15$.",
        "Preço na demanda: $P = 120 - 3 \\cdot 15 = 75$. Lucro: $(75 - 30) \\cdot 15 = 675$ mil reais. Alternativa **B**.",
      ],
    },
    {
      id: "eco-3-01-x2",
      enunciado: [
        "Dois postos de combustível, Ipê e Jatobá, ficam frente a frente. Cada um escolhe preço alto ou preço baixo. O lucro semanal, em R$ mil, é (Ipê, Jatobá):",
        "Os dois altos: (9, 9). Ipê alto e Jatobá baixo: (2, 12). Ipê baixo e Jatobá alto: (12, 2). Os dois baixos: (4, 4).",
        "Qual é o equilíbrio de Nash, jogando uma vez só?",
      ],
      alternativas: [
        { letra: "A", texto: "Os dois cobram preço alto, porque é o melhor para os dois.", porQue: "É o melhor para o grupo, mas cada posto, vendo o outro em preço alto, ganha 12 em vez de 9 baixando. Não é equilíbrio." },
        { letra: "B", texto: "Os dois cobram preço baixo, mesmo com lucro menor que no preço alto.", porQue: "Isso. Preço baixo é dominante para cada posto (12 > 9 e 4 > 2), e nenhum ganha mudando sozinho de (baixo, baixo)." },
        { letra: "C", texto: "Ipê alto e Jatobá baixo, porque Jatobá lucra mais.", porQue: "Nessa célula o Ipê ganha só 2 e passaria para 4 baixando o preço. Alguém quer mudar: não é equilíbrio." },
        { letra: "D", texto: "Não há equilíbrio, porque os dois querem sempre trair.", porQue: "Querer trair leva justamente a um equilíbrio: (baixo, baixo), de onde ninguém sai sozinho." },
        { letra: "E", texto: "Há dois equilíbrios: os dois altos e os dois baixos.", porQue: "Em (alto, alto) cada posto ganha baixando o preço. Só (baixo, baixo) resiste ao teste." },
      ],
      correta: "B",
      resolucao: [
        "Para o Ipê: se o Jatobá cobra alto, baixo dá 12 contra 9; se o Jatobá cobra baixo, baixo dá 4 contra 2. Preço baixo é dominante. Pela simetria, o mesmo vale para o Jatobá.",
        "Os dois jogam a estratégia dominante: (baixo, baixo), com lucro (4, 4). É o único equilíbrio de Nash.",
        "Repare no dilema: (alto, alto) daria (9, 9) aos dois. Se o jogo se repetir toda semana, a ameaça de retaliação pode sustentar o preço alto, e é aí que o CADE entra. Alternativa **B**.",
      ],
    },
    {
      id: "eco-3-01-x3",
      enunciado: [
        "Pelo programa de leniência do CADE, a primeira empresa de um cartel que confessar e entregar provas pode ter a punição muito reduzida, e as outras recebem a punição inteira.",
        "Por que esse programa tende a desmontar cartéis?",
      ],
      alternativas: [
        { letra: "A", texto: "Porque aumenta a multa de todas as empresas, que deixam de lucrar com o acordo.", porQue: "O programa reduz a punição de quem delata; o efeito vem do medo de ser delatado, não de uma multa maior para todos." },
        {
          letra: "B",
          texto: "Porque cria um dilema dos prisioneiros: cada empresa prefere delatar antes que a outra o faça, mesmo que juntas ganhassem mais calando.",
          porQue: "Isso. Delatar passa a ser a melhor resposta para cada empresa, e a confiança que segura o cartel desaparece.",
        },
        { letra: "C", texto: "Porque obriga o cartel a baixar os preços até o custo marginal.", porQue: "O programa não fixa preço. Ele muda os pagamentos do jogo entre as empresas do cartel." },
        { letra: "D", texto: "Porque as empresas passam a cooperar mais, já que o jogo se repete.", porQue: "É o contrário: a leniência quebra a cooperação ao dar um prêmio para quem trair primeiro." },
        { letra: "E", texto: "Porque transforma o oligopólio em monopólio, que é regulado.", porQue: "Nada no programa junta as empresas. Ele age sobre a decisão de confessar." },
      ],
      correta: "B",
      resolucao: [
        "Sem leniência, calar é bom para todas: ninguém é punido. Com leniência, quem confessa primeiro escapa da maior parte da pena, e quem ficou calado leva tudo.",
        "Para cada empresa, delatar é a melhor resposta tanto se a outra cala (escapa da pena) quanto se a outra delata (evita ser a única punida). É a estrutura do dilema dos prisioneiros.",
        "O cartel, que já era instável, fica ainda mais difícil de manter. Alternativa **B**.",
      ],
    },
    {
      id: "eco-3-01-x4",
      enunciado: [
        "Em uma cidade, instalar dutos de distribuição de água exige um investimento inicial altíssimo, mas ligar uma casa a mais à rede custa muito pouco.",
        "Como a economia classifica esse mercado e qual é a política pública mais comum nesse caso?",
      ],
      alternativas: [
        { letra: "A", texto: "Concorrência perfeita; incentivar dez empresas a abrir redes paralelas na mesma rua.", porQue: "Dez redes de canos na mesma rua multiplicariam o custo fixo e deixariam a água mais cara para todos." },
        { letra: "B", texto: "Monopólio natural; permitir uma operadora e regular tarifas e qualidade.", porQue: "Isso. Quando o custo fixo é enorme e o custo marginal é baixo, uma empresa só produz mais barato; a regulação evita abuso de preço." },
        { letra: "C", texto: "Oligopólio; aplicar acordo de leniência do CADE.", porQue: "Aqui o problema não é um cartel ilegal, e sim a estrutura de custos que torna ineficiente duplicar a rede." },
        { letra: "D", texto: "Concorrência monopolística; criar marcas diferentes de água encanada.", porQue: "Concorrência monopolística tem entrada fácil e muitas empresas, o oposto de uma rede de saneamento." },
        { letra: "E", texto: "Monopólio sem regulação, pois o monopolista escolhe sozinho o preço igual ao custo marginal.", porQue: "Sem regulação, o monopolista iguala receita marginal ao custo marginal e cobra preço acima do custo marginal, gerando peso morto." },
      ],
      correta: "B",
      resolucao: [
        "Custo fixo altíssimo e custo marginal baixo caracterizam um **monopólio natural**: uma única empresa atende a cidade a um custo total menor que várias redes duplicadas.",
        "A saída padrão é manter uma operadora sob **regulação** de preço e qualidade. Alternativa **B**.",
      ],
    },
    {
      id: "eco-3-01-x5",
      enunciado: [
        "Uma empresa detém o monopólio de um software escolar com demanda $P = 100 - Q$ (com $Q$ em milhares de licenças) e custo marginal constante de R$ 20 por licença.",
        "Qual é o **peso morto** gerado por esse monopólio em comparação à concorrência perfeita?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 800 mil", porQue: "Isso. Monopólio: $\\text{RMg} = 100 - 2Q = 20 \\Rightarrow Q_m = 40, P_m = 60$. Concorrência: $100 - Q = 20 \\Rightarrow Q_c = 80$. Peso morto: $\\tfrac{1}{2}(60 - 20)(80 - 40) = 800$ mil." },
        { letra: "B", texto: "R$ 1.600 mil", porQue: "R$ 1.600 mil é o lucro do monopolista ($(60 - 20) \\cdot 40$), ou a área do retângulo sem dividir por 2. O peso morto é o triângulo: metade disso." },
        { letra: "C", texto: "R$ 400 mil", porQue: "Confira as quantidades: $Q_m = 40$ e $Q_c = 80$, então a diferença é 40 (e não 20): $\\tfrac{1}{2} \\cdot 40 \\cdot 40 = 800$ mil." },
        { letra: "D", texto: "R$ 2.400 mil", porQue: "R$ 2.400 mil ($60 \\cdot 40$) é a receita total do monopolista, não o peso morto." },
        { letra: "E", texto: "R$ 0, pois o monopolista atende todos os clientes dispostos a pagar R$ 60.", porQue: "Os clientes dispostos a pagar entre R$ 20 e R$ 60 ficam de fora, mesmo valendo mais que o custo de R$ 20: essas trocas perdidas formam o peso morto." },
      ],
      correta: "A",
      resolucao: [
        "Receita marginal: $\\text{RMg} = 100 - 2Q$. Igualando ao custo marginal ($20$): $100 - 2Q = 20 \\Rightarrow Q_m = 40$ mil licenças.",
        "Preço de monopólio na demanda: $P_m = 100 - 40 = 60$ reais.",
        "Na concorrência perfeita ($P = \\text{CMg}$): $100 - Q = 20 \\Rightarrow Q_c = 80$ mil licenças.",
        "Peso morto (triângulo das 40 mil licenças não vendidas): $\\tfrac{1}{2} \\cdot (60 - 20) \\cdot (80 - 40) = 800$ mil reais. Alternativa **A**.",
      ],
    },
  ],
};
