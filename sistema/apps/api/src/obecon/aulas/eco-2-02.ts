import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "eco-2-02",
  titulo: "Impostos, subsídios e preços tabelados",
  chamada:
    "A lei diz quem recolhe o imposto. O mercado decide quem paga. Nesta aula você vai medir o ganho de quem compra e de quem vende, ver para onde vai cada real de imposto e entender por que tabelar preço costuma acabar em fila.",
  minutosLeitura: 16,
  resumoParaIA:
    "Excedente do consumidor: quanto as pessoas pagariam a mais do que pagam (área entre a demanda e o preço). Excedente do produtor: área entre o preço recebido e a oferta. Imposto por unidade cria uma cunha: preço pago pelo comprador maior, preço recebido pelo vendedor menor, quantidade cai; arrecadação = imposto x quantidade; peso morto é o triângulo das trocas que deixaram de acontecer. Quem paga mais o imposto é o lado menos sensível ao preço (menos elástico), não quem recolhe. Parcela do comprador = sensibilidade da oferta / (soma das sensibilidades). Subsídio faz o contrário e custa mais ao governo do que gera de ganho. Preço máximo abaixo do equilíbrio gera falta (filas, mercado paralelo, qualidade pior); preço mínimo acima gera sobra. Exemplo: Qd = 100 - 2P, Qs = 3P - 20, equilíbrio P = 24, Q = 52; imposto de 5 dá Pc = 27, Pv = 22, Q = 46, arrecadação 230, peso morto 15.",
  diagramas: ["mercado"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Três ideias que resolvem quase toda questão",
          texto: [
            "**1.** Um imposto separa o preço que o comprador paga do preço que o vendedor recebe. A diferença vai para o governo, e algumas trocas deixam de acontecer: essa perda é o **peso morto**.",
            "**2.** Quem arca com o imposto é o lado **menos sensível** ao preço, qualquer que seja o lado que a lei manda recolher.",
            "**3.** Preço tabelado abaixo do equilíbrio cria **falta**; acima, cria **sobra**. Tabelar do lado errado não muda nada.",
          ],
        },
      ],
    },
    {
      titulo: "Quanto cada lado ganha: os excedentes",
      blocos: [
        {
          tipo: "p",
          texto:
            "Ana pagaria até R$ 30 por um ingresso de show e conseguiu por R$ 20: ela ganhou R$ 10 de **excedente do consumidor**. A banda aceitaria tocar se cada ingresso rendesse R$ 12; recebeu R$ 20 e ganhou R$ 8 de **excedente do produtor**. A troca criou R$ 18 de bem-estar que antes não existia.",
        },
        {
          tipo: "p",
          texto:
            "No gráfico, a curva de demanda mostra quanto cada comprador pagaria no máximo; a de oferta, quanto cada vendedor aceitaria no mínimo. Por isso os excedentes viram áreas:",
        },
        {
          tipo: "lista",
          itens: [
            "**Excedente do consumidor:** área entre a demanda e o preço pago, até a quantidade negociada.",
            "**Excedente do produtor:** área entre o preço recebido e a oferta, até a quantidade negociada.",
            "Com retas, as duas áreas são triângulos: $\\text{área} = \\tfrac{1}{2} \\cdot \\text{base} \\cdot \\text{altura}$.",
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Bem-estar não é dinheiro trocando de mão",
          texto: [
            "Se o preço sobe R$ 1, o comprador perde e o vendedor ganha esse R$ 1 em cada unidade: é só transferência. O que reduz o bem-estar da sociedade é **a troca que deixa de acontecer**. Guarde isso para entender o peso morto.",
          ],
        },
      ],
    },
    {
      titulo: "O imposto e a cunha",
      blocos: [
        {
          tipo: "p",
          texto:
            "Suponha um imposto de $t$ reais por unidade, recolhido pelo vendedor. Para ele, é como se o custo de cada unidade subisse $t$: a oferta sobe $t$ na vertical. O novo equilíbrio tem três números:",
        },
        {
          tipo: "lista",
          itens: [
            "$P_c$, o preço que o comprador paga (maior que antes);",
            "$P_v = P_c - t$, o que o vendedor fica depois de pagar o imposto (menor que antes);",
            "$Q_t$, a quantidade, menor que antes.",
          ],
        },
        {
          tipo: "formula",
          tex: "\\text{Arrecadação} = t \\cdot Q_t \\qquad \\text{Peso morto} = \\tfrac{1}{2} \\cdot t \\cdot (Q^* - Q_t)",
          legenda: "$Q^*$ é a quantidade sem imposto. O peso morto é o triângulo entre as curvas, de $Q_t$ a $Q^*$.",
        },
        {
          tipo: "diagrama",
          diagrama: "mercado",
          acao: "imposto",
          titulo: "Experimente: o imposto, a cunha e o peso morto",
          legenda:
            "A área rosada é a arrecadação; o triângulo hachurado é o peso morto. Mude a sensibilidade de quem compra e de quem vende e veja quem passa a pagar mais do imposto.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: imposto de R$ 5 sobre um produto",
          passos: [
            { texto: "Sem imposto:", tex: "Q_d = 100 - 2P \\qquad Q_s = 3P - 20" },
            { texto: "Igualando, $100 - 2P = 3P - 20$, então $5P = 120$:", tex: "P^* = 24 \\qquad Q^* = 52" },
            { texto: "Com o imposto, o vendedor só fica com $P_c - 5$. A oferta, em função do preço pago, vira:", tex: "Q_s = 3(P_c - 5) - 20 = 3P_c - 35" },
            { texto: "Novo equilíbrio: $100 - 2P_c = 3P_c - 35$, então $5P_c = 135$:", tex: "P_c = 27 \\qquad P_v = 22 \\qquad Q_t = 46" },
            { texto: "Arrecadação: $5 \\cdot 46 = 230$. Peso morto: $\\tfrac{1}{2} \\cdot 5 \\cdot (52 - 46) = 15$." },
            { texto: "Divisão do imposto: o comprador paga R$ 3 a mais (de 24 para 27) e o vendedor fica com R$ 2 a menos (de 24 para 22). O comprador arcou com 60%." },
          ],
        },
        {
          tipo: "pare",
          pergunta: "Com um imposto de R$ 5, quem compra paga R$ 3 a mais e quem vende fica com R$ 2 a menos. O que a soma 3 + 2 representa?",
          opcoes: [
              { texto: "O imposto por unidade", certa: true, porQue: "A cunha entre o preço pago e o recebido é exatamente o imposto: $27 - 22 = 5$." },
              { texto: "O peso morto", porQue: "O peso morto é o triângulo das trocas que deixaram de acontecer, não a diferença de preços." },
              { texto: "O lucro do governo por cliente", porQue: "Por unidade vendida, o governo recebe o imposto inteiro (R$ 5); a soma 3 + 2 mostra de onde ele sai." },
          ],
        },
      ],
    },
    {
      titulo: "Quem paga o pato",
      blocos: [
        {
          tipo: "p",
          texto:
            "Por que o comprador pagou 60% no exemplo? Porque a oferta reage mais ao preço (cada real muda a quantidade ofertada em 3) do que a demanda (cada real muda a quantidade demandada em 2). Quem tem mais saída, foge; quem tem menos, paga.",
        },
        {
          tipo: "formula",
          tex: "\\text{parte do comprador} = \\frac{\\text{sensibilidade da oferta}}{\\text{sensibilidade da oferta} + \\text{sensibilidade da demanda}} = \\frac{3}{3 + 2} = 60\\%",
          legenda: "Sensibilidade aqui é quanto a quantidade muda quando o preço muda R$ 1 (o número que multiplica $P$ em cada curva).",
        },
        {
          tipo: "tabela",
          cabecalho: ["Mercado", "Quem é pouco sensível", "Quem arca com mais"],
          linhas: [
            ["Cigarro", "quem compra (vício, poucas alternativas)", "o fumante"],
            ["Remédio de uso contínuo", "quem compra", "o paciente"],
            ["Iate de luxo", "quem compra tem muitas alternativas de lazer", "quem fabrica"],
            ["Terra para plantar", "quem vende (a terra não sai do lugar)", "o dono da terra"],
          ],
        },
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Não importa quem recolhe",
          texto: [
            "Se a lei mandasse o comprador recolher os R$ 5, a demanda desceria R$ 5 em vez de a oferta subir. O resultado final seria o mesmo: comprador paga 27 no total, vendedor fica com 22. Quem assina o boleto não decide quem paga.",
          ],
        },
      ],
    },
    {
      titulo: "Subsídio: o imposto ao contrário",
      blocos: [
        {
          tipo: "p",
          texto:
            "No subsídio, o governo paga $s$ reais por unidade. Comprador paga menos, vendedor recebe mais, e a quantidade **passa** do equilíbrio. O gasto do governo, $s \\cdot Q_s$, é maior que a soma do que comprador e vendedor ganharam: as unidades a mais custam mais para produzir do que valem para quem compra. Também aparece peso morto.",
        },
        {
          tipo: "p",
          texto:
            "Isso não quer dizer que subsídio é sempre ruim. Se o bem gera benefício para terceiros (vacina, pesquisa, transporte público), o mercado sozinho produz pouco, e o subsídio pode corrigir isso. É assunto da aula de externalidades.",
        },
      ],
    },
    {
      titulo: "Preço máximo e preço mínimo",
      blocos: [
        {
          tipo: "p",
          texto:
            "Quando o governo **tabela** um preço, ele não muda as curvas: só proíbe negociar a outro preço. Se o **preço máximo** fica abaixo do equilíbrio, quem compra quer mais do que quem vende oferece. A diferença é a **falta**.",
        },
        {
          tipo: "diagrama",
          diagrama: "mercado",
          acao: "preco_maximo",
          titulo: "Experimente: tabelar abaixo e acima do equilíbrio",
          legenda: "A linha laranja é o preço fixado. Abaixo do equilíbrio, a quantidade vendida é a que os vendedores aceitam produzir; o resto da procura fica sem produto.",
        },
        {
          tipo: "lista",
          itens: [
            "**Falta e fila:** quem chega primeiro ou conhece alguém leva. O preço não sobe, mas o custo de conseguir o produto (tempo, deslocamento) sobe.",
            "**Mercado paralelo:** parte do produto é vendida por fora, acima da tabela.",
            "**Qualidade cai:** sem poder subir o preço, o vendedor corta custo onde dá. Aluguel tabelado por muito tempo costuma vir com prédios mal conservados.",
            "**Preço mínimo acima do equilíbrio** faz o oposto: sobra produto. O governo às vezes compra o excedente, como nos programas de garantia de preço agrícola.",
          ],
        },
        {
          tipo: "quadro",
          estilo: "obecon",
          titulo: "Salário mínimo: o modelo e a evidência",
          texto: [
            "No modelo de oferta e demanda, salário mínimo acima do equilíbrio é um preço mínimo no mercado de trabalho e geraria desemprego. Os estudos com dados mostram efeitos pequenos em muitos casos. Uma das explicações: empresas com poder para pagar menos do que o trabalho vale (monopsônio).",
            "David Card ganhou o Nobel de 2021 em parte por esse tipo de estudo. Na prova, o que se espera é saber o que o modelo prevê e reconhecer quando a questão pede a evidência ou uma hipótese do modelo que não vale.",
          ],
        },
        {
          tipo: "pare",
          pergunta: "Se o preço de equilíbrio do botijão de gás é R$ 100 e a lei fixa um preço máximo de R$ 120, o que acontece no mercado?",
          opcoes: [
            { texto: "Falta botijão e formam-se filas", porQue: "Falta só ocorre quando o teto fica *abaixo* do equilíbrio. A R$ 100, o mercado já respeita o teto de R$ 120." },
            { texto: "Nada muda: o mercado continua negociando a R$ 100", certa: true, porQue: "Um preço máximo acima do equilíbrio não restringe o mercado, pois o preço livre já está abaixo do teto." },
            { texto: "O preço sobe imediatamente para R$ 120", porQue: "O teto é um limite máximo, não um preço obrigatório; a R$ 120 sobraria gás e os vendedores baixariam de volta para R$ 100." },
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
            "Achar que o imposto inteiro vai para o preço. Só vai quando a demanda não reage nada ao preço.",
            "Achar que quem recolhe é quem paga.",
            "Confundir arrecadação (retângulo, vai para o governo) com peso morto (triângulo, some).",
            "Dizer que um preço máximo **acima** do equilíbrio causa falta. Ele não muda nada: o mercado já negocia abaixo do teto.",
            "Esquecer que, com imposto, há dois preços. Leia na questão qual deles ela pede.",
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
            "Contas com retas (achar $P_c$, $P_v$, arrecadação e peso morto) são comuns, e a prova gosta de pedir **a fração** do imposto que cada lado paga. Faça sempre o caminho do exemplo: escreva a oferta em função do preço pago e iguale.",
            "Também aparecem histórias de impostos que mudaram o comportamento das pessoas de um jeito que ninguém planejou. A pergunta, no fundo, é sempre a mesma: que troca deixou de acontecer, e quem tinha menos saída?",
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
            "Excedentes são áreas entre as curvas e o preço; trocas criam bem-estar.",
            "Imposto: $P_c$ sobe, $P_v$ cai, $Q$ cai. Arrecadação $= t \\cdot Q_t$; peso morto é o triângulo.",
            "Paga mais quem é menos sensível ao preço, não quem recolhe.",
            "Subsídio: quantidade acima do equilíbrio, gasto público maior que o ganho, peso morto.",
            "Preço máximo abaixo do equilíbrio: falta. Preço mínimo acima: sobra.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "eco-2-02-x1",
      enunciado: [
        "No mercado de um produto, $Q_d = 90 - 3P$ e $Q_s = 2P - 10$. O governo cria um imposto de R$ 5 por unidade, recolhido pelos vendedores.",
        "Quanto do imposto sai, por unidade, do bolso de quem compra, e quanto o governo arrecada?",
      ],
      alternativas: [
        {
          letra: "A",
          texto: "R$ 5 por unidade; R$ 150.",
          porQue: "Isso supõe que o preço sobe o imposto inteiro e que a quantidade não muda. Com o preço maior, quem compra leva menos, e quem vende absorve parte do imposto.",
        },
        { letra: "B", texto: "R$ 2 por unidade; R$ 120.", porQue: "Isso. O preço pago vai de 20 para 22, e a quantidade cai para 24: $5 \\cdot 24 = 120$." },
        {
          letra: "C",
          texto: "R$ 3 por unidade; R$ 120.",
          porQue: "A arrecadação está certa, mas R$ 3 é a parte de quem vende (de 20 para 17). Quem compra paga 22 em vez de 20.",
        },
        {
          letra: "D",
          texto: "R$ 2,50 por unidade; R$ 125.",
          porQue: "O imposto não se divide meio a meio. A divisão depende de quanto cada lado reage ao preço: aqui a demanda (3) reage mais que a oferta (2).",
        },
        {
          letra: "E",
          texto: "R$ 2 por unidade; R$ 150.",
          porQue: "A parte de quem compra está certa, mas a arrecadação usou a quantidade de antes (30). Com imposto, a quantidade negociada cai para 24.",
        },
      ],
      correta: "B",
      resolucao: [
        "Sem imposto: $90 - 3P = 2P - 10$, então $P^* = 20$ e $Q^* = 30$.",
        "Com imposto, quem vende fica com $P_c - 5$: $Q_s = 2(P_c - 5) - 10 = 2P_c - 20$.",
        "Igualando: $90 - 3P_c = 2P_c - 20$, então $P_c = 22$, $P_v = 17$ e $Q_t = 90 - 66 = 24$.",
        "Quem compra paga R$ 2 a mais; quem vende fica com R$ 3 a menos. Arrecadação: $5 \\cdot 24 = 120$. Alternativa **B**. Repare: a demanda reage mais (3) que a oferta (2), então quem vende arca com a maior parte.",
      ],
    },
    {
      id: "eco-2-02-x2",
      enunciado: [
        "O governo aumenta o imposto sobre cigarros. A lei manda os fabricantes recolherem o valor. Os estudos mostram que fumantes quase não mudam o consumo quando o preço muda.",
        "Quem tende a arcar com a maior parte do aumento?",
      ],
      alternativas: [
        { letra: "A", texto: "Os fabricantes, porque são eles que recolhem o imposto.", porQue: "Quem recolhe não decide quem paga. O que decide é quem tem menos alternativas diante do preço." },
        {
          letra: "B",
          texto: "Os fumantes, porque a demanda deles é pouco sensível ao preço.",
          porQue: "Isso. Como os fumantes continuam comprando mesmo com preço maior, os fabricantes conseguem repassar quase todo o imposto.",
        },
        { letra: "C", texto: "Meio a meio, porque o imposto é dividido entre os dois lados.", porQue: "Só seria meio a meio se os dois lados fossem igualmente sensíveis ao preço." },
        {
          letra: "D",
          texto: "O governo, porque a arrecadação cai quando o preço sobe.",
          porQue: "Com demanda pouco sensível, a quantidade quase não cai, então a arrecadação sobe. E quem arca com imposto são comprador e vendedor, não o governo.",
        },
        { letra: "E", texto: "Ninguém, porque a quantidade não muda e por isso não há peso morto.", porQue: "Pouco peso morto não quer dizer que ninguém paga. O imposto continua saindo de algum bolso: aqui, do fumante." },
      ],
      correta: "B",
      resolucao: [
        "A divisão do imposto depende da sensibilidade de cada lado, não de quem recolhe.",
        "Demanda pouco sensível (inelástica) significa que o fumante aceita pagar mais sem deixar de comprar. O preço pago sobe quase o imposto inteiro.",
        "Bônus: como a quantidade quase não cai, o peso morto é pequeno e a arrecadação é alta. É por isso que governos de todo o mundo tributam cigarro e combustível. Alternativa **B**.",
      ],
    },
    {
      id: "eco-2-02-x3",
      enunciado: [
        "Numa cidade, o aluguel de um apartamento de dois quartos se equilibraria em R$ 1.800. A prefeitura proíbe aluguel acima de R$ 1.200 para esse tipo de imóvel.",
        "Pelo modelo de oferta e demanda, o que se espera nos anos seguintes?",
      ],
      alternativas: [
        { letra: "A", texto: "Mais apartamentos para alugar, porque o aluguel ficou acessível.", porQue: "Aluguel mais barato atrai quem quer alugar, mas desanima quem oferece. A oferta não aumenta." },
        { letra: "B", texto: "Nada muda, porque o preço de equilíbrio continua R$ 1.800.", porQue: "O equilíbrio é proibido pela lei: a R$ 1.200 o mercado não chega a ele, e as quantidades se separam." },
        {
          letra: "C",
          texto: "Sobra de apartamentos vazios, porque os donos pedem mais do que a lei deixa.",
          porQue: "Sobra aparece com preço mínimo acima do equilíbrio. Teto abaixo do equilíbrio faz o contrário.",
        },
        {
          letra: "D",
          texto: "Falta de apartamentos: menos imóveis alugados, mais procura que oferta, filas, exigências e pior conservação.",
          porQue: "Isso. A R$ 1.200 a procura passa a oferta. A quantidade alugada é a que os donos aceitam oferecer, menor que antes, e a disputa vai para outros canais.",
        },
        { letra: "E", texto: "Mais imóveis alugados, porque mais gente consegue pagar.", porQue: "Mais gente quer alugar, mas só se aluga o que os donos oferecem. A quantidade negociada cai." },
      ],
      correta: "D",
      resolucao: [
        "O teto (R$ 1.200) está abaixo do equilíbrio (R$ 1.800), então ele vale.",
        "A esse preço, a quantidade demandada sobe e a ofertada cai. A negociada é a menor das duas, a ofertada: menos imóveis alugados do que antes.",
        "A diferença entre procura e oferta é a falta. Como o preço não pode subir, a disputa aparece como fila, exigência de fiador, pagamento por fora e menos manutenção. Alternativa **D**.",
      ],
    },
    {
      id: "eco-2-02-x4",
      enunciado: [
        "No mercado de ingressos de um festival, a demanda é $P = 80 - Q$ e a oferta é $P = 20 + Q$, com $P$ em reais e $Q$ em milhares de ingressos.",
        "No equilíbrio sem imposto, qual é o **excedente do consumidor**?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 450 mil", porQue: "Isso. No equilíbrio $80 - Q = 20 + Q \\Rightarrow Q = 30$ e $P = 50$. O triângulo do consumidor tem base 30 e altura $80 - 50 = 30$: $\\tfrac{1}{2} \\cdot 30 \\cdot 30 = 450$ mil." },
        { letra: "B", texto: "R$ 900 mil", porQue: "Você calculou base vezes altura ($30 \\cdot 30 = 900$) sem dividir por 2. A área do triângulo é metade do retângulo." },
        { letra: "C", texto: "R$ 1.500 mil", porQue: "R$ 1.500 mil ($50 \\cdot 30$) é o valor total pago pelos ingressos, não o excedente acima do preço pago." },
        { letra: "D", texto: "R$ 300 mil", porQue: "A altura do triângulo do consumidor vai do preço de equilíbrio (50) até o topo da demanda (80), ou seja, 30, não 20." },
        { letra: "E", texto: "R$ 225 mil", porQue: "Confira a base: no equilíbrio $Q = 30$ (e não 15), então $\\tfrac{1}{2} \\cdot 30 \\cdot 30 = 450$ mil." },
      ],
      correta: "A",
      resolucao: [
        "Equilíbrio: $80 - Q = 20 + Q \\Rightarrow 2Q = 60 \\Rightarrow Q^* = 30$ mil ingressos e $P^* = 50$ reais.",
        "O excedente do consumidor é o triângulo entre o preço máximo da demanda ($P = 80$ quando $Q = 0$) e o preço de equilíbrio ($P = 50$), com base $Q = 30$.",
        "Área: $\\tfrac{1}{2} \\cdot 30 \\cdot (80 - 50) = \\tfrac{1}{2} \\cdot 30 \\cdot 30 = 450$ mil reais. Alternativa **A**.",
      ],
    },
    {
      id: "eco-2-02-x5",
      enunciado: [
        "No mercado de leite de uma região, $Q_d = 120 - 2P$ e $Q_s = 2P$, com $P$ em reais por litro e $Q$ em milhares de litros. O governo cria um imposto de R$ 8 por litro.",
        "Qual é o **peso morto** gerado por esse imposto, e o resultado mudaria se o imposto fosse cobrado do comprador em vez do vendedor?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 32 mil; não muda quem paga nem o peso morto.", porQue: "Isso. Sem imposto: $P = 30, Q = 60$. Com $t = 8$: $P_c = 34, P_v = 26, Q_t = 52$. Peso morto: $\\tfrac{1}{2} \\cdot 8 \\cdot (60 - 52) = 32$ mil, igual dos dois lados." },
        { letra: "B", texto: "R$ 64 mil; não muda quem paga nem o peso morto.", porQue: "Você esqueceu o fator $\\tfrac{1}{2}$ na área do triângulo ($8 \\cdot 8 = 64$, metade dá 32 mil)." },
        { letra: "C", texto: "R$ 32 mil; se o comprador recolhesse, ele pagaria o imposto inteiro.", porQue: "O peso morto está certo, mas quem recolhe na lei não altera a divisão econômica do imposto." },
        { letra: "D", texto: "R$ 416 mil; não muda quem paga nem o peso morto.", porQue: "R$ 416 mil ($8 \\cdot 52$) é a arrecadação do governo (o retângulo), não o peso morto (o triângulo)." },
        { letra: "E", texto: "R$ 16 mil; mudaria apenas a quantidade negociada.", porQue: "A queda na quantidade é $60 - 52 = 8$ (não 4), então $\\tfrac{1}{2} \\cdot 8 \\cdot 8 = 32$ mil, e nada muda trocando quem recolhe." },
      ],
      correta: "A",
      resolucao: [
        "Sem imposto: $120 - 2P = 2P \\Rightarrow P^* = 30$ e $Q^* = 60$.",
        "Com imposto de R$ 8: $Q_s = 2(P_c - 8) = 2P_c - 16$. Igualando: $120 - 2P_c = 2P_c - 16 \\Rightarrow 4P_c = 136 \\Rightarrow P_c = 34$, $P_v = 26$ e $Q_t = 52$.",
        "Peso morto: $\\tfrac{1}{2} \\cdot t \\cdot (Q^* - Q_t) = \\tfrac{1}{2} \\cdot 8 \\cdot (60 - 52) = 32$ mil reais. Cobrar do comprador dá exatamente a mesma cunha e o mesmo peso morto. Alternativa **A**.",
      ],
    },
  ],
};
