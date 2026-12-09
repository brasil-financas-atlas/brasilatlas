/*
 * Demonstração da área da escola, sem servidor.
 *
 * Responde às mesmas chamadas do servidor (api.ts) com dados fictícios guardados só
 * nesta aba do navegador (sessionStorage). Nada sai do aparelho e nada é gravado em
 * lugar nenhum. Serve para mostrar as telas enquanto o servidor não está publicado.
 */
import { lerPlanilha, semAcento } from "../../../api/src/planilha";
import { conferirFinal } from "../../../api/src/conferencia";
import { DICAS_PRONTAS, dicaPronta } from "../../../api/src/dicas-prontas";
import { corrigirDiagnostico, DIAGNOSTICO, limparPerfil, VERSAO_PERGUNTAS } from "../../../api/src/perguntas-iniciais";
import { PROBLEMAS } from "../problemas";
import type {
  AtividadeAluno,
  AtividadeEntrada,
  AtividadeProfessor,
  DicaVista,
  LinhaGuardada,
  PainelAtividade,
  ResolucaoProfessor,
  ResultadoSalvar,
  ResumoAtividade,
  ResumoAtividadeAluno,
  SituacaoQuestao,
  TipoErroGuardado,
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
  PerguntasEntrada,
  PerguntasGuardadas,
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
  /** Ausentes em demonstrações abertas antes das atividades existirem. */
  atividades?: AtividadeDemo[];
  resolucoes?: ResolucaoDemo[];
  perguntas?: Record<string, PerguntasGuardadas>;
}

interface AtividadeDemo extends AtividadeProfessor {
  criadaEm: string;
}
interface ResolucaoDemo {
  questaoId: string;
  alunoId: string;
  versao: number;
  linhas: LinhaGuardada[];
  final: "confere" | "nao_confere" | null;
  tentativas: number;
  atualizadaEm: string;
  dicas: DicaVista[];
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
      { pessoaId: "demo-a4", nome: "Marina Costa (fictícia)", matricula: "23014", turmas: ["demo-t2"], codigo: "P7HC-4WQN", bloqueado: false },
      { pessoaId: "demo-a5", nome: "Otávio Reis (fictício)", matricula: "23015", turmas: ["demo-t2"], codigo: "T9EV-6KMA", bloqueado: false },
      { pessoaId: "demo-a6", nome: "Rafaela Moura (fictícia)", matricula: "23016", turmas: ["demo-t2"], codigo: "W4DJ-3FYP", bloqueado: false },
    ],
    ...atividadesIniciais(),
    codigosTurma: {},
    pedidos: [],
    alunoConectado: null,
  };
}

/* ------------------------------------------------------------ atividades fictícias */

const minutosAtras = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const L = (texto: string, estado: LinhaGuardada["estado"] = "ok", tipo: TipoErroGuardado | null = null): LinhaGuardada => ({
  texto,
  estado,
  tipo,
});
const dicaVista = (linha: number, tipo: TipoErroGuardado, minutos: number): DicaVista => ({
  linha,
  tipoErro: tipo,
  texto: DICAS_PRONTAS[tipo].dica,
  origem: "pronta",
  recusada: false,
  mostradaEm: minutosAtras(minutos),
});

