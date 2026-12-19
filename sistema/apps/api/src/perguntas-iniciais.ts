import { conferirFinal } from "./conferencia.js";

/*
 * Perguntas que o aluno responde na primeira visita ao site: um perfil curto e um
 * diagnóstico de matemática financeira. O aplicativo (apps/web) e o servidor usam este
 * mesmo arquivo: o aplicativo mostra as perguntas e o resultado; o servidor confere as
 * respostas de novo antes de gravar (não confia no resultado calculado no aparelho).
 *
 * O perfil não pede nome, idade nem nada que identifique o aluno.
 * O gabarito do diagnóstico fica no aparelho de propósito: é uma sondagem, não vale nota.
 */

export const VERSAO_PERGUNTAS = 6;

export interface PerguntaPerfil {
  id: string;
  texto: string;
  /** Explicação curta embaixo da pergunta. */
  ajuda?: string;
  opcoes: readonly { valor: string; rotulo: string; descricao?: string }[];
  /** Mostrada em cartões grandes, com a descrição de cada opção (a primeira pergunta). */
  cartoes?: true;
  /** Não aparece na conversa: é preenchida a partir de outras respostas (ver deriva). */
  oculta?: true;
  /** Respostas que esta escolha já dá a outras perguntas (por exemplo, BRHSIC já diz o objetivo e a competição). */
  deriva?: (valores: readonly string[]) => Record<string, string>;
  /**
   * Só aparece quando a resposta de outra pergunta tem um destes valores (pergunta de acompanhamento).
   * Em pergunta de várias escolhas, basta um dos valores estar entre os escolhidos.
   */
  quando?: { id: string; valores: readonly string[] };
  /** Aceita até este número de escolhas (guardadas separadas por espaço). */
  multipla?: number;
}

/*
 * Versão 4 (11/12/2026): o aluno escolhe até 3 objetivos e cada objetivo puxa só as perguntas dele.
 * Continua sem nome, idade exata, escola ou texto livre no perfil gravado. (A frase livre do objetivo
 * fica só na tela e vai à IA já limpa; ver OBJETIVOS_POR_PALAVRAS e ia/objetivos.ts.)
 */
