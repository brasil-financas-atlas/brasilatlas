/*
 * Demonstração da área da escola, sem servidor.
 *
 * Responde às mesmas chamadas do servidor (api.ts) com dados fictícios guardados só
 * nesta aba do navegador (sessionStorage). Nada sai do aparelho e nada é gravado em
 * lugar nenhum. Serve para mostrar as telas enquanto o servidor não está publicado.
 */
import type { Convite, Eu, Membro, Papel, Turma } from "./api";
import { ErroServidor } from "./api";

const CHAVE = "atlas-demonstracao";
const ESCOLA = { id: "demo-escola", nome: "Escola Demonstração (fictícia)" };

interface Estado {
  papel: "direcao" | "professor";
  conectado: boolean;
  conviteAceito: boolean;
  turmas: (Turma & { professores: string[] })[];
  membros: Membro[];
  convites: Convite[];
  contador: number;
}

const ANO = new Date().getFullYear();
const daquiA = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString();

function estadoInicial(papel: Estado["papel"]): Estado {
  const eu: Membro =
    papel === "direcao"
      ? { pessoaId: "demo-eu", nome: "Ana Souza (fictícia)", papel: "direcao" }
      : { pessoaId: "demo-eu", nome: "Bruno Lima (fictício)", papel: "professor" };
  return {
    papel,
    conectado: true,
    // A direção começa com o convite em aberto, para ver o passo de aceitar.
    conviteAceito: papel === "professor",
    turmas: [
      { id: "demo-t1", nome: "7º A", serie: "7º ano", etapa: "anos_finais", anoLetivo: ANO, professores: ["demo-p1"] },
      {
        id: "demo-t2",
        nome: "9º B",
        serie: "9º ano",
        etapa: "anos_finais",
        anoLetivo: ANO,
        professores: papel === "professor" ? ["demo-eu"] : [],
      },
    ],
    membros: [
      eu,
      { pessoaId: "demo-p1", nome: "Carla Dias (fictícia)", papel: "professor" },
      ...(papel === "direcao" ? [] : [{ pessoaId: "demo-d1", nome: "Ana Souza (fictícia)", papel: "direcao" as Papel }]),
    ],
    convites: [
      {
        id: "demo-c1",
        email: "carla@escola-ficticia.exemplo",
        nome: "Carla Dias (fictícia)",
        papel: "professor",
        situacao: "aceito",
        expiraEm: daquiA(10),
      },
    ],
    contador: 1,
  };
}

function ler(): Estado | null {
  try {
    const bruto = sessionStorage.getItem(CHAVE);
    return bruto ? (JSON.parse(bruto) as Estado) : null;
  } catch {
    return null;
  }
}
function gravar(e: Estado) {
  sessionStorage.setItem(CHAVE, JSON.stringify(e));
}

export function emDemonstracao(): boolean {
  return ler() !== null;
}

export function comecarDemonstracao(papel: Estado["papel"]) {
  gravar(estadoInicial(papel));
}

export function encerrarDemonstracao() {
  sessionStorage.removeItem(CHAVE);
}

/** Um pouco de espera, para a tela se comportar como com o servidor de verdade. */
const esperar = () => new Promise((r) => setTimeout(r, 150));

async function comEstado<T>(trabalho: (e: Estado) => T): Promise<T> {
  await esperar();
  const e = ler();
  if (!e || !e.conectado) throw new ErroServidor(401, "É preciso entrar");
  const r = trabalho(e);
  gravar(e);
  return r;
}

const eu = (e: Estado) => e.membros.find((m) => m.pessoaId === "demo-eu")!;

export const demonstracao = {
  pedirLink: async (_email: string, _verificacao?: string) => {
    await esperar();
    const e = ler();
    if (e) {
      e.conectado = true;
      gravar(e);
    }
    return { status: true };
  },
  sair: async () => {
    await esperar();
    const e = ler();
    if (e) {
      e.conectado = false;
      gravar(e);
    }
    return undefined as unknown;
  },
  eu: () =>
    comEstado((e): Eu => {
      const pessoa = eu(e);
      return {
        email: e.papel === "direcao" ? "ana@escola-ficticia.exemplo" : "bruno@escola-ficticia.exemplo",
        nome: pessoa.nome,
        escolaAtual: e.conviteAceito ? ESCOLA.id : null,
        escolas: e.conviteAceito ? [{ ...ESCOLA, papeis: [e.papel] }] : [],
        convites: e.conviteAceito ? [] : [{ id: "demo-convite", escola: ESCOLA.nome, papel: e.papel, expiraEm: daquiA(14) }],
      };
    }),
  escolher: (_escolaId: string) => comEstado(() => undefined),
  aceitar: (_conviteId: string) =>
    comEstado((e) => {
      e.conviteAceito = true;
      return { escolaId: ESCOLA.id };
    }),
  turmas: () =>
    comEstado((e) => ({
      turmas: e.turmas
        .filter((t) => e.papel === "direcao" || t.professores.includes("demo-eu"))
        .map(({ professores: _p, ...t }) => t),
    })),
  criarTurma: (t: Omit<Turma, "id">) =>
    comEstado((e) => {
      const nova = { ...t, id: `demo-t${++e.contador + 10}`, professores: e.papel === "professor" ? ["demo-eu"] : [] };
      e.turmas.push(nova);
      const { professores: _p, ...turma } = nova;
      return turma as Turma;
    }),
  porProfessor: (turmaId: string, pessoaId: string) =>
    comEstado((e) => {
      if (e.papel !== "direcao") throw new ErroServidor(403, "Só a direção põe professores nas turmas");
      const t = e.turmas.find((x) => x.id === turmaId);
      if (t && !t.professores.includes(pessoaId)) t.professores.push(pessoaId);
      return undefined;
    }),
  membros: () => comEstado((e) => ({ membros: e.membros })),
  convites: () => comEstado((e) => ({ convites: e.convites })),
  convidar: (c: { email: string; nome: string; papel: "direcao" | "professor" }) =>
    comEstado((e) => {
      if (e.papel !== "direcao") throw new ErroServidor(403, "Só a direção convida");
      const email = c.email.trim().toLowerCase();
      if (e.convites.some((x) => x.email === email && x.papel === c.papel && x.situacao === "aberto")) {
        throw new ErroServidor(409, "Já existe um convite em aberto para este e-mail");
      }
      const novo: Convite = { id: `demo-c${++e.contador}`, email, nome: c.nome, papel: c.papel, situacao: "aberto", expiraEm: daquiA(14) };
      e.convites.unshift(novo);
      return novo;
    }),
  cancelarConvite: (id: string) =>
    comEstado((e) => {
      e.convites = e.convites.filter((c) => c.id !== id || c.situacao !== "aberto");
      return undefined;
    }),
};
