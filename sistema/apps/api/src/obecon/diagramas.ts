/*
 * Lista fechada dos desenhos interativos das aulas OBECON e das ações que cada um aceita.
 * A IA só escolhe um id daqui; o aplicativo desenha. Id fora da lista é descartado pelo código.
 */

export const DIAGRAMAS = ["mercado", "jogo", "limoes", "prospect", "lorenz", "pib", "selic", "bens", "equilibrio", "juros", "inflacao", "porcentagem", "balanca", "investimentos", "reta", "fracoes"] as const;
export type IdDiagrama = (typeof DIAGRAMAS)[number];

/** Ações por desenho. A primeira é o estado neutro. */
export const ACOES_POR_DIAGRAMA = {
  mercado: [
    "equilibrio",
    "demanda_aumenta",
    "demanda_diminui",
    "oferta_aumenta",
    "oferta_diminui",
    "imposto",
    "subsidio",
    "preco_maximo",
    "preco_minimo",
    "externalidade_negativa",
    "monopolio",
  ],
  jogo: ["dilema_prisioneiros", "cartel", "coordenacao"],
  limoes: ["sem_garantia", "com_garantia"],
  prospect: ["ganho", "perda"],
  lorenz: ["brasil", "igualdade", "nordico"],
  pib: ["pib_despesa", "pib_real"],
  selic: ["selic_sobe", "selic_desce"],
  bens: ["quadro_bens"],
  equilibrio: ["ponto_equilibrio", "preco_baixo"],
  juros: ["simples_compostos", "prazo_longo", "regra_72"],
  inflacao: ["juro_real_positivo", "juro_real_negativo", "acumulada"],
  porcentagem: ["parte_do_todo", "aumento_desconto", "descontos_sucessivos"],
  balanca: ["equacao", "isolar"],
  investimentos: ["comparar", "prazo_ir"],
  reta: ["pagar_divida", "gastar_alem", "quitar"],
  fracoes: ["equivalentes", "decimal_porcentagem", "maior_que_um"],
} as const satisfies Record<IdDiagrama, readonly string[]>;

export type AcaoDiagrama = (typeof ACOES_POR_DIAGRAMA)[IdDiagrama][number];

export const TODAS_ACOES = [...new Set(Object.values(ACOES_POR_DIAGRAMA).flat())] as AcaoDiagrama[];

export const ehDiagrama = (x: unknown): x is IdDiagrama => typeof x === "string" && (DIAGRAMAS as readonly string[]).includes(x);

export function acaoValida(diagrama: IdDiagrama, acao: unknown): acao is AcaoDiagrama {
  return typeof acao === "string" && (ACOES_POR_DIAGRAMA[diagrama] as readonly string[]).includes(acao);
}

/** Descrição para o prompt: o que cada desenho mostra e o que cada ação faz. */
export const DESCRICAO_DIAGRAMAS: Record<IdDiagrama, string> = {
  mercado:
    "gráfico de oferta e demanda. Ações: equilibrio; demanda_aumenta ou demanda_diminui (a curva de demanda desloca); oferta_aumenta ou oferta_diminui; imposto (cunha entre o preço pago e o recebido, com peso morto); subsidio; preco_maximo (tabelamento abaixo do equilíbrio, falta produto); preco_minimo (piso acima do equilíbrio, sobra produto); externalidade_negativa (custo social acima do custo privado); monopolio (receita marginal, preço acima do custo marginal)",
  jogo: "matriz de um jogo 2x2 com equilíbrio de Nash. Ações: dilema_prisioneiros; cartel (duas empresas escolhem preço alto ou baixo); coordenacao (dois equilíbrios)",
  limoes:
    "simulação do mercado de carros usados com informação assimétrica (Akerlof). Ações: sem_garantia (os carros bons saem do mercado); com_garantia (o sinal segura os bons)",
  prospect: "curva de valor da teoria da perspectiva (Kahneman e Tversky): perder dói mais que ganhar. Ações: ganho; perda",
  lorenz: "curva de Lorenz e índice de Gini. Ações: brasil; igualdade (todos com a mesma renda); nordico (país nórdico, pouca desigualdade)",
  pib: "PIB pela ótica da despesa, C + I + G + X - M, e PIB nominal contra real. Ações: pib_despesa; pib_real",
  selic:
    "caminho da taxa Selic até a inflação (crédito, consumo, câmbio, expectativas) e a regra de Taylor. Ações: selic_sobe; selic_desce",
  bens: "quadro dos tipos de bem (privado, público, comum, de clube) por rivalidade e exclusão. Ação: quadro_bens",
  equilibrio:
    "ponto de equilíbrio de um negócio: retas de receita e de custo total (fixo + variável), com a área de lucro e de prejuízo. Ações: ponto_equilibrio; preco_baixo (preço perto do custo variável, o ponto de equilíbrio dispara)",
  juros:
    "montante de R$ 1.000 ao longo dos períodos, juros simples (reta) contra compostos (curva), com taxa e prazo ajustáveis. Ações: simples_compostos (10% por período, 10 períodos); prazo_longo (10%, 30 períodos: a curva dispara); regra_72 (8% ao ano: o dinheiro dobra em cerca de 72/8 = 9 anos)",
  inflacao:
    "rendimento nominal contra inflação: quanto R$ 1.000 viram em reais e em poder de compra, com o juro real pela equação de Fisher. Ações: juro_real_positivo (rende 12%, inflação 4,5%); juro_real_negativo (rende 3%, inflação 6%: perde poder de compra); acumulada (0,5% ao mês por 12 meses dá cerca de 6,17%, não 6%)",
  porcentagem:
    "grade de 100 quadradinhos e preço que muda por porcentagens. Ações: parte_do_todo (25% de um total); aumento_desconto (sobe 20% e depois cai 20%: termina em 96 de 100); descontos_sucessivos (10% e depois 10% dão 19%, não 20%)",
  balanca:
    "equação como balança de dois pratos: o que se faz num lado se faz no outro. Ações: equacao (2x + 3 = 11); isolar (passo a passo: tira 3 dos dois lados, divide por 2, x = 4)",
  investimentos:
    "comparação de aplicações com taxas de exemplo (CDI de 10% ao ano): poupança (regra de hoje: 0,5% ao mês se a Selic passa de 8,5%, senão 70% da Selic; sem a TR), CDB a 100% do CDI com imposto de renda e LCI isenta a 90% do CDI. Ações: comparar (1 ano); prazo_ir (tabela regressiva do imposto: 22,5% até 180 dias, 20% até 360, 17,5% até 720, 15% acima)",
  reta:
    "reta numérica do saldo: à esquerda do zero é dívida, à direita é dinheiro seu; entrar dinheiro anda para a direita, gastar anda para a esquerda. Ações: pagar_divida (deve R$ 300 e paga R$ 180: -300 + 180 = -120, ainda deve); gastar_alem (tem R$ 200 e gasta R$ 350: fica devendo R$ 150); quitar (deve R$ 250 e paga R$ 250: zero, quitado)",
  fracoes:
    "barras de frações equivalentes: o mesmo todo dividido em partes e cada parte cortada em pedaços, com decimal e porcentagem. Ações: equivalentes (1/4 = 2/8 = 0,25); decimal_porcentagem (3/5 = 60/100 = 0,6 = 60%); maior_que_um (5/4: um todo inteiro mais um quarto)",
};
