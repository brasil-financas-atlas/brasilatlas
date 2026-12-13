import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "mat-1-04",
  titulo: "Regra de três",
  chamada:
    "No mercado, um pacote de 750 g custa R$ 18 e outro de 1,25 kg custa R$ 28. Como descobrir qual sai mais barato por quantidade, e quando a regra de três simplesmente não funciona?",
  minutosLeitura: 12,
  resumoParaIA:
    "Regra de três encontra um valor desconhecido mantendo constante a relação entre grandezas (preço por unidade, despesa total ou ritmo de trabalho). Diretamente proporcionais: se uma dobra, a outra dobra; a divisão permanece constante (3 cadernos por R$ 24 -> 1 custa R$ 8 -> 5 custam R$ 40). Inversamente proporcionais: se uma dobra, a outra cai pela metade; o produto permanece constante (conta fixa de R$ 240: 3×80 = 5×48). Regra de três composta: ache a produção por pessoa por hora (2 voluntários × 3 h = 6 h -> 48 kits => 8 kits/h; 3 × 4 = 12 h => 96 kits). Comparar embalagens: iguale unidades antes (750 g por R$ 18 -> 1.250 g proporcionais seriam R$ 30 vs R$ 28). Não vale com taxa fixa (entrega R$ 8 + R$ 3/km: 2 km = R$ 14, 4 km = R$ 20, não R$ 28) nem para dividir taxa efetiva anual por 12 em juros compostos.",
  diagramas: ["balanca"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "Descubra primeiro o que não muda",
          texto: [
            "A regra de três encontra um valor desconhecido quando sabemos como duas ou mais grandezas se relacionam. Ela só funciona quando essa relação continua a mesma.",
            "Antes de montar a conta, identifique **o que permanece constante**: o preço por unidade, o total de uma despesa ou o ritmo de trabalho.",
          ],
        },
      ],
    },
    {
      titulo: "Grandezas diretamente proporcionais",
      blocos: [
        {
          tipo: "p",
          texto:
            "Uma **grandeza** é algo que podemos medir ou contar: número de cadernos, preço, tempo, massa ou pessoas. Duas grandezas são **diretamente proporcionais** quando multiplicar uma por certo fator multiplica a outra pelo mesmo fator.",
        },
        {
          tipo: "p",
          texto:
            "Se cadernos iguais custam R$ 8 cada (sem desconto por quantidade), 1 caderno custa R$ 8, 2 custam R$ 16, 3 custam R$ 24 e 5 custam R$ 40. A divisão $\\text{preço} \\div \\text{quantidade}$ fica sempre igual a R$ 8: essa é a **constante de proporcionalidade**.",
        },
        {
          tipo: "passos",
          titulo: "Três cadernos custam R$ 24. Quanto custam cinco?",
          passos: [
            { texto: "**Caminho 1 (encontrar uma unidade):** descubra o preço de um caderno e multiplique por 5:", tex: "24 \\div 3 = 8 \\;\\Rightarrow\\; 5 \\times 8 = 40 \\text{ reais}" },
            { texto: "**Caminho 2 (regra de três):** mantenha cada grandeza na mesma coluna e iguale o preço unitário:", tex: "\\frac{24}{3} = \\frac{P}{5} \\;\\Rightarrow\\; 3P = 24 \\times 5 \\;\\Rightarrow\\; P = \\frac{120}{3} = 40 \\text{ reais}" },
            { texto: "Confira o sentido da resposta: mais cadernos, ao mesmo preço por unidade, precisam custar mais." },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "balanca",
          acao: "equacao",
          titulo: "Experimente: isolar o valor desconhecido mantendo o equilíbrio",
          legenda:
            "Toda regra de três vira uma igualdade em que você isola o valor desconhecido fazendo a mesma operação dos dois lados. Clique em \"Próximo passo\" até achar $x$ e depois clique em \"Outra equação\" para ver outro exemplo.",
        },
        {
          tipo: "pare",
          pergunta: "Quatro cadernos iguais custam R$ 28. Mantendo o mesmo preço por unidade, quanto custam sete cadernos?",
          opcoes: [
            { texto: "R$ 49", certa: true, porQue: "Cada caderno custa $28 \\div 4 = 7$ reais, então sete custam $7 \\times 7 = 49$ reais (relação direta)." },
            { texto: "R$ 16", porQue: "Você montou como relação inversa ($4 \\times 28 \\div 7 = 16$). Mais cadernos não podem custar menos." },
            { texto: "R$ 56", porQue: "R$ 56 seria o preço de 8 cadernos (o dobro de 4), mas a pergunta pede 7 cadernos." },
          ],
        },
      ],
    },
    {
      titulo: "Direta, inversa ou sem proporcionalidade?",
      blocos: [
        {
          tipo: "p",
          texto:
            "Agora imagine uma conta **fixa** de R$ 240 dividida igualmente entre amigos. Com 3 amigos, cada um paga R$ 80; com 5, cada um paga R$ 48. Mais pessoas significam menos dinheiro por pessoa: as grandezas são **inversamente proporcionais**.",
        },
        {
          tipo: "passos",
          titulo: "Na relação inversa, o produto é que fica constante",
          passos: [
            { texto: "O total da conta não muda ($3 \\times 80 = 240$). Chamando de $P$ o valor por pessoa entre 5 amigos:", tex: "3 \\times 80 = 5 \\times P" },
            { texto: "Dividindo os dois lados por 5:", tex: "P = \\frac{240}{5} = 48 \\text{ reais por pessoa}" },
            { texto: "Isso só vale se a despesa continuar em R$ 240. Se chegarem amigos e o grupo pedir mais comida, o total muda." },
          ],
        },
        {
          tipo: "p",
          texto:
            "**Como escolher:** pergunte o que acontece se uma grandeza dobrar, mantidas as condições. Se a outra também dobrar, é **direta** (divisão constante). Se cair pela metade, é **inversa** (produto constante). E se não acontecer nenhuma das duas coisas? Então não cabe regra de três.",
        },
        {
          tipo: "passos",
          titulo: "Quando a regra de três falha: taxa fixa",
          passos: [
            { texto: "Um serviço de entrega cobra R$ 8 de taxa fixa mais R$ 3 por quilômetro." },
            { texto: "Para 2 km, o preço é:", tex: "8 + 3 \\times 2 = 14 \\text{ reais}" },
            { texto: "Para 4 km (o dobro da distância), o preço é:", tex: "8 + 3 \\times 4 = 20 \\text{ reais (e não R\\$ 28)}" },
          ],
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Nem tudo que sobe junto é proporcional",
          texto: [
            "Taxas fixas, descontos por quantidade ou mudanças de ritmo quebram a proporcionalidade. Antes de montar a regra de três, procure esses elementos e coloque todas as medidas na mesma unidade (não misture gramas com quilogramas).",
            "Em finanças, vale o mesmo cuidado: no mesmo período e à mesma taxa, o rendimento é proporcional ao capital (se R$ 100 rendem R$ 8, R$ 450 rendem $4{,}5 \\times 8 = 36$ reais). Mas uma **taxa efetiva anual** não pode ser dividida por 12 para virar taxa mensal em juros compostos, porque o saldo cresce sobre ele mesmo a cada mês.",
          ],
        },
        {
          tipo: "pare",
          pergunta: "Uma despesa fixa de R$ 300 seria dividida entre 4 pessoas. Se 6 pessoas dividirem a mesma despesa, quanto paga cada uma?",
          opcoes: [
            { texto: "R$ 50", certa: true, porQue: "A relação é inversa porque o total continua R$ 300: cada pessoa paga $300 \\div 6 = 50$ reais." },
            { texto: "R$ 450", porQue: "Você multiplicou em cruz como se fosse direta ($300 \\times 6 \\div 4$). Mais pessoas dividindo a mesma conta pagam menos, não mais." },
            { texto: "R$ 75", porQue: "R$ 75 era o valor por pessoa quando eram 4 pessoas ($300 \\div 4$). Com 6 pessoas, cai para R$ 50." },
          ],
        },
      ],
    },
    {
      titulo: "Regra de três composta e comparação de embalagens",
      blocos: [
        {
          tipo: "p",
          texto:
            "Quando três grandezas variam juntas (como pessoas, tempo e produção), falamos em **regra de três composta**. Em vez de decorar setas para cima e para baixo, descubra quanto **uma pessoa faz em uma hora**.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: dois voluntários montam 48 kits em 3 horas",
          passos: [
            { texto: "Total de horas individuais trabalhadas:", tex: "2 \\times 3 = 6 \\text{ horas-voluntário}" },
            { texto: "Ritmo individual (constante):", tex: "48 \\div 6 = 8 \\text{ kits por hora por voluntário}" },
            { texto: "Com 3 voluntários por 4 horas, mantendo o ritmo e havendo material:", tex: "3 \\times 4 = 12 \\text{ horas-voluntário} \\;\\Rightarrow\\; 12 \\times 8 = 96 \\text{ kits}" },
          ],
        },
        {
          tipo: "passos",
          titulo: "Exemplo resolvido: comparando pacotes no mercado",
          passos: [
            { texto: "Pacote A: 750 g por R$ 18. Pacote B: 1,25 kg por R$ 28. Primeiro, passe tudo para a mesma unidade:", tex: "1{,}25 \\text{ kg} = 1.250 \\text{ g}" },
            { texto: "Preço por grama do pacote A:", tex: "18 \\div 750 = 0{,}024 \\text{ real por grama}" },
            { texto: "Quanto custariam 1.250 g mantendo o preço do pacote A:", tex: "1.250 \\times 0{,}024 = 30 \\text{ reais} \\quad \\left(\\text{ou } \\frac{1.250 \\times 18}{750} = 30\\right)" },
            { texto: "Comparando na mesma massa (1,25 kg):", tex: "30 - 28 = 2 \\text{ reais mais barato no pacote de 1,25 kg}" },
          ],
        },
        {
          tipo: "p",
          texto:
            "Antes de aceitar qualquer resposta, faça uma previsão rápida: mais unidades pelo mesmo preço unitário custam mais; mais pessoas na mesma conta pagam menos. Se o número apontar na direção errada, revise a montagem.",
        },
      ],
    },
    {
      titulo: "Resumo",
      blocos: [
        {
          tipo: "lista",
          itens: [
            "**Relação direta:** a divisão entre as grandezas fica constante (quantidade e preço com valor unitário fixo).",
            "**Relação inversa:** o produto entre as grandezas fica constante (pessoas e valor por pessoa numa conta fixa).",
            "**Caminho mais seguro:** ache primeiro o valor de uma unidade, o total fixo ou o ritmo individual.",
            "**Mesma unidade:** converta gramas e quilogramas (ou minutos e horas) antes de comparar.",
            "**Limites:** taxa fixa, desconto por volume e juros compostos quebram a regra de três simples. Nas aulas seguintes, potências e raízes tratam do crescimento que muda sobre ele mesmo.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "mat-1-04-x1",
      enunciado: [
        "Em uma papelaria, 6 blocos de notas idênticos custam R$ 42.",
        "Mantendo o mesmo preço por unidade, quanto custam 10 blocos?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 25,20", porQue: "Você usou a conta inversa ($6 \\times 42 \\div 10$). Mais blocos pelo mesmo preço unitário custam mais." },
        { letra: "B", texto: "R$ 46,00", porQue: "Você somou os 4 blocos a mais como se fossem R$ 4. Cada bloco custa R$ 7, não R$ 1." },
        { letra: "C", texto: "R$ 70,00", porQue: "Isso. Cada bloco custa $42 \\div 6 = 7$ reais, então 10 blocos custam $10 \\times 7 = 70$ reais." },
        { letra: "D", texto: "R$ 60,00", porQue: "R$ 60 daria R$ 6 por bloco, mas $42 \\div 6 = 7$ reais cada." },
        { letra: "E", texto: "R$ 84,00", porQue: "R$ 84 seria o dobro de 6 blocos (12 blocos), e não 10 blocos." },
      ],
      correta: "C",
      resolucao: [
        "Preço de 1 bloco: $42 \\div 6 = 7$ reais.",
        "Preço de 10 blocos: $10 \\times 7 = 70$ reais. Alternativa **C**.",
      ],
    },
    {
      id: "mat-1-04-x2",
      enunciado: [
        "Quatro impressoras iguais, trabalhando no mesmo ritmo, imprimem todos os apostilados de uma escola em 6 horas.",
        "Em quanto tempo 6 impressoras iguais fariam a mesma tarefa?",
      ],
      alternativas: [
        { letra: "A", texto: "9 horas", porQue: "Você tratou como relação direta ($6 \\times 6 \\div 4 = 9$). Mais impressoras fazem a tarefa em menos tempo." },
        { letra: "B", texto: "4 horas", porQue: "Isso. A tarefa exige $4 \\times 6 = 24$ horas de máquina; com 6 impressoras, $24 \\div 6 = 4$ horas." },
        { letra: "C", texto: "3 horas", porQue: "Para cair pela metade (de 6 para 3 horas), seriam necessárias o dobro de impressoras (8), e não 6." },
        { letra: "D", texto: "8 horas", porQue: "Aumentar o número de impressoras reduz o tempo total; a relação é inversamente proporcional." },
        { letra: "E", texto: "2 horas", porQue: "Com 6 impressoras por 2 horas seriam só 12 horas de máquina, metade das 24 necessárias." },
      ],
      correta: "B",
      resolucao: [
        "A relação é inversa: o produto $\\text{impressoras} \\times \\text{horas}$ é constante.",
        "Total de horas de máquina: $4 \\times 6 = 24$.",
        "Com 6 impressoras: $24 \\div 6 = 4$ horas. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-04-x3",
      enunciado: [
        "No supermercado, um pacote de 400 g de castanhas custa R$ 12, e outro pacote de 500 g da mesma marca custa R$ 14.",
        "Qual é o preço por quilograma de cada pacote e qual opção é mais barata por quantidade?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 30/kg no de 400 g e R$ 28/kg no de 500 g; o de 500 g é mais barato", porQue: "Isso. $12 \\div 0{,}4 = 30$ reais/kg e $14 \\div 0{,}5 = 28$ reais/kg: o pacote de 500 g economiza R$ 2 por kg." },
        { letra: "B", texto: "R$ 30/kg no de 400 g e R$ 35/kg no de 500 g; o de 400 g é mais barato", porQue: "Para 500 g (meio quilo), 1 kg é o dobro de R$ 14, ou seja, R$ 28/kg, não R$ 35/kg." },
        { letra: "C", texto: "O de 400 g é mais barato porque custa R$ 12 contra R$ 14", porQue: "Comparar R$ 12 com R$ 14 ignora que os pacotes têm massas diferentes." },
        { letra: "D", texto: "Os dois custam o mesmo por quilo, R$ 28/kg", porQue: "Em 400 g por R$ 12, cada 100 g custa R$ 3, logo 1.000 g custam R$ 30/kg, não R$ 28/kg." },
        { letra: "E", texto: "R$ 4,80/kg no de 400 g e R$ 7,00/kg no de 500 g; o de 400 g é mais barato", porQue: "Você multiplicou o preço pela massa em kg ($12 \\times 0{,}4$) em vez de dividir ($12 \\div 0{,}4$)." },
      ],
      correta: "A",
      resolucao: [
        "Convertemos para quilogramas: $400 \\text{ g} = 0{,}4 \\text{ kg}$ e $500 \\text{ g} = 0{,}5 \\text{ kg}$.",
        "Pacote de 400 g: $12 \\div 0{,}4 = 30$ reais por kg.",
        "Pacote de 500 g: $14 \\div 0{,}5 = 28$ reais por kg. O pacote de 500 g é mais barato por quantidade. Alternativa **A**.",
      ],
    },
    {
      id: "mat-1-04-x4",
      enunciado: [
        "Um técnico cobra R$ 10 de taxa fixa de visita mais R$ 4 por hora de serviço. Em 1 hora de trabalho, a conta fica em R$ 14.",
        "Quanto custam 3 horas de serviço, e por que a regra de três direta dá a resposta errada aqui?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 42, porque 3 horas custam exatamente três vezes o preço de 1 hora", porQue: "A taxa fixa de R$ 10 é cobrada uma só vez, não a cada hora. Multiplicar R$ 14 por 3 cobra a visita três vezes." },
        { letra: "B", texto: "R$ 22, porque a taxa fixa de R$ 10 impede a proporcionalidade direta", porQue: "Isso. Em 3 horas o valor é $10 + 4 \\times 3 = 22$ reais. A taxa fixa quebra a proporcionalidade." },
        { letra: "C", texto: "R$ 34, porque a visita aumenta com o tempo", porQue: "A taxa de R$ 10 é fixa e só entra uma vez; o que cresce com as horas são os R$ 4 por hora ($4 \\times 3 = 12$)." },
        { letra: "D", texto: "R$ 12, porque o preço por hora é R$ 4", porQue: "R$ 12 é só a parte das 3 horas ($4 \\times 3$). Falta somar os R$ 10 da visita fixa." },
        { letra: "E", texto: "R$ 30, porque a relação é inversamente proporcional", porQue: "Mais horas custam mais, não menos; além disso, a taxa fixa impede tanto a direta quanto a inversa." },
      ],
      correta: "B",
      resolucao: [
        "Cálculo correto: $\\text{taxa fixa} + 4 \\times \\text{horas} = 10 + 4 \\times 3 = 22$ reais.",
        "Se usássemos regra de três a partir de 1 hora = R$ 14, acharíamos $3 \\times 14 = 42$ reais, o que está errado porque a taxa fixa não triplica. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-04-x5",
      enunciado: [
        "Dois voluntários montam 40 cestas básicas em 2 horas, trabalhando no mesmo ritmo.",
        "Mantendo esse ritmo e com mantimentos disponíveis, quantas cestas 3 voluntários montam em 3 horas?",
      ],
      alternativas: [
        { letra: "A", texto: "60 cestas", porQue: "Você multiplicou 40 por $3/2$ só uma vez (como se apenas o número de voluntários ou apenas as horas tivessem subido)." },
        { letra: "B", texto: "80 cestas", porQue: "80 cestas seriam 8 horas-voluntário, mas 3 voluntários por 3 horas somam $3 \\times 3 = 9$ horas-voluntário." },
        { letra: "C", texto: "90 cestas", porQue: "Isso. Antes: $2 \\times 2 = 4$ horas individuais -> $40 \\div 4 = 10$ cestas/hora por pessoa. Depois: $3 \\times 3 = 9$ horas -> $9 \\times 10 = 90$." },
        { letra: "D", texto: "120 cestas", porQue: "120 cestas exigiriam 12 horas-voluntário (como 3 pessoas por 4 horas), não 9." },
        { letra: "E", texto: "45 cestas", porQue: "Confira o ritmo individual: 2 pessoas em 2 horas fazem 40 cestas, ou 10 por hora-pessoa (não 5)." },
      ],
      correta: "C",
      resolucao: [
        "Horas individuais na primeira situação: $2 \\times 2 = 4$ horas-voluntário.",
        "Ritmo constante por pessoa: $40 \\div 4 = 10$ cestas por hora.",
        "Horas individuais na nova situação: $3 \\times 3 = 9$ horas-voluntário.",
        "Produção total: $9 \\times 10 = 90$ cestas. Alternativa **C**.",
      ],
    },
  ],
};
