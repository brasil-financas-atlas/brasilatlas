import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "eco-7-01",
  titulo: "Banco Central, Selic e inflação",
  chamada:
    "A cada 45 dias, nove pessoas numa sala em Brasília decidem um número que muda o preço do financiamento do carro, o rendimento da poupança e o valor do dólar. Por que subir juros segura a inflação, e por que o efeito demora meses para chegar?",
  minutosLeitura: 16,
  resumoParaIA:
    "Banco Central busca estabilidade de preços no regime de metas de inflação: CMN define a meta (3% a.a., tolerância de 1,5 p.p.) e o Copom (8 reuniões/ano) fixa a meta da Selic. Autonomia formal desde a LC 179/2021. Transmissão da Selic: crédito mais caro e renda fixa mais atraente reduzem consumo e investimento; real se valoriza e barateia importados; expectativas ancoradas; defasagem de 6 a 18 meses. Juro alto desacelera a inflação, não baixa o nível de preços. Regra de Taylor: i = r* + pi + 0,5(pi - meta) + 0,5 hiato. Juro real (Fisher): (1 + i) = (1 + r)(1 + pi); Selic 12% e inflação 5% dão real ~6,7%. Choque de oferta (alimento, energia) sobe preços e reduz produto; BC reage a efeitos secundários. Plano Real (1994) e URV venceram a hiperinflação.",
  diagramas: ["selic"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Juro é o preço do tempo",
          texto: [
            "A Selic é a taxa que serve de base para todos os outros juros da economia. Subir os juros torna mais caro comprar agora e mais vantajoso esperar. Com menos gente comprando, fica mais difícil reajustar preços, e a inflação desacelera.",
            "Tudo isso leva tempo: o efeito máximo sobre a inflação costuma aparecer entre **6 e 18 meses** depois da decisão. Por isso o Banco Central decide olhando para a inflação **esperada**, não para a de hoje.",
          ],
        },
      ],
    },
    {
      titulo: "Quem decide o quê",
      blocos: [
        {
          tipo: "tabela",
          cabecalho: ["Quem", "O que faz"],
          linhas: [
            ["Conselho Monetário Nacional (CMN)", "define a **meta de inflação**: hoje 3% ao ano, com tolerância de 1,5 ponto para cima ou para baixo"],
            ["Copom (Comitê de Política Monetária do BC)", "reúne-se 8 vezes por ano e fixa a **meta da Selic** para perseguir a meta de inflação"],
            ["Banco Central", "compra e vende títulos públicos todos os dias para manter a Selic na meta"],
            ["IBGE", "mede a inflação oficial, o IPCA"],
          ],
        },
        {
          tipo: "p",
          texto:
            "Desde a **Lei Complementar 179, de 2021**, o BC tem autonomia formal: presidente e diretores têm mandatos fixos, que não coincidem com o do presidente da República. A ideia é proteger a política de juros de pressões de curto prazo, como baixar juros às vésperas de uma eleição.",
        },
      ],
    },
    {
      titulo: "Da Selic à inflação",
      blocos: [
        {
          tipo: "p",
          texto: "A decisão do Copom chega aos preços por vários canais ao mesmo tempo:",
        },
        {
          tipo: "lista",
          itens: [
            "**Crédito:** bancos repassam a Selic aos juros de empréstimos, cartão e financiamento. Comprar a prazo fica caro.",
            "**Poupança e investimento:** a renda fixa passa a pagar mais. Vale a pena adiar o consumo e as empresas adiam projetos.",
            "**Câmbio:** juro alto atrai dinheiro de fora; o real se valoriza; produtos importados e insumos ficam mais baratos.",
            "**Expectativas:** se as pessoas acreditam que o BC vai segurar a inflação, reajustam menos salários e preços. É o canal mais barato e depende de **credibilidade**.",
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "selic",
          acao: "selic_sobe",
          titulo: "Experimente: o caminho da decisão do Copom",
          legenda:
            "Os elos acendem em sequência. Troque para \"Cortar a Selic\" e veja tudo inverter. Do lado, a regra de Taylor sugere um nível de juro para cada inflação e hiato.",
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Juro alto não baixa preço, segura a alta",
          texto: [
            "Inflação é a **velocidade** com que os preços sobem. Se a inflação cai de 8% para 4%, os preços continuam subindo, só mais devagar. Preços caindo de forma geral é **deflação**, que o BC também quer evitar: as pessoas adiam compras esperando preços menores e a economia trava.",
          ],
        },
        {
          tipo: "pare",
          pergunta: "O Copom sobe a Selic hoje. Quando o efeito máximo sobre a inflação costuma aparecer?",
          opcoes: [
              { texto: "Na semana seguinte", porQue: "Crédito, consumo e preços levam tempo para reagir." },
              { texto: "Entre 6 e 18 meses depois", certa: true, porQue: "Por isso o BC decide olhando a inflação esperada, não a de hoje." },
          ],
        },
      ],
    },
    {
      titulo: "Quanto de juro? A regra de Taylor",
      blocos: [
        {
          tipo: "p",
          texto:
            "John Taylor propôs em 1993 uma regra simples que descreve bem como muitos bancos centrais agem. O juro sobe mais que um para um com a inflação e reage também ao **hiato do produto**, a distância entre o PIB e o que a economia consegue produzir sem pressionar preços.",
        },
        {
          tipo: "formula",
          tex: "i = r^* + \\pi + 0{,}5\\,(\\pi - \\pi^{\\text{meta}}) + 0{,}5\\,h",
          legenda: "$r^*$: juro real neutro (nem estimula nem freia). $\\pi$: inflação esperada. $h$: hiato do produto, positivo quando a economia está aquecida.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo",
          passos: [
            { texto: "Juro neutro real de 5%, inflação esperada de 6%, meta de 3%, economia 1% acima do potencial." },
            { texto: "Aplicando a regra:", tex: "i = 5 + 6 + 0{,}5 \\cdot (6 - 3) + 0{,}5 \\cdot 1 = 13\\%" },
            { texto: "Se a inflação esperada caísse para a meta e o hiato fechasse, a regra pediria $5 + 3 = 8\\%$: o juro neutro mais a inflação." },
          ],
        },
      ],
    },
    {
      titulo: "Juro nominal e juro real",
      blocos: [
        {
          tipo: "p",
          texto:
            "O que freia a economia é o **juro real**, o que sobra acima da inflação. Uma Selic de 12% com inflação de 11% quase não pesa; com inflação de 3%, pesa muito.",
        },
        {
          tipo: "formula",
          tex: "1 + i = (1 + r)(1 + \\pi) \\quad\\Rightarrow\\quad r = \\frac{1 + i}{1 + \\pi} - 1",
          legenda: "Selic de 12% e inflação de 5%: $r = 1{,}12 / 1{,}05 - 1 \\approx 6{,}7\\%$. A conta de cabeça ($12 - 5 = 7$) só é boa para números pequenos.",
        },
        {
          tipo: "pare",
          pergunta: "No Brasil, se a inflação cai de 8% ao ano para 4% ao ano após uma alta da Selic, o que aconteceu com os preços em geral?",
          opcoes: [
            { texto: "Os preços caíram pela metade", porQue: "Inflação menor não significa queda de preços; significa que os preços continuam subindo, só que mais devagar." },
            { texto: "Os preços continuaram subindo, mas num ritmo menor", certa: true, porQue: "Inflação é a velocidade de alta dos preços: cair de 8% para 4% é desaceleração (desinflação), não deflação." },
            { texto: "O país entrou em deflação", porQue: "Deflação só existe quando a taxa de inflação fica negativa (abaixo de 0%)." },
          ],
        },
      ],
    },
    {
      titulo: "Choques de oferta",
      blocos: [
        {
          tipo: "p",
          texto:
            "Nem toda inflação vem de demanda forte. Uma seca que encarece o feijão ou uma alta do petróleo empurram preços para cima **e** reduzem a produção. Subir juros não faz chover; o BC costuma olhar através do choque inicial e agir se ele começar a contaminar outros preços e as expectativas (os **efeitos secundários**).",
        },
        {
          tipo: "quadro",
          estilo: "historia",
          titulo: "Hiperinflação e o Plano Real",
          texto: [
            "Entre 1980 e 1994 o Brasil teve inflação acima de 100% ao ano quase sempre, e passou de 2.000% em 1993. Os preços eram remarcados várias vezes por mês e o salário perdia valor antes do fim do mês.",
            "O Plano Real criou primeiro uma unidade de conta estável, a **URV**, em que preços e salários passaram a ser expressos enquanto a moeda velha continuava circulando. Em julho de 1994, a URV virou o real. Ao reorganizar as expectativas antes de trocar a moeda, o plano conseguiu o que vários planos anteriores, com congelamento de preços, não conseguiram.",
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
            "Achar que o Copom define a meta de inflação. Quem define é o CMN; o Copom define a Selic.",
            "Esperar efeito imediato: a política monetária age com defasagem.",
            "Confundir inflação baixa com preços caindo.",
            "Usar o juro nominal onde a questão pede o real.",
            "Esquecer o canal do câmbio: juro alto valoriza o real e barateia importados.",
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
            "Trechos de comunicados do Copom ou do site do BC pedindo para interpretar uma decisão; perguntas sobre por que a autonomia ajuda; contas com a regra de Taylor ou com a equação de Fisher.",
            "Um padrão comum: identificar qual instituição faz o quê (CMN, BC, Copom, CVM, B3, BNDES). Vale ter a tabela desta aula na cabeça.",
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
            "CMN define a meta de inflação; Copom fixa a Selic, 8 vezes por ano.",
            "Selic alta: crédito caro, consumo e investimento menores, real mais forte, expectativas ancoradas, inflação menor depois de 6 a 18 meses.",
            "Regra de Taylor: $i = r^* + \\pi + 0{,}5(\\pi - \\pi^{\\text{meta}}) + 0{,}5\\,h$.",
            "Juro real: $(1 + i)/(1 + \\pi) - 1$.",
            "Choque de oferta pede cautela; o BC age sobre os efeitos secundários.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "eco-7-01-x1",
      enunciado: [
        "Use a regra de Taylor $i = r^* + \\pi + 0{,}5(\\pi - \\pi^{\\text{meta}}) + 0{,}5\\,h$ com juro neutro real de 4%, inflação esperada de 6%, meta de 3% e economia 2% acima do potencial.",
        "Que taxa de juros a regra sugere?",
      ],
      alternativas: [
        { letra: "A", texto: "10%", porQue: "Isso é $r^* + \\pi$. Falta a reação à inflação acima da meta e ao hiato." },
        { letra: "B", texto: "11,5%", porQue: "Incluiu o desvio da meta ($0{,}5 \\cdot 3$), mas esqueceu o hiato ($0{,}5 \\cdot 2$)." },
        { letra: "C", texto: "12,5%", porQue: "Isso: $4 + 6 + 1{,}5 + 1 = 12{,}5$." },
        { letra: "D", texto: "15%", porQue: "Os desvios entram multiplicados por 0,5, não somados inteiros." },
        { letra: "E", texto: "8,5%", porQue: "A inflação esperada entra inteira na regra, além do desvio da meta." },
      ],
      correta: "C",
      resolucao: [
        "$i = 4 + 6 + 0{,}5 \\cdot (6 - 3) + 0{,}5 \\cdot 2$.",
        "$i = 4 + 6 + 1{,}5 + 1 = 12{,}5\\%$. Alternativa **C**.",
      ],
    },
    {
      id: "eco-7-01-x2",
      enunciado: ["O Copom sobe a Selic em 1 ponto percentual. Qual dos efeitos abaixo **não** se espera dessa decisão?"],
      alternativas: [
        { letra: "A", texto: "Financiamentos de imóveis e carros ficam mais caros.", porQue: "É esperado: os bancos repassam a Selic aos juros dos empréstimos." },
        { letra: "B", texto: "Aplicações em renda fixa passam a render mais.", porQue: "É esperado: CDB e Tesouro Selic acompanham a taxa." },
        { letra: "C", texto: "O real se desvaloriza e os produtos importados ficam mais caros.", porQue: "Isso. Juro maior atrai dinheiro de fora e tende a valorizar o real, barateando importados. O efeito descrito é o contrário." },
        { letra: "D", texto: "Algumas empresas adiam a compra de máquinas.", porQue: "É esperado: investir com dinheiro emprestado fica mais caro, e aplicar o dinheiro fica mais atraente." },
        { letra: "E", texto: "A inflação desacelera alguns meses depois.", porQue: "É o objetivo da decisão, com a defasagem típica." },
      ],
      correta: "C",
      resolucao: [
        "Subir a Selic encarece o crédito (A), aumenta o rendimento da renda fixa (B), desestimula investimento (D) e, com tempo, reduz a inflação (E).",
        "No câmbio, juros maiores atraem capital estrangeiro: o real tende a **se valorizar**, e os importados ficam mais baratos. A alternativa **C** descreve o oposto.",
      ],
    },
    {
      id: "eco-7-01-x3",
      enunciado: ["Uma aplicação rende 12% ao ano e a inflação do período é de 5%. Qual o rendimento real?"],
      alternativas: [
        { letra: "A", texto: "7%", porQue: "É a aproximação $12 - 5$. A conta exata divide: $1{,}12 / 1{,}05$." },
        { letra: "B", texto: "Cerca de 6,7%", porQue: "Isso: $1{,}12 / 1{,}05 - 1 \\approx 0{,}0667$." },
        { letra: "C", texto: "17%", porQue: "A inflação reduz o rendimento real; não se soma a ele." },
        { letra: "D", texto: "Cerca de 2,4%", porQue: "Isso é $12 / 5$, uma razão entre taxas que não tem significado aqui." },
        { letra: "E", texto: "12%", porQue: "12% é o rendimento nominal, antes de descontar a alta de preços." },
      ],
      correta: "B",
      resolucao: [
        "Pela equação de Fisher: $1 + r = \\dfrac{1{,}12}{1{,}05} \\approx 1{,}0667$.",
        "Rendimento real de cerca de **6,7%**. A aproximação de 7% superestima um pouco. Alternativa **B**.",
      ],
    },
    {
      id: "eco-7-01-x4",
      enunciado: [
        "No regime brasileiro de metas de inflação, qual alternativa associa corretamente cada instituição ao seu papel?",
      ],
      alternativas: [
        { letra: "A", texto: "O Copom define a meta de inflação, e o IBGE define a meta da Selic.", porQue: "Os papéis estão trocados: o IBGE mede o IPCA, e o Copom define a meta da Selic (não a meta de inflação)." },
        { letra: "B", texto: "O CMN define a meta de inflação, o Copom define a meta da Selic e o IBGE mede o IPCA.", porQue: "Isso. O Conselho Monetário Nacional fixa a meta, o Copom decide a Selic 8 vezes por ano para persegui-la e o IBGE apura o IPCA." },
        { letra: "C", texto: "O Banco Central mede o IPCA e o CMN opera diariamente no mercado de títulos públicos.", porQue: "Quem mede o IPCA é o IBGE, e quem opera diariamente para manter a Selic na meta é o próprio Banco Central." },
        { letra: "D", texto: "O presidente da República altera a Selic a cada 45 dias após consultar o Copom.", porQue: "O Copom (do Banco Central, com autonomia formal pela LC 179/2021) decide a Selic de forma independente." },
        { letra: "E", texto: "O IBGE define a meta de inflação e o CMN escolhe a taxa de câmbio fixa.", porQue: "O IBGE calcula índices estatísticos (como o IPCA), sem definir metas de política econômica." },
      ],
      correta: "B",
      resolucao: [
        "No arranjo institucional brasileiro: o **CMN** define a meta de inflação; o **Copom** (do Banco Central) fixa a meta da Selic 8 vezes por ano; o **Banco Central** opera títulos para manter a Selic na meta; e o **IBGE** calcula o IPCA. Alternativa **B**.",
      ],
    },
    {
      id: "eco-7-01-x5",
      enunciado: [
        "Uma seca severa reduz a safra de alimentos e faz o preço do arroz e do feijão disparar, derrubando também a produção agrícola do trimestre.",
        "Como a política monetária costuma tratar esse **choque de oferta**?",
      ],
      alternativas: [
        { letra: "A", texto: "Subindo a Selic imediatamente para fazer chover mais e recompor a safra no mês seguinte.", porQue: "Juro alto atua sobre a demanda e com defasagem de meses; não resolve uma seca nem recompõe a oferta agrícola." },
        { letra: "B", texto: "Olhando através do impacto inicial temporário, mas agindo se o choque contaminar outros preços e as expectativas (efeitos secundários).", porQue: "Isso. O BC não evita o choque inicial na comida, mas precisa agir se ele espalhar reajustes para o resto da economia e desancorar expectativas." },
        { letra: "C", texto: "Congelando por lei o preço do arroz e do feijão, como foi feito com sucesso antes do Plano Real.", porQue: "Os congelamentos antes do Plano Real geraram desabastecimento e não resolveram a inflação; o Plano Real funcionou ao reorganizar expectativas com a URV." },
        { letra: "D", texto: "Zerando a Selic para compensar a queda da produção agrícola, mesmo que as expectativas de inflação disparem.", porQue: "Cortar juros com expectativas de inflação desancoradas alimenta ainda mais a alta generalizada de preços." },
        { letra: "E", texto: "Nunca reagindo a choques de oferta, pois eles jamais afetam a inflação dos outros bens.", porQue: "Choques de oferta podem gerar efeitos secundários sobre salários, contratos e expectativas, exigindo resposta do BC." },
      ],
      correta: "B",
      resolucao: [
        "Um choque de oferta negativo eleva preços e reduz a produção ao mesmo tempo, criando um dilema para o Banco Central.",
        "A prática padrão é tolerar o efeito direto e temporário sobre os itens atingidos, mas reagir com juros caso o choque gere **efeitos secundários** (contaminação de outros preços e desancoragem das expectativas). Alternativa **B**.",
      ],
    },
  ],
};
