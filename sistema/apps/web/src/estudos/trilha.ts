/*
 * Trilha de estudos para a BRHSIC (Brazilian High School Investment Competition): a base de
 * matemática financeira que a competição usa, em etapas. Cada etapa junta conceitos do guia
 * e problemas do banco; o teste confere que todos os ids existem.
 */

export interface Etapa {
  id: string;
  titulo: string;
  /** Por que a etapa importa na competição, em uma ou duas frases. */
  porque: string;
  conceitos: string[];
  problemas: string[];
}

export const TRILHA_BRHSIC: Etapa[] = [
  {
    id: "porcentagem",
    titulo: "Porcentagem e descontos",
    porque:
      "Toda análise de empresa fala em variação: receita que cresceu 8%, margem que caiu 2 pontos. Antes de tudo, a porcentagem precisa sair sem pensar.",
    conceitos: ["porcentagem", "desconto-sucessivo"],
    problemas: ["desconto-sucessivo"],
  },
  {
    id: "juros",
    titulo: "Juros simples e compostos",
    porque:
      "O valor de um investimento ao longo do tempo é juros compostos. É a conta que sustenta projeção de receita, rendimento e valuation.",
    conceitos: ["juros-simples", "juros-compostos"],
    problemas: ["juros-compostos-1", "juros-compostos-2", "simples-ou-compostos"],
  },
  {
    id: "taxas",
    titulo: "Taxas equivalentes",
    porque:
      "Relatórios misturam taxa ao mês e ao ano. Comparar duas opções só vale com as taxas no mesmo período.",
    conceitos: ["taxa-equivalente"],
    problemas: ["taxa-equivalente"],
  },
  {
    id: "inflacao",
    titulo: "Inflação e rendimento real",
    porque:
      "Um retorno só é bom se passa da inflação. Separar o nominal do real é o que diferencia uma tese de investimento séria.",
    conceitos: ["inflacao", "inflacao-acumulada", "rendimento-real"],
    problemas: ["juros-reais", "inflacao-acumulada"],
  },
  {
    id: "credito",
    titulo: "Crédito e financiamento",
    porque:
      "Dívida tem custo. Saber calcular parcela, rotativo e o preço de parcelar ajuda a ler o endividamento de uma empresa e de uma família.",
    conceitos: ["tabela-price", "a-vista-ou-parcelado", "rotativo"],
    problemas: ["parcela-price", "parcelado-no-cartao", "rotativo-do-cartao"],
  },
  {
    id: "tempo",
    titulo: "Quanto tempo leva",
    porque:
      "Em quantos anos um valor dobra? A pergunta aparece em projeção de longo prazo e se resolve com logaritmo.",
    conceitos: ["logaritmo"],
    problemas: ["juros-dobrar"],
  },
];

export const PORTAL_BRHSIC = "https://brhsic.com/";

/** Ids dos problemas da trilha resolvidos (conferidos com acerto) neste aparelho. */
export function resolvidosNaTrilha(historico: { problemaId: string | null; confere: boolean }[]): Set<string> {
  const daTrilha = new Set(TRILHA_BRHSIC.flatMap((e) => e.problemas));
  return new Set(historico.filter((r) => r.confere && r.problemaId && daTrilha.has(r.problemaId)).map((r) => r.problemaId as string));
}