/** Uma atividade publicada no 9º B, com alunos em situações diferentes, para o painel não abrir vazio. */
function atividadesIniciais(): Pick<Estado, "atividades" | "resolucoes"> {
  const escolher = (id: string) => PROBLEMAS.find((p) => p.id === id)!;
  const fontes = [escolher("juros-compostos-1"), escolher("desconto-sucessivo"), escolher("equacao-1")];
  const atividade: AtividadeDemo = {
    id: "demo-at1",
    turmaId: "demo-t2",
    dicaGerada: false,
    titulo: "Porcentagem e juros: revisão",
    situacao: "publicada",
    abreEm: null,
    fechaEm: daquiA(5),
    criadaEm: minutosAtras(60 * 26),
    questoes: fontes.map((p, i) => ({ id: `demo-q${i + 1}`, ordem: i + 1, tema: p.tema, enunciado: p.enunciado, gabarito: p.gabarito })),
  };
  const r = (questaoId: string, alunoId: string, linhas: LinhaGuardada[], final: ResolucaoDemo["final"], minutos: number, dicas: DicaVista[] = []): ResolucaoDemo => ({
    questaoId,
    alunoId,
    versao: linhas.length,
    linhas,
    final,
    tentativas: final ? 1 : 0,
    atualizadaEm: minutosAtras(minutos),
    dicas,
  });
  const q1Certa = [L("M = 2000(1 + 0,1)^2", "inicio"), L("M = 2000 * 1,21"), L("M = 2420")];
  return {
    atividades: [atividade],
    resolucoes: [
      r("demo-q1", "demo-a1", q1Certa, "confere", 50),
      r("demo-q2", "demo-a1", [L("250 - 10% = 225", "inicio"), L("225 - 5% = 213,75")], "confere", 41),
      r("demo-q3", "demo-a1", [L("5x - 2 = 3x + 8", "inicio"), L("5x - 3x = 8 - 2", "erro", "sinal"), L("2x = 6", "erro")], null, 12, [
        dicaVista(2, "sinal", 12),
      ]),
      r("demo-q1", "demo-a2", [L("M = 2000 + 10% * 2", "inicio"), L("M = 2000 * 1,2", "erro", "porcentagem")], null, 18, [
        dicaVista(2, "porcentagem", 17),
      ]),
      r("demo-q1", "demo-a4", q1Certa, "confere", 33),
      r("demo-q2", "demo-a4", [L("250 * 0,85 = 212,5", "inicio")], "nao_confere", 25),
      r("demo-q3", "demo-a4", [L("5x - 2 = 3x + 8", "inicio"), L("5x - 3x = 8 - 2", "erro", "sinal")], null, 9, [dicaVista(2, "sinal", 9)]),
      r("demo-q1", "demo-a5", [L("M = 2000(1 + 0,1)^2", "inicio"), L("M = 2000 * 1,21")], null, 4),
      r("demo-q1", "demo-a6", q1Certa, "confere", 70),
      r("demo-q2", "demo-a6", [L("250 * 0,9 = 225", "inicio"), L("225 * 0,95 = 218,75", "erro", "conta")], null, 22, [
        dicaVista(2, "conta", 21),
      ]),
    ],
  };
}

function situacaoDe(r: ResolucaoDemo | undefined): SituacaoQuestao {
  if (!r) return "nao_comecou";
  if (r.linhas.some((l) => l.estado === "erro")) return "travou";
  if (r.final === "confere") return "conferida";
  if (r.final === "nao_confere") return "nao_confere";
  return "fazendo";
}

const abertaDemo = (a: AtividadeProfessor) =>
  a.situacao === "publicada" &&
  (!a.abreEm || new Date(a.abreEm) <= new Date()) &&
  (!a.fechaEm || new Date(a.fechaEm) > new Date());

function atividadesDe(e: Estado) {
  if (!e.atividades || !e.resolucoes) Object.assign(e, atividadesIniciais());
  return { atividades: e.atividades!, resolucoes: e.resolucoes! };
}

function atividadeVisivel(e: Estado, id: string) {
  const a = atividadesDe(e).atividades.find((x) => x.id === id);
  if (!a) throw new ErroServidor(404, "Atividade não encontrada");
  turmaVisivel(e, a.turmaId);
  return a;
}

