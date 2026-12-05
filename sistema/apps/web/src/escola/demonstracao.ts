/*
 * Demonstração da área da escola, sem servidor.
 *
 * Responde às mesmas chamadas do servidor (api.ts) com dados fictícios guardados só
 * nesta aba do navegador (sessionStorage). Nada sai do aparelho e nada é gravado em
 * lugar nenhum. Serve para mostrar as telas enquanto o servidor não está publicado.
 */
import { lerPlanilha, semAcento } from "../../../api/src/planilha";
import type {
  AlunoEu,
  AlunosDaTurma,
  CodigoGerado,
  CodigoTurma,
  Convite,
  Eu,
  LinhaImportacao,
  Membro,
  Papel,
  PedidoEntrada,
  ResultadoImportacao,
  Turma,
} from "./api";
import { ErroServidor } from "./api";

const CHAVE = "atlas-demonstracao";
const ESCOLA = { id: "demo-escola", nome: "Escola Demonstração (fictícia)" };

interface AlunoDemo {
  pessoaId: string;
  nome: string;
  matricula: string | null;
  turmas: string[];
  /** Na demonstração o código fica guardado para o roteiro mostrar; no servidor, nunca. */
  codigo: string | null;
  bloqueado: boolean;
}

interface Estado {
  papel: "direcao" | "professor";
  conectado: boolean;
  conviteAceito: boolean;
  turmas: (Turma & { professores: string[] })[];
  membros: Membro[];
  convites: Convite[];
  contador: number;
  alunos: AlunoDemo[];
  codigosTurma: Record<string, CodigoTurma>;
  pedidos: (PedidoEntrada & { turmaId: string })[];
  alunoConectado: string | null;
}

/** Mesmo alfabeto do servidor: sem 0/O, 1/I/L, 2/Z, 5/S, 8/B. */
const ALFABETO = "34679ACDEFGHJKMNPQRTUVWXY";
const sortear = (n: number) =>
  Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => ALFABETO[v % ALFABETO.length]).join("");
const novoCodigo = () => `${sortear(4)}-${sortear(4)}`;

/** Planilha fictícia, no formato que a secretaria exporta do Excel (uma linha com erro de propósito). */
export const PLANILHA_EXEMPLO = [
  "Matrícula;Nome do aluno;Turma",
  "24001;Ana Beatriz Souza;7º A",
  "24002;Caio Henrique Lima;7º A",
  "24003;Daniela Rocha;7º A",
  "24004;Eduardo Martins;7º A",
  "24005;Fernanda Alves;7º A",
  "24006;Gabriel Nunes;9º B",
  "24007;Helena Costa;8º C",
].join("\n");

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
    alunos: [
      { pessoaId: "demo-a1", nome: "Igor Ferreira (fictício)", matricula: "23011", turmas: ["demo-t2"], codigo: "K4P9-7RXH", bloqueado: false },
      { pessoaId: "demo-a2", nome: "Júlia Prado (fictícia)", matricula: "23012", turmas: ["demo-t2"], codigo: "M3QA-9TCE", bloqueado: false },
      { pessoaId: "demo-a3", nome: "Lucas Teixeira (fictício)", matricula: "23013", turmas: ["demo-t2"], codigo: null, bloqueado: false },
    ],
    codigosTurma: {},
    pedidos: [],
    alunoConectado: null,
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
  sessionStorage.removeItem(CHAVE_ROTEIRO);
}

/** Começa o roteiro guiado: direção já dentro da escola, no passo 1. */
export function comecarRoteiro() {
  const e = estadoInicial("direcao");
  e.conviteAceito = true;
  gravar(e);
  irParaPasso(0);
}

/** Troca de papel no meio da demonstração (o roteiro passa da direção para o professor). */
export function trocarPapel(papel: Estado["papel"]) {
  const e = ler();
  if (!e || e.papel === papel) return;
  e.papel = papel;
  const eu = e.membros.find((m) => m.pessoaId === "demo-eu")!;
  eu.papel = papel;
  eu.nome = papel === "direcao" ? "Ana Souza (fictícia)" : "Bruno Lima (fictício)";
  // O professor da demonstração leciona nas duas turmas, para seguir o roteiro.
  for (const t of e.turmas) if (papel === "professor" && !t.professores.includes("demo-eu")) t.professores.push("demo-eu");
  e.conectado = true;
  e.conviteAceito = true;
  gravar(e);
}

export function papelNaDemonstracao(): Estado["papel"] | null {
  return ler()?.papel ?? null;
}

