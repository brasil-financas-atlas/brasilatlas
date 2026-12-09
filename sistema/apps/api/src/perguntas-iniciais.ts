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

export const VERSAO_PERGUNTAS = 1;

export interface PerguntaPerfil {
  id: string;
  texto: string;
  opcoes: readonly { valor: string; rotulo: string }[];
}

export const PERFIL = [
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
      { valor: "outro", rotulo: "Outro" },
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
    id: "dinheiro",
    texto: "Você já cuida de algum dinheiro seu?",
    opcoes: [
      { valor: "mesada", rotulo: "Sim, mesada ou presente" },
      { valor: "trabalho", rotulo: "Sim, do meu trabalho" },
      { valor: "nao", rotulo: "Ainda não" },
    ],
  },
  {
    id: "interesse",
    texto: "O que você quer aprender primeiro?",
    opcoes: [
      { valor: "porcentagem", rotulo: "Porcentagem" },
      { valor: "juros", rotulo: "Juros" },
      { valor: "cartao", rotulo: "Cartão e dívidas" },
      { valor: "poupar", rotulo: "Poupar e investir" },
    ],
  },
] as const satisfies readonly PerguntaPerfil[];

export type Habilidade = "porcentagem" | "desconto" | "juros_simples" | "juros_compostos" | "comparar_precos";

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
];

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
export function limparPerfil(bruto: Record<string, string | undefined>): RespostasPerfil {
  const limpo: Record<string, string> = {};
  for (const p of PERFIL) {
    const v = bruto[p.id];
    if (v && p.opcoes.some((o) => o.valor === v)) limpo[p.id] = v;
  }
  return limpo as RespostasPerfil;
}

/** Confere o diagnóstico. Questões desconhecidas são ignoradas; as que faltam contam como puladas. */
export function corrigirDiagnostico(respostas: readonly RespostaDiagnostico[]): ResultadoQuestao[] {
  const porId = new Map(respostas.map((r) => [r.id, r.resposta.trim().slice(0, 60)]));
  return DIAGNOSTICO.map((q) => {
    const resposta = porId.get(q.id) ?? "";
    let confere = false;
    if (resposta) {
      confere = q.tipo === "escolha" ? resposta === q.gabarito : conferirFinal(resposta, q.gabarito) === "confere";
    }
    return { id: q.id, habilidade: q.habilidade, resposta, confere };
  });
}