export const PERFIL = [
  {
    id: "proposito",
    texto: "Para que você quer aprender?",
    ajuda: "Escolha o que mais combina com você agora. Dá para mudar depois.",
    cartoes: true,
    opcoes: [
      { valor: "mundo", rotulo: "Entender o mundo à minha volta", descricao: "Dinheiro do dia a dia, notícias, política" },
      { valor: "escola", rotulo: "Escola e competições", descricao: "Notas, ENEM, BRHSIC e OBECON" },
      { valor: "trabalho", rotulo: "Mercado e trabalho", descricao: "Mercado financeiro, negócio próprio, carreira" },
    ],
  },
  {
    id: "ano",
    texto: "Em que ano você está?",
    opcoes: [
      { valor: "6ef", rotulo: "6º ano" },
      { valor: "7ef", rotulo: "7º ano" },
      { valor: "8ef", rotulo: "8º ano" },
      { valor: "9ef", rotulo: "9º ano" },
      { valor: "1em", rotulo: "1ª série do médio" },
      { valor: "2em", rotulo: "2ª série do médio" },
      { valor: "3em", rotulo: "3ª série do médio" },
      { valor: "facul", rotulo: "Já terminei o médio" },
      { valor: "outro", rotulo: "Outro" },
    ],
  },
  {
    id: "objetivo",
    texto: "Objetivos",
    oculta: true,
    multipla: 3,
    opcoes: [
      { valor: "competicao", rotulo: "Competição, como BRHSIC ou OBECON" },
      { valor: "mercado", rotulo: "Trabalhar no mercado financeiro (banco, IB, gestão)" },
      { valor: "investir", rotulo: "Investir o meu dinheiro" },
      { valor: "politica", rotulo: "Entender economia e política" },
      { valor: "empreender", rotulo: "Ter o meu próprio negócio" },
      { valor: "vida", rotulo: "Cuidar do meu dinheiro" },
      { valor: "vestibular", rotulo: "Vestibular ou ENEM" },
      { valor: "escola", rotulo: "Ir melhor nas aulas" },
      { valor: "curiosidade", rotulo: "Curiosidade" },
    ],
  },
  {
    id: "foco_escola",
    texto: "O que você quer agora? Pode marcar mais de um.",
    quando: { id: "proposito", valores: ["escola"] },
    multipla: 3,
    opcoes: [
      { valor: "brhsic", rotulo: "BRHSIC, a competição de investimentos" },
      { valor: "obecon", rotulo: "OBECON, a olimpíada de economia" },
      { valor: "enem", rotulo: "ENEM ou vestibular" },
      { valor: "aulas", rotulo: "Ir melhor nas aulas" },
    ],
    deriva: (v): Record<string, string> => {
      const objetivo = [
        ...(v.includes("brhsic") || v.includes("obecon") ? ["competicao"] : []),
        ...(v.includes("enem") ? ["vestibular"] : []),
        ...(v.includes("aulas") ? ["escola"] : []),
      ];
      const alvo = v.includes("brhsic") && v.includes("obecon") ? "as_duas" : v.includes("obecon") ? "obecon" : v.includes("brhsic") ? "brhsic" : "";
      return { ...(objetivo.length ? { objetivo: objetivo.join(" ") } : {}), ...(alvo ? { alvo } : {}) };
    },
  },
  {
    id: "foco_trabalho",
    texto: "Você quer trabalhar com mercado financeiro?",
    quando: { id: "proposito", valores: ["trabalho"] },
    opcoes: [
      { valor: "ib", rotulo: "Sim, em banco de investimento (IB)" },
      { valor: "gestao", rotulo: "Sim, em gestão de fundos ou análise de ações" },
      { valor: "negocio", rotulo: "Quero ter o meu próprio negócio" },
      { valor: "economia", rotulo: "Quero entender economia para o meu trabalho" },
      { valor: "nao_sei", rotulo: "Ainda não sei" },
    ],
    deriva: (v): Record<string, string> => {
      const x = v[0];
      if (x === "ib") return { objetivo: "mercado", area: "ib" };
      if (x === "gestao") return { objetivo: "mercado", area: "gestao" };
      if (x === "negocio") return { objetivo: "empreender" };
      if (x === "economia") return { objetivo: "politica" };
      if (x === "nao_sei") return { objetivo: "mercado", area: "nao_sei" };
      return {};
    },
  },
  {
    id: "foco_mundo",
    texto: "O que você quer entender melhor? Pode marcar mais de um.",
    quando: { id: "proposito", valores: ["mundo"] },
    multipla: 3,
    opcoes: [
      { valor: "politica", rotulo: "Economia e política nas notícias" },
      { valor: "dinheiro", rotulo: "Como cuidar do meu dinheiro" },
      { valor: "investir", rotulo: "Como investir" },
      { valor: "tudo", rotulo: "Um pouco de tudo" },
    ],
    deriva: (v): Record<string, string> => {
      const mapa: Record<string, string> = { politica: "politica", dinheiro: "vida", investir: "investir", tudo: "curiosidade" };
      const objetivo = v.map((x) => mapa[x]).filter(Boolean);
      return objetivo.length ? { objetivo: objetivo.join(" ") } : {};
    },
  },
  {
    // Versão 6 (19/12/2026): o aluno escolhe o formato antes de começar. Ninguém fica preso a vídeo e texto:
    // a aula vira podcast, o papel vale e o material da própria escola entra no caderno inteligente.
    id: "formato",
    texto: "De que jeito você prefere estudar?",
    ajuda: "Pode marcar mais de um. Aqui você não fica preso a um jeito só, e dá para trocar depois.",
    multipla: 3,
    opcoes: [
      { valor: "aulas", rotulo: "Vídeo-aula e texto" },
      { valor: "ouvir", rotulo: "Ouvindo, como um podcast" },
      { valor: "papel", rotulo: "No papel, com livro ou apostila" },
      { valor: "meu_material", rotulo: "Fazendo exercícios do meu próprio material" },
      { valor: "conversa", rotulo: "Conversando com o IAguará" },
      { valor: "testar", rotulo: "Ainda não sei, quero testar" },
    ],
  },
  {
    id: "dinheiro",
    texto: "Você faz algumas coisas que envolvem dinheiro?",
    quando: { id: "proposito", valores: ["mundo", "trabalho"] },
    opcoes: [
      { valor: "mesada", rotulo: "Cuido da minha mesada ou de presentes" },
      { valor: "trabalho", rotulo: "Recebo pelo meu trabalho" },
      { valor: "vendo", rotulo: "Vendo coisas" },
      { valor: "nao", rotulo: "Ainda não" },
    ],
  },
  {
    id: "alvo",
    texto: "Qual competição?",
    ajuda: "A trilha junta aulas da competição escolhida.",
    quando: { id: "objetivo", valores: ["competicao"] },
    opcoes: [
      { valor: "obecon", rotulo: "OBECON, a olimpíada de economia" },
      { valor: "brhsic", rotulo: "BRHSIC, a de investimentos" },
      { valor: "as_duas", rotulo: "As duas" },
      { valor: "nao_sei", rotulo: "Ainda não sei" },
    ],
  },
  {
    id: "competicao",
    texto: "Você já participou de alguma competição assim?",
    quando: { id: "objetivo", valores: ["competicao"] },
    opcoes: [
      { valor: "primeira", rotulo: "Vai ser a primeira" },
      { valor: "ja", rotulo: "Já participei" },
      { valor: "longe", rotulo: "Já participei e quero ir longe" },
    ],
  },
  {
    id: "area",
    texto: "Que parte do mercado financeiro mais chama a sua atenção?",
    quando: { id: "objetivo", valores: ["mercado"] },
    opcoes: [
      { valor: "ib", rotulo: "Banco de investimento (IB): fusões, aquisições, abertura de capital" },
      { valor: "gestao", rotulo: "Gestão de fundos" },
      { valor: "analise", rotulo: "Análise de ações" },
      { valor: "mesa", rotulo: "Mesa de operações" },
      { valor: "nao_sei", rotulo: "Ainda não sei" },
    ],
  },
  {
    id: "contabilidade",
    texto: "Você já viu um balanço ou uma DRE de empresa?",
    quando: { id: "objetivo", valores: ["mercado", "empreender"] },
    opcoes: [
      { valor: "nunca", rotulo: "Nunca" },
      { valor: "ouvi", rotulo: "Já ouvi falar" },
      { valor: "ja_li", rotulo: "Já li um" },
    ],
  },
  {
    id: "investe",
    texto: "Você já investe?",
    quando: { id: "objetivo", valores: ["investir"] },
    opcoes: [
      { valor: "nao", rotulo: "Ainda não" },
      { valor: "poupanca", rotulo: "Só poupança" },
      { valor: "renda_fixa", rotulo: "Tesouro, CDB ou parecidos" },
      { valor: "acoes", rotulo: "Já tenho ações ou fundos" },
    ],
  },
  {
    id: "tema",
    texto: "Em economia e política, o que você mais quer entender?",
    quando: { id: "objetivo", valores: ["politica"] },
    opcoes: [
      { valor: "inflacao", rotulo: "Inflação, juros e Banco Central" },
      { valor: "impostos", rotulo: "Impostos e gastos do governo" },
      { valor: "desigualdade", rotulo: "Desigualdade e pobreza" },
      { valor: "comercio", rotulo: "Dólar, comércio e tarifas" },
      { valor: "propostas", rotulo: "Como avaliar propostas de candidatos" },
    ],
  },
  {
    id: "negocio",
    texto: "Em que ponto está o seu negócio?",
    quando: { id: "objetivo", valores: ["empreender"] },
    opcoes: [
      { valor: "ja_vendo", rotulo: "Já vendo alguma coisa" },
      { valor: "ideia", rotulo: "Tenho uma ideia" },
      { valor: "um_dia", rotulo: "Quero um dia" },
    ],
  },
  {
    id: "prova",
    texto: "Que prova você vai fazer?",
    quando: { id: "objetivo", valores: ["vestibular"] },
    opcoes: [
      { valor: "enem", rotulo: "ENEM" },
      { valor: "vestibular", rotulo: "Vestibular de uma universidade" },
      { valor: "os_dois", rotulo: "Os dois" },
    ],
  },
  {
    id: "matematica",
    texto: "Como você se sente com matemática?",
    opcoes: [
      { valor: "gosto", rotulo: "Gosto" },
      { valor: "tanto_faz", rotulo: "Tanto faz" },
      { valor: "dificuldade", rotulo: "Tenho dificuldade" },
    ],
  },
  {
    id: "trava",
    texto: "Quando um problema trava, o que costuma acontecer?",
    quando: { id: "matematica", valores: ["tanto_faz", "dificuldade"] },
    opcoes: [
      { valor: "comeco", rotulo: "Não sei por onde começar" },
      { valor: "enunciado", rotulo: "Não entendo o que ele pede" },
      { valor: "conta", rotulo: "Erro uma conta no meio" },
      { valor: "formula", rotulo: "Esqueço a fórmula" },
      { valor: "nao_trava", rotulo: "Quase nunca travo" },
    ],
  },
  {
    id: "estilo",
    texto: "Como você aprende melhor?",
    opcoes: [
      { valor: "exemplo", rotulo: "Vendo um exemplo resolvido" },
      { valor: "pista", rotulo: "Com uma pista, tentando sozinho" },
      { valor: "explicacao", rotulo: "Lendo a explicação com calma" },
      { valor: "desafio", rotulo: "Indo direto para o desafio" },
    ],
  },
  {
    id: "tempo",
    texto: "Quanto tempo por semana você quer estudar aqui?",
    opcoes: [
      { valor: "15", rotulo: "15 minutos" },
      { valor: "30", rotulo: "30 minutos" },
      { valor: "60", rotulo: "1 hora" },
      { valor: "120", rotulo: "Mais de 1 hora" },
    ],
  },
  {
    id: "interesse",
    texto: "O que você quer aprender primeiro?",
    quando: { id: "objetivo", valores: ["vida", "vestibular", "escola", "curiosidade"] },
    opcoes: [
      { valor: "porcentagem", rotulo: "Porcentagem" },
      { valor: "juros", rotulo: "Juros" },
      { valor: "cartao", rotulo: "Cartão e dívidas" },
      { valor: "poupar", rotulo: "Poupar e investir" },
    ],
  },
] as const satisfies readonly PerguntaPerfil[];

