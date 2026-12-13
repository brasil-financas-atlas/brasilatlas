import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "car-1-01",
  titulo: "O que faz um banco de investimento",
  chamada:
    "Quando uma empresa compra outra, abre o capital na bolsa ou pega emprestado bilhões no mercado, há um banco de investimento no meio. É o famoso IB (de investment banking): o que ele faz, como ganha dinheiro e o que estudar para trabalhar lá.",
  minutosLeitura: 15,
  resumoParaIA:
    "Banco comercial guarda depósitos e empresta; banco de investimento assessora empresas em operações grandes e ganha comissão. Áreas: M&A (fusões e aquisições), ECM (ações, IPO), DCM (dívida, debêntures) e, separadas por barreira de informação, vendas, mesa e research. Oferta primária: ações novas, dinheiro vai para a empresa, sócios são diluídos. Secundária: sócios vendem ações próprias e ficam com o dinheiro. Exemplo: 400 milhões de ações + 100 milhões novas a R$ 20 -> capta R$ 2 bilhões, total 500 milhões, fundadores ficam com 80%. Usar informação privilegiada é crime. Carreira: estágio, analista, associado, VP, diretor; exige contabilidade, valuation, Excel e clareza.",
  diagramas: [],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Um assessor para as decisões grandes",
          texto: [
            "O banco que você conhece, onde se abre conta e se pega empréstimo, é um **banco comercial**. O **banco de investimento** quase não lida com pessoas: ele assessora empresas e governos em operações grandes e raras, como vender a empresa, comprar uma concorrente ou levantar dinheiro na bolsa.",
            "Ele ganha uma **comissão** por operação. Por isso vive de reputação: se uma operação dá errado, a próxima empresa escolhe outro banco.",
          ],
        },
      ],
    },
    {
      titulo: "As áreas de um banco de investimento",
      blocos: [
        {
          tipo: "tabela",
          cabecalho: ["Área", "O que faz", "Exemplo"],
          linhas: [
            ["Fusões e aquisições (M&A)", "assessora quem quer comprar ou vender uma empresa: encontra o comprador, calcula quanto vale, negocia o preço", "uma rede de farmácias compra outra"],
            ["Mercado de capitais de ações (ECM)", "organiza a venda de ações na bolsa: abertura de capital (IPO) e novas ofertas", "uma empresa de tecnologia estreia na B3"],
            ["Mercado de capitais de dívida (DCM)", "organiza a venda de títulos de dívida da empresa a investidores", "uma empresa de energia emite debêntures para construir uma usina"],
            ["Vendas e mesa de operações", "compra e vende ações e títulos para grandes investidores", "um fundo quer comprar R$ 50 milhões em ações"],
            ["Research (análise)", "estuda empresas e publica relatórios com recomendação", "um relatório diz que a ação está barata"],
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "A barreira de informação",
          texto: [
            "Quem trabalha em M&A sabe, antes de todo mundo, que uma empresa vai ser comprada. Se essa informação chegasse à mesa de operações, daria para lucrar comprando a ação antes do anúncio. Por isso as áreas ficam separadas por uma **barreira de informação** (no mercado, chamada de *muralha da China*).",
            "Negociar com **informação privilegiada** é crime no Brasil, punido com prisão e multa. A CVM e o Ministério Público investigam movimentos estranhos antes de anúncios.",
          ],
        },
      ],
    },
    {
      titulo: "Por dentro de uma abertura de capital",
      blocos: [
        {
          tipo: "p",
          texto:
            "Abrir o capital é vender pela primeira vez ações da empresa na bolsa (o IPO, de *initial public offering*). O banco ajuda a preparar os documentos, apresenta a empresa a investidores e, junto com eles, define o preço. Há dois tipos de oferta, e a diferença cai muito em entrevista:",
        },
        {
          tipo: "lista",
          itens: [
            "**Oferta primária:** a empresa cria **ações novas** e as vende. O dinheiro vai **para o caixa da empresa**, que pode usar para crescer. Os sócios antigos passam a ter uma fatia menor: são **diluídos**.",
            "**Oferta secundária:** os sócios vendem **ações que já tinham**. O dinheiro vai **para o bolso deles**, não para a empresa. O total de ações não muda.",
          ],
        },
        {
          tipo: "passos",
          titulo: "Exemplo: IPO com ações novas",
          passos: [
            { texto: "Uma empresa tem 400 milhões de ações, todas dos fundadores. Ela vende 100 milhões de ações **novas** a R$ 20 cada." },
            { texto: "Dinheiro captado pela empresa:", tex: "100 \\text{ milhões} \\times 20 = 2 \\text{ bilhões de reais}" },
            { texto: "Total de ações depois da oferta: $400 + 100 = 500$ milhões." },
            { texto: "Fatia dos fundadores:", tex: "\\frac{400}{500} = 80\\%" },
            { texto: "Valor de mercado a R$ 20 por ação: $500 \\text{ milhões} \\times 20 = 10$ bilhões. Os fundadores têm 80% disso: R$ 8 bilhões em ações. Ficaram com uma fatia menor de uma empresa com mais dinheiro em caixa." },
            { texto: "Se o banco cobrar, por exemplo, 3% de comissão sobre o valor captado, recebe $0{,}03 \\times 2 = 0{,}06$ bilhão: R$ 60 milhões." },
          ],
        },
        {
          tipo: "pare",
          pergunta: "Numa oferta **secundária**, para onde vai o dinheiro pago pelos investidores?",
          opcoes: [
            { texto: "Para o caixa da empresa", porQue: "Isso acontece na oferta primária, com ações novas." },
            { texto: "Para os sócios que venderam as próprias ações", certa: true, porQue: "Na secundária a empresa não emite nada: as ações mudam de dono e o dinheiro vai para quem vendeu." },
            { texto: "Para o banco de investimento", porQue: "O banco recebe só a comissão. O dinheiro da venda vai para quem vendeu as ações." },
          ],
        },
      ],
    },
    {
      titulo: "Por dentro de uma fusão ou aquisição",
      blocos: [
        {
          tipo: "p",
          texto:
            "Numa venda de empresa, o banco que assessora o vendedor costuma seguir um roteiro. Cada etapa tem um nome que aparece em toda notícia de M&A:",
        },
        {
          tipo: "lista",
          numerada: true,
          itens: [
            "**Avaliação (valuation):** quanto a empresa vale, comparando com empresas parecidas e projetando o dinheiro que ela vai gerar.",
            "**Lista de compradores:** concorrentes, empresas que querem entrar no setor e fundos de investimento.",
            "**Material de venda e propostas:** os interessados recebem informações, sob sigilo, e mandam ofertas.",
            "**Diligência (due diligence):** o comprador escolhido abre os livros da empresa para conferir se é tudo verdade.",
            "**Assinatura e aprovação:** contrato assinado e, em compras grandes, aprovação do CADE, que verifica se a concentração prejudica a concorrência.",
          ],
        },
        {
          tipo: "quadro",
          estilo: "exemplo",
          titulo: "Por que uma empresa compraria outra?",
          texto: [
            "Para crescer mais rápido do que construindo do zero, para ganhar escala e cortar custos repetidos (dois departamentos de contabilidade viram um), para entrar num mercado novo ou para comprar uma tecnologia. Quando os ganhos de juntar as duas são maiores que a soma das partes, os bancos falam em **sinergia**.",
          ],
        },
        {
          tipo: "pare",
          pergunta: "Uma rede de supermercados quer comprar sua maior concorrente na mesma cidade. Que órgão provavelmente vai analisar a operação?",
          opcoes: [
            { texto: "O CADE", certa: true, porQue: "O CADE analisa fusões e aquisições que podem reduzir a concorrência, como a junção das duas maiores redes de uma cidade." },
            { texto: "O Banco Central", porQue: "O BC regula bancos e a política de juros, não a concorrência entre supermercados." },
            { texto: "A Receita Federal", porQue: "A Receita cuida de impostos; quem olha a concorrência é o CADE." },
          ],
        },
      ],
    },
    {
      titulo: "A carreira",
      blocos: [
        {
          tipo: "tabela",
          cabecalho: ["Cargo", "O que faz no dia a dia"],
          linhas: [
            ["Estagiário e analista", "monta planilhas, modelos de avaliação e as apresentações para os clientes"],
            ["Associado", "coordena os analistas e revisa os números"],
            ["Vice-presidente", "comanda as operações e fala com os clientes no detalhe"],
            ["Diretor e sócio", "traz clientes novos e negocia as operações grandes"],
          ],
        },
        {
          tipo: "lista",
          itens: [
            "**Como se entra:** quase sempre por estágio durante a faculdade (Economia, Administração, Engenharia e Direito são os cursos mais comuns). Os processos seletivos têm testes, casos de negócio e entrevistas.",
            "**O que estudar desde já:** matemática financeira (juros compostos, valor presente), contabilidade (balanço e DRE), Excel, inglês e saber explicar um número com clareza.",
            "**O lado difícil:** as jornadas são longas, principalmente perto do fechamento das operações, e a pressão por precisão é alta. Vale conversar com quem trabalha na área antes de decidir.",
          ],
        },
        {
          tipo: "quadro",
          estilo: "obecon",
          titulo: "Competições ajudam",
          texto: [
            "Casos de negócio, como os da terceira fase da OBECON, e competições de investimento, como a BRHSIC, treinam exatamente o que os processos seletivos pedem: analisar uma empresa com números e defender uma recomendação em poucos minutos.",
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
            "Banco de investimento assessora empresas em operações grandes e ganha comissão.",
            "M&A: compra e venda de empresas. ECM: ações na bolsa (IPO). DCM: títulos de dívida.",
            "Oferta primária: ações novas, dinheiro para a empresa, sócios diluídos. Secundária: dinheiro para quem vendeu.",
            "Informação privilegiada é crime; as áreas ficam separadas por barreira de informação.",
            "Para entrar: estágio, matemática financeira, contabilidade, Excel e casos de negócio.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "car-1-01-x1",
      enunciado: [
        "Uma empresa tem 300 milhões de ações, todas da família fundadora. No IPO, ela vende 100 milhões de ações **novas** e a família vende 50 milhões das **suas** ações, tudo a R$ 10 por ação.",
        "Quanto entra no caixa da empresa e com que fatia a família fica?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 1,5 bilhão; 75%", porQue: "Os R$ 500 milhões das ações da família vão para a família, não para a empresa. E a família ainda vendeu 50 milhões de ações." },
        { letra: "B", texto: "R$ 1 bilhão; 62,5%", porQue: "Isso. Só a parte primária (100 milhões × R$ 10) vai para a empresa. A família fica com 250 de 400 milhões de ações." },
        { letra: "C", texto: "R$ 1 bilhão; 75%", porQue: "O caixa está certo, mas 75% seria sem a venda da família. Ela ficou com 300 − 50 = 250 milhões de ações de um total de 400." },
        { letra: "D", texto: "R$ 500 milhões; 83%", porQue: "Isso trocou as ofertas: a primária é a das ações novas (100 milhões), que vai para a empresa." },
        { letra: "E", texto: "R$ 1,5 bilhão; 62,5%", porQue: "A fatia está certa, mas o dinheiro da oferta secundária vai para quem vendeu, a família." },
      ],
      correta: "B",
      resolucao: [
        "Oferta primária: 100 milhões de ações novas × R$ 10 = **R$ 1 bilhão** para a empresa.",
        "Oferta secundária: 50 milhões × R$ 10 = R$ 500 milhões para a família, não para a empresa.",
        "Ações depois: $300 + 100 = 400$ milhões. A família tinha 300 e vendeu 50: tem 250. Fatia: $250 / 400 = 62{,}5\\%$. Alternativa **B**.",
      ],
    },
    {
      id: "car-1-01-x2",
      enunciado: ["Uma empresa de saneamento quer captar R$ 800 milhões emitindo debêntures (títulos de dívida) para investidores. Que área do banco de investimento organiza essa operação?"],
      alternativas: [
        { letra: "A", texto: "Fusões e aquisições (M&A)", porQue: "M&A cuida de compra e venda de empresas, não de captação de dívida." },
        { letra: "B", texto: "Mercado de capitais de ações (ECM)", porQue: "ECM organiza ofertas de ações. Debênture é dívida." },
        { letra: "C", texto: "Mercado de capitais de dívida (DCM)", porQue: "Isso. Debêntures são títulos de dívida, e quem estrutura e distribui essas ofertas é o DCM." },
        { letra: "D", texto: "Research", porQue: "Research analisa empresas e publica relatórios; não organiza a captação." },
        { letra: "E", texto: "Banco comercial da agência", porQue: "Uma debênture é vendida a vários investidores no mercado de capitais, não é um empréstimo de agência." },
      ],
      correta: "C",
      resolucao: [
        "A empresa vai pegar dinheiro emprestado de investidores, vendendo títulos de dívida (debêntures).",
        "Operações de dívida no mercado de capitais ficam com o DCM (*debt capital markets*). Alternativa **C**.",
      ],
    },
    {
      id: "car-1-01-x3",
      enunciado: [
        "Uma analista de M&A sabe que um cliente vai anunciar, na semana que vem, a compra de uma empresa listada na bolsa por um preço bem acima do atual. Ela comenta com o primo, que compra ações dessa empresa.",
        "O que melhor descreve a situação?",
      ],
      alternativas: [
        { letra: "A", texto: "Um investimento normal, porque o primo não trabalha no banco.", porQue: "Usar informação relevante que ainda não é pública é crime, mesmo para quem recebeu a dica de outra pessoa." },
        { letra: "B", texto: "Uso de informação privilegiada, que é crime para os dois.", porQue: "Isso. A informação não era pública e foi usada para lucrar. A lei pune quem negocia e quem repassa a informação." },
        { letra: "C", texto: "Só uma falha ética, sem consequência legal.", porQue: "No Brasil, negociar com informação privilegiada é crime previsto em lei, com prisão e multa." },
        { letra: "D", texto: "Permitido, porque o anúncio já estava marcado.", porQue: "Até o anúncio, a informação é privilegiada. Saber a data não a torna pública." },
        { letra: "E", texto: "Problema só do banco, que deveria ter avisado o mercado.", porQue: "Quem anuncia é a empresa, na hora certa. A analista tinha o dever de sigilo." },
      ],
      correta: "B",
      resolucao: [
        "A informação (compra por preço acima do atual) era relevante e ainda não era pública.",
        "Negociar com ela, ou repassá-la a quem negocia, é uso de informação privilegiada, crime no Brasil. É para evitar isso que existe a barreira de informação entre as áreas. Alternativa **B**.",
      ],
    },
    {
      id: "car-1-01-x4",
      enunciado: [
        "Num processo de aquisição de uma empresa, depois de assinar a proposta preliminar, o comprador recebe acesso aos contratos, balanços e processos judiciais da empresa para conferir se os números informados são verdadeiros.",
        "Qual é o nome dessa etapa e qual conceito explica o ganho esperado ao juntar duas empresas para cortar custos repetidos?",
      ],
      alternativas: [
        { letra: "A", texto: "Diligência (due diligence) e sinergia.", porQue: "Isso. A diligência confere os livros e riscos antes do contrato final; sinergia é o ganho de juntar as duas empresas além da soma separada." },
        { letra: "B", texto: "IPO e oferta secundária.", porQue: "IPO e oferta secundária são operações de venda de ações na bolsa (ECM), não etapas de uma aquisição privada." },
        { letra: "C", texto: "Research e diluição.", porQue: "Research publica relatórios para investidores; diluição é a redução da fatia percentual dos sócios quando se emitem ações novas." },
        { letra: "D", texto: "Muralha da China e comissão.", porQue: "A muralha da China é a barreira de informação entre áreas do banco, não a auditoria feita pelo comprador." },
        { letra: "E", texto: "Valuation e banco comercial.", porQue: "Valuation é a estimativa de quanto a empresa vale antes das propostas; conferir os livros depois da escolha do comprador é a diligência." },
      ],
      correta: "A",
      resolucao: [
        "Conferir contratos, balanços e passivos antes de fechar a compra é a **diligência (*due diligence*)**.",
        "Quando juntar as duas empresas reduz custos repetidos ou aumenta receitas além da soma das partes, falamos em **sinergia**. Alternativa **A**.",
      ],
    },
    {
      id: "car-1-01-x5",
      enunciado: [
        "Uma startup de logística com 200 milhões de ações (todas dos fundadores) faz um IPO vendendo apenas **ações novas**: 50 milhões de ações a R$ 16 cada. O banco de investimento cobra comissão de 4% sobre o valor captado.",
        "Quanto a empresa capta bruto, quanto o banco recebe de comissão e com qual porcentagem das ações os fundadores ficam após o IPO?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 800 milhões; R$ 32 milhões; 80%.", porQue: "Isso. Captação: $50\\text{ mi} \\times 16 = 800$ milhões; comissão: $4\\%$ de 800 = 32 milhões; fatia: $200 / (200 + 50) = 200 / 250 = 80\\%$." },
        { letra: "B", texto: "R$ 800 milhões; R$ 32 milhões; 75%.", porQue: "Você calculou $1 - 50/200 = 75\\%$, esquecendo que o total de ações subiu para $200 + 50 = 250$ milhões ($200 / 250 = 80\\%$)." },
        { letra: "C", texto: "R$ 3,2 bilhões; R$ 128 milhões; 80%.", porQue: "R$ 3,2 bilhões ($200\\text{ mi} \\times 16$) é o valor das ações dos fundadores, não o valor captado na oferta das 50 milhões de ações novas." },
        { letra: "D", texto: "R$ 800 milhões; R$ 128 milhões; 80%.", porQue: "A comissão de 4% incide sobre o valor da oferta (R$ 800 milhões -> R$ 32 milhões), não sobre o valor de mercado total da empresa." },
        { letra: "E", texto: "R$ 800 milhões; R$ 32 milhões; 100%.", porQue: "Como foram criadas 50 milhões de ações novas (oferta primária), os fundadores são diluídos de 100% para 80%." },
      ],
      correta: "A",
      resolucao: [
        "Valor bruto captado (oferta primária): $50 \\text{ milhões} \\times 16 = 800$ milhões de reais.",
        "Comissão do banco (4% sobre o captado): $0{,}04 \\times 800 = 32$ milhões de reais.",
        "Total de ações após o IPO: $200 + 50 = 250$ milhões. Fatia dos fundadores: $200 / 250 = 80\\%$. Alternativa **A**.",
      ],
    },
  ],
};
