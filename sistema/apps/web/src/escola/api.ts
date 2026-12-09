/* Chamadas ao servidor. O cookie de sessão vai sozinho (mesmo endereço do aplicativo). */
import { emDemonstracao } from "./estadoDemonstracao";
import type { TIPOS_ERRO } from "../../../api/src/dicas-prontas";

export type Papel = "direcao" | "professor" | "aluno" | "responsavel";
export type Etapa = "anos_iniciais" | "anos_finais" | "ensino_medio";

export interface Eu {
  email: string;
  nome: string | null;
  escolaAtual: string | null;
  escolas: { id: string; nome: string; papeis: Papel[] }[];
  convites: { id: string; escola: string; papel: Papel; expiraEm: string }[];
}
export interface Turma {
  id: string;
  nome: string;
  serie: string;
  etapa: Etapa;
  anoLetivo: number;
  /** Se quem está autenticado leciona nesta turma (pode criar atividades). */
  leciona?: boolean;
}
export interface Convite {
  id: string;
  email: string;
  nome: string;
  papel: "direcao" | "professor";
  situacao: "aberto" | "aceito" | "vencido";
  expiraEm: string;
}
export interface Membro {
  pessoaId: string;
  nome: string;
  papel: Papel;
}

export type SituacaoCodigo = "sem_codigo" | "ativo" | "bloqueado";
export interface AlunoDaTurma {
  pessoaId: string;
  nome: string;
  matricula: string | null;
  codigo: SituacaoCodigo;
}
export interface CodigoTurma {
  codigo: string;
  ativo: boolean;
  expiraEm: string;
}
export interface AlunosDaTurma {
  alunos: AlunoDaTurma[];
  codigoTurma: CodigoTurma | null;
  pendentes: number;
}
/** Código pessoal recém-gerado: aparece só uma vez, para a folha de impressão. */
export interface CodigoGerado {
  pessoaId: string;
  nome: string;
  codigo: string;
}
export interface PedidoEntrada {
  id: string;
  nome: string;
  criadoEm: string;
}
export interface LinhaImportacao {
  linha: number;
  nome: string;
  turma: string;
  matricula: string | null;
  resultado: "novo" | "entra_na_turma" | "sem_mudanca" | "erro";
  erro?: string;
}
export interface ResultadoImportacao {
  gravado: boolean;
  resumo: { novos: number; entramNaTurma: number; semMudanca: number; erros: number };
  linhas: LinhaImportacao[];
}
export interface AlunoEu {
  nome: string;
  escola: string;
  turmas: { id: string; nome: string; serie: string }[];
  sessaoVenceEm: string | null;
}

// ------------------------------------------------------------------ atividades

export type SituacaoAtividade = "rascunho" | "publicada" | "encerrada";
/** Situação de um aluno numa questão, como o painel mostra (indicação, não nota). */
export type SituacaoQuestao = "nao_comecou" | "fazendo" | "travou" | "nao_confere" | "conferida";
export type EstadoLinhaGuardada = "ok" | "erro" | "aviso" | "indeciso" | "inicio" | "ilegivel" | "vazia";
export type TipoErroGuardado = (typeof TIPOS_ERRO)[number];