const alunosDaTurmaDemo = (e: Estado, turmaId: string) =>
  e.alunos.filter((a) => a.turmas.includes(turmaId)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

function questaoDoAlunoDemo(e: Estado, questaoId: string) {
  const aluno = e.alunos.find((a) => a.pessoaId === e.alunoConectado);
  if (!aluno) throw new ErroServidor(401, "É preciso entrar");
  const a = atividadesDe(e).atividades.find(
    (x) => x.situacao !== "rascunho" && aluno.turmas.includes(x.turmaId) && x.questoes.some((q) => q.id === questaoId),
  );
  if (!a) throw new ErroServidor(404, "Questão não encontrada");
  if (!abertaDemo(a)) throw new ErroServidor(403, "A atividade não está aberta");
  return { aluno, atividade: a, questao: a.questoes.find((q) => q.id === questaoId)! };
}

/** Na demonstração o aluno também precisa estar conectado (sem a parte da equipe). */
async function comAluno<T>(trabalho: (e: Estado) => T): Promise<T> {
  await esperar();
  const e = ler();
  if (!e || !e.alunoConectado) throw new ErroServidor(401, "É preciso entrar");
  const r = trabalho(e);
  gravar(e);
  return r;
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
  // ------------------------------------------------------------ atividades
  atividades: (turmaId: string) =>
    comEstado((e) => {
      turmaVisivel(e, turmaId);
      const { atividades, resolucoes } = atividadesDe(e);
      const alunos = alunosDaTurmaDemo(e, turmaId).length;
      return {
        atividades: atividades
          .filter((a) => a.turmaId === turmaId)
          .map(
            (a): ResumoAtividade => ({
              id: a.id,
              turmaId: a.turmaId,
              titulo: a.titulo,
              situacao: a.situacao,
              abreEm: a.abreEm,
              fechaEm: a.fechaEm,
              questoes: a.questoes.length,
              alunos,
              conferidas: resolucoes.filter((r) => r.final === "confere" && a.questoes.some((q) => q.id === r.questaoId)).length,
              criadaEm: a.criadaEm,
            }),
          ),
      };
    }),
  criarAtividade: (turmaId: string, entrada: AtividadeEntrada) =>
    comEstado((e): AtividadeProfessor => {
      const t = turmaVisivel(e, turmaId);
      if (!t.professores.includes("demo-eu")) throw new ErroServidor(403, "Só o professor da turma cria atividades");
      const id = `demo-at${++e.contador}`;
      const nova: AtividadeDemo = {
        id,
        turmaId,
        dicaGerada: entrada.dicaGerada ?? false,
        titulo: entrada.titulo.trim(),
        situacao: entrada.publicar ? "publicada" : "rascunho",
        abreEm: entrada.abreEm ?? null,
        fechaEm: entrada.fechaEm ?? null,
        criadaEm: new Date().toISOString(),
        questoes: entrada.questoes.map((q, i) => ({
          id: `${id}-q${i + 1}`,
          ordem: i + 1,
          tema: q.tema ?? null,
          enunciado: q.enunciado.trim(),
          gabarito: q.gabarito.trim(),
        })),
      };
      atividadesDe(e).atividades.unshift(nova);
      const { criadaEm: _, ...resto } = nova;
      return resto;
    }),
  atividade: (id: string) =>
    comEstado((e): AtividadeProfessor => {
      const { criadaEm: _, ...a } = atividadeVisivel(e, id);
      return a;
    }),
  editarAtividade: (id: string, entrada: AtividadeEntrada) =>
    comEstado((e): AtividadeProfessor => {
      const a = atividadeVisivel(e, id);
      if (a.situacao !== "rascunho") throw new ErroServidor(409, "Só rascunho pode ser editado");
      a.titulo = entrada.titulo.trim();
      a.abreEm = entrada.abreEm ?? null;
      a.fechaEm = entrada.fechaEm ?? null;
      a.dicaGerada = entrada.dicaGerada ?? false;
      a.questoes = entrada.questoes.map((q, i) => ({
        id: `${id}-q${i + 1}`,
        ordem: i + 1,
        tema: q.tema ?? null,
        enunciado: q.enunciado.trim(),
        gabarito: q.gabarito.trim(),
      }));
      if (entrada.publicar) a.situacao = "publicada";
      const { criadaEm: _, ...resto } = a;
      return resto;
    }),
  mudarSituacao: (id: string, situacao: "publicada" | "encerrada") =>
    comEstado((e): AtividadeProfessor => {
      const a = atividadeVisivel(e, id);
      a.situacao = situacao;
      const { criadaEm: _, ...resto } = a;
      return resto;
    }),
  apagarAtividade: (id: string) =>
    comEstado((e) => {
      const a = atividadeVisivel(e, id);
      if (a.situacao !== "rascunho") throw new ErroServidor(409, "Só rascunho pode ser apagado");
      e.atividades = atividadesDe(e).atividades.filter((x) => x.id !== id);
      return undefined;
    }),
  painel: (id: string) =>
    comEstado((e): PainelAtividade => {
      const a = atividadeVisivel(e, id);
      const { resolucoes } = atividadesDe(e);
      const alunos = alunosDaTurmaDemo(e, a.turmaId);
      const res = (q: string, al: string) => resolucoes.find((r) => r.questaoId === q && r.alunoId === al);
      const contagem = new Map<string, { questaoId: string; ordem: number; tipoErro: TipoErroGuardado; alunos: Set<string> }>();
      for (const q of a.questoes) {
        for (const r of resolucoes.filter((x) => x.questaoId === q.id)) {
          for (const d of r.dicas) {
            const tipo = d.tipoErro as TipoErroGuardado | null;
            if (!tipo) continue;
            const chave = `${q.id}:${tipo}`;
            const item = contagem.get(chave) ?? { questaoId: q.id, ordem: q.ordem, tipoErro: tipo, alunos: new Set<string>() };
            item.alunos.add(r.alunoId);
            contagem.set(chave, item);
          }
        }
      }
      return {
        atividade: { id: a.id, titulo: a.titulo, situacao: a.situacao, fechaEm: a.fechaEm },
        questoes: a.questoes.map(({ gabarito: _, ...q }) => q),
        alunos: alunos.map((al) => ({
          pessoaId: al.pessoaId,
          nome: al.nome,
          questoes: a.questoes.map((q) => {
            const r = res(q.id, al.pessoaId);
            return {
              questaoId: q.id,
              situacao: situacaoDe(r),
              tipoErro: (r?.linhas.find((l) => l.estado === "erro")?.tipo ?? null) as TipoErroGuardado | null,
              dicas: r?.dicas.length ?? 0,
            };
          }),
        })),
        errosComuns: [...contagem.values()]
          .map((c) => ({ questaoId: c.questaoId, ordem: c.ordem, tipoErro: c.tipoErro, nome: DICAS_PRONTAS[c.tipoErro].nome, alunos: c.alunos.size }))
          .sort((x, y) => y.alunos - x.alunos || x.ordem - y.ordem)
          .slice(0, 8),
      };
    }),
  resolucaoDoAluno: (id: string, alunoId: string) =>
    comEstado((e): ResolucaoProfessor => {
      const a = atividadeVisivel(e, id);
      const aluno = alunosDaTurmaDemo(e, a.turmaId).find((x) => x.pessoaId === alunoId);
      if (!aluno) throw new ErroServidor(404, "Aluno não encontrado nesta turma");
      const { resolucoes } = atividadesDe(e);
      return {
        aluno: { pessoaId: aluno.pessoaId, nome: aluno.nome },
        questoes: a.questoes.map((q) => {
          const r = resolucoes.find((x) => x.questaoId === q.id && x.alunoId === alunoId);
          const i = r ? r.linhas.findIndex((l) => l.estado === "erro") : -1;
          return {
            questaoId: q.id,
            ordem: q.ordem,
            enunciado: q.enunciado,
            situacao: situacaoDe(r),
            linhas: r?.linhas ?? [],
            primeiraErrada: i < 0 ? null : i + 1,
            tipoErro: i < 0 ? null : ((r!.linhas[i]!.tipo ?? null) as TipoErroGuardado | null),
            atualizadaEm: r?.atualizadaEm ?? null,
            dicas: r?.dicas ?? [],
          };
        }),
      };
    }),

  paraFazer: () =>
    comAluno((e) => {
      const aluno = e.alunos.find((a) => a.pessoaId === e.alunoConectado)!;
      const { atividades, resolucoes } = atividadesDe(e);
      return {
        atividades: atividades
          .filter((a) => a.situacao !== "rascunho" && aluno.turmas.includes(a.turmaId))
          .map((a): ResumoAtividadeAluno => {
            const minhas = resolucoes.filter((r) => r.alunoId === aluno.pessoaId && a.questoes.some((q) => q.id === r.questaoId));
            return {
              id: a.id,
              titulo: a.titulo,
              turma: e.turmas.find((t) => t.id === a.turmaId)?.nome ?? "",
              aberta: abertaDemo(a),
              fechaEm: a.fechaEm,
              questoes: a.questoes.length,
              conferidas: minhas.filter((r) => r.final === "confere").length,
              comecadas: minhas.length,
            };
          }),
      };
    }),
  atividadeDoAluno: (id: string) =>
    comAluno((e): AtividadeAluno => {
      const aluno = e.alunos.find((a) => a.pessoaId === e.alunoConectado)!;
      const { atividades, resolucoes } = atividadesDe(e);
      const a = atividades.find((x) => x.id === id && x.situacao !== "rascunho" && aluno.turmas.includes(x.turmaId));
      if (!a) throw new ErroServidor(404, "Atividade não encontrada");
      return {
        id: a.id,
        titulo: a.titulo,
        situacao: a.situacao,
        aberta: abertaDemo(a),
        abreEm: a.abreEm,
        fechaEm: a.fechaEm,
        turma: e.turmas.find((t) => t.id === a.turmaId)?.nome ?? "",
        questoes: a.questoes.map((q) => {
          const r = resolucoes.find((x) => x.questaoId === q.id && x.alunoId === aluno.pessoaId);
          return { id: q.id, ordem: q.ordem, tema: q.tema, enunciado: q.enunciado, situacao: situacaoDe(r), versao: r?.versao ?? 0, linhas: r?.linhas ?? [] };
        }),
      };
    }),
  salvarResolucao: (questaoId: string, versao: number, linhas: LinhaGuardada[]) =>
    comAluno((e): ResultadoSalvar => {
      const { aluno } = questaoDoAlunoDemo(e, questaoId);
      const { resolucoes } = atividadesDe(e);
      const atual = resolucoes.find((r) => r.questaoId === questaoId && r.alunoId === aluno.pessoaId);
      if (!atual) {
        if (versao !== 0) return { conflito: { versao: 0, linhas: [] } };
        resolucoes.push({ questaoId, alunoId: aluno.pessoaId, versao: 1, linhas, final: null, tentativas: 0, atualizadaEm: new Date().toISOString(), dicas: [] });
        return { versao: 1 };
      }
      const igual = JSON.stringify(atual.linhas) === JSON.stringify(linhas);
      if (versao === atual.versao - 1 && igual) return { versao: atual.versao };
      if (versao !== atual.versao) return { conflito: { versao: atual.versao, linhas: atual.linhas } };
      if (!igual) atual.final = null;
      atual.linhas = linhas;
      atual.versao += 1;
      atual.atualizadaEm = new Date().toISOString();
      return { versao: atual.versao };
    }),
  terminar: (questaoId: string, resposta: string) =>
    comAluno((e) => {
      const { aluno, questao } = questaoDoAlunoDemo(e, questaoId);
      const r = atividadesDe(e).resolucoes.find((x) => x.questaoId === questaoId && x.alunoId === aluno.pessoaId);
      if (!r) throw new ErroServidor(409, "Guarde a resolução antes de terminar");
      if (r.tentativas >= 20) throw new ErroServidor(429, "Tentativas demais nesta questão. Fale com o professor.");
      r.tentativas += 1;
      r.final = conferirFinal(resposta, questao.gabarito);
      return { final: r.final };
    }),
  pedirDica: (questaoId: string, linha: number, tipoErro: TipoErroGuardado | null) =>
    comAluno((e) => {
      const { aluno } = questaoDoAlunoDemo(e, questaoId);
      const r = atividadesDe(e).resolucoes.find((x) => x.questaoId === questaoId && x.alunoId === aluno.pessoaId);
      if (!r) throw new ErroServidor(409, "Guarde a resolução antes de pedir dica");
      const texto = dicaPronta(tipoErro);
      r.dicas.push({ linha, tipoErro, texto, origem: "pronta", recusada: false, mostradaEm: new Date().toISOString() });
      return { texto, origem: "pronta" as const };
    }),
  perguntas: () =>
    comAluno((e) => ({
      respostas: e.perguntas?.[e.alunoConectado!] ?? null,
    })),
  gravarPerguntas: (entrada: PerguntasEntrada) =>
    comAluno((e): PerguntasGuardadas => {
      const perfil = limparPerfil(entrada.perfil);
      const diagnostico = corrigirDiagnostico(entrada.diagnostico);
      const acertos = diagnostico.filter((q) => q.confere).length;
      const salvo: PerguntasGuardadas = {
        versao: Math.min(entrada.versao, VERSAO_PERGUNTAS),
        perfil,
        diagnostico,
        acertos,
        total: DIAGNOSTICO.length,
        respondidoEm: new Date().toISOString(),
      };
      e.perguntas = { ...(e.perguntas ?? {}), [e.alunoConectado!]: salvo };
      return salvo;
    }),
};

function turmaVisivel(e: Estado, turmaId: string) {
  const t = e.turmas.find((x) => x.id === turmaId && (e.papel === "direcao" || x.professores.includes("demo-eu")));
  if (!t) throw new ErroServidor(404, "Turma não encontrada");
  return t;
}
