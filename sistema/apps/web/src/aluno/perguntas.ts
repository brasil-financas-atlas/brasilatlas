import {
  corrigirDiagnostico,
  limparPerfil,
  VERSAO_PERGUNTAS,
  type Habilidade,
  type RespostaDiagnostico,
  type RespostasPerfil,
  type ResultadoQuestao,
} from "../../../api/src/perguntas-iniciais";
import { api, ErroServidor, type PerguntasEntrada } from "../escola/api";
import { PROBLEMAS, type Problema } from "../problemas";
import { COM_ESCOLAS } from "../escola/acesso";

/*
 * Estado local das perguntas da primeira visita.
 *
 * - "atlas.boasVindas" marca que a pessoa já viu ou pulou a tela inicial de perguntas.
 * - "atlas.perguntas.respostas" guarda as respostas no aparelho até o aluno entrar com
 *   o código pessoal (e some em limparAparelho() quando o aluno toca em "Sair").
 */

const CHAVE_VISTO = "atlas.boasVindas";
const CHAVE_RESPOSTAS = "atlas.perguntas.respostas";

export interface RespostasLocais {
  entrada: PerguntasEntrada;
  resultado: ResultadoQuestao[];
  acertos: number;
  total: number;
  enviada: boolean;
}

export function jaViuBoasVindas(): boolean {
  try {
    return localStorage.getItem(CHAVE_VISTO) === "1";
  } catch {
    return false;
  }
}

export function marcarBoasVindas(): void {
  try {
    localStorage.setItem(CHAVE_VISTO, "1");
  } catch {
    // Modo privado sem armazenamento: segue sem travar.
  }
}

export function lerRespostasLocais(): RespostasLocais | null {
  try {
    const bruto = localStorage.getItem(CHAVE_RESPOSTAS);
    if (!bruto) return null;
    const dados = JSON.parse(bruto) as RespostasLocais;
    if (!dados?.entrada || !Array.isArray(dados.resultado)) return null;
    return dados;
  } catch {
    return null;
  }
}

/**
 * O aluno respondeu às perguntas de começo. Quem só informou o ano no painel do IAguará (guardarAno)
 * ainda não respondeu: as contas dele não foram puladas nem erradas, só não foram feitas.
 */
export function respondeuPerguntas(r: RespostasLocais | null): boolean {
  if (!r) return false;
  return r.resultado.some((q) => q.resposta !== "") || Object.keys(r.entrada.perfil).some((k) => k !== "ano");
}

export function guardarRespostasLocais(
  perfilBruto: Record<string, string | undefined>,
  diagnosticoBruto: readonly RespostaDiagnostico[],
  enviada = false,
): RespostasLocais {
  const perfil = limparPerfil(perfilBruto);
  const resultado = corrigirDiagnostico(diagnosticoBruto, perfil);
  const entrada: PerguntasEntrada = {
    versao: VERSAO_PERGUNTAS,
    perfil,
    diagnostico: resultado.map((r) => ({ id: r.id, resposta: r.resposta })),
  };
  const salvo: RespostasLocais = {
    entrada,
    resultado,
    acertos: resultado.filter((r) => r.confere).length,
    total: resultado.length,
    enviada,
  };
  try {
    localStorage.setItem(CHAVE_RESPOSTAS, JSON.stringify(salvo));
    localStorage.setItem(CHAVE_VISTO, "1");
    // Respostas novas: a conta precisa recebê-las de novo (aluno/perfilConta.ts).
    localStorage.removeItem("atlas.perfil.naConta");
  } catch {
    // Segue sem travar se o navegador bloquear o armazenamento.
  }
  return salvo;
}

/**
 * Corrige só o ano (aviso da IA nas aulas e no painel). Guarda o resto das respostas como estava;
 * sem respostas ainda, guarda só o ano.
 */
export function guardarAno(ano: string): RespostasLocais {
  const antes = lerRespostasLocais();
  const perfil: Record<string, string | undefined> = { ...(antes?.entrada.perfil ?? {}), ano };
  return guardarRespostasLocais(perfil, antes?.entrada.diagnostico ?? [], false);
}

export type SituacaoEnvio = "enviado" | "sem_sessao" | "nada" | "erro";

/** Se houver respostas guardadas no aparelho ainda não enviadas, tenta gravar na conta do aluno. */
export async function enviarPerguntasPendentes(): Promise<SituacaoEnvio> {
  const local = lerRespostasLocais();
  if (!local || local.enviada) return "nada";
  // Site publicado sem a área da escola: não há conta para onde mandar (evita um 503 no console).
  if (!COM_ESCOLAS) return "sem_sessao";
  try {
    await api.gravarPerguntas(local.entrada);
    const atualizado: RespostasLocais = { ...local, enviada: true };
    try {
      localStorage.setItem(CHAVE_RESPOSTAS, JSON.stringify(atualizado));
    } catch {
      // Já foi gravado no servidor.
    }
    return "enviado";
  } catch (falha) {
    if (falha instanceof ErroServidor && (falha.status === 401 || falha.status === 403 || falha.status === 503)) {
      return "sem_sessao";
    }
    return "erro";
  }
}

const POR_HABILIDADE: Record<Habilidade, string[]> = {
  porcentagem: ["desconto-sucessivo"],
  desconto: ["desconto-sucessivo", "parcelado-no-cartao"],
  juros_simples: ["simples-ou-compostos"],
  juros_compostos: ["juros-compostos-1", "juros-compostos-2"],
  comparar_precos: ["parcelado-no-cartao", "desconto-sucessivo"],
  // Economia não tem problema de conta no banco: o que ela muda é a trilha (trilhas/minha.ts).
  oferta_demanda: [],
  custo_oportunidade: [],
  politica_monetaria: [],
};

const POR_INTERESSE: Record<string, string[]> = {
  porcentagem: ["desconto-sucessivo"],
  juros: ["juros-compostos-1", "simples-ou-compostos"],
  cartao: ["parcelado-no-cartao", "rotativo-do-cartao"],
  poupar: ["juros-compostos-2", "juros-reais"],
};

/** Escolhe até 4 problemas do banco a partir do que o aluno errou e do interesse dele. */
export function sugerirProblemas(resultado: readonly ResultadoQuestao[], perfil: RespostasPerfil): Problema[] {
  const porId = new Map(PROBLEMAS.map((p) => [p.id, p]));
  const escolhidos: Problema[] = [];
  const adicionar = (id: string) => {
    if (escolhidos.length >= 4) return;
    const p = porId.get(id);
    if (p && !escolhidos.some((x) => x.id === p.id)) escolhidos.push(p);
  };

  for (const r of resultado) {
    if (!r.confere) {
      for (const id of POR_HABILIDADE[r.habilidade]) adicionar(id);
    }
  }
  const porInteresse = perfil.interesse ? POR_INTERESSE[perfil.interesse] : undefined;
  if (porInteresse) {
    for (const id of porInteresse) adicionar(id);
  }
  for (const id of ["desconto-sucessivo", "juros-compostos-1", "simples-ou-compostos", "juros-compostos-2"]) {
    adicionar(id);
  }
  return escolhidos;
}
