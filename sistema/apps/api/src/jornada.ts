import { DICAS_PRONTAS, TIPOS_ERRO, type TipoErro } from "./dicas-prontas.js";
import { objetivosDe, PERFIL, perguntaSeAplica, valoresDe, type Habilidade, type PerguntaPerfil } from "./perguntas-iniciais.js";

/*
 * Jornada do aluno: o resumo que o tutor recebe e o plano automático.
 *
 * O aplicativo (apps/web) monta o resumo com o que está no aparelho: as respostas da primeira
 * visita, o histórico de conferências e a trilha. O servidor confere o resumo de novo antes de
 * mandar ao modelo (lerResumo). Vão só códigos de opção e contagens: nada de nome, escola, texto
 * livre do perfil ou linhas do caderno.
 *
 * O plano automático (planoBase) vale sempre: sem IA ligada, para quem está do 6º ao 9º ano
 * (Resolução CNE/CP 1/2026: IA só em atividade aberta pelo professor) e quando o modelo falha.
 * Nenhum dos dois dá nota, conceito ou placar.
 */

/** Anos em que o tutor escrito por IA pode conversar com o aluno fora de uma atividade. */
export const ANOS_COM_TUTOR_IA: readonly string[] = ["1em", "2em", "3em", "facul"];

export function tutorIAPermitido(perfil: Record<string, string | undefined>): boolean {
  return ANOS_COM_TUTOR_IA.includes(perfil.ano ?? "");
}

const HABILIDADES: readonly Habilidade[] = [
  "porcentagem",
  "desconto",
  "juros_simples",
  "juros_compostos",
  "comparar_precos",
  "oferta_demanda",
  "custo_oportunidade",
  "politica_monetaria",
];
export const NOME_HABILIDADE: Record<Habilidade, string> = {
  porcentagem: "porcentagem",
  desconto: "descontos",
  juros_simples: "juros simples",
  juros_compostos: "juros compostos",
  comparar_precos: "comparar preços",
  oferta_demanda: "oferta e demanda",
  custo_oportunidade: "custo de oportunidade",
  politica_monetaria: "juros e inflação",
};

export type Checkin = "facil" | "ok" | "dificil";
const CHECKINS: readonly Checkin[] = ["facil", "ok", "dificil"];

export interface Candidato {
  id: string;
  tema: string;
  desafio: boolean;
}

export interface ResumoJornada {
  /** Só códigos de opção válidos de PERFIL. */
  perfil: Record<string, string>;
  /** Diagnóstico da primeira visita, sem as respostas digitadas. */
  diagnostico: { habilidade: Habilidade; confere: boolean }[];
  /** Tipos de erro provados pelo verificador nos últimos 30 dias, do mais frequente ao menos. */
  erros: { tipo: TipoErro; vezes: number }[];
  /** Problemas diferentes resolvidos com a conta conferida. */
  resolvidos: number;
  /** Temas que o aluno já resolveu. */
  temas: string[];
  /** Dias com conferência nos últimos 7 dias. */
  diasAtivos7: number;
  /** Como o aluno disse que foi a última sessão. */
  checkin: Checkin | null;
  /** Próximos problemas possíveis, já filtrados pelo aplicativo. O tutor só escolhe entre eles. */
  candidatos: Candidato[];
}

export interface PlanoTutor {
  mensagem: string;
  foco: string;
  proximoProblema: string | null;
  /** Meta de problemas na semana, a partir do tempo escolhido. */
  metaSemana: number;
  origem: "ia" | "base";
}

const texto = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max;
const inteiro = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** Mantém só respostas que são opção válida e cuja pergunta se aplica. */
export function perfilValido(bruto: unknown): Record<string, string> {
  if (!bruto || typeof bruto !== "object") return {};
  const entrada = bruto as Record<string, unknown>;
  const respostas: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(entrada)) if (typeof v === "string") respostas[k] = v;
  const limpo: Record<string, string> = {};
  for (const p of PERFIL as readonly PerguntaPerfil[]) {
    const v = respostas[p.id];
    if (!v || !perguntaSeAplica(p, respostas)) continue;
    const validos = valoresDe(v).filter((x) => p.opcoes.some((o) => o.valor === x));
    if (validos.length && (p.multipla || validos.length === 1)) limpo[p.id] = validos.slice(0, p.multipla ?? 1).join(" ");
  }
  return limpo;
}

