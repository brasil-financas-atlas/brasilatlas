import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "eco-5-01",
  titulo: "Vieses, aversão à perda e nudges",
  chamada:
    "O modelo de escolha racional supõe gente que calcula tudo. Gente de verdade usa atalhos, e esses atalhos erram de formas previsíveis. A economia comportamental estuda esses erros e como desenhar escolhas que ajudem as pessoas sem proibir nada.",
  minutosLeitura: 15,
  resumoParaIA:
    "Racionalidade limitada (Herbert Simon): pessoas usam heurísticas, atalhos que erram de forma sistemática. Vieses: custo afundado (continuar pelo que já gastou), ancoragem (preso ao primeiro número), falácia do jogador, viés de confirmação, efeito manada, viés do presente, excesso de confiança, enquadramento, contabilidade mental, efeito dotação. Teoria da perspectiva (Kahneman e Tversky): ponto de referência, perdas pesam ~2x mais que ganhos (aversão à perda), sensibilidade decrescente. Exemplo: aposta 50% ganhar 120 e 50% perder 80 tem valor esperado +20, mas com aversão à perda 2 vira 60 - 80 = -20 e é recusada. Nudge (Thaler e Sunstein): muda a arquitetura da escolha sem proibir nem mudar preço (opção padrão). Nobel: Kahneman 2002, Thaler 2017.",
  diagramas: ["prospect"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Erros previsíveis",
          texto: [
            "O ponto da economia comportamental não é que as pessoas são irracionais. É que os desvios do modelo racional são **sistemáticos**: vão sempre para o mesmo lado. E o que é previsível pode ser medido, modelado e usado para desenhar políticas melhores.",
          ],
        },
      ],
    },
    {
      titulo: "Racionalidade limitada",
      blocos: [
        {
          tipo: "p",
          texto:
            "Herbert Simon (Nobel de 1978) chamou de **racionalidade limitada** o fato de que ninguém tem tempo, informação e atenção para otimizar tudo. Usamos **heurísticas**, regras de bolso como \"compro a marca que conheço\". Quase sempre funcionam. Quando falham, falham do mesmo jeito: são os **vieses**.",
        },
        {
          tipo: "tabela",
          cabecalho: ["Viés", "O que é", "Exemplo"],
          linhas: [
            ["Custo afundado", "continuar por causa do que já gastou, que não volta", "terminar uma série chata porque \"já vi três temporadas\""],
            ["Ancoragem", "ficar preso ao primeiro número", "\"de R$ 499 por R$ 299\" parece barato, mesmo que R$ 299 seja o preço normal"],
            ["Falácia do jogador", "achar que o aleatório compensa", "\"deu cara cinco vezes, agora tem que dar coroa\""],
            ["Viés de confirmação", "dar peso só ao que confirma o que já acha", "ler só notícias que concordam com você"],
            ["Efeito manada", "fazer porque muitos fazem", "comprar a criptomoeda que todo mundo está comprando"],
            ["Viés do presente", "pesar demais o agora", "deixar para começar a poupar \"no mês que vem\", todo mês"],
            ["Excesso de confiança", "achar que sabe mais do que sabe", "a maioria dos motoristas se acha acima da média"],
            ["Enquadramento", "a forma de apresentar muda a escolha", "\"90% sobrevivem\" convence mais que \"10% morrem\""],
            ["Contabilidade mental", "tratar dinheiro de \"potes\" diferentes como coisas diferentes", "gastar fácil o dinheiro de um prêmio e economizar o do salário"],
            ["Efeito dotação", "valorizar mais o que já é seu", "pedir R$ 200 por um tênis que você não pagaria R$ 120 para comprar"],
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Custo afundado e custo de oportunidade",
          texto: [
            "O que já foi gasto e não volta não deve entrar na decisão: só o que vem pela frente. O custo que importa é o de **oportunidade**: o melhor uso alternativo do seu tempo e dinheiro **a partir de agora**.",
          ],
        },
        {
          tipo: "pare",
          pergunta: "Você pagou R$ 40 no ingresso e o filme está muito ruim. O que deve pesar na decisão de ficar?",
          opcoes: [
              { texto: "Os R$ 40 que já foram", porQue: "Esse dinheiro não volta, saia ou fique: é custo afundado." },
              { texto: "Só o que você ganha ou perde daqui para a frente", certa: true, porQue: "Compare a próxima hora no cinema com o melhor uso alternativo dela. É o custo de oportunidade." },
          ],
        },
      ],
    },
    {
      titulo: "Teoria da perspectiva",
      blocos: [
        {
          tipo: "p",
          texto:
            "Daniel Kahneman e Amos Tversky propuseram, em 1979, um modelo de como as pessoas avaliam riscos de verdade. Kahneman recebeu o Nobel de 2002 (Tversky já tinha morrido). Três ideias:",
        },
        {
          tipo: "lista",
          numerada: true,
          itens: [
            "**Ponto de referência:** julgamos ganhos e perdas em relação a onde estamos (ou esperávamos estar), não à riqueza total.",
            "**Aversão à perda:** perder dói mais do que ganhar a mesma quantia alegra. Nos experimentos, cerca de **duas vezes** mais.",
            "**Sensibilidade decrescente:** a diferença entre ganhar R$ 10 e R$ 20 parece maior que entre R$ 1.010 e R$ 1.020.",
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "prospect",
          acao: "ganho",
          titulo: "Experimente: o mesmo valor, ganho e perdido",
          legenda:
            "O ponto cheio é a quantia escolhida; o vazio é a mesma quantia do outro lado. Repare que a curva é mais íngreme do lado das perdas e vai ficando mais plana longe do zero.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: por que tanta gente recusa uma aposta favorável",
          passos: [
            { texto: "Uma moeda honesta: cara, você ganha R$ 120; coroa, você perde R$ 80." },
            { texto: "Valor esperado, a régua do modelo racional:", tex: "0{,}5 \\cdot 120 + 0{,}5 \\cdot (-80) = +20" },
            { texto: "Agora com aversão à perda: cada real perdido pesa 2.", tex: "0{,}5 \\cdot 120 - 0{,}5 \\cdot 2 \\cdot 80 = 60 - 80 = -20" },
            { texto: "A aposta tem valor esperado positivo, mas é sentida como negativa. A maioria recusa." },
          ],
        },
        {
          tipo: "p",
          texto:
            "A aversão à perda explica também o **efeito disposição** nas finanças: investidores vendem rápido as ações que subiram (para garantir o ganho) e seguram as que caíram (para não \"realizar\" a perda), o oposto do que costuma ser sensato.",
        },
      ],
    },
    {
      titulo: "Nudges: arquitetura da escolha",
      blocos: [
        {
          tipo: "p",
          texto:
            "Se as pessoas são influenciadas pela forma como as opções aparecem, quem desenha a escolha tem poder. Richard Thaler (Nobel de 2017) e Cass Sunstein chamaram de **nudge** (empurrãozinho) a mudança no jeito de apresentar uma escolha que muda o comportamento **sem proibir nada e sem mexer no preço**.",
        },
        {
          tipo: "tabela",
          cabecalho: ["Nudge", "Como funciona", "Por que funciona"],
          linhas: [
            ["Opção padrão", "o funcionário entra no plano de previdência automaticamente e pode sair quando quiser", "inércia e viés do presente"],
            ["Lembrete na hora certa", "mensagem no celular perto do vencimento do boleto", "atenção limitada"],
            ["Comparação social", "conta de luz mostra o consumo dos vizinhos parecidos", "efeito manada usado a favor"],
            ["Ordem e facilidade", "fruta na altura dos olhos na cantina, doce na prateleira de baixo", "o mais fácil tende a ser escolhido"],
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "O que não é nudge",
          texto: [
            "Proibir refrigerante na escola é regra. Cobrar imposto sobre açúcar é mudar preço. Nudge mantém todas as opções abertas e com o mesmo custo. Uma crítica comum: quem decide para que lado empurrar? Por isso os defensores pedem que todo nudge seja transparente e fácil de recusar.",
          ],
        },
        {
          tipo: "pare",
          pergunta: "Uma cantina escolar coloca frutas na altura dos olhos e doces na prateleira mais baixa, sem mudar o preço de nada nem proibir os doces. Isso é um nudge?",
          opcoes: [
            { texto: "Sim: muda a arquitetura da escolha sem proibir nem alterar preços", certa: true, porQue: "Todas as opções continuam disponíveis pelo mesmo preço; muda apenas a facilidade de acesso." },
            { texto: "Não, porque influencia a decisão do aluno", porQue: "Influenciar de forma transparente mantendo a liberdade de escolha é justamente a definição de nudge." },
            { texto: "Não, porque nudge só existe em planos de previdência", porQue: "Nudges aparecem em alimentação, contas de luz, lembretes de boletos, saúde e finanças pessoais." },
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
            "Achar que viés é falta de inteligência. Especialistas também ancoram e se confiam demais.",
            "Confundir falácia do jogador (o aleatório vai compensar) com efeito manada (seguir os outros).",
            "Esquecer que aversão à perda depende do ponto de referência: o mesmo resultado pode ser ganho ou perda conforme a expectativa.",
            "Chamar qualquer política de nudge. Se proíbe ou muda o preço, não é.",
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
            "A prova adora uma história (uma letra de música, uma propaganda, uma conversa) e pede o viés por trás dela. Leia as alternativas como definições e procure a que descreve **o mecanismo**, não só a palavra parecida.",
            "Também aparecem contas simples com valor esperado contra aversão à perda, e perguntas sobre o que torna uma intervenção um nudge.",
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
            "Racionalidade limitada: atalhos que erram de forma previsível.",
            "Custo afundado não entra na decisão; custo de oportunidade, sim.",
            "Teoria da perspectiva: ponto de referência, aversão à perda (cerca de 2 vezes) e sensibilidade decrescente.",
            "Nudge muda a apresentação da escolha sem proibir nem mudar preço. A opção padrão é o mais forte.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "eco-5-01-x1",
      enunciado: [
        "Uma loja anuncia um fone de ouvido assim: \"De R$ 499 por apenas R$ 279\". Uma pesquisa mostra que o fone nunca foi vendido por R$ 499 em nenhum lugar, e que muitos clientes compraram dizendo que \"a oferta era boa demais para perder\".",
        "Qual viés a loja explora?",
      ],
      alternativas: [
        { letra: "A", texto: "Custo afundado.", porQue: "Custo afundado é continuar por causa do que já se gastou. Aqui o cliente ainda não gastou nada." },
        { letra: "B", texto: "Ancoragem.", porQue: "Isso. O R$ 499 serve de âncora: comparado a ele, R$ 279 parece barato, mesmo sem nunca ter sido o preço real." },
        { letra: "C", texto: "Falácia do jogador.", porQue: "A falácia do jogador trata de eventos aleatórios que \"vão compensar\". Não há sorteio aqui." },
        { letra: "D", texto: "Efeito dotação.", porQue: "Efeito dotação é valorizar mais o que já é seu. O cliente ainda não tem o fone." },
        { letra: "E", texto: "Viés de confirmação.", porQue: "Viés de confirmação é buscar só o que confirma uma crença prévia. O anúncio cria uma referência de preço, não confirma uma crença." },
      ],
      correta: "B",
      resolucao: [
        "O número que aparece primeiro (R$ 499) vira referência. O cérebro avalia o R$ 279 contra ele, e a \"economia\" de R$ 220 parece real.",
        "Como o fone nunca custou R$ 499, a âncora é inventada. É ancoragem, explorada também pelo enquadramento \"por apenas\". Alternativa **B**.",
      ],
    },
    {
      id: "eco-5-01-x2",
      enunciado: [
        "Num jogo, você joga uma moeda honesta. Cara: ganha R$ 120. Coroa: perde R$ 80.",
        "Qual o valor esperado da aposta e como a avalia alguém para quem cada real perdido pesa o dobro de um real ganho (e que avalia ganhos e perdas em linha reta)?",
      ],
      alternativas: [
        { letra: "A", texto: "+R$ 20; aceita, porque o valor esperado é positivo.", porQue: "O valor esperado está certo, mas com perdas pesando o dobro a aposta é sentida como $60 - 80 = -20$." },
        { letra: "B", texto: "+R$ 40; aceita.", porQue: "O valor esperado é a média ponderada: $0{,}5 \\cdot 120 - 0{,}5 \\cdot 80 = 20$, não a diferença simples." },
        { letra: "C", texto: "+R$ 20; recusa, porque a aposta é sentida como −20.", porQue: "Isso. Valor esperado +20; com a perda pesando 2: $0{,}5 \\cdot 120 - 0{,}5 \\cdot 160 = -20$." },
        { letra: "D", texto: "−R$ 20; recusa.", porQue: "O valor esperado em reais é positivo (+20). O −20 é a avaliação de quem tem aversão à perda." },
        { letra: "E", texto: "+R$ 20; fica indiferente, porque ganho e perda se compensam.", porQue: "Com aversão à perda, a perda pesa mais e a avaliação fica negativa, não zero." },
      ],
      correta: "C",
      resolucao: [
        "Valor esperado: $0{,}5 \\cdot 120 + 0{,}5 \\cdot (-80) = 20$.",
        "Com aversão à perda de 2: a perda de 80 vale como $-160$. Avaliação: $0{,}5 \\cdot 120 + 0{,}5 \\cdot (-160) = -20$.",
        "Mesmo com valor esperado positivo, a pessoa recusa. Alternativa **C**.",
      ],
    },
    {
      id: "eco-5-01-x3",
      enunciado: ["Uma prefeitura quer que mais servidores poupem para a aposentadoria. Qual das medidas é um nudge?"],
      alternativas: [
        { letra: "A", texto: "Tornar obrigatória a contribuição de 5% do salário.", porQue: "Obrigação tira a escolha: é regra, não nudge." },
        { letra: "B", texto: "Dar um bônus em dinheiro para quem contribuir.", porQue: "O bônus muda o preço (o retorno) da escolha. É incentivo financeiro, não nudge." },
        { letra: "C", texto: "Inscrever todo novo servidor no plano automaticamente, com a opção de sair a qualquer momento com um clique.", porQue: "Isso. Muda só a opção padrão; ninguém é obrigado e nada fica mais caro. A inércia faz o resto." },
        { letra: "D", texto: "Proibir saques antes dos 60 anos.", porQue: "Proibição é regra: remove opções." },
        { letra: "E", texto: "Cobrar uma taxa de quem não contribuir.", porQue: "Taxa muda o preço de não poupar. Não é nudge." },
      ],
      correta: "C",
      resolucao: [
        "Nudge muda a arquitetura da escolha sem proibir e sem mudar custos.",
        "A adesão automática com saída livre faz exatamente isso: aproveita a inércia e o viés do presente a favor do servidor. Num estudo clássico com uma empresa americana (Madrian e Shea, 2001), a participação de novos funcionários passou de cerca de 37% para cerca de 86%. Alternativa **C**.",
      ],
    },
    {
      id: "eco-5-01-x4",
      enunciado: [
        "Depois de uma moeda honesta cair \"cara\" seis vezes seguidas, um jogador aposta tudo em \"coroa\" dizendo: \"agora tem que sair coroa para compensar\".",
        "Qual viés explica esse raciocínio?",
      ],
      alternativas: [
        { letra: "A", texto: "Falácia do jogador.", porQue: "Isso. A moeda não tem memória: a chance de coroa na sétima jogada continua exatamente 50%." },
        { letra: "B", texto: "Efeito manada.", porQue: "Efeito manada é seguir o que a maioria faz; aqui o erro é achar que eventos aleatórios independentes se compensam." },
        { letra: "C", texto: "Contabilidade mental.", porQue: "Contabilidade mental é separar o dinheiro em \"potes\" diferentes conforme a origem." },
        { letra: "D", texto: "Efeito dotação.", porQue: "Efeito dotação é pedir mais para vender algo que já é seu do que você pagaria para comprar." },
        { letra: "E", texto: "Viés do presente.", porQue: "Viés do presente é dar peso exagerado ao agora em relação ao futuro, como adiar começar a poupar." },
      ],
      correta: "A",
      resolucao: [
        "Jogadas de uma moeda honesta são independentes: o passado não altera a probabilidade da próxima jogada (continua 50% para cada lado).",
        "Acreditar que o acaso precisa \"compensar\" uma sequência é a **falácia do jogador**. Alternativa **A**.",
      ],
    },
    {
      id: "eco-5-01-x5",
      enunciado: [
        "Dois investidores têm a mesma ação na carteira. Ela caiu 30% desde a compra, e os fundamentos da empresa pioraram. Mesmo achando que existe outra aplicação melhor hoje, ambos seguram a ação dizendo \"só vendo quando voltar ao preço que eu paguei, para não ter prejuízo\".",
        "Quais conceitos da economia comportamental explicam melhor essa atitude?",
      ],
      alternativas: [
        { letra: "A", texto: "Ponto de referência e efeito disposição (ligado à aversão à perda).", porQue: "Isso. O preço de compra vira o ponto de referência; vender abaixo dele realiza a perda dolorosa, levando o investidor a segurar perdedoras." },
        { letra: "B", texto: "Excesso de confiança e nudge.", porQue: "Não há arquitetura de escolha desenhada por terceiros (nudge) na decisão de esperar o preço voltar." },
        { letra: "C", texto: "Enquadramento e efeito manada.", porQue: "O investidor não está seguindo uma multidão; está preso ao próprio preço de compra como ponto de referência." },
        { letra: "D", texto: "Racionalidade perfeita, pois enquanto não vende o prejuízo não existe.", porQue: "A queda já reduziu o patrimônio: o custo de oportunidade de deixar o dinheiro parado numa ação ruim é real, venda ou não." },
        { letra: "E", texto: "Falácia do jogador e contabilidade mental apenas.", porQue: "O mecanismo central descrito (recusar realizar perda abaixo do preço de compra) é o efeito disposição, impulsionado pela aversão à perda e pelo ponto de referência." },
      ],
      correta: "A",
      resolucao: [
        "Na teoria da perspectiva, o preço pago vira o **ponto de referência**. Vender abaixo dele significa assumir uma perda, que dói cerca de duas vezes mais que um ganho equivalente.",
        "Nas finanças, a tendência de segurar ativos que caíram e vender cedo os que subiram é o **efeito disposição**. Alternativa **A**.",
      ],
    },
  ],
};
