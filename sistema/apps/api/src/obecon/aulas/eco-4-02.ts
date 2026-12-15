import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "eco-4-02",
  titulo: "Informação assimétrica",
  chamada:
    "Quem vende um carro usado sabe se ele tem defeito; quem compra, não. Quem faz seguro sabe se dirige com cuidado; a seguradora, não. Quando um lado sabe mais, mercados inteiros podem encolher, e surgem garantias, diplomas e franquias para consertar.",
  minutosLeitura: 15,
  resumoParaIA:
    "Informação assimétrica: um lado da troca sabe mais. Seleção adversa (antes do contrato, sobre o tipo): mercado de limões de Akerlof, quem compra paga a média e os bons vendedores saem, o mercado pode desaparecer; em seguros, os de maior risco procuram mais e o prêmio sobe, expulsando os de baixo risco (espiral). Risco moral (depois do contrato, sobre o comportamento): seguro reduz o cuidado; franquia, coparticipação e bônus alinham incentivos; problema principal-agente. Sinalização (Spence): o lado informado faz algo custoso que só o tipo bom aguenta (garantia longa, diploma). Triagem: o lado sem informação oferece um menu que separa os tipos (franquia alta com prêmio baixo). Akerlof, Spence e Stiglitz: Nobel 2001. Exemplo: 5 carros bons (valem 30 mil para quem compra, dono aceita 26) e 5 limões (12 e 10); preço médio 21 expulsa os bons; sobra só limão a 12.",
  diagramas: ["limoes"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Dois problemas, dois momentos",
          texto: [
            "**Seleção adversa** acontece **antes** do contrato: um lado esconde o *tipo* (carro bom ou ruim, cliente de alto ou baixo risco).",
            "**Risco moral** acontece **depois** do contrato: um lado muda o *comportamento* porque o outro não consegue vigiar (dirigir sem cuidado porque tem seguro).",
          ],
        },
      ],
    },
    {
      titulo: "O mercado de limões",
      blocos: [
        {
          tipo: "p",
          texto:
            "Em inglês, um carro com defeito escondido é um *lemon*, um limão. Em 1970, George Akerlof mostrou que a simples desconfiança pode acabar com o mercado de usados. O raciocínio cabe em quatro passos:",
        },
        {
          tipo: "lista",
          numerada: true,
          itens: [
            "Quem compra não distingue o carro bom do limão. Então oferece o valor **médio** dos carros à venda.",
            "Para o dono de um carro bom, a média é pouco. Ele desiste de vender.",
            "Saindo os bons, a média cai. Quem compra sabe disso e oferece menos ainda.",
            "No limite, só os limões são vendidos. Trocas que fariam bem aos dois lados (carro bom por um preço justo) não acontecem.",
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "limoes",
          acao: "sem_garantia",
          titulo: "Experimente: rodada a rodada, sem e com garantia",
          legenda:
            "Avance as rodadas sem garantia e veja os carros bons saírem. Depois ligue a garantia: o dono do carro bom tem como provar a qualidade, e o mercado volta a funcionar.",
        },
        {
          tipo: "passos",
          titulo: "As contas do desenho",
          passos: [
            { texto: "Metade bons (valem R$ 30 mil para quem compra; dono aceita no mínimo R$ 26 mil) e metade limões (R$ 12 mil; dono aceita R$ 10 mil)." },
            { texto: "Sem saber a qualidade, quem compra paga a média:", tex: "\\tfrac{1}{2} \\cdot 30 + \\tfrac{1}{2} \\cdot 12 = 21 \\text{ mil}" },
            { texto: "R$ 21 mil é menos que os R$ 26 mil que o dono do carro bom aceita. Os bons saem." },
            { texto: "Só limões: quem compra passa a pagar R$ 12 mil. Metade das trocas que valeriam a pena se perdeu." },
          ],
        },
        {
          tipo: "p",
          texto:
            "O mesmo acontece com **seguro saúde**. Quem espera usar mais o plano tem mais vontade de contratar. Se a operadora cobra o preço médio, as pessoas saudáveis acham caro e saem; o custo médio sobe, o preço sobe, e mais gente saudável sai. É a **espiral da seleção adversa**. Planos coletivos de empresa (todo mundo entra, saudável ou não) e períodos de carência são defesas contra ela.",
        },
        {
          tipo: "pare",
          pergunta: "Por que o dono de um carro bom desiste de vender?",
          opcoes: [
              { texto: "Porque quem compra paga a média, abaixo do que o carro bom vale para o dono", certa: true, porQue: "Sem ver a qualidade, o comprador oferece o valor médio. Para quem tem carro bom, é pouco." },
              { texto: "Porque carros bons quebram mais", porQue: "Quem quebra é o limão. O problema é que o comprador não distingue um do outro." },
              { texto: "Porque a lei proíbe vender carro usado caro", porQue: "Não há lei nenhuma no modelo: a saída dos bons vem só da informação escondida." },
          ],
        },
      ],
    },
    {
      titulo: "Risco moral",
      blocos: [
        {
          tipo: "p",
          texto:
            "Depois de assinar o seguro do celular, Bia passa a deixá-lo na mesa do restaurante. Ela não é desonesta: o custo de um descuido caiu para ela. A seguradora não consegue vigiar cada mesa.",
        },
        {
          tipo: "tabela",
          cabecalho: ["Situação", "Quem age", "Quem não vê", "Defesa comum"],
          linhas: [
            ["Seguro de carro", "motorista", "seguradora", "franquia, bônus por anos sem sinistro"],
            ["Plano de saúde", "paciente", "operadora", "coparticipação por consulta"],
            ["Empresa e gerente", "gerente (agente)", "dono (principal)", "bônus ligado ao lucro, ações da empresa"],
            ["Banco e cliente", "quem pegou o empréstimo", "banco", "garantia (o carro, a casa)"],
          ],
        },
        {
          tipo: "p",
          texto:
            "A última linha mostra o **problema principal-agente**: alguém (o agente) age em nome de outro (o principal), que não vê tudo o que o agente faz. A saída é desenhar o contrato para que o agente ganhe quando o principal ganha.",
        },
      ],
    },
    {
      titulo: "Sinalização e triagem",
      blocos: [
        {
          tipo: "p",
          texto:
            "**Sinalização** é o lado informado provar o próprio tipo com algo **caro de imitar**. Michael Spence usou o diploma: se estudar mais é mais custoso para quem tem menos aptidão, o diploma separa os candidatos mesmo que o curso não ensinasse nada útil.",
        },
        {
          tipo: "lista",
          itens: [
            "**Garantia longa:** sai barata para quem vende carro bom e caríssima para quem vende limão.",
            "**Marca e reputação:** uma loja que vive de clientes que voltam perde muito se enganar um.",
            "**Avaliações de outros compradores:** transformam a experiência de uns em informação para todos.",
          ],
        },
        {
          tipo: "p",
          texto:
            "**Triagem** é o lado sem informação fazer as pessoas se revelarem. Uma seguradora oferece dois planos: franquia alta com mensalidade baixa e franquia baixa com mensalidade alta. Quem sabe que é cuidadoso escolhe o primeiro; quem sabe que se arrisca, o segundo. Joseph Stiglitz estudou esse mecanismo e dividiu o Nobel de 2001 com Akerlof e Spence.",
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Sinal que todo mundo pode dar não é sinal",
          texto: [
            "\"Carro em ótimo estado\" no anúncio não custa nada para quem vende limão. Por isso não convence ninguém. Um sinal só funciona quando custa mais para o tipo ruim do que para o bom.",
          ],
        },
        {
          tipo: "pare",
          pergunta: "Uma seguradora oferece dois contratos: mensalidade baixa com franquia alta, ou mensalidade alta com franquia baixa. Esse mecanismo é:",
          opcoes: [
            { texto: "Triagem", certa: true, porQue: "Quem não tem a informação (a seguradora) desenhou um menu de contratos para que os próprios clientes revelem seu perfil de risco ao escolher." },
            { texto: "Sinalização", porQue: "Na sinalização, quem toma a iniciativa é o lado *informado* (como o vendedor oferecendo garantia longa ou o candidato apresentando diploma)." },
            { texto: "Risco moral", porQue: "Risco moral é a mudança de comportamento depois do contrato; o menu de franquias serve para separar perfis antes do contrato (além de incentivar cuidado)." },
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
            "Trocar os nomes: tipo escondido antes do contrato é seleção adversa; comportamento depois é risco moral.",
            "Achar que o problema é desonestidade. Os modelos funcionam com todo mundo agindo racionalmente.",
            "Esquecer que o resultado é **ineficiente**: trocas boas para os dois lados deixam de acontecer.",
            "Dizer que garantia é só proteção ao comprador. Ela também é o sinal que separa os vendedores.",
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
            "Casos curtos pedindo para classificar o problema (seleção adversa ou risco moral) e a solução adequada (sinalização, triagem, contrato). Pergunte sempre: o que está escondido, o tipo ou a ação? E antes ou depois do acordo?",
            "Contas no estilo dos limões: com a proporção de bons e ruins e os valores de cada lado, decida se os bons ficam no mercado.",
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
            "Seleção adversa: tipo escondido, antes do contrato. Pode acabar com o mercado.",
            "Risco moral: ação escondida, depois do contrato. Franquia, coparticipação e bônus ajudam.",
            "Sinalização: o informado faz algo caro de imitar. Triagem: o desinformado oferece um menu.",
            "Akerlof, Spence e Stiglitz: Nobel de 2001.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "eco-4-02-x1",
      enunciado: [
        "Depois que a escola passa a emprestar notebooks com seguro pago pela própria escola, os alunos começam a carregá-los na mochila sem capa, junto com a garrafa de água.",
        "Que problema de informação descreve melhor a situação, e que medida o atacaria diretamente?",
      ],
      alternativas: [
        { letra: "A", texto: "Seleção adversa; pedir um exame de admissão antes de emprestar.", porQue: "O que mudou foi o comportamento depois do empréstimo, não o tipo de aluno que pediu o notebook." },
        { letra: "B", texto: "Risco moral; cobrar uma pequena parte do conserto de quem danificar o notebook.", porQue: "Isso. Com seguro total, o custo do descuido saiu do aluno. Uma coparticipação devolve parte desse custo a quem decide o cuidado." },
        { letra: "C", texto: "Externalidade positiva; dar um subsídio para comprar capas.", porQue: "O dano cai sobre a escola, que é parte do acordo, e nasce de uma ação que ela não vê: é risco moral, não externalidade." },
        { letra: "D", texto: "Seleção adversa; oferecer um seguro mais caro para quem quiser.", porQue: "Não há tipos escondidos antes do contrato. O descuido surgiu depois, por causa do seguro." },
        { letra: "E", texto: "Sinalização; exigir que os alunos mostrem notas altas.", porQue: "Nota alta não diz nada sobre como o aluno vai cuidar do notebook depois de recebê-lo." },
      ],
      correta: "B",
      resolucao: [
        "O comportamento mudou **depois** do acordo e a escola não consegue vigiar: é risco moral.",
        "A defesa clássica é fazer quem age arcar com parte do custo: franquia ou coparticipação no conserto. Alternativa **B**.",
      ],
    },
    {
      id: "eco-4-02-x2",
      enunciado: [
        "Num mercado de bicicletas usadas, 60% são boas e 40% têm defeito escondido. Para quem compra, uma boa vale R$ 2.000 e uma com defeito vale R$ 800. Os donos aceitam vender por no mínimo R$ 1.700 (boa) e R$ 600 (com defeito).",
        "Se quem compra não distingue as bicicletas e paga o valor médio do que está à venda, o que acontece?",
      ],
      alternativas: [
        { letra: "A", texto: "Todas são vendidas por R$ 1.520.", porQue: "A média é R$ 1.520, mas o dono de uma bicicleta boa só aceita a partir de R$ 1.700. Ele não vende." },
        { letra: "B", texto: "Só as boas são vendidas, por R$ 2.000.", porQue: "Quem compra não distingue as boas. Ninguém pagaria R$ 2.000 sem saber a qualidade." },
        { letra: "C", texto: "Os donos das boas saem; só as com defeito são vendidas, por até R$ 800.", porQue: "Isso. A média (R$ 1.520) fica abaixo dos R$ 1.700 das boas; elas saem, e quem compra, sabendo que só sobraram as com defeito, paga até R$ 800." },
        { letra: "D", texto: "Todas são vendidas por R$ 1.700, o mínimo das boas.", porQue: "Quem compra não pagaria R$ 1.700 por uma bicicleta que, na média, vale R$ 1.520 para ele." },
        { letra: "E", texto: "Nenhuma é vendida, porque a média fica abaixo dos dois mínimos.", porQue: "A média (R$ 1.520) passa do mínimo das com defeito (R$ 600). Elas continuam sendo vendidas." },
      ],
      correta: "C",
      resolucao: [
        "Valor médio para quem compra: $0{,}6 \\cdot 2000 + 0{,}4 \\cdot 800 = 1200 + 320 = 1520$.",
        "R$ 1.520 é menor que R$ 1.700: os donos das boas saem do mercado.",
        "Sobram só as com defeito. Quem compra paga até R$ 800, acima dos R$ 600 que os donos aceitam: essas trocas acontecem. Alternativa **C**.",
      ],
    },
    {
      id: "eco-4-02-x3",
      enunciado: [
        "Uma loja de eletrônicos usados passa a oferecer 2 anos de garantia em tudo o que vende, enquanto as concorrentes oferecem 3 meses.",
        "Por que essa garantia pode funcionar como sinal de qualidade?",
      ],
      alternativas: [
        { letra: "A", texto: "Porque a lei obriga a loja a cumprir o que promete.", porQue: "A lei vale para todas as lojas. O que faz a garantia separar as boas das ruins é o custo dela." },
        { letra: "B", texto: "Porque oferecer 2 anos de garantia custa pouco para quem vende produto bom e muito para quem vende produto ruim.", porQue: "Isso. Uma loja de produtos ruins pagaria consertos sem fim. Só quem confia na qualidade aguenta oferecer essa garantia." },
        { letra: "C", texto: "Porque todo cliente prefere garantia maior.", porQue: "Preferir não basta: o que importa é que lojas ruins não consigam imitar o sinal." },
        { letra: "D", texto: "Porque reduz o risco moral dos clientes.", porQue: "A garantia longa pode até aumentar o descuido do cliente. Aqui ela serve para revelar o tipo de loja." },
        { letra: "E", texto: "Porque a loja passa a cobrar mais caro.", porQue: "O preço maior seria consequência da confiança, não a razão de o sinal funcionar." },
      ],
      correta: "B",
      resolucao: [
        "Um sinal funciona quando é caro de imitar para o tipo ruim.",
        "Para quem vende produto bom, 2 anos de garantia custam pouco: quase nada volta. Para quem vende produto ruim, a garantia viraria um rio de consertos. Só a loja boa tem interesse em oferecê-la. Alternativa **B**.",
      ],
    },
    {
      id: "eco-4-02-x4",
      enunciado: [
        "Uma operadora de plano de saúde individual reajusta a mensalidade para cobrir o custo médio dos clientes. Ao ver o preço mais alto, os clientes mais jovens e saudáveis cancelam o plano, enquanto os que precisam de mais consultas permanecem. No ano seguinte, o custo médio sobe ainda mais.",
        "Que fenômeno explica essa sequência?",
      ],
      alternativas: [
        { letra: "A", texto: "Espiral da seleção adversa, porque a saída dos clientes de menor risco eleva o custo médio restante.", porQue: "Isso. Quem tem informação sobre a própria saúde sai quando o preço passa do que vale para si, concentrando o plano nos de maior risco." },
        { letra: "B", texto: "Risco moral, porque os clientes jovens ficaram mais descuidados após cancelar.", porQue: "O processo ocorre na decisão de entrar ou sair do contrato (tipo escondido), não em descuido dentro do contrato." },
        { letra: "C", texto: "Sinalização de Spence, porque cancelar o plano envia sinal de boa saúde ao mercado.", porQue: "Sinalização busca provar qualidade a quem contrata; aqui o problema é o encolhimento do mercado por preço médio." },
        { letra: "D", texto: "Problema principal-agente entre médicos e hospitais.", porQue: "A assimetria descrita está entre a operadora e os clientes que conhecem melhor o próprio risco de saúde." },
        { letra: "E", texto: "Externalidade positiva, porque menos gente no plano libera consultas para os demais.", porQue: "Com a saída dos saudáveis, o custo por cliente sobe e o plano pode até ficar inviável: é falha de seleção adversa." },
      ],
      correta: "A",
      resolucao: [
        "Os clientes conhecem melhor seu próprio risco de saúde antes de renovar o contrato.",
        "Quando a mensalidade sobe pelo custo médio, os de baixo risco saem e a média restante piora ainda mais: é a **espiral da seleção adversa**. Alternativa **A**.",
      ],
    },
    {
      id: "eco-4-02-x5",
      enunciado: [
        "Num mercado de notebooks usados, um aparelho bom vale R$ 3.000 para o comprador e o dono aceita vender a partir de R$ 2.500. Um aparelho com defeito vale R$ 1.000 para o comprador e o dono aceita vender a partir de R$ 800.",
        "Se quem compra paga o valor médio esperado sem conseguir testar os aparelhos, qual é a **menor porcentagem de aparelhos bons** no mercado para que os donos dos bons não desistam de vender?",
      ],
      alternativas: [
        { letra: "A", texto: "50%", porQue: "Com 50% bons, o valor médio é $0{,}5 \\cdot 3.000 + 0{,}5 \\cdot 1.000 = 2.000$, abaixo dos R$ 2.500 exigidos pelos donos dos bons." },
        { letra: "B", texto: "60%", porQue: "Com 60% bons, o valor médio é $0{,}6 \\cdot 3.000 + 0{,}4 \\cdot 1.000 = 2.200$, ainda abaixo de R$ 2.500." },
        { letra: "C", texto: "75%", porQue: "Isso. Para o valor médio atingir R$ 2.500: $3.000p + 1.000(1 - p) = 2.500 \\Rightarrow 2.000p = 1.500 \\Rightarrow p = 0{,}75 = 75\\%$." },
        { letra: "D", texto: "80%", porQue: "Com 80% bons, a média chega a R$ 2.600, acima do necessário. A partir de 75% os donos dos bons já ficam no mercado." },
        { letra: "E", texto: "25%", porQue: "Você calculou a fração máxima de aparelhos com defeito ($25\\%$), e não a fração mínima de aparelhos bons ($75\\%$)." },
      ],
      correta: "C",
      resolucao: [
        "Chamando de $p$ a fração de aparelhos bons, o valor médio para o comprador é $3.000p + 1.000(1 - p) = 1.000 + 2.000p$.",
        "Para os donos dos bons aceitarem vender, precisamos de $1.000 + 2.000p \\ge 2.500$.",
        "Resolvendo: $2.000p \\ge 1.500 \\Rightarrow p \\ge 0{,}75$, ou **75%**. Alternativa **C**.",
      ],
    },
  ],
};
