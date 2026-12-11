/*
 * Lista fechada dos desenhos interativos das aulas OBECON e das ações que cada um aceita.
 * A IA só escolhe um id daqui; o aplicativo desenha. Id fora da lista é descartado pelo código.
 */

export const DIAGRAMAS = ["mercado", "jogo", "limoes", "prospect", "lorenz", "pib", "selic", "bens", "equilibrio"] as const;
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
};
