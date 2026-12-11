/*
 * Objetivos escritos com as palavras do aluno ("quero trabalhar em IB", "quero entender a economia na política").
 *
 * Esta regra por palavras-chave roda no aparelho, sem rede e sem IA: vale para todos os anos e é o caminho
 * pronto quando a IA não responde. A IA (ia/obecon-ia.ts, POST /v1/trilha/objetivos) faz a mesma conversão
 * com mais nuance, mas também só devolve valores destas listas fechadas.
 */

export const OBJETIVOS = ["competicao", "mercado", "investir", "politica", "empreender", "vida", "vestibular", "escola", "curiosidade"] as const;
export type Objetivo = (typeof OBJETIVOS)[number];

/** Respostas de acompanhamento que a frase pode já responder (perguntas area, tema e alvo do PERFIL). */
export interface LeituraObjetivos {
  objetivos: Objetivo[];
  respostas: Partial<Record<"area" | "tema" | "alvo", string>>;
}

const normalizar = (t: string) =>
  ` ${t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9&]+/g, " ")} `;

/** Cada objetivo com as expressões que o indicam (já sem acento). Espaço nas pontas = palavra inteira. */
const PISTAS: Record<Objetivo, string[]> = {
  competicao: [" obecon ", " brhsic ", "olimpiada", "competic", " ieo "],
  mercado: [
    " ib ",
    "investment bank",
    "banco de investimento",
    "mercado financeiro",
    " m&a ",
    "fusoes",
    "aquisic",
    " ipo ",
    "faria lima",
    "banker",
    "trabalhar em banco",
    "trabalhar num banco",
    "trabalhar no banco",
    "gestora",
    "gestao de fundos",
    "gestor de fundos",
    " asset ",
    "private equity",
    "venture capital",
    "analista",
    "equity research",
    "trader",
    "trading",
    "mesa de operac",
  ],
  investir: [
    "investir",
    "investidor",
    "investimento",
    " acoes ",
    " acao ",
    " bolsa ",
    "renda fixa",
    "tesouro",
    " cdb ",
    "dividendo",
    " fii",
    "cripto",
    "bitcoin",
    "ficar rico",
    "patrimonio",
    "aposentar",
  ],
  politica: [
    "politic",
    "eleic",
    "eleitor",
    "candidat",
    "governo",
    "imposto",
    "reforma",
    "inflac",
    "banco central",
    " selic",
    "desigualdade",
    "pobreza",
    " dolar",
    "cambio",
    "tarifa",
    "comercio exterior",
    "noticia",
    "economia do pais",
    "economia do brasil",
    "orcamento",
    "divida publica",
    "gasto publico",
    "deputad",
    "presidente",
  ],
  empreender: ["empreend", "negocio", "abrir uma empresa", "abrir minha empresa", "minha empresa", "minha loja", "abrir uma loja", "startup", "vender "],
  vida: ["organizar meu dinheiro", "organizar o dinheiro", "mesada", "cartao", "divida", "economizar", "poupar", "salario", "gastar menos"],
  vestibular: [" enem ", "vestibular", "fuvest", "unicamp", "faculdade", "universidade"],
  escola: [" escola", "colegio", "minhas notas", "recuperacao", "passar de ano"],
  curiosidade: ["curios", "entender o mundo", "aprender mais", "saber mais"],
};