export interface LinhaGuardada {
  texto: string;
  estado: EstadoLinhaGuardada;
  tipo: TipoErroGuardado | null;
}
export interface QuestaoEntrada {
  tema?: string | null;
  enunciado: string;
  gabarito: string;
}
export interface AtividadeEntrada {
  titulo: string;
  abreEm?: string | null;
  fechaEm?: string | null;
  questoes: QuestaoEntrada[];
  publicar?: boolean;
  /** Dica escrita pela IA nesta atividade (só vale com a IA ligada no servidor; nunca nos anos iniciais). */
  dicaGerada?: boolean;
}
export interface ResumoAtividade {
  id: string;
  turmaId: string;
  titulo: string;
  situacao: SituacaoAtividade;
  abreEm: string | null;
  fechaEm: string | null;
  questoes: number;
  alunos: number;
  conferidas: number;
  criadaEm: string;
}
export interface AtividadeProfessor {
  id: string;
  turmaId: string;
  titulo: string;
  situacao: SituacaoAtividade;
  abreEm: string | null;
  fechaEm: string | null;
  dicaGerada: boolean;
  questoes: { id: string; ordem: number; tema: string | null; enunciado: string; gabarito: string }[];
}
export interface PainelAtividade {
  atividade: { id: string; titulo: string; situacao: SituacaoAtividade; fechaEm: string | null };
  questoes: { id: string; ordem: number; tema: string | null; enunciado: string }[];
  alunos: {
    pessoaId: string;
    nome: string;
    questoes: { questaoId: string; situacao: SituacaoQuestao; tipoErro: TipoErroGuardado | null; dicas: number }[];
  }[];
  errosComuns: { questaoId: string; ordem: number; tipoErro: TipoErroGuardado; nome: string; alunos: number }[];
}
export interface DicaVista {
  linha: number;
  tipoErro: string | null;
  texto: string;
  origem: "pronta" | "gerada";
  /** Escrita pela IA e recusada pelo filtro: o aluno não viu (viu a dica pronta, registrada à parte). */
  recusada: boolean;
  mostradaEm: string;
}
export interface ResolucaoProfessor {
  aluno: { pessoaId: string; nome: string };
  questoes: {
    questaoId: string;
    ordem: number;
    enunciado: string;
    situacao: SituacaoQuestao;
    linhas: LinhaGuardada[];
    primeiraErrada: number | null;
    tipoErro: TipoErroGuardado | null;
    atualizadaEm: string | null;
    dicas: DicaVista[];
  }[];
}
export interface ResumoAtividadeAluno {
  id: string;
  titulo: string;
  turma: string;
  aberta: boolean;
  fechaEm: string | null;
  questoes: number;
  conferidas: number;
  comecadas: number;
}
export interface QuestaoAluno {
  id: string;
  ordem: number;
  tema: string | null;
  enunciado: string;
  situacao: SituacaoQuestao;
  versao: number;
  linhas: LinhaGuardada[];
}
export interface AtividadeAluno {
  id: string;
  titulo: string;
  situacao: SituacaoAtividade;
  aberta: boolean;
  abreEm: string | null;
  fechaEm: string | null;
  turma: string;
  questoes: QuestaoAluno[];
}
/** Respostas às perguntas da primeira visita, como o servidor guardou (já conferidas lá). */
export interface PerguntasGuardadas {
  versao: number;
  perfil: Record<string, string>;
  diagnostico: { id: string; habilidade: string; resposta: string; confere: boolean }[];
  acertos: number;
  total: number;
  respondidoEm: string;
}
export interface PerguntasEntrada {
  versao: number;
  perfil: Record<string, string>;
  diagnostico: { id: string; resposta: string }[];
}

/** Resultado de guardar: a versão nova, ou o que está no servidor quando outro aparelho gravou antes. */
export type ResultadoSalvar = { versao: number } | { conflito: { versao: number; linhas: LinhaGuardada[] } };

/** Erro com a mensagem que o servidor mandou (formato "problem details"). */
export class ErroServidor extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

async function chamar<T>(
  caminho: string,
  metodo = "GET",
  corpo?: unknown,
  extras: Record<string, string> = {},
): Promise<T> {
  let r: Response;
  try {
    r = await fetch(caminho, {
      method: metodo,
      credentials: "same-origin",
      headers: { ...(corpo === undefined ? {} : { "content-type": "application/json" }), ...extras },
      body: corpo === undefined ? null : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroServidor(0, "Sem conexão com o servidor. Confira a internet e tente de novo.");
  }
  if (r.status === 204) return undefined as T;
  const tipo = r.headers.get("content-type") ?? "";
  if (!tipo.includes("json")) {
    // Sem servidor por trás (por exemplo, a vitrine publicada só com o caderno).
    throw new ErroServidor(r.status || 503, "O acesso das escolas ainda não está disponível neste endereço.");
  }
  const dados = await r.json();
  if (!r.ok) {
    // Nossas rotas mandam "title"; as da Better Auth (login), "message".
    const { title, message } = dados as { title?: string; message?: string };
    throw new ErroServidor(r.status, title ?? message ?? "Algo deu errado.");
  }
  return dados as T;
}

/** Guardar a resolução: o 409 não é erro, traz a versão que já está no servidor. */
async function salvarNoServidor(questaoId: string, versao: number, linhas: LinhaGuardada[]): Promise<ResultadoSalvar> {
  let r: Response;
  try {
    r = await fetch(`/v1/aluno/questoes/${questaoId}/resolucao`, {
      method: "PUT",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ versao, linhas }),
    });
  } catch {
    throw new ErroServidor(0, "Sem conexão. A resolução fica guardada neste aparelho e vai quando a internet voltar.");
  }
  const dados = (r.headers.get("content-type") ?? "").includes("json") ? await r.json() : {};
  if (r.ok) return dados as { versao: number };
  if (r.status === 409) return { conflito: dados as { versao: number; linhas: LinhaGuardada[] } };
  throw new ErroServidor(r.status, (dados as { title?: string }).title ?? "Não foi possível guardar.");
}

