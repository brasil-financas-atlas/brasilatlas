import type { AulaObecon } from "../tipos.js";

export const aula: AulaObecon = {
  id: "mat-1-07",
  titulo: "Equações de 1º grau",
  chamada:
    "Você já tem R$ 150 guardados e poupa R$ 50 por mês para chegar a R$ 600, ou precisa saber quantos produtos vender para a receita empatar com o custo. Como transformar perguntas assim em equações e achar o valor exato?",
  minutosLeitura: 14,
  resumoParaIA:
    "Equação de 1º grau é uma igualdade com incógnita de expoente 1 na forma ax + b = c (a ≠ 0), com solução única x = (c − b)/a. Funciona como balança de dois pratos: somar, subtrair, multiplicar ou dividir os dois lados pelo mesmo número (não zero) mantém a igualdade. Exemplo: 2x + 3 = 11 -> 2x = 8 -> x = 4 (confere: 2·4 + 3 = 11). Trata negativos (−3x + 4 = 19 -> x = −5), parênteses (2(x + 4) = 18 -> x = 5) e x dos dois lados (5x + 2 = 2x + 17 -> x = 5). Casos especiais: 2x + 4 = 2x + 9 dá 4 = 9 (sem solução); 2(x + 3) = 2x + 6 vale para qualquer x. Em finanças: capital inicial (1,08x = 1.296 -> x = 1.200), meses até meta (150 + 50m = 600 -> m = 9) e ponto de equilíbrio (28q = 120 + 16q -> q = 10, R$ 280). No gráfico, a solução é onde duas retas se cruzam ou onde y = 3x − 6 cruza o eixo horizontal. Limite: achar taxa em vários períodos compostos envolve potências, não 1º grau.",
  diagramas: ["balanca", "equilibrio"],
  secoes: [
    {
      titulo: "Ideia central",
      blocos: [
        {
          tipo: "quadro",
          estilo: "ideia",
          titulo: "O que você faz de um lado, faz do outro",
          texto: [
            "Uma equação de 1º grau é uma igualdade com um valor desconhecido, chamado de **incógnita**. Pense nela como uma balança de dois pratos em equilíbrio.",
            "Para descobrir o valor da incógnita, você faz a mesma operação nos dois lados até deixá-la sozinha, e depois confere substituindo na equação original.",
          ],
        },
      ],
    },
    {
      titulo: "O que é uma equação de 1º grau",
      blocos: [
        {
          tipo: "p",
          texto:
            "Se uma caixa tem alguns lápis e, depois de colocar mais 7, passa a ter 19, escrevemos $x + 7 = 19$. A letra $x$ representa a quantidade inicial; como $12 + 7 = 19$, a solução é $x = 12$.",
        },
        {
          tipo: "p",
          texto:
            "Depois de simplificada, toda equação de 1º grau tem a forma $ax + b = c$, com $a, b, c$ conhecidos e **$a \\neq 0$**. Ela é de 1º grau porque a incógnita aparece com expoente 1 (não há $x^2$ nem $x^3$). Em $2x$, o sinal de multiplicação está implícito: significa $2 \\times x$.",
        },
        {
          tipo: "tabela",
          cabecalho: ["Conceito", "Significado"],
          linhas: [
            ["Equação", "Igualdade entre duas expressões"],
            ["Incógnita", "Valor desconhecido, geralmente chamado de $x$"],
            ["1º grau", "A incógnita aparece sem expoente ($x$, não $x^2$ nem $x^3$)"],
            ["Membro", "Cada lado da igualdade (esquerdo e direito)"],
            ["Isolamento", "Deixar a incógnita sozinha de um lado"],
            ["Solução (raiz)", "Valor de $x$ que torna os dois lados iguais"],
          ],
        },
        {
          tipo: "p",
          texto:
            "Para conferir se um número é solução, substitua $x$ e calcule os dois lados. Em $3x + 2 = 17$, $x = 5$ confere ($3 \\times 5 + 2 = 17$), mas $x = 4$ não ($3 \\times 4 + 2 = 14$). Atenção à linguagem: \"o dobro de $x$, mais 3\" é $2x + 3$, enquanto \"o dobro da soma de $x$ com 3\" é $2(x + 3)$.",
        },
        {
          tipo: "pare",
          pergunta: "Qual expressão representa \"o triplo da soma de um número $x$ com 4\"?",
          opcoes: [
            { texto: "$3x + 4$", porQue: "$3x + 4$ é \"o triplo de $x$, mais 4\". Só o $x$ foi multiplicado por 3, não a soma toda." },
            { texto: "$3(x + 4)$", certa: true, porQue: "Os parênteses mostram que a soma $x + 4$ inteira é multiplicada por 3." },
            { texto: "$x + 3 \\times 4$", porQue: "Aqui só o 4 foi multiplicado por 3, deixando o $x$ de fora." },
          ],
        },
      ],
    },
    {
      titulo: "A regra da balança e casos comuns",
      blocos: [
        {
          tipo: "p",
          texto:
            "Você pode **somar ou subtrair** o mesmo número nos dois membros, e **multiplicar ou dividir** os dois membros pelo mesmo número **diferente de zero**. A frase popular \"passar para o outro lado trocando de sinal\" é só um atalho para essas operações nos dois lados.",
        },
        {
          tipo: "passos",
          titulo: "Resolvendo 2x + 3 = 11 passo a passo",
          passos: [
            { texto: "Subtraia 3 dos dois lados para eliminar o $+3$:", tex: "2x + 3 - 3 = 11 - 3 \\;\\Rightarrow\\; 2x = 8" },
            { texto: "Divida os dois lados por 2 para isolar $x$:", tex: "\\frac{2x}{2} = \\frac{8}{2} \\;\\Rightarrow\\; x = 4" },
            { texto: "Confira na equação original:", tex: "2 \\times 4 + 3 = 8 + 3 = 11" },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "balanca",
          acao: "equacao",
          titulo: "Experimente: equilibrando os pratos em 2x + 3 = 11",
          legenda:
            "Clique em \"Próximo passo\" duas vezes para ver a balança retirar 3 bolinhas de cada lado e depois dividir os dois pratos por 2, chegando a x = 4. Clique em \"Outra equação\" para treinar outros exemplos.",
        },
        {
          tipo: "formula",
          tex: "ax + b = c \\quad \\Rightarrow \\quad x = \\frac{c - b}{a} \\qquad (a \\neq 0)",
          legenda: "A fórmula resume o isolamento, mas entender as operações permite resolver qualquer equação equivalente.",
        },
        {
          tipo: "passos",
          titulo: "Três situações comuns: negativo, parênteses e x dos dois lados",
          passos: [
            { texto: "**Com número negativo** ($-3x + 4 = 19$): subtraia 4 e divida por $-3$:", tex: "-3x = 15 \\;\\Rightarrow\\; x = \\frac{15}{-3} = -5" },
            { texto: "**Com parênteses** ($2(x + 4) = 18$): divida os dois lados por 2 (ou distribua $2x + 8 = 18$):", tex: "x + 4 = 9 \\;\\Rightarrow\\; x = 5" },
            { texto: "**Com $x$ dos dois lados** ($5x + 2 = 2x + 17$): subtraia $2x$ dos dois lados, depois subtraia 2 e divida por 3:", tex: "3x + 2 = 17 \\;\\Rightarrow\\; 3x = 15 \\;\\Rightarrow\\; x = 5" },
          ],
        },
        {
          tipo: "p",
          texto:
            "Graficamente, resolver $2x + 3 = 11$ equivale a achar onde as retas $y = 2x + 3$ e $y = 11$ se cruzam ($x = 4$, $y = 11$). Já em $3x - 6 = 0$, a solução $x = 2$ é o ponto em que a reta $y = 3x - 6$ cruza o eixo horizontal (onde $y = 0$).",
        },
        {
          tipo: "quadro",
          estilo: "cuidado",
          titulo: "Zero na divisão e quando a incógnita desaparece",
          texto: [
            "Nunca divida por zero (é proibido) nem multiplique os dois lados por zero (isso transforma qualquer equação em $0 = 0$ e apaga a informação sobre $x$).",
            "Se a incógnita sumir durante a conta, leia o que sobrou: em $2x + 4 = 2x + 9$, tirar $2x$ deixa $4 = 9$, que é falso (**sem solução**). Já em $2(x + 3) = 2x + 6$, os dois lados ficam idênticos (**qualquer $x$ funciona**).",
          ],
        },
        {
          tipo: "pare",
          pergunta: "Ao simplificar $4x + 8 = 4x + 11$, subtraímos $4x$ dos dois lados e chegamos a $8 = 11$. O que isso significa?",
          opcoes: [
            { texto: "A equação não tem solução", certa: true, porQue: "Como $8 = 11$ é falso, nenhum valor de $x$ consegue tornar os dois lados iguais." },
            { texto: "Qualquer valor de $x$ é solução", porQue: "Isso só aconteceria se sobrasse uma igualdade sempre verdadeira, como $8 = 8$." },
            { texto: "A solução é $x = 3$", porQue: "Testando $x = 3$: $4(3) + 8 = 20$, enquanto $4(3) + 11 = 23$, que não são iguais." },
          ],
        },
      ],
    },
    {
      titulo: "No cotidiano e em finanças",
      blocos: [
        {
          tipo: "p",
          texto:
            "Para transformar um problema em equação, escolha primeiro o que a letra representa e mantenha as unidades coerentes.",
        },
        {
          tipo: "passos",
          titulo: "Exemplo: enchendo um reservatório",
          passos: [
            { texto: "Um reservatório começa com 14 litros e recebe 6 litros por minuto. Em quantos minutos ($t$) chega a 50 litros?", tex: "14 + 6t = 50" },
            { texto: "Subtraia 14 dos dois lados:", tex: "6t = 36" },
            { texto: "Divida por 6 e confira ($14 + 6 \\times 6 = 50$):", tex: "t = 6 \\text{ minutos}" },
          ],
        },
        {
          tipo: "tabela",
          cabecalho: ["Pergunta financeira", "Equação", "Solução"],
          linhas: [
            ["Quanto foi aplicado para virar R$ 1.296 após um período com 8% de rendimento?", "$1{,}08x = 1.296$", "$x = \\text{R\\$ } 1.200$"],
            ["Começando com R$ 150 e guardando R$ 50/mês, em quantos meses chega a R$ 600?", "$150 + 50m = 600$", "$m = 9 \\text{ meses}$"],
            ["Receita de R$ 28/unidade vs. custo de R$ 120 mais R$ 16/unidade: quando empatam?", "$28q = 120 + 16q$", "$q = 10 \\text{ unidades}$"],
          ],
          legenda: "Problemas financeiros que viram equações de 1º grau.",
        },
        {
          tipo: "passos",
          titulo: "Ponto de equilíbrio passo a passo",
          passos: [
            { texto: "Chamando de $q$ a quantidade vendida: receita $= 28q$ e custo $= 120 + 16q$. Igualando os dois:", tex: "28q = 120 + 16q" },
            { texto: "Subtraia $16q$ dos dois lados:", tex: "12q = 120" },
            { texto: "Divida por 12:", tex: "q = 10 \\text{ produtos}" },
            { texto: "Confira em reais: receita $28 \\times 10 = 280$ e custo $120 + 16 \\times 10 = 280$. Abaixo de 10 há prejuízo; acima de 10, lucro." },
          ],
        },
        {
          tipo: "diagrama",
          diagrama: "equilibrio",
          acao: "ponto_equilibrio",
          titulo: "Experimente: a solução como cruzamento de duas retas",
          legenda:
            "A reta verde é a receita e a laranja é o custo. Mexa no preço ou no custo fixo e acompanhe o ponto em que as retas se cruzam: ali receita e custo se igualam, exatamente como na equação acima.",
        },
        {
          tipo: "p",
          texto:
            "**Limite do método:** nem todo problema com dinheiro é de 1º grau. Se você quiser descobrir a taxa de juros compostos ao longo de vários períodos, a incógnita aparece dentro de uma potência, exigindo as ideias de potências e raízes.",
        },
      ],
    },
    {
      titulo: "Resumo",
      blocos: [
        {
          tipo: "lista",
          itens: [
            "Equação de 1º grau tem a forma $ax + b = c$ ($a \\neq 0$), com solução única $x = (c - b)/a$.",
            "Somar, subtrair, multiplicar ou dividir **os dois lados** pelo mesmo número (não zero) preserva a solução.",
            "Substituir o valor encontrado na equação original é a forma mais rápida de conferir a conta.",
            "No gráfico, a solução é o cruzamento entre duas retas ou o ponto onde a reta cruza o eixo horizontal.",
            "Com esta aula, você fecha a base de Álgebra do Zero e fica pronto para a Matemática Financeira Aplicada.",
          ],
        },
      ],
    },
  ],
  exercicios: [
    {
      id: "mat-1-07-x1",
      enunciado: [
        "Qual é a solução da equação $-2x + 5 = 17$?",
      ],
      alternativas: [
        { letra: "A", texto: "$x = 6$", porQue: "Testando $x = 6$: $-2(6) + 5 = -7$, diferente de 17. Faltou manter o sinal negativo ao dividir por $-2$." },
        { letra: "B", texto: "$x = -6$", porQue: "Isso. Subtraindo 5: $-2x = 12$. Dividindo por $-2$: $x = -6$. Confere: $-2(-6) + 5 = 17$." },
        { letra: "C", texto: "$x = -11$", porQue: "Você somou 5 em vez de subtrair ($17 + 5 = 22$, dividido por $-2$ dá $-11$)." },
        { letra: "D", texto: "$x = 11$", porQue: "Você somou 5 a 17 e ainda ignorou o sinal negativo do $-2$." },
        { letra: "E", texto: "$x = -12$", porQue: "$-12$ é o oposto de $12$, mas você ainda precisava dividir $12$ por $-2$." },
      ],
      correta: "B",
      resolucao: [
        "Subtraímos 5 dos dois lados: $-2x = 17 - 5 = 12$.",
        "Dividimos ambos os lados por $-2$: $x = 12 \\div (-2) = -6$.",
        "Conferência: $-2 \\times (-6) + 5 = 12 + 5 = 17$. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-07-x2",
      enunciado: [
        "Resolva a equação $3(x + 2) = 33$.",
      ],
      alternativas: [
        { letra: "A", texto: "$x = 11$", porQue: "$11$ é o valor de $x + 2$ depois de dividir por 3. Falta subtrair 2." },
        { letra: "B", texto: "$x = 9$", porQue: "Isso. Dividindo por 3: $x + 2 = 11$; subtraindo 2: $x = 9$. Confere: $3(9 + 2) = 33$." },
        { letra: "C", texto: "$x = 10{,}33$", porQue: "Você resolveu $3x + 2 = 33$ em vez de $3(x + 2) = 33$, ignorando os parênteses." },
        { letra: "D", texto: "$x = 13$", porQue: "Depois de $x + 2 = 11$, é preciso subtrair 2 dos dois lados, não somar 2." },
        { letra: "E", texto: "$x = 7$", porQue: "Testando $x = 7$: $3(7 + 2) = 27$, diferente de 33." },
      ],
      correta: "B",
      resolucao: [
        "Dividimos os dois lados por 3: $x + 2 = 11$.",
        "Subtraímos 2 dos dois lados: $x = 9$.",
        "Conferência: $3 \\times (9 + 2) = 3 \\times 11 = 33$. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-07-x3",
      enunciado: [
        "Você já tem R$ 135 guardados e decide poupar R$ 55 todo mês, sem rendimentos, para comprar um violão de R$ 685.",
        "Em quantos meses você chega exatamente ao valor do violão?",
      ],
      alternativas: [
        { letra: "A", texto: "10 meses", porQue: "Isso. A equação é $135 + 55m = 685 \\Rightarrow 55m = 550 \\Rightarrow m = 10$ meses." },
        { letra: "B", texto: "12 meses", porQue: "Em 12 meses você teria $135 + 55 \\times 12 = 795$, bem acima de R$ 685 (você esqueceu de descontar os R$ 135 iniciais)." },
        { letra: "C", texto: "15 meses", porQue: "Você somou os R$ 135 em vez de subtrair ($685 + 135 = 820$, depois dividiu por 55)." },
        { letra: "D", texto: "9 meses", porQue: "Em 9 meses você acumula $135 + 55 \\times 9 = 630$, ainda faltando R$ 55." },
        { letra: "E", texto: "11 meses", porQue: "Em 11 meses você acumula $135 + 55 \\times 11 = 740$, passando em R$ 55 do valor." },
      ],
      correta: "A",
      resolucao: [
        "Chamando de $m$ o número de meses: $135 + 55m = 685$.",
        "Subtraindo 135 dos dois lados: $55m = 550$.",
        "Dividindo por 55: $m = 10$ meses. Conferência: $135 + 55 \\times 10 = 685$. Alternativa **A**.",
      ],
    },
    {
      id: "mat-1-07-x4",
      enunciado: [
        "Uma aplicação financeira passou para R$ 1.792 depois de um período com rendimento de 12%, sem taxas nem novos aportes.",
        "Qual era o valor aplicado inicialmente?",
      ],
      alternativas: [
        { letra: "A", texto: "R$ 1.576,96", porQue: "Você tirou 12% de R$ 1.792 ($1.792 \\times 0{,}88$). O rendimento de 12% incidiu sobre o valor inicial, então $1{,}12x = 1.792$." },
        { letra: "B", texto: "R$ 1.600,00", porQue: "Isso. A equação é $1{,}12x = 1.792 \\Rightarrow x = 1.792 \\div 1{,}12 = 1.600$. Confere: $1.600 \\times 1{,}12 = 1.792$." },
        { letra: "C", texto: "R$ 1.680,00", porQue: "Testando $1.680 \\times 1{,}12 = 1.881{,}60$, diferente de R$ 1.792." },
        { letra: "D", texto: "R$ 2.007,04", porQue: "Você multiplicou R$ 1.792 por $1{,}12$ em vez de dividir. O valor inicial precisa ser menor que o final." },
        { letra: "E", texto: "R$ 1.780,00", porQue: "Você subtraiu 12 reais em vez de desfazer um rendimento de 12%." },
      ],
      correta: "B",
      resolucao: [
        "Chamando o capital inicial de $x$, após 12% de rendimento ele vira $1{,}12x$.",
        "Equação: $1{,}12x = 1.792$. Dividindo os dois lados por $1{,}12$: $x = 1.600$ reais.",
        "Conferência: $1.600 \\times 1{,}12 = 1.792$. Alternativa **B**.",
      ],
    },
    {
      id: "mat-1-07-x5",
      enunciado: [
        "Uma oficina vende camisetas estampadas por R$ 38 cada. O custo fixo mensal é de R$ 140 e cada camiseta custa R$ 18 para ser produzida.",
        "Quantas camisetas precisam ser vendidas para que receita e custo sejam iguais, e qual é o valor em reais nesse ponto?",
      ],
      alternativas: [
        { letra: "A", texto: "4 camisetas, com R$ 152", porQue: "Com 4 camisetas a receita é R$ 152, mas o custo é $140 + 18 \\times 4 = 212$ (prejuízo). Você dividiu 140 pelo preço de R$ 38." },
        { letra: "B", texto: "7 camisetas, com R$ 266", porQue: "Isso. Igualando $38q = 140 + 18q \\Rightarrow 20q = 140 \\Rightarrow q = 7$. Receita e custo valem $38 \\times 7 = 266$ reais." },
        { letra: "C", texto: "8 camisetas, com R$ 304", porQue: "Com 8 camisetas a receita (R$ 304) já supera o custo ($140 + 144 = 284$). O empate vem antes, em 7." },
        { letra: "D", texto: "7 camisetas, com R$ 140", porQue: "A quantidade $q = 7$ está certa, mas R$ 140 é só o custo fixo; falta somar o custo das 7 camisetas ($7 \\times 18 = 126$)." },
        { letra: "E", texto: "3 camisetas, com R$ 114", porQue: "Você somou $38q + 18q = 56q$ em vez de subtrair $18q$ dos dois lados." },
      ],
      correta: "B",
      resolucao: [
        "Receita de $q$ camisetas: $38q$. Custo de $q$ camisetas: $140 + 18q$.",
        "Igualando: $38q = 140 + 18q$. Subtraímos $18q$ dos dois lados: $20q = 140 \\Rightarrow q = 7$ camisetas.",
        "Nesse ponto, receita $= 38 \\times 7 = 266$ reais e custo $= 140 + 18 \\times 7 = 266$ reais. Alternativa **B**.",
      ],
    },
  ],
};