/**
 * Preenche o que as respostas já dizem (objetivo, competição, área) sem apagar o que o aluno respondeu direto.
 * Assim a trilha, o tutor e a IA continuam lendo "objetivo" mesmo com a conversa em outro formato.
 */
export function completarDerivados(perfil: Record<string, string | undefined>): Record<string, string | undefined> {
  const saida = { ...perfil };
  for (const p of PERFIL as readonly PerguntaPerfil[]) {
    if (!p.deriva || !saida[p.id]) continue;
    for (const [k, v] of Object.entries(p.deriva(valoresDe(saida[p.id])))) if (!saida[k]) saida[k] = v;
  }
  return saida;
}

/** Valores escolhidos numa resposta (várias escolhas vêm separadas por espaço). */
export const valoresDe = (resposta: string | undefined): string[] => (resposta ?? "").split(" ").filter(Boolean);

/** Objetivos escolhidos, na ordem em que o aluno marcou. */
export const objetivosDe = (perfil: Record<string, string | undefined>): string[] => valoresDe(perfil.objetivo);

/** A pergunta vale para estas respostas (as de acompanhamento só aparecem depois da que as liga). */
export function perguntaSeAplica(p: PerguntaPerfil, respostas: Record<string, string | undefined>): boolean {
  if (!p.quando) return true;
  const escolhidos = valoresDe(respostas[p.quando.id]);
  return p.quando.valores.some((v) => escolhidos.includes(v));
}

