import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "eco-4-01",
  titulo: "Externalidades e bens públicos",
  chamada:
    "A fábrica que solta fumaça não paga pela tosse do vizinho. O apicultor não cobra do pomar ao lado pelas abelhas que polinizam as flores. Quando parte do custo ou do benefício cai em quem não está no negócio, o mercado erra a quantidade.",
  minutosLeitura: 16,
  resumoParaIA:
    "Externalidade: custo ou benefício que cai em terceiros. Negativa (poluição, barulho, trânsito): custo social = custo privado + custo externo, o mercado produz demais e há peso morto. Positiva (vacina, educação, polinização): o mercado produz de menos. Soluções: imposto de Pigou igual ao custo externo por unidade, subsídio para positivas, regulação, licenças negociáveis de poluição, e o teorema de Coase (com direitos de propriedade claros e negociação barata, as partes chegam ao resultado eficiente; muda só quem paga a quem). Exemplo: demanda P = 50 - Q, custo privado P = 10 + Q, custo externo 10: mercado Q = 20, ótimo Q = 15, imposto de Pigou 10, peso morto 25. Bens: rival e excluível (privado), rival e não excluível (recurso comum, tragédia dos comuns), não rival e excluível (clube), não rival e não excluível (público, problema do carona). Ostrom mostrou comunidades gerindo recursos comuns.",
  diagramas: ["mercado", "bens"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Quem decide não sente o custo inteiro",
          texto: [
            "Uma **externalidade** é um efeito de uma troca sobre quem não participou dela. Se o efeito é ruim, o mercado produz **demais**; se é bom, produz **de menos**.",
            "A correção mais elegante é fazer quem decide sentir o custo (ou o benefício) que gera nos outros. Os economistas chamam isso de **internalizar** a externalidade.",
          ],
        },
      ],
    },
    {
      titulo: "Externalidade negativa",
      blocos: [
        {
          tipo: "p",
          texto:
            "Uma olaria queima lenha e a fumaça suja a roupa e os pulmões do bairro. Para a olaria, o custo de mais um milheiro de tijolos é lenha, salário e frete: é o **custo privado**. Para a sociedade, soma-se o dano ao bairro: é o **custo social**.",
        },
        {
          tipo: "formula",
          tex: "\\text{CMg social} = \\text{CMg privado} + \\text{custo externo por unidade}",
        },
        {
          tipo: "p",
          texto:
            "O mercado se equilibra onde a demanda encontra o custo **privado**. O melhor para a sociedade é onde ela encontra o custo **social**, numa quantidade menor. As unidades entre as duas custam mais à sociedade do que valem para quem compra: isso é o peso morto.",
        },
        {
          tipo: "diagrama",
          diagrama: "mercado",
          acao: "externalidade_negativa",
          titulo: "Experimente: custo externo e imposto de Pigou",
          legenda:
            "A curva tracejada laranja é o custo social. Aumente o custo para terceiros e veja o peso morto crescer. Depois cobre o custo externo como imposto: a quantidade cai até o ótimo e o peso morto some.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: o imposto de Pigou na olaria",
          passos: [
            { texto: "Demanda, custo privado e custo externo de R$ 10 por unidade:", tex: "P = 50 - Q \\qquad \\text{CMg}_{\\text{privado}} = 10 + Q \\qquad \\text{CMg}_{\\text{social}} = 20 + Q" },
            { texto: "Mercado sozinho: $50 - Q = 10 + Q$, então $Q = 20$ e $P = 30$." },
            { texto: "Ótimo social: $50 - Q = 20 + Q$, então $Q = 15$ e $P = 35$." },
            { texto: "Peso morto: triângulo entre o custo social e a demanda, de 15 a 20.", tex: "\\tfrac{1}{2} \\cdot 10 \\cdot (20 - 15) = 25" },
            {
              texto: "Um imposto de **R$ 10 por unidade**, igual ao custo externo, faz a olaria enxergar o custo social. A nova quantidade é 15, exatamente o ótimo. É o **imposto de Pigou**, do economista Arthur Pigou.",
            },
          ],
        },
        {
          tipo: "pare",
          pergunta: "Uma fábrica despeja resíduo num rio e não paga nada por isso. Sem regra nenhuma, ela produz:",
          opcoes: [
              { texto: "Mais do que seria melhor para a sociedade", certa: true, porQue: "Ela decide pelo custo privado, que não inclui o dano ao rio. A quantidade passa do ótimo." },
              { texto: "Menos do que seria melhor", porQue: "Produziria de menos se gerasse benefício para terceiros, como uma vacina." },
              { texto: "Exatamente o ótimo", porQue: "O mercado só acerta quando o custo para quem decide é o custo de todos." },
          ],
        },
      ],
    },
    {
      titulo: "Externalidade positiva",
      blocos: [
        {
          tipo: "p",
          texto:
            "Quem se vacina protege também quem está em volta. Quem estuda tende a gerar ideias, empresas e impostos que beneficiam outras pessoas. Como cada um decide pelo próprio benefício, o mercado entrega **menos** do que seria melhor para todos.",
        },
        {
          tipo: "lista",
          itens: [
            "**Subsídio** igual ao benefício externo (vacina gratuita, bolsa de pesquisa).",
            "**Obrigatoriedade** (vacinação para matrícula, ensino obrigatório).",
            "**Provisão pública** quando o benefício é muito espalhado.",
          ],
        },
      ],
    },
    {
      titulo: "Outras saídas: regras, licenças e Coase",
      blocos: [
        {
          tipo: "tabela",
          cabecalho: ["Ferramenta", "Como funciona", "Ponto forte", "Ponto fraco"],
          linhas: [
            ["Imposto de Pigou", "cobra o custo externo por unidade", "quem polui menos barato reduz mais", "exige saber o tamanho do dano"],
            ["Regra (limite)", "proíbe passar de um nível", "simples de fiscalizar", "todos reduzem igual, mesmo quem reduz caro"],
            ["Licenças negociáveis", "governo fixa o total; empresas compram e vendem licenças", "garante o total e reduz onde é mais barato", "exige mercado bem montado"],
            ["Negociação (Coase)", "as partes negociam direto", "sem governo", "só funciona com poucas partes e direitos claros"],
          ],
        },
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "O teorema de Coase",
          texto: [
            "Ronald Coase (Nobel de 1991) mostrou que, se os direitos de propriedade forem claros e negociar for barato, as partes chegam sozinhas ao resultado eficiente. **Quem tem o direito muda só quem paga a quem**, não a quantidade final.",
            "Exemplo: um criador de porcos e um condomínio vizinho. Se o condomínio tem direito ao ar limpo, o criador paga para poder manter alguns porcos (ou fecha). Se o criador tem direito de criar, o condomínio paga para ele reduzir. Nos dois casos, a criação para onde o último porco vale para o criador o mesmo que o cheiro custa ao condomínio.",
            "Com milhões de afetados (poluição do ar de uma cidade), negociar fica impossível. Aí voltam o imposto, a regra e as licenças.",
          ],
        },
      ],
    },
    {
      titulo: "Bens públicos e recursos comuns",
      blocos: [
        {
          tipo: "p",
          texto: "Dois testes separam os bens:",
        },
        {
          tipo: "lista",
          itens: [
            "**Rival:** o que eu uso, você não usa (uma pizza). Não rival: mais gente usando não diminui o de ninguém (um farol).",
            "**Excluível:** dá para barrar quem não paga (cinema). Não excluível: não dá (iluminação da rua).",
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "bens",
          acao: "quadro_bens",
          titulo: "Os quatro tipos de bem",
          legenda: "Toque em cada tipo para ver exemplos e o problema que ele cria.",
        },
        {
          tipo: "p",
          texto:
            "**Bem público** (não rival e não excluível) sofre do **problema do carona**: cada um espera o outro pagar, porque vai usar de qualquer jeito. Uma empresa privada não consegue cobrar, então o bem quase não é produzido. Por isso defesa, iluminação e pesquisa básica costumam ser pagas com impostos.",
        },
        {
          tipo: "p",
          texto:
            "**Recurso comum** (rival e não excluível) sofre da **tragédia dos comuns**: cada pescador pensa que um peixe a mais não faz diferença, e todos juntos esvaziam o lago. As saídas são cotas, licenças, defeso (proibição de pescar na reprodução) ou dar um dono ao recurso.",
        },
        {
          tipo: "quadro",
          estilo: "historia",
          titulo: "Elinor Ostrom e os comuns que dão certo",
          texto: [
            "Ostrom, primeira mulher a ganhar o Nobel de Economia (2009), estudou pastos, florestas e sistemas de irrigação mantidos por séculos pelas próprias comunidades, sem governo nem dono privado. Funciona quando o grupo define limites claros, vigia o uso e pune quem abusa, com punições que crescem aos poucos.",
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
            "Chamar de bem público tudo o que o governo oferece. Escola pública é excluível e, com sala cheia, rival: economicamente, não é bem público.",
            "Esquecer que externalidade positiva também é falha de mercado (produz de menos).",
            "Achar que o imposto de Pigou zera a poluição. Ele leva à poluição **ótima**, em que reduzir mais custaria mais do que o dano evitado.",
            "No teorema de Coase, achar que o direito muda a quantidade final. Muda só quem paga.",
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
            "A prova costuma trazer pequenos casos e pedir para nomear o conceito: externalidade negativa ou positiva, bem público, recurso comum, monopólio natural. Treine os dois testes (rival? excluível?) até ficarem automáticos.",
            "Nas contas, a pergunta típica é o tamanho do imposto que corrige o problema (o custo externo por unidade) e o peso morto antes da correção.",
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
            "Externalidade negativa: produz demais. Positiva: produz de menos.",
            "Imposto de Pigou = custo externo por unidade; leva à quantidade ótima.",
            "Regra, licenças negociáveis e negociação (Coase) são outras saídas.",
            "Bem público: carona. Recurso comum: tragédia dos comuns.",
            "Rival e excluível são os dois testes que classificam qualquer bem.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "eco-4-01-x1",
      enunciado: [
        "Uma fábrica de cimento tem custo marginal privado $P = 20 + Q$ e a demanda pelo produto é $P = 80 - 2Q$. Cada tonelada produzida causa R$ 6 de dano à saúde da vizinhança.",
        "Qual a quantidade do mercado sem intervenção, a quantidade ótima para a sociedade e o imposto de Pigou que leva até ela?",
      ],
      alternativas: [
        { letra: "A", texto: "20; 18; R$ 6 por tonelada.", porQue: "Isso. Mercado: $80 - 2Q = 20 + Q$ dá $Q = 20$. Ótimo: $80 - 2Q = 26 + Q$ dá $Q = 18$. O imposto é o custo externo, R$ 6." },
        { letra: "B", texto: "18; 20; R$ 6 por tonelada.", porQue: "As quantidades estão trocadas. Com externalidade negativa, o mercado produz mais que o ótimo." },
        { letra: "C", texto: "20; 18; R$ 2 por tonelada.", porQue: "As quantidades estão certas, mas o imposto que corrige é o custo externo por unidade, R$ 6, não a diferença de quantidades." },
        { letra: "D", texto: "20; 14; R$ 6 por tonelada.", porQue: "O custo externo de 6 se soma ao custo marginal ($26 + Q$), não à inclinação. Refaça: $80 - 2Q = 26 + Q$." },
        { letra: "E", texto: "20; 20; nenhum imposto, porque o mercado já se equilibra.", porQue: "O mercado se equilibra sem contar o dano à vizinhança. O equilíbrio privado não é o ótimo social." },
      ],
      correta: "A",
      resolucao: [
        "Mercado (custo privado): $80 - 2Q = 20 + Q$, então $3Q = 60$ e $Q = 20$.",
        "Custo social: $26 + Q$. Ótimo: $80 - 2Q = 26 + Q$, então $3Q = 54$ e $Q = 18$.",
        "Imposto de Pigou: o custo externo por tonelada, R$ 6. Com ele, a fábrica enxerga $26 + Q$ e produz 18. Alternativa **A**.",
      ],
    },
    {
      id: "eco-4-01-x2",
      enunciado: ["Qual dos bens abaixo é um bem público no sentido econômico (não rival e não excluível)?"],
      alternativas: [
        { letra: "A", texto: "Uma consulta num hospital público lotado.", porQue: "Com a fila cheia, a consulta de um tira a vez do outro: é rival. Ser oferecido pelo governo não basta." },
        { letra: "B", texto: "Uma assinatura de serviço de filmes.", porQue: "Não é rival, mas é excluível: sem pagar, a conta é bloqueada. É bem de clube." },
        { letra: "C", texto: "Os peixes de um rio onde qualquer um pode pescar.", porQue: "Não excluível, mas rival: o peixe que um pesca, o outro não pesca. É recurso comum." },
        { letra: "D", texto: "Um sistema de alerta de enchentes por sirenes numa cidade.", porQue: "Isso. Todos ouvem a sirene (não dá para barrar) e um a mais ouvindo não reduz o alerta dos outros." },
        { letra: "E", texto: "Um lanche vendido na cantina da escola.", porQue: "Rival e excluível: é bem privado." },
      ],
      correta: "D",
      resolucao: [
        "Aplique os dois testes. Rival: o uso de um reduz o do outro? Excluível: dá para barrar quem não paga?",
        "A sirene falha nos dois: não é rival nem excluível. É bem público, sujeito ao problema do carona, e por isso costuma ser paga pela prefeitura. Alternativa **D**.",
      ],
    },
    {
      id: "eco-4-01-x3",
      enunciado: [
        "Um sítio de criação de porcos fica ao lado de um condomínio, e o cheiro incomoda os moradores. Há poucos envolvidos, todos se conhecem, e a lei diz claramente quem tem o direito.",
        "Segundo o teorema de Coase, o que muda se o direito for do condomínio (ar sem cheiro) em vez de ser do sítio (criar porcos)?",
      ],
      alternativas: [
        { letra: "A", texto: "A quantidade de porcos: com o direito do condomínio, o sítio fecha.", porQue: "Pelo teorema, a quantidade final é a eficiente nos dois casos. O sítio pode pagar ao condomínio para manter os porcos que valem mais do que o incômodo." },
        { letra: "B", texto: "Nada: em qualquer caso, o governo precisa cobrar um imposto.", porQue: "Coase mostra justamente que, com poucas partes e direitos claros, a negociação resolve sem imposto." },
        { letra: "C", texto: "Só quem paga a quem; a quantidade de porcos acaba a mesma.", porQue: "Isso. Com o direito do condomínio, o sítio paga para criar. Com o direito do sítio, o condomínio paga para reduzir. Nos dois casos, para-se onde o último porco vale o incômodo que causa." },
        { letra: "D", texto: "A negociação deixa de funcionar quando o direito é do sítio.", porQue: "Funciona nos dois casos: muda o lado que oferece dinheiro." },
        { letra: "E", texto: "A quantidade de porcos cai a zero nos dois casos.", porQue: "Zero só seria eficiente se o incômodo do primeiro porco já fosse maior que o valor dele para o criador." },
      ],
      correta: "C",
      resolucao: [
        "O teorema de Coase vale com direitos de propriedade claros e negociação barata, como no caso.",
        "Se o direito é do condomínio, o sítio compra o direito de criar alguns porcos. Se é do sítio, o condomínio paga para ele criar menos. Em ambos, a negociação para onde o valor do último porco para o sítio iguala o incômodo dele para o condomínio.",
        "O direito decide a divisão do dinheiro, não a quantidade. Alternativa **C**.",
      ],
    },
  ],
};
