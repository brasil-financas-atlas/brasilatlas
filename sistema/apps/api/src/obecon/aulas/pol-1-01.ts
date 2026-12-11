import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "pol-1-01",
  titulo: "Como avaliar uma proposta econômica",
  chamada:
    "\"Vou baixar o preço da gasolina.\" \"Vou acabar com o imposto da cesta básica.\" \"Vou dar um auxílio para quem ganha pouco.\" Toda campanha tem propostas assim. Esta aula não diz em quem votar: ela dá cinco perguntas que servem para avaliar qualquer proposta, de qualquer lado.",
  minutosLeitura: 15,
  resumoParaIA:
    "Cinco perguntas para avaliar uma proposta econômica, sem tomar partido: 1) que problema ela resolve e como saber se resolveu; 2) quem ganha e quem paga (incidência: quem arca com um imposto ou recebe um subsídio depende de quem é menos sensível ao preço, não de quem a lei aponta); 3) quanto custa e de onde vem o dinheiro (todo gasto sai de imposto, de dívida, que é imposto futuro, ou de corte em outro gasto; restrição orçamentária); 4) que comportamento muda (incentivos, efeitos não intencionais: preço tabelado abaixo do equilíbrio gera falta, fila e mercado paralelo); 5) que evidência existe (experimentos, comparação com outros lugares, avaliação de políticas). Distinguir economia positiva (o que acontece, testável) de normativa (o que deveria acontecer, depende de valores). Transferência focada nos mais pobres reduz desigualdade (Gini) com menos custo do que benefício para todos.",
  diagramas: ["mercado", "lorenz"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Fato e valor",
          texto: [
            "Duas pessoas podem concordar sobre **o que uma proposta faz** e discordar sobre **se ela é boa**. A primeira parte é **economia positiva**: dá para testar com dados. A segunda é **economia normativa**: depende de valores, como quanto pesa a igualdade contra o crescimento.",
            "As cinco perguntas desta aula são da primeira parte. Elas não decidem o seu voto; ajudam você a saber exatamente no que está votando.",
          ],
        },
      ],
    },
    {
      titulo: "1. Que problema ela resolve?",
      blocos: [
        {
          tipo: "p",
          texto:
            "Uma boa proposta diz qual problema ataca e como vamos saber se deu certo. \"Melhorar a educação\" é um desejo; \"aumentar a proporção de alunos do 5º ano que leem com fluência\" é uma meta que dá para medir. Desconfie de proposta que não tem como falhar: se nada pode mostrar que ela deu errado, também nada mostra que deu certo.",
        },
      ],
    },
    {
      titulo: "2. Quem ganha e quem paga?",
      blocos: [
        {
          tipo: "p",
          texto:
            "Toda proposta muda quem fica com quanto. O detalhe é que **quem a lei aponta nem sempre é quem paga**. Se o governo zera o imposto de um alimento, o preço na prateleira cai o imposto inteiro? Só se os vendedores não puderem segurar parte da redução. Quanto menos sensível ao preço for quem compra, maior a parte que fica com quem vende.",
        },
        {
          tipo: "quadro",
          estilo: "exemplo",
          titulo: "Isenção de imposto num alimento",
          texto: [
            "Se as famílias continuam comprando arroz mais ou menos igual a qualquer preço (demanda pouco sensível), uma parte da isenção pode virar margem dos vendedores, e o preço cai menos que o imposto. Se há muita concorrência entre vendedores, a redução chega mais inteira ao consumidor. A pergunta certa não é \"tirou o imposto?\", mas \"quanto do imposto saiu do preço?\".",
          ],
        },
        {
          tipo: "pare",
          pergunta: "O governo cria um imposto e diz que \"quem vai pagar são as empresas\". O que decide quem paga de verdade?",
          opcoes: [
            { texto: "O que está escrito na lei", porQue: "A lei diz quem recolhe. Quem arca depende de como compradores e vendedores reagem ao preço." },
            { texto: "Quem é menos sensível ao preço", certa: true, porQue: "Quem tem menos alternativas absorve mais do imposto. É a incidência, vista na aula de impostos." },
            { texto: "Quem tem mais dinheiro", porQue: "Ter mais dinheiro não define a incidência; o que define é quanto cada lado consegue fugir do preço novo." },
          ],
        },
      ],
    },
    {
      titulo: "3. Quanto custa e de onde vem o dinheiro?",
      blocos: [
        {
          tipo: "p",
          texto:
            "O governo também tem orçamento. Todo real gasto sai de um destes três lugares, e uma proposta séria diz qual:",
        },
        {
          tipo: "lista",
          itens: [
            "**Imposto novo ou maior** agora;",
            "**Dívida**, que é imposto no futuro, com juros;",
            "**Corte em outro gasto**, e aí é preciso dizer qual.",
          ],
        },
        {
          tipo: "formula",
          tex: "\\text{gastos} - \\text{receitas} = \\text{déficit} \\;\\Rightarrow\\; \\text{dívida nova}",
          legenda: "Se a proposta aumenta gasto ou corta imposto sem dizer de onde vem o dinheiro, a conta fecha com mais dívida.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: quanto custa um auxílio",
          passos: [
            { texto: "Proposta: um auxílio de R$ 200 por mês para 10 milhões de pessoas." },
            { texto: "Custo por ano:", tex: "200 \\times 10\\,000\\,000 \\times 12 = 24 \\text{ bilhões de reais}" },
            { texto: "Agora a pergunta 3: esses R$ 24 bilhões vêm de imposto, de dívida ou de corte? E a pergunta 2: quem recebe é mesmo quem a proposta quer atingir? Um auxílio só para as famílias mais pobres reduz mais a desigualdade, por real gasto, do que um auxílio para todos." },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "lorenz",
          acao: "brasil",
          titulo: "Experimente: transferir renda e ver o Gini",
          legenda: "Passe renda dos 20% mais ricos para os 20% mais pobres e veja quanto o Gini cai. É o efeito que uma transferência bem focada tenta produzir.",
        },
      ],
    },
    {
      titulo: "4. Que comportamento muda?",
      blocos: [
        {
          tipo: "p",
          texto:
            "As pessoas reagem às regras. Muitas propostas falham não pelo que dizem, mas pelo que fazem as pessoas mudarem. O caso clássico é tabelar preço abaixo do equilíbrio: o preço fica baixo no papel, mas some produto da prateleira.",
        },
        {
          tipo: "diagrama",
          diagrama: "mercado",
          acao: "preco_maximo",
          titulo: "Experimente: tabelar um preço abaixo do mercado",
          legenda: "Mova o preço fixado para baixo do equilíbrio e veja a falta crescer. Fila, venda por fora e produto pior costumam aparecer junto.",
        },
        {
          tipo: "tabela",
          cabecalho: ["Proposta", "Reação provável a investigar"],
          linhas: [
            ["Tabelar o preço do aluguel", "menos imóveis para alugar e pior conservação"],
            ["Subsidiar a gasolina", "mais carro na rua, mais poluição, gasto público que cresce com o preço do petróleo"],
            ["Imposto alto sobre um produto", "contrabando e compra em outro estado ou país"],
            ["Benefício que acaba de repente acima de uma renda", "gente evitando ganhar um pouco mais para não perder o benefício"],
          ],
        },
        {
          tipo: "pare",
          pergunta: "Uma cidade proíbe vender gás de cozinha acima de um preço bem menor que o de mercado. O que se espera nas semanas seguintes?",
          opcoes: [
            { texto: "Mais gás à venda, porque ficou barato", porQue: "O preço baixo anima quem compra, mas desanima quem vende: a oferta não aumenta." },
            { texto: "Falta de gás, filas e venda por fora", certa: true, porQue: "Com preço máximo abaixo do equilíbrio, querem comprar mais do que se oferece. A diferença aparece como falta." },
            { texto: "Nada muda", porQue: "Só não mudaria se o teto estivesse acima do preço de mercado." },
          ],
        },
      ],
    },
    {
      titulo: "5. Que evidência existe?",
      blocos: [
        {
          tipo: "p",
          texto:
            "Muitas políticas já foram testadas em algum lugar. Antes de acreditar ou de rejeitar, procure:",
        },
        {
          tipo: "lista",
          itens: [
            "**Experimentos:** sortear quem recebe uma política e comparar com quem não recebeu. Esther Duflo, Abhijit Banerjee e Michael Kremer ganharam o Nobel de 2019 testando assim políticas contra a pobreza.",
            "**Comparações naturais:** uma regra que mudou numa cidade e não na vizinha. David Card, Joshua Angrist e Guido Imbens ganharam o Nobel de 2021 por métodos desse tipo.",
            "**Avaliações oficiais:** órgãos como o IPEA, o TCU e universidades publicam avaliações de programas.",
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Correlação não é causa",
          texto: [
            "\"Desde que a política começou, o desemprego caiu\" não prova que a política derrubou o desemprego: o mundo inteiro pode ter melhorado ao mesmo tempo. A pergunta é sempre: comparado com o quê?",
          ],
        },
      ],
    },
    {
      titulo: "Resumo",
      blocos: [
        {
          tipo: "lista",
          numerada: true,
          itens: [
            "Que problema resolve, e como saberemos se resolveu?",
            "Quem ganha e quem paga? (Quem a lei aponta nem sempre é quem paga.)",
            "Quanto custa e de onde vem o dinheiro: imposto, dívida ou corte?",
            "Que comportamento muda? Procure efeitos que ninguém planejou.",
            "Que evidência existe? Comparado com o quê?",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "pol-1-01-x1",
      enunciado: ["Uma proposta diz: \"vamos cortar impostos e aumentar os gastos com saúde, sem aumentar a dívida\". Pela pergunta 3, o que falta na proposta?"],
      alternativas: [
        { letra: "A", texto: "Dizer qual gasto será cortado para fechar a conta.", porQue: "Isso. Com menos receita e mais gasto, sem dívida nova, a única saída é cortar outro gasto, e a proposta não diz qual." },
        { letra: "B", texto: "Nada: cortar imposto sempre aumenta a arrecadação.", porQue: "Isso só acontece em casos específicos, com imposto muito alto. Não dá para supor sem evidência." },
        { letra: "C", texto: "Dizer quanto a inflação vai cair.", porQue: "A inflação não fecha a conta do orçamento dessa forma; a pergunta 3 é sobre de onde vem o dinheiro." },
        { letra: "D", texto: "Explicar quem são os médicos contratados.", porQue: "É um detalhe de execução. O buraco principal é de onde vem o dinheiro." },
        { letra: "E", texto: "Nada: o governo pode gastar o que quiser.", porQue: "O governo também tem restrição orçamentária: o que gasta além do que arrecada vira dívida." },
      ],
      correta: "A",
      resolucao: [
        "Gasto maior e receita menor aumentam o déficit. Sem dívida nova, o déficit precisa ser coberto por corte em outro gasto.",
        "A proposta não diz qual gasto cai, então a conta não fecha do jeito que está escrita. Alternativa **A**.",
      ],
    },
    {
      id: "pol-1-01-x2",
      enunciado: [
        "Um candidato propõe um auxílio de R$ 300 por mês para 5 milhões de famílias.",
        "Quanto custa por ano, e o que melhor mostraria se o auxílio reduziu a pobreza?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 1,5 bilhão; comparar a pobreza antes e depois.", porQue: "Faltou multiplicar pelos 12 meses. E antes e depois não separa o efeito do auxílio do resto do que aconteceu na economia." },
        { letra: "B", texto: "R$ 18 bilhões; comparar famílias parecidas que receberam e que não receberam.", porQue: "Isso. $300 \\times 5$ milhões $\\times 12 = 18$ bilhões. E comparar grupos parecidos isola o efeito do auxílio." },
        { letra: "C", texto: "R$ 18 bilhões; ver se o desemprego caiu no ano.", porQue: "O custo está certo, mas o desemprego cai ou sobe por muitos motivos. Falta um grupo de comparação." },
        { letra: "D", texto: "R$ 180 bilhões; perguntar às famílias se gostaram.", porQue: "A conta multiplicou por 10 a mais. E gostar do auxílio não mede pobreza." },
        { letra: "E", texto: "R$ 3,6 bilhões; comparar com outro país.", porQue: "$300 \\times 5\\,000\\,000 \\times 12$ dá 18 bilhões. E outro país difere em muita coisa além do auxílio." },
      ],
      correta: "B",
      resolucao: [
        "Custo: $300 \\times 5\\,000\\,000 = 1{,}5$ bilhão por mês; $\\times 12 = 18$ bilhões por ano.",
        "Para saber o efeito, é preciso responder \"comparado com o quê?\": famílias parecidas que não receberam, idealmente por sorteio ou por uma regra que separa grupos quase iguais. Alternativa **B**.",
      ],
    },
    {
      id: "pol-1-01-x3",
      enunciado: ["Qual das frases abaixo é de **economia normativa**, e não positiva?"],
      alternativas: [
        { letra: "A", texto: "Um teto no preço do aluguel reduz o número de imóveis para alugar.", porQue: "É uma previsão que dá para testar com dados: economia positiva." },
        { letra: "B", texto: "O Bolsa Família reduziu a pobreza extrema no Brasil.", porQue: "É uma afirmação sobre fatos, verificável com dados (positiva), mesmo que alguém discorde do resultado." },
        { letra: "C", texto: "O governo deveria priorizar reduzir a desigualdade, mesmo que a economia cresça um pouco menos.", porQue: "Isso. \"Deveria\" e a escolha entre igualdade e crescimento dependem de valores: é economia normativa." },
        { letra: "D", texto: "Juros mais altos tendem a reduzir a inflação depois de alguns meses.", porQue: "É uma relação de causa e efeito testável: economia positiva." },
        { letra: "E", texto: "O imposto sobre cigarro é pago principalmente pelos fumantes.", porQue: "É uma afirmação sobre incidência, que dá para medir: economia positiva." },
      ],
      correta: "C",
      resolucao: [
        "Economia positiva descreve o que acontece e pode ser testada. Economia normativa diz o que deveria acontecer e depende de valores.",
        "Só a alternativa C traz um julgamento de valor (priorizar a igualdade mesmo com menos crescimento). Alternativa **C**.",
      ],
    },
  ],
};