export type Habilidade =
  | "porcentagem"
  | "desconto"
  | "juros_simples"
  | "juros_compostos"
  | "comparar_precos"
  | "oferta_demanda"
  | "custo_oportunidade"
  | "politica_monetaria";

/** Habilidades das 3 questões de economia, que só aparecem para quem vai fazer a OBECON (ou ainda não sabe). */
export const HABILIDADES_ECONOMIA: readonly Habilidade[] = ["oferta_demanda", "custo_oportunidade", "politica_monetaria"];

export type QuestaoDiagnostico =
  | { id: string; habilidade: Habilidade; nome: string; enunciado: string; tipo: "numero"; gabarito: string }
  | {
      id: string;
      habilidade: Habilidade;
      nome: string;
      enunciado: string;
      tipo: "escolha";
      opcoes: readonly { valor: string; rotulo: string }[];
      gabarito: string;
      /** Só aparece para quem vai fazer a OBECON ou ainda não escolheu a competição. */
      economia?: true;
    };

export const DIAGNOSTICO: readonly QuestaoDiagnostico[] = [
  {
    id: "d1",
    habilidade: "porcentagem",
    nome: "Porcentagem",
    enunciado: "Quanto é 15% de R$ 80,00?",
    tipo: "numero",
    gabarito: "R$ 12,00",
  },
  {
    id: "d2",
    habilidade: "desconto",
    nome: "Desconto",
    enunciado: "Um tênis custa R$ 200,00 e está com 10% de desconto. Quanto ele custa agora?",
    tipo: "numero",
    gabarito: "R$ 180,00",
  },
  {
    id: "d3",
    habilidade: "juros_simples",
    nome: "Juros simples",
    enunciado: "R$ 500,00 rendem juros simples de 2% ao mês. Quanto de juros rendem em 3 meses?",
    tipo: "numero",
    gabarito: "R$ 30,00",
  },
  {
    id: "d4",
    habilidade: "juros_compostos",
    nome: "Juros compostos",
    enunciado: "Uma dívida de R$ 1.000,00 cresce 10% ao mês, juros compostos. Quanto ela vale depois de 2 meses?",
    tipo: "numero",
    gabarito: "R$ 1.210,00",
  },
  {
    id: "d5",
    habilidade: "comparar_precos",
    nome: "Comparar preços",
    enunciado: "Qual pacote de caderno sai mais barato por unidade?",
    tipo: "escolha",
    opcoes: [
      { valor: "tres", rotulo: "3 cadernos por R$ 12,00" },
      { valor: "cinco", rotulo: "5 cadernos por R$ 19,00" },
      { valor: "igual", rotulo: "Os dois saem pelo mesmo preço" },
    ],
    gabarito: "cinco",
  },
  {
    id: "e1",
    habilidade: "oferta_demanda",
    nome: "Oferta e demanda",
    enunciado: "Uma geada destrói parte da safra de café e nada mais muda. O que acontece com o preço do café?",
    tipo: "escolha",
    opcoes: [
      { valor: "sobe", rotulo: "Sobe" },
      { valor: "cai", rotulo: "Cai" },
      { valor: "igual", rotulo: "Não muda" },
    ],
    gabarito: "sobe",
    economia: true,
  },
  {
    id: "e2",
    habilidade: "custo_oportunidade",
    nome: "Custo de oportunidade",
    enunciado:
      "No sábado você pode trabalhar numa feira e ganhar R$ 120, ou ir a um show que custa R$ 50. Contando tudo, quanto custa ir ao show?",
    tipo: "escolha",
    opcoes: [
      { valor: "50", rotulo: "R$ 50" },
      { valor: "120", rotulo: "R$ 120" },
      { valor: "170", rotulo: "R$ 170" },
    ],
    gabarito: "170",
    economia: true,
  },
  {
    id: "e3",
    habilidade: "politica_monetaria",
    nome: "Juros e inflação",
    enunciado: "Para segurar uma inflação alta, o que o Banco Central costuma fazer com a taxa Selic?",
    tipo: "escolha",
    opcoes: [
      { valor: "sobe", rotulo: "Sobe a Selic" },
      { valor: "desce", rotulo: "Baixa a Selic" },
      { valor: "igual", rotulo: "Deixa igual e imprime mais dinheiro" },
    ],
    gabarito: "sobe",
    economia: true,
  },
];

