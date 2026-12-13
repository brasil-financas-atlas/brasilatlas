import type { AcaoDiagrama, IdDiagrama } from "../../../../api/src/obecon/diagramas";

/*
 * "E se...?" embaixo de cada desenho: perguntas prontas que mexem no desenho e trazem a explicação
 * escrita pela equipe. Sem IA: funciona em qualquer ano. Os números batem com o que cada desenho
 * mostra (trilhas/diagramas/financas-modelo.ts e os presets de cada componente).
 */

export interface Cenario {
  pergunta: string;
  acao: AcaoDiagrama;
  resposta: string;
}

export const CENARIOS: Record<IdDiagrama, Cenario[]> = {
  mercado: [
    { pergunta: "E se a renda das famílias subir?", acao: "demanda_aumenta", resposta: "Para um bem normal, com mais renda mais gente quer comprar a cada preço: a demanda vai para a direita. O preço e a quantidade de equilíbrio sobem." },
    { pergunta: "E se uma seca derrubar a safra?", acao: "oferta_diminui", resposta: "Com menos produto a cada preço, a oferta vai para a esquerda. O preço sobe e a quantidade vendida cai." },
    { pergunta: "E se uma máquina nova baratear a produção?", acao: "oferta_aumenta", resposta: "Produzir fica mais barato e os vendedores oferecem mais a cada preço: a oferta vai para a direita. O preço cai e a quantidade sobe." },
    { pergunta: "E se sair uma notícia de que o produto faz mal?", acao: "demanda_diminui", resposta: "Menos gente quer comprar a cada preço: a demanda vai para a esquerda. O preço e a quantidade caem." },
    { pergunta: "E se o governo cobrar um imposto por unidade?", acao: "imposto", resposta: "O imposto abre uma cunha: o comprador paga mais e o vendedor recebe menos do que antes. Vende-se menos, e as trocas que deixam de acontecer são o peso morto." },
    { pergunta: "E se o governo tabelar o preço abaixo do equilíbrio?", acao: "preco_maximo", resposta: "A esse preço, mais gente quer comprar e menos gente quer vender: falta produto. Aparecem filas e mercado paralelo." },
    { pergunta: "E se houver um preço mínimo acima do equilíbrio?", acao: "preco_minimo", resposta: "Os vendedores querem vender mais do que os compradores querem levar: sobra produto." },
    { pergunta: "E se o governo der um subsídio por unidade?", acao: "subsidio", resposta: "O vendedor recebe mais, o comprador paga menos e a quantidade sobe. A conta fica com o governo, ou seja, com quem paga imposto." },
    { pergunta: "E se a fábrica poluir o rio?", acao: "externalidade_negativa", resposta: "O custo da poluição não entra no preço: o custo social fica acima do privado e o mercado produz mais do que seria bom para todos. Uma taxa sobre a poluição aproxima os dois." },
    { pergunta: "E se só uma empresa vender o produto?", acao: "monopolio", resposta: "O monopolista escolhe a quantidade em que a receita marginal iguala o custo marginal: vende menos e cobra mais do que num mercado com concorrência." },
  ],
  jogo: [
    { pergunta: "E se cada um só pensar em si?", acao: "dilema_prisioneiros", resposta: "Confessar é melhor seja qual for a escolha do outro, então os dois confessam. E os dois acabam pior do que se tivessem ficado calados." },
    { pergunta: "E se duas empresas combinarem preço alto?", acao: "cartel", resposta: "Cada empresa ganha baixando o preço enquanto a outra mantém o combinado. Por isso cartéis são instáveis, além de proibidos pela lei de defesa da concorrência." },
    { pergunta: "E se os dois só ganharem fazendo a mesma coisa?", acao: "coordenacao", resposta: "Há dois equilíbrios: os dois escolhem A ou os dois escolhem B. O problema aqui não é a traição, é combinar qual dos dois." },
  ],
  limoes: [
    { pergunta: "E se ninguém puder conferir o carro antes de comprar?", acao: "sem_garantia", resposta: "O comprador só aceita pagar o preço de um carro médio. Quem tem carro bom não vende por esse preço e sai do mercado, e sobram os ruins." },
    { pergunta: "E se o vendedor der garantia?", acao: "com_garantia", resposta: "Só quem tem carro bom aceita dar garantia, porque o ruim daria prejuízo. A garantia vira um sinal, e os carros bons voltam a ser vendidos." },
  ],
  prospect: [
    { pergunta: "E se você ganhar R$ 100?", acao: "ganho", resposta: "A curva sobe, mas cada real a mais alegra um pouco menos que o anterior." },
    { pergunta: "E se você perder R$ 100?", acao: "perda", resposta: "A curva desce mais do que subiu no ganho: perder R$ 100 dói mais do que ganhar R$ 100 alegra. É a aversão à perda." },
  ],
  lorenz: [
    { pergunta: "E se todo mundo tivesse a mesma renda?", acao: "igualdade", resposta: "A curva vira a diagonal: os 10% mais pobres teriam 10% da renda, a metade mais pobre teria 50%. O índice de Gini seria zero." },
    { pergunta: "E se fosse um país nórdico?", acao: "nordico", resposta: "A curva fica bem mais perto da diagonal e o Gini cai. Impostos e serviços públicos diminuem a distância entre ricos e pobres." },
    { pergunta: "E o Brasil?", acao: "brasil", resposta: "A curva fica longe da diagonal: a metade mais pobre fica com uma fatia pequena da renda. O Brasil está entre os países mais desiguais do mundo." },
  ],
  pib: [
    { pergunta: "E se o governo gastar mais?", acao: "pib_despesa", resposta: "G é uma das parcelas de C + I + G + X − M: com o resto parado, o PIB pela ótica da despesa sobe." },
    { pergunta: "E se os preços subirem e a produção não?", acao: "pib_real", resposta: "O PIB nominal sobe, mas o real, que desconta a inflação, fica parado. Para saber se o país produziu mais, olhe o real." },
  ],
  selic: [
    { pergunta: "E se o Banco Central subir a Selic?", acao: "selic_sobe", resposta: "O crédito fica mais caro, compra-se menos a prazo e o real tende a se valorizar. Com menos demanda, a inflação tende a cair, com alguns meses de atraso." },
    { pergunta: "E se a Selic cair?", acao: "selic_desce", resposta: "O crédito fica mais barato e o consumo e o investimento crescem. Se a queda for grande demais, a inflação pode subir." },
  ],
  bens: [],
  equilibrio: [
    { pergunta: "E se o preço ficar perto do custo variável?", acao: "preco_baixo", resposta: "Cada unidade vendida sobra pouco para pagar o custo fixo, então é preciso vender muito mais para empatar: o ponto de equilíbrio dispara." },
  ],
  juros: [
    { pergunta: "E se compararmos simples e compostos em 10 períodos?", acao: "simples_compostos", resposta: "A 10% por período, R$ 1.000 viram R$ 2.000 nos simples e R$ 2.593,74 nos compostos. A diferença é o juro sobre juro." },
    { pergunta: "E se o prazo for 30 períodos?", acao: "prazo_longo", resposta: "Nos compostos a curva se afasta da reta: a 10%, o montante passa de 17 vezes o inicial, contra 4 vezes nos simples." },
    { pergunta: "E se a taxa for 8% ao ano?", acao: "regra_72", resposta: "Pela regra de 72, o dinheiro dobra em cerca de 72 ÷ 8 = 9 anos. A conta exata dá 9,01 anos." },
  ],
  inflacao: [
    { pergunta: "E se a aplicação render 3% e a inflação for 6%?", acao: "juro_real_negativo", resposta: "Você tem mais reais, mas compra menos: o juro real é 1,03 ÷ 1,06 − 1, cerca de −2,8%." },
    { pergunta: "E se render 12% com inflação de 4,5%?", acao: "juro_real_positivo", resposta: "O juro real é 1,12 ÷ 1,045 − 1, cerca de 7,2%: um pouco menos que a conta de cabeça 12 − 4,5 = 7,5." },
    { pergunta: "E se a inflação for 0,5% todo mês por um ano?", acao: "acumulada", resposta: "Os meses se multiplicam: 1,005 elevado a 12, menos 1, dá cerca de 6,17%, não 6%." },
  ],
  porcentagem: [
    { pergunta: "E se quisermos 25% de um total?", acao: "parte_do_todo", resposta: "25% é 25 de cada 100, ou um quarto: 25 quadradinhos dos 100." },
    { pergunta: "E se o preço subir 20% e depois cair 20%?", acao: "aumento_desconto", resposta: "Não volta ao início: 100 × 1,2 × 0,8 = 96. Os 20% da queda são calculados sobre um valor maior." },
    { pergunta: "E se der 10% de desconto e depois mais 10%?", acao: "descontos_sucessivos", resposta: "O desconto total é 19%, não 20%: 0,9 × 0,9 = 0,81." },
  ],
  balanca: [
    { pergunta: "E se fizermos a mesma coisa dos dois lados?", acao: "isolar", resposta: "A balança continua equilibrada. Tirando 3 dos dois pratos e depois dividindo os dois por 2, sobra x = 4." },
  ],
  reta: [
    { pergunta: "E se eu devo R$ 300 e pago R$ 180?", acao: "pagar_divida", resposta: "Pagar anda para a direita na reta: −300 + 180 = −120. Ainda falta pagar R$ 120 para chegar ao zero." },
    { pergunta: "E se eu tenho R$ 200 e gasto R$ 350?", acao: "gastar_alem", resposta: "Gastar anda para a esquerda e passa do zero: 200 − 350 = −150. Agora você deve R$ 150." },
    { pergunta: "E se eu pagar a dívida inteira?", acao: "quitar", resposta: "−250 + 250 = 0. Zero é quitado: não deve nada, mas também não sobra nada." },
  ],
  fracoes: [
    { pergunta: "E se eu cortar cada quarto ao meio?", acao: "equivalentes", resposta: "1/4 vira 2/8: o dobro de pedaços, cada um com metade do tamanho. A parte pintada não muda, e as duas valem 0,25." },
    { pergunta: "E se eu quiser 3/5 em porcentagem?", acao: "decimal_porcentagem", resposta: "Cortando cada quinto em 20 pedaços, 3/5 vira 60/100: 0,6, ou 60%." },
    { pergunta: "E se o numerador for maior que o denominador?", acao: "maior_que_um", resposta: "5/4 precisa de mais de um todo: um inteiro (4/4) e mais um quarto. Vale 1,25, ou 125%." },
  ],
  investimentos: [
    { pergunta: "E se compararmos por 1 ano, com CDI de 10%?", acao: "comparar", resposta: "Depois do imposto: a poupança rende cerca de 6,2%, o CDB a 100% do CDI cerca de 8,25% e a LCI a 90% do CDI cerca de 9%, sem imposto. Taxas de exemplo, não as de hoje." },
    { pergunta: "E se o dinheiro ficar aplicado mais tempo?", acao: "prazo_ir", resposta: "O imposto de renda do CDB cai com o prazo: 22,5% até 180 dias, 20% até 360, 17,5% até 720 e 15% depois. A LCI continua isenta para pessoa física." },
  ],
};
