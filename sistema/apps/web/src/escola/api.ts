/* Chamadas ao servidor. O cookie de sessão vai sozinho (mesmo endereço do aplicativo). */
import { demonstracao, emDemonstracao } from "./demonstracao";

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
  if (!r.ok) throw new ErroServidor(r.status, (dados as { title?: string }).title ?? "Algo deu errado.");
  return dados as T;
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
  criarTurma: (t: Omit<Turma, "id">) => chamar<Turma>("/v1/escola/turmas", "POST", t),
  porProfessor: (turmaId: string, pessoaId: string) =>
    chamar<void>(`/v1/escola/turmas/${turmaId}/professores`, "POST", { pessoaId }),
  membros: () => chamar<{ membros: Membro[] }>("/v1/escola/membros?limite=200"),
  convites: () => chamar<{ convites: Convite[] }>("/v1/escola/convites"),
  convidar: (c: { email: string; nome: string; papel: "direcao" | "professor" }) =>
    chamar<Convite>("/v1/escola/convites", "POST", c),
  cancelarConvite: (id: string) => chamar<void>(`/v1/escola/convites/${id}`, "DELETE"),
};

/** Na demonstração (#/demonstracao), as mesmas chamadas respondem com dados fictícios, sem servidor. */
export const api: typeof apiServidor = new Proxy(apiServidor, {
  get: (alvo, nome: keyof typeof apiServidor) => (emDemonstracao() ? demonstracao : alvo)[nome],
});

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