/** Confere o resumo vindo do aparelho. Devolve null se algo estiver fora do formato. */
export function lerResumo(d: unknown): ResumoJornada | null {
  if (!d || typeof d !== "object") return null;
  const r = d as Record<string, unknown>;
  const perfil = perfilValido(r.perfil);

  if (!Array.isArray(r.diagnostico) || r.diagnostico.length > HABILIDADES.length) return null;
  const diagnostico: ResumoJornada["diagnostico"] = [];
  for (const item of r.diagnostico) {
    const x = item as Record<string, unknown>;
    if (!HABILIDADES.includes(x?.habilidade as Habilidade) || typeof x.confere !== "boolean") return null;
    diagnostico.push({ habilidade: x.habilidade as Habilidade, confere: x.confere });
  }

  if (!Array.isArray(r.erros) || r.erros.length > TIPOS_ERRO.length) return null;
  const erros: ResumoJornada["erros"] = [];
  for (const item of r.erros) {
    const x = item as Record<string, unknown>;
    if (!(TIPOS_ERRO as readonly unknown[]).includes(x?.tipo) || !inteiro(x.vezes, 1, 1000)) return null;
    erros.push({ tipo: x.tipo as TipoErro, vezes: x.vezes });
  }

  if (!inteiro(r.resolvidos, 0, 1000) || !inteiro(r.diasAtivos7, 0, 7)) return null;
  if (!Array.isArray(r.temas) || r.temas.length > 30 || !r.temas.every((t) => texto(t, 40) && !/[<>]/.test(t))) return null;
  if (r.checkin !== null && !CHECKINS.includes(r.checkin as Checkin)) return null;

  if (!Array.isArray(r.candidatos) || r.candidatos.length > 8) return null;
  const candidatos: Candidato[] = [];
  for (const item of r.candidatos) {
    const x = item as Record<string, unknown>;
    if (!texto(x?.id, 40) || !/^[a-z0-9-]+$/.test(x.id) || !texto(x.tema, 40) || /[<>]/.test(x.tema) || typeof x.desafio !== "boolean") {
      return null;
    }
    candidatos.push({ id: x.id, tema: x.tema, desafio: x.desafio });
  }

  return {
    perfil,
    diagnostico,
    erros,
    resolvidos: r.resolvidos,
    temas: r.temas as string[],
    diasAtivos7: r.diasAtivos7,
    checkin: (r.checkin as Checkin | null) ?? null,
    candidatos,
  };
}

const META_POR_TEMPO: Record<string, number> = { "15": 1, "30": 2, "60": 4, "120": 6 };
export const metaDaSemana = (perfil: Record<string, string>) => META_POR_TEMPO[perfil.tempo ?? ""] ?? 2;

/** O ponto de atenção: o erro que mais se repete; senão o que o diagnóstico mostrou; senão o interesse. */
export function focoDe(r: ResumoJornada): string {
  const erro = r.erros[0];
  if (erro && erro.vezes >= 2) return DICAS_PRONTAS[erro.tipo]?.nome ?? erro.tipo;
  const fraca = r.diagnostico.find((d) => !d.confere);
  if (fraca) return NOME_HABILIDADE[fraca.habilidade];
  const interesse: Record<string, string> = {
    porcentagem: "porcentagem",
    juros: "juros compostos",
    cartao: "cartão e dívidas",
    poupar: "poupar e investir",
  };
  return interesse[r.perfil.interesse ?? ""] ?? "juros compostos";
}

/*
 * Aula da trilha BRHSIC para o foco, pela mesma ordem de focoDe: erro que se repete, diagnóstico,
 * interesse. Só ids (o título fica no catálogo do aplicativo e em ia/aulas.gerado.ts); o teste do
 * aplicativo confere que cada id existe e tem página.
 */
export const AULA_POR_ERRO: Partial<Record<TipoErro, string>> = {
  sinal: "mat-1-01",
  conta: "mat-1-01",
  virgula: "mat-1-02",
  arredondamento: "mat-1-02",
  porcentagem: "mat-1-03",
  algebra: "mat-1-07",
  perdeu_solucoes: "mat-1-07",
  ganhou_solucoes: "mat-1-07",
  raiz_falsa: "mat-1-07",
  faltou_solucao: "mat-1-07",
};
export const AULA_POR_HABILIDADE: Record<Habilidade, string> = {
  porcentagem: "mat-1-03",
  desconto: "mat-2-01",
  juros_simples: "mat-2-02",
  juros_compostos: "mat-2-02",
  comparar_precos: "mat-1-04",
  // Questões de economia (só para quem vai fazer a OBECON): aulas da trilha OBECON.
  oferta_demanda: "eco-2-01",
  custo_oportunidade: "eco-5-01",
  politica_monetaria: "eco-7-01",
};
export const AULA_POR_INTERESSE: Record<string, string> = {
  porcentagem: "mat-1-03",
  juros: "mat-2-02",
  cartao: "mat-2-02",
  poupar: "fin-1-04",
};
export const AULA_PADRAO = "mat-2-02";

export function aulaDoFoco(r: ResumoJornada): string {
  const erro = r.erros[0];
  const pelaFalha = erro && erro.vezes >= 2 ? AULA_POR_ERRO[erro.tipo] : undefined;
  if (pelaFalha) return pelaFalha;
  const fraca = r.diagnostico.find((d) => !d.confere);
  if (fraca) return AULA_POR_HABILIDADE[fraca.habilidade];
  return AULA_POR_INTERESSE[r.perfil.interesse ?? ""] ?? AULA_PADRAO;
}