const PISTAS_RESPOSTA: { pergunta: "area" | "tema" | "alvo"; valor: string; pistas: string[] }[] = [
  { pergunta: "area", valor: "ib", pistas: [" ib ", "investment bank", "banco de investimento", " m&a ", "fusoes", "aquisic", " ipo ", "banker"] },
  { pergunta: "area", valor: "gestao", pistas: ["gestora", "gestao de fundos", "gestor de fundos", " asset ", "private equity", "venture capital"] },
  { pergunta: "area", valor: "analise", pistas: ["analista", "equity research", "analise de acoes", "analisar empresas"] },
  { pergunta: "area", valor: "mesa", pistas: ["trader", "trading", "mesa de operac"] },
  { pergunta: "tema", valor: "propostas", pistas: ["eleic", "candidat", "proposta", "promessa", "eleitor"] },
  { pergunta: "tema", valor: "impostos", pistas: ["imposto", "reforma tributaria", "orcamento", "gasto publico", "divida publica"] },
  { pergunta: "tema", valor: "inflacao", pistas: ["inflac", " juros", "banco central", " selic"] },
  { pergunta: "tema", valor: "desigualdade", pistas: ["desigualdade", "pobreza", "renda minima", "bolsa familia"] },
  { pergunta: "tema", valor: "comercio", pistas: [" dolar", "cambio", "tarifa", "comercio exterior", "exporta", "importa"] },
  { pergunta: "alvo", valor: "obecon", pistas: [" obecon ", "olimpiada de economia", " ieo "] },
  { pergunta: "alvo", valor: "brhsic", pistas: [" brhsic "] },
];

/** Lê os objetivos de uma frase. Até 3, na ordem em que aparecem no texto. */
export function objetivosPorPalavras(texto: string): LeituraObjetivos {
  const t = normalizar(texto);
  const achados: { objetivo: Objetivo; posicao: number }[] = [];
  for (const objetivo of OBJETIVOS) {
    const posicoes = PISTAS[objetivo].map((p) => t.indexOf(p)).filter((i) => i >= 0);
    if (posicoes.length) achados.push({ objetivo, posicao: Math.min(...posicoes) });
  }
  // "Investir" junto de mercado financeiro costuma ser carreira, não a própria carteira: fica, mas depois.
  achados.sort((a, b) => a.posicao - b.posicao);
  const objetivos = achados.map((a) => a.objetivo).slice(0, 3);

  const respostas: LeituraObjetivos["respostas"] = {};
  for (const r of PISTAS_RESPOSTA) {
    if (respostas[r.pergunta]) continue;
    if (r.pistas.some((p) => t.includes(p))) respostas[r.pergunta] = r.valor;
  }
  if (respostas.area && !objetivos.includes("mercado")) delete respostas.area;
  if (respostas.tema && !objetivos.includes("politica")) delete respostas.tema;
  if (respostas.alvo && !objetivos.includes("competicao")) delete respostas.alvo;
  return { objetivos, respostas };
}

const NOME_CURTO: Record<Objetivo, string> = {
  competicao: "uma competição",
  mercado: "trabalhar no mercado financeiro",
  investir: "investir o seu dinheiro",
  politica: "entender economia e política",
  empreender: "ter o seu próprio negócio",
  vida: "cuidar do seu dinheiro",
  vestibular: "vestibular ou ENEM",
  escola: "ir melhor nas aulas",
  curiosidade: "aprender por curiosidade",
};
const AREA_CURTA: Record<string, string> = { ib: "banco de investimento", gestao: "gestão de fundos", analise: "análise de ações", mesa: "mesa de operações" };
const TEMA_CURTO: Record<string, string> = {
  inflacao: "inflação e juros",
  impostos: "impostos e gastos do governo",
  desigualdade: "desigualdade",
  comercio: "dólar e comércio",
  propostas: "propostas de candidatos",
};

/** Frase curta para o aluno confirmar: "Entendi: trabalhar no mercado financeiro (banco de investimento) e ...". */
export function resumoDaLeitura(l: LeituraObjetivos): string {
  if (!l.objetivos.length) return "";
  const partes = l.objetivos.map((o) => {
    if (o === "mercado" && l.respostas.area && AREA_CURTA[l.respostas.area]) return `${NOME_CURTO[o]} (${AREA_CURTA[l.respostas.area]})`;
    if (o === "politica" && l.respostas.tema && TEMA_CURTO[l.respostas.tema]) return `${NOME_CURTO[o]} (${TEMA_CURTO[l.respostas.tema]})`;
    if (o === "competicao" && l.respostas.alvo) return `a ${l.respostas.alvo.toUpperCase()}`;
    return NOME_CURTO[o];
  });
  return `Entendi: ${partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}` : partes[0]}.`;
}