const apiServidor = {
  /** `verificacao`: resposta do Turnstile, quando a verificação contra robôs estiver ligada. */
  pedirLink: (email: string, verificacao?: string) =>
    chamar<{ status: boolean }>(
      "/api/auth/sign-in/magic-link",
      "POST",
      { email, callbackURL: "/#/escola", errorCallbackURL: "/#/entrar" },
      verificacao ? { "x-captcha-response": verificacao } : {},
    ),
  sair: () => chamar<unknown>("/api/auth/sign-out", "POST", {}),
  eu: () => chamar<Eu>("/v1/eu"),
  escolher: (escolaId: string) => chamar<void>("/v1/eu/escola", "POST", { escolaId }),
  aceitar: (conviteId: string) => chamar<{ escolaId: string }>(`/v1/eu/convites/${conviteId}/aceitar`, "POST"),
  turmas: () => chamar<{ turmas: Turma[] }>("/v1/escola/turmas"),
  criarTurma: (t: Omit<Turma, "id" | "leciona">) => chamar<Turma>("/v1/escola/turmas", "POST", t),
  porProfessor: (turmaId: string, pessoaId: string) =>
    chamar<void>(`/v1/escola/turmas/${turmaId}/professores`, "POST", { pessoaId }),
  membros: () => chamar<{ membros: Membro[] }>("/v1/escola/membros?limite=200"),
  convites: () => chamar<{ convites: Convite[] }>("/v1/escola/convites"),
  convidar: (c: { email: string; nome: string; papel: "direcao" | "professor" }) =>
    chamar<Convite>("/v1/escola/convites", "POST", c),
  cancelarConvite: (id: string) => chamar<void>(`/v1/escola/convites/${id}`, "DELETE"),

  // Alunos (equipe)
  alunos: (turmaId: string) => chamar<AlunosDaTurma>(`/v1/escola/turmas/${turmaId}/alunos`),
  gerarCodigos: (turmaId: string, pessoaIds?: string[]) =>
    chamar<{ codigos: CodigoGerado[] }>(`/v1/escola/turmas/${turmaId}/codigos`, "POST", pessoaIds ? { pessoaIds } : {}),
  codigoTurma: (turmaId: string, ativo: boolean, trocar = false) =>
    chamar<CodigoTurma>(`/v1/escola/turmas/${turmaId}/codigo-turma`, "PUT", { ativo, trocar }),
  pedidos: (turmaId: string) => chamar<{ pedidos: PedidoEntrada[] }>(`/v1/escola/turmas/${turmaId}/pedidos`),
  aprovar: (turmaId: string, pedidoId: string) =>
    chamar<CodigoGerado>(`/v1/escola/turmas/${turmaId}/pedidos/${pedidoId}/aprovar`, "POST"),
  recusar: (turmaId: string, pedidoId: string) => chamar<void>(`/v1/escola/turmas/${turmaId}/pedidos/${pedidoId}`, "DELETE"),
  importar: (csv: string, confirmar: boolean) => chamar<ResultadoImportacao>("/v1/escola/importacao", "POST", { csv, confirmar }),

  // Aluno
  entrarAluno: (codigo: string) => chamar<{ escolaId: string }>("/api/auth/sign-in/codigo-aluno", "POST", { codigo }),
  pedirEntrada: (codigoTurma: string, nome: string) =>
    chamar<{ situacao: "pendente" }>("/api/auth/aluno/pedir-entrada", "POST", { codigoTurma, nome }),
  alunoEu: () => chamar<AlunoEu>("/v1/aluno"),
  /** A mesma saída do servidor; na demonstração, encerra só a sessão do aluno. */
  sairAluno: () => chamar<unknown>("/api/auth/sign-out", "POST", {}),

  // Atividades (professor e direção)
  atividades: (turmaId: string) => chamar<{ atividades: ResumoAtividade[] }>(`/v1/escola/turmas/${turmaId}/atividades`),
  criarAtividade: (turmaId: string, a: AtividadeEntrada) =>
    chamar<AtividadeProfessor>(`/v1/escola/turmas/${turmaId}/atividades`, "POST", a),
  atividade: (id: string) => chamar<AtividadeProfessor>(`/v1/escola/atividades/${id}`),
  editarAtividade: (id: string, a: AtividadeEntrada) => chamar<AtividadeProfessor>(`/v1/escola/atividades/${id}`, "PUT", a),
  mudarSituacao: (id: string, situacao: "publicada" | "encerrada") =>
    chamar<AtividadeProfessor>(`/v1/escola/atividades/${id}/situacao`, "POST", { situacao }),
  apagarAtividade: (id: string) => chamar<void>(`/v1/escola/atividades/${id}`, "DELETE"),
  painel: (id: string) => chamar<PainelAtividade>(`/v1/escola/atividades/${id}/painel`),
  resolucaoDoAluno: (id: string, alunoId: string) =>
    chamar<ResolucaoProfessor>(`/v1/escola/atividades/${id}/alunos/${alunoId}`),

  // Atividades (aluno)
  paraFazer: () => chamar<{ atividades: ResumoAtividadeAluno[] }>("/v1/aluno/atividades"),
  atividadeDoAluno: (id: string) => chamar<AtividadeAluno>(`/v1/aluno/atividades/${id}`),
  salvarResolucao: salvarNoServidor,
  terminar: (questaoId: string, resposta: string) =>
    chamar<{ final: "confere" | "nao_confere" }>(`/v1/aluno/questoes/${questaoId}/terminar`, "POST", { resposta }),
  pedirDica: (questaoId: string, linha: number, tipoErro: TipoErroGuardado | null) =>
    chamar<{ texto: string; origem: "pronta" | "gerada" }>(`/v1/aluno/questoes/${questaoId}/dica`, "POST", { linha, tipoErro }),

  // Perguntas da primeira visita (aluno)
  perguntas: () => chamar<{ respostas: PerguntasGuardadas | null }>("/v1/aluno/perguntas"),
  gravarPerguntas: (r: PerguntasEntrada) => chamar<PerguntasGuardadas>("/v1/aluno/perguntas", "PUT", r),
};