/** Para o roteiro: um código pessoal que existe na demonstração (o primeiro gerado). */
export function codigoDeExemplo(): { nome: string; codigo: string } | null {
  const a = ler()?.alunos.find((x) => x.codigo && !x.bloqueado);
  return a ? { nome: a.nome, codigo: a.codigo! } : null;
}

export function codigoTurmaDeExemplo(): string | null {
  const c = Object.values(ler()?.codigosTurma ?? {}).find((x) => x.ativo);
  return c?.codigo ?? null;
}

// Passo do roteiro guiado (RoteiroDemonstracao.tsx), também só nesta aba.
const CHAVE_ROTEIRO = "atlas-roteiro";
export function passoDoRoteiro(): number | null {
  const v = sessionStorage.getItem(CHAVE_ROTEIRO);
  return v === null ? null : Number(v);
}
export function irParaPasso(passo: number | null) {
  if (passo === null) sessionStorage.removeItem(CHAVE_ROTEIRO);
  else sessionStorage.setItem(CHAVE_ROTEIRO, String(passo));
  window.dispatchEvent(new Event("atlas-roteiro"));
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

  alunos: (turmaId: string) =>
    comEstado((e): AlunosDaTurma => {
      turmaVisivel(e, turmaId);
      return {
        alunos: e.alunos
          .filter((a) => a.turmas.includes(turmaId))
          .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
          .map((a) => ({
            pessoaId: a.pessoaId,
            nome: a.nome,
            matricula: a.matricula,
            codigo: a.bloqueado ? "bloqueado" : a.codigo ? "ativo" : "sem_codigo",
          })),
        codigoTurma: e.codigosTurma[turmaId] ?? null,
        pendentes: e.pedidos.filter((p) => p.turmaId === turmaId).length,
      };
    }),
  gerarCodigos: (turmaId: string, pessoaIds?: string[]) =>
    comEstado((e) => {
      turmaVisivel(e, turmaId);
      const codigos: CodigoGerado[] = [];
      for (const a of e.alunos.filter((x) => x.turmas.includes(turmaId)).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"))) {
        const escolhido = pessoaIds ? pessoaIds.includes(a.pessoaId) : !a.codigo || a.bloqueado;
        if (!escolhido) continue;
        a.codigo = novoCodigo();
        a.bloqueado = false;
        codigos.push({ pessoaId: a.pessoaId, nome: a.nome, codigo: a.codigo });
      }
      return { codigos };
    }),
  codigoTurma: (turmaId: string, ativo: boolean, trocar = false) =>
    comEstado((e) => {
      const turma = turmaVisivel(e, turmaId);
      const atual = e.codigosTurma[turmaId];
      const c: CodigoTurma = {
        codigo: !atual || trocar ? sortear(6) : atual.codigo,
        ativo,
        expiraEm: new Date(Date.UTC(turma.anoLetivo + 1, 0, 1, 2, 59, 59)).toISOString(),
      };
      e.codigosTurma[turmaId] = c;
      return c;
    }),
  pedidos: (turmaId: string) =>
    comEstado((e) => {
      turmaVisivel(e, turmaId);
      return { pedidos: e.pedidos.filter((p) => p.turmaId === turmaId).map(({ turmaId: _t, ...p }) => p) };
    }),
  aprovar: (turmaId: string, pedidoId: string) =>
    comEstado((e): CodigoGerado => {
      turmaVisivel(e, turmaId);
      const pedido = e.pedidos.find((p) => p.id === pedidoId && p.turmaId === turmaId);
      if (!pedido) throw new ErroServidor(404, "Pedido não encontrado");
      e.pedidos = e.pedidos.filter((p) => p !== pedido);
      const aluno: AlunoDemo = {
        pessoaId: `demo-a${++e.contador + 100}`,
        nome: pedido.nome,
        matricula: null,
        turmas: [turmaId],
        codigo: novoCodigo(),
        bloqueado: false,
      };
      e.alunos.push(aluno);
      return { pessoaId: aluno.pessoaId, nome: aluno.nome, codigo: aluno.codigo! };
    }),
  recusar: (turmaId: string, pedidoId: string) =>
    comEstado((e) => {
      turmaVisivel(e, turmaId);
      e.pedidos = e.pedidos.filter((p) => p.id !== pedidoId);
      return undefined;
    }),
  importar: (csv: string, confirmar: boolean) =>
    comEstado((e): ResultadoImportacao => {
      if (e.papel !== "direcao") throw new ErroServidor(403, "Só a direção importa a planilha");
      const leitura = lerPlanilha(csv);
      if (!leitura.ok) throw new ErroServidor(400, leitura.erro);
      const turmas = new Map(e.turmas.map((t) => [semAcento(t.nome), t.id]));
      const vistas = new Set<string>();
      const linhas: LinhaImportacao[] = leitura.linhas.map((l) => {
        const base = { linha: l.linha, nome: l.nome, turma: l.turma, matricula: l.matricula };
        const turmaId = turmas.get(semAcento(l.turma));
        if (!turmaId) return { ...base, resultado: "erro", erro: `Turma "${l.turma}" não existe. Crie a turma antes.` };
        const chave = l.matricula ? `m|${l.matricula}` : `n|${turmaId}|${semAcento(l.nome)}`;
        if (vistas.has(chave)) return { ...base, resultado: "erro", erro: "Aluno repetido na planilha" };
        vistas.add(chave);
        const existente = e.alunos.find(
          (a) => (l.matricula && a.matricula === l.matricula) || (a.turmas.includes(turmaId) && semAcento(a.nome) === semAcento(l.nome)),
        );
        if (!existente) {
          if (confirmar) {
            e.alunos.push({ pessoaId: `demo-a${++e.contador + 100}`, nome: l.nome, matricula: l.matricula, turmas: [turmaId], codigo: null, bloqueado: false });
          }
          return { ...base, resultado: "novo" };
        }
        if (!existente.turmas.includes(turmaId)) {
          if (confirmar) existente.turmas.push(turmaId);
          return { ...base, resultado: "entra_na_turma" };
        }
        return { ...base, resultado: "sem_mudanca" };
      });
      const contar = (r: LinhaImportacao["resultado"]) => linhas.filter((l) => l.resultado === r).length;
      return {
        gravado: confirmar,
        resumo: { novos: contar("novo"), entramNaTurma: contar("entra_na_turma"), semMudanca: contar("sem_mudanca"), erros: contar("erro") },
        linhas,
      };
    }),

  entrarAluno: async (codigo: string) => {
    await esperar();
    const e = ler();
    const normalizado = codigo.toUpperCase().replace(/[\s\-_.]/g, "");
    const aluno = e?.alunos.find((a) => a.codigo && a.codigo.replace("-", "") === normalizado);
    if (!e || !aluno) throw new ErroServidor(401, "Código não confere. Confira com o professor.");
    if (aluno.bloqueado) throw new ErroServidor(403, "Este código foi bloqueado por muitos erros. Peça um novo ao professor.");
    e.alunoConectado = aluno.pessoaId;
    gravar(e);
    return { escolaId: ESCOLA.id };
  },
  pedirEntrada: async (codigoTurma: string, nome: string) => {
    await esperar();
    const e = ler();
    const codigo = codigoTurma.toUpperCase().replace(/[\s\-_.]/g, "");
    const turmaId = e && Object.entries(e.codigosTurma).find(([, c]) => c.ativo && c.codigo === codigo)?.[0];
    if (!e || !turmaId) throw new ErroServidor(404, "Código da turma não encontrado ou desligado.");
    e.pedidos.push({ id: `demo-p${++e.contador}`, nome: nome.replace(/\s+/g, " ").trim(), criadoEm: new Date().toISOString(), turmaId });
    gravar(e);
    return { situacao: "pendente" as const };
  },
  alunoEu: async (): Promise<AlunoEu> => {
    await esperar();
    const e = ler();
    const aluno = e?.alunos.find((a) => a.pessoaId === e.alunoConectado);
    if (!e || !aluno) throw new ErroServidor(401, "É preciso entrar");
    // Fim do dia em Brasília (UTC-3), como no servidor.
    const local = new Date(Date.now() - 3 * 3_600_000);
    local.setUTCHours(23, 59, 59, 0);
    const fim = new Date(local.getTime() + 3 * 3_600_000);
    return {
      nome: aluno.nome,
      escola: ESCOLA.nome,
      turmas: e.turmas.filter((t) => aluno.turmas.includes(t.id)).map((t) => ({ id: t.id, nome: t.nome, serie: t.serie })),
      sessaoVenceEm: fim.toISOString(),
    };
  },
  sairAluno: async () => {
    await esperar();
    const e = ler();
    if (e) {
      e.alunoConectado = null;
      gravar(e);
    }
    return undefined as unknown;
  },
};

function turmaVisivel(e: Estado, turmaId: string) {
  const t = e.turmas.find((x) => x.id === turmaId && (e.papel === "direcao" || x.professores.includes("demo-eu")));
  if (!t) throw new ErroServidor(404, "Turma não encontrada");
  return t;
}