const ABERTURA: Record<string, string> = {
  competicao: "Para a competição, a base de matemática financeira precisa sair rápida e sem erro de conta.",
  vestibular: "No vestibular e no ENEM, porcentagem e juros aparecem em quase toda prova, muitas vezes no meio de outro assunto.",
  escola: "Para ir melhor nas aulas, o caminho é resolver um pouco toda semana e entender cada passo.",
  vida: "Cuidar do próprio dinheiro começa por saber quanto uma compra, um juro ou uma parcela custam de verdade.",
  mercado: "No mercado financeiro, juros compostos e porcentagem viram ferramenta de trabalho: precisam sair rápidos e certos.",
  investir: "Antes de escolher onde investir, vale dominar juros compostos e a diferença entre juro nominal e real.",
  politica: "Para entender as notícias de economia, porcentagem, juros e inflação são o vocabulário básico.",
  empreender: "Num negócio, preço, custo e margem são porcentagens: errar uma conta pode virar prejuízo.",
  curiosidade: "Matemática financeira explica coisas do dia a dia, do desconto da loja ao juro do cartão.",
};

const PELO_ESTILO: Record<string, string> = {
  exemplo: "Antes de resolver, abra o conceito no guia e veja o exemplo resolvido.",
  pista: "Tente sozinho primeiro. Se o caderno marcar uma linha, a dica vem como pergunta, sem entregar a resposta.",
  explicacao: "Leia o conceito com calma no guia antes de começar e volte a ele quando travar.",
  desafio: "Quando o básico sair sem erro, pule para um desafio.",
};

const PELA_TRAVA: Record<string, string> = {
  comeco: "Para destravar o começo, escreva numa linha o que o problema dá e na outra o que ele pede.",
  enunciado: "Use o botão Ouvir no enunciado e marque os números antes de fazer conta.",
  conta: "Faça uma conta por linha: o verificador aponta a linha exata do erro.",
  formula: "Deixe o guia de conceitos aberto ao lado enquanto resolve.",
};

/** O jeito de estudar que o aluno escolheu (pergunta "formato"): uma frase dizendo onde ele está no site. */
export const PELO_FORMATO: Record<string, string> = {
  ouvir: "Toda aula com texto tem o botão Ouvir como podcast: dá para estudar no ônibus ou lavando a louça.",
  papel: "Pode ler no papel: quando for fazer as contas, passe para o caderno inteligente, que confere linha por linha.",
  meu_material: "Tem lista da escola ou apostila? Digite o exercício no caderno livre e resolva lá, com a conferência de cada linha.",
  conversa: "Quando travar, pergunte ao IAguará: ele responde com uma pergunta que ajuda você a dar o próximo passo.",
  testar: "Na primeira aula, experimente um pouco de cada jeito: vídeo, texto, podcast e caderno. Fique com o que funcionar.",
};

/** Plano escrito sem IA, a partir das mesmas informações que o tutor recebe. */
export function planoBase(r: ResumoJornada): PlanoTutor {
  const foco = focoDe(r);
  const meta = metaDaSemana(r.perfil);
  const partes: string[] = [];
  partes.push(ABERTURA[objetivosDe(r.perfil)[0] ?? ""] ?? "Vamos montar sua base de matemática financeira, um problema por vez.");
  if (r.checkin === "dificil") partes.push("A última sessão foi puxada: refaça um problema básico antes de subir de nível.");
  else if (r.checkin === "facil" && r.candidatos.some((c) => c.desafio)) partes.push("A última foi fácil: hora de um desafio.");
  partes.push(`Seu foco agora: ${foco}.`);
  const dica = PELA_TRAVA[r.perfil.trava ?? ""] ?? PELO_ESTILO[r.perfil.estilo ?? ""];
  if (dica) partes.push(dica);
  const formato = valoresDe(r.perfil.formato).map((f) => PELO_FORMATO[f]).find(Boolean);
  if (formato) partes.push(formato);
  partes.push(`Meta da semana: ${meta} ${meta === 1 ? "problema" : "problemas"} no caderno.`);

  let proximo = r.candidatos[0] ?? null;
  if (r.checkin === "dificil") proximo = r.candidatos.find((c) => !c.desafio) ?? proximo;
  if (r.checkin === "facil" || r.perfil.estilo === "desafio") proximo = r.candidatos.find((c) => c.desafio) ?? proximo;

  return { mensagem: partes.join(" "), foco, proximoProblema: proximo?.id ?? null, metaSemana: meta, origem: "base" };
}

/** Texto do perfil para o modelo: rótulos das opções, nunca valores digitados. */
export function perfilEmTexto(perfil: Record<string, string>): string[] {
  const linhas: string[] = [];
  for (const p of PERFIL as readonly PerguntaPerfil[]) {
    const rotulos = valoresDe(perfil[p.id])
      .map((v) => p.opcoes.find((o) => o.valor === v)?.rotulo)
      .filter((r): r is string => !!r);
    if (rotulos.length) linhas.push(`${p.texto} ${rotulos.join("; ")}`);
  }
  return linhas;
}