/** Na demonstração (#/demonstracao), as mesmas chamadas respondem com dados fictícios, sem servidor. */
export const api: typeof apiServidor = new Proxy(apiServidor, {
  get: (alvo, nome: keyof typeof apiServidor) => {
    if (!emDemonstracao()) return alvo[nome];
    return (...args: unknown[]) =>
      import("./demonstracao").then((m) => (m.demonstracao[nome] as (...a: unknown[]) => unknown)(...args));
  },
});

/** O que fica no aparelho e precisa sumir quando o aluno sai (aparelho compartilhado). */
export function limparAparelho() {
  for (const armazenamento of [localStorage, sessionStorage]) {
    for (const chave of Object.keys(armazenamento)) {
      // Rascunhos do caderno, o histórico de erros, o cronograma e respostas às perguntas iniciais ainda não enviadas:
      // o próximo aluno do mesmo aparelho não vê nada disso (nem manda para a conta dele).
      if (
        chave.startsWith("atlas-caderno:") ||
        chave.startsWith("atlas.historico") ||
        chave.startsWith("atlas.perguntas") ||
        chave.startsWith("atlas.cronograma")
      ) {
        armazenamento.removeItem(chave);
      }
    }
  }
}

export const NOMES_PAPEL: Record<Papel, string> = {
  direcao: "Direção",
  professor: "Professor",
  aluno: "Aluno",
  responsavel: "Responsável",
};

export const NOMES_ETAPA: Record<Etapa, string> = {
  anos_iniciais: "Anos iniciais (1º ao 5º)",
  anos_finais: "Anos finais (6º ao 9º)",
  ensino_medio: "Ensino médio",
};