/** OBECON (ou ainda não sabe), economia e política, ou mercado financeiro: entra o diagnóstico de economia. */
export const querEconomia = (perfil: Record<string, string | undefined>) => {
  const objetivos = objetivosDe(perfil);
  const competicaoComEconomia =
    objetivos.includes("competicao") && (perfil.alvo === "obecon" || perfil.alvo === "as_duas" || perfil.alvo === "nao_sei");
  return competicaoComEconomia || objetivos.includes("politica") || objetivos.includes("mercado");
};

/** Questões do diagnóstico que valem para este perfil, na ordem. */
export function diagnosticoAplicavel(perfil: Record<string, string | undefined>): readonly QuestaoDiagnostico[] {
  const economia = querEconomia(perfil);
  return DIAGNOSTICO.filter((q) => !("economia" in q && q.economia) || economia);
}

export type RespostasPerfil = Partial<Record<(typeof PERFIL)[number]["id"], string>>;

export interface RespostaDiagnostico {
  id: string;
  /** Texto digitado ou valor da opção. Vazio = o aluno pulou. */
  resposta: string;
}

export interface ResultadoQuestao extends RespostaDiagnostico {
  habilidade: Habilidade;
  confere: boolean;
}

/** Fica só o que é uma opção válida: o perfil gravado nunca guarda texto livre. */
export function limparPerfil(entrada: Record<string, string | undefined>): RespostasPerfil {
  const bruto = completarDerivados(entrada);
  const limpo: Record<string, string> = {};
  for (const p of PERFIL as readonly PerguntaPerfil[]) {
    if (!perguntaSeAplica(p, bruto)) continue;
    const v = bruto[p.id];
    if (!v) continue;
    if (p.multipla) {
      const validos = [...new Set(valoresDe(v).filter((x) => p.opcoes.some((o) => o.valor === x)))].slice(0, p.multipla);
      if (validos.length) limpo[p.id] = validos.join(" ");
    } else if (p.opcoes.some((o) => o.valor === v)) limpo[p.id] = v;
  }
  return limpo as RespostasPerfil;
}

/**
 * Confere o diagnóstico. Questões desconhecidas são ignoradas; as que faltam contam como puladas.
 * Só entram as questões que valem para o perfil: as de economia dependem da competição (sem perfil, ficam de fora).
 */
export function corrigirDiagnostico(
  respostas: readonly RespostaDiagnostico[],
  perfil?: Record<string, string | undefined>,
): ResultadoQuestao[] {
  const porId = new Map(respostas.map((r) => [r.id, r.resposta.trim().slice(0, 60)]));
  const questoes = diagnosticoAplicavel(perfil ?? {});
  return questoes.map((q) => {
    const resposta = porId.get(q.id) ?? "";
    let confere = false;
    if (resposta) {
      confere = q.tipo === "escolha" ? resposta === q.gabarito : conferirFinal(resposta, q.gabarito) === "confere";
    }
    return { id: q.id, habilidade: q.habilidade, resposta, confere };
  });
}
