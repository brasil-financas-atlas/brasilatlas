import { Kysely, PostgresDialect, sql, type ColumnType, type Generated, type Transaction } from "kysely";
import pg from "pg";

// Tipos das tabelas usadas pelo nosso código (as do esquema auth são da Better Auth).
export interface Tabelas {
  "app.escolas": { id: Generated<string>; nome: string; criada_em: Generated<Date> };
  "app.pessoas": { id: Generated<string>; nome: string; usuario_id: string | null; criada_em: Generated<Date> };
  "app.membros": {
    escola_id: string;
    pessoa_id: string;
    papel: Papel;
    matricula: string | null;
    criado_em: Generated<Date>;
  };
  "app.auditoria": {
    id: Generated<string>;
    escola_id: string;
    pessoa_id: string | null;
    acao: string;
    alvo: string | null;
    quando: Generated<Date>;
  };
  "app.convites": {
    id: Generated<string>;
    escola_id: string;
    email: string;
    nome: string;
    papel: Papel;
    convidado_por: string | null;
    expira_em: Date;
    aceito_em: Date | null;
    aceito_por: string | null;
    criado_em: Generated<Date>;
  };
  "app.turmas": {
    id: string;
    escola_id: string;
    nome: string;
    serie: string;
    etapa: Etapa;
    ano_letivo: number;
    criada_em: Generated<Date>;
  };
  "app.professores_turma": {
    turma_id: string;
    escola_id: string;
    pessoa_id: string;
    criado_em: Generated<Date>;
  };
  "app.alunos_turma": {
    turma_id: string;
    escola_id: string;
    pessoa_id: string;
    situacao: Generated<"pendente" | "ativo">;
    criado_em: Generated<Date>;
  };
  "app.atividades": {
    id: Generated<string>;
    escola_id: string;
    turma_id: string;
    autor_id: string;
    titulo: string;
    situacao: Generated<SituacaoAtividade>;
    abre_em: Date | null;
    fecha_em: Date | null;
    dica_gerada: Generated<boolean>;
    criada_em: Generated<Date>;
    atualizada_em: Generated<Date>;
  };
  "app.questoes": {
    id: Generated<string>;
    escola_id: string;
    atividade_id: string;
    ordem: number;
    tema: string | null;
    enunciado: string;
  };
  "privado.gabaritos": { questao_id: string; escola_id: string; atividade_id: string; gabarito: string };
  "privado.prova_rapida_questoes": {
    id: Generated<string>;
    disciplina: "matematica" | "economia";
    nivel: "fundamental_ii" | "ensino_medio";
    tipo: "objetiva" | "aberta";
    tema: string;
    enunciado: string;
    alternativas: ColumnType<string[] | null, string | null, string | null>;
    gabarito: string;
    explicacao: string;
    criada_em: Generated<Date>;
  };
  "app.resolucoes": {
    id: Generated<string>;
    escola_id: string;
    turma_id: string;
    atividade_id: string;
    questao_id: string;
    aluno_id: string;
    linhas: ColumnType<LinhaGuardada[], string, string>;
    versao: Generated<number>;
    primeira_errada: number | null;
    tipo_erro: string | null;
    final: "confere" | "nao_confere" | null;
    final_em: Date | null;
    tentativas_final: Generated<number>;
    criada_em: Generated<Date>;
    atualizada_em: Generated<Date>;
  };
  "app.dicas_mostradas": {
    id: Generated<string>;
    escola_id: string;
    turma_id: string;
    aluno_id: string;
    resolucao_id: string;
    linha: number;
    tipo_erro: string | null;
    texto: string;
    origem: "pronta" | "gerada";
    modelo: string | null;
    recusada: Generated<boolean>;
    mostrada_em: Generated<Date>;
  };
  "app.perfil_inicial": {
    id: Generated<string>;
    escola_id: string;
    pessoa_id: string;
    versao: number;
    perfil: ColumnType<Record<string, string>, string, string>;
    diagnostico: ColumnType<{ id: string; habilidade: string; resposta: string; confere: boolean }[], string, string>;
    acertos: number;
    respondido_em: ColumnType<Date, never, Date>;
  };
  "auth.usuario": {
    id: Generated<string>;
    nome: Generated<string>;
    email: string;
    email_verificado: Generated<boolean>;
    criado_em: Generated<Date>;
    atualizado_em: Generated<Date>;
  };
  "auth.sessao": { id: string; usuario_id: string; escola_id: string | null; expira_em: Date };
  "auth.codigo_aluno": {
    id: Generated<string>;
    usuario_id: string;
    escola_id: string;
    seletor: string;
    sal: Buffer;
    resumo: Buffer;
    erros: Generated<number>;
    bloqueado_em: Date | null;
    revogado_em: Date | null;
    criado_em: Generated<Date>;
  };
  "auth.codigo_turma": {
    turma_id: string;
    escola_id: string;
    codigo: string;
    ativo: Generated<boolean>;
    expira_em: Date;
    criado_em: Generated<Date>;
  };
  "auth.pedido_entrada": { id: Generated<string>; turma_id: string; escola_id: string; nome: string; criado_em: Generated<Date> };
}

export const papeis = ["direcao", "professor", "aluno", "responsavel"] as const;
export type Papel = (typeof papeis)[number];

export const etapas = ["anos_iniciais", "anos_finais", "ensino_medio"] as const;
export type Etapa = (typeof etapas)[number];

export type SituacaoAtividade = "rascunho" | "publicada" | "encerrada";

/** Uma linha do caderno como fica guardada: o texto e o resultado da conferência feita no aparelho. */
export interface LinhaGuardada {
  texto: string;
  estado: string;
  tipo: string | null;
}

export type Banco = Kysely<Tabelas>;
export type Tx = Transaction<Tabelas>;

export function criarBanco(url: string, maxConexoes = 10): Banco {
  const pool = new pg.Pool({
    connectionString: url,
    max: maxConexoes,
    // Nenhuma consulta presa segura uma conexão para sempre.
    statement_timeout: 10_000,
    idle_in_transaction_session_timeout: 15_000,
    application_name: "atlas-api",
  });
  return new Kysely<Tabelas>({ dialect: new PostgresDialect({ pool }) });
}

export interface Escopo {
  escolaId: string;
  pessoaId: string;
  /** Direção ou professor (conferido em app.membros). Libera a leitura dos membros da escola. */
  equipe?: boolean;
}

/** Quem entrou, antes de escolher a escola. E-mail já verificado pela Better Auth. */
export interface ContextoConta {
  usuarioId: string;
  email: string;
  pessoaId?: string | null;
  escolaId?: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ehUuid = (valor: string) => UUID.test(valor);

/**
 * Grava variáveis do pedido dentro de uma transação já aberta (valem até o fim dela).
 * Uso fora de comEscopo e comConta só em fluxos que descobrem a escola no meio
 * do caminho, como aceitar um convite.
 */
export async function gravarVariaveis(tx: Tx, variaveis: Record<string, string>) {
  const chamadas = Object.entries(variaveis).map(([nome, valor]) => {
    if (!nome.startsWith("app.")) throw new Error("Variável inválida");
    return sql`set_config(${nome}, ${valor}, true)`;
  });
  // Uma ida ao banco só; valores sempre como parâmetros, nunca colados no texto.
  await sql`select ${sql.join(chamadas)}`.execute(tx);
}

/** Abre a transação, grava as variáveis do pedido e roda o trabalho. */
async function comVariaveis<T>(banco: Banco, variaveis: Record<string, string>, trabalho: (tx: Tx) => Promise<T>) {
  return banco.transaction().execute(async (tx) => {
    await gravarVariaveis(tx, variaveis);
    return trabalho(tx);
  });
}

/**
 * Toda consulta feita em nome de uma pessoa numa escola passa por aqui.
 * Abre uma transação, grava a escola e a pessoa do pedido (só valem dentro dela)
 * e roda o trabalho. A segurança por linha do banco usa esses valores.
 * Fora desta função, o papel do servidor não vê nenhuma linha.
 */
export async function comEscopo<T>(
  banco: Banco,
  escopo: Escopo,
  trabalho: (tx: Tx) => Promise<T>,
): Promise<T> {
  if (!UUID.test(escopo.escolaId) || !UUID.test(escopo.pessoaId)) {
    throw new Error("Escopo inválido");
  }
  const variaveis: Record<string, string> = { "app.escola_id": escopo.escolaId, "app.pessoa_id": escopo.pessoaId };
  if (escopo.equipe) variaveis["app.equipe"] = "1";
  return comVariaveis(banco, variaveis, trabalho);
}

/**
 * Para o que a pessoa faz em nome da própria conta, antes de ter (ou de escolher) uma escola:
 * achar a si mesma, listar as próprias escolas e os próprios convites.
 * Grava a conta e o e-mail; pessoa e escola só se vierem.
 */
export async function comConta<T>(
  banco: Banco,
  conta: ContextoConta,
  trabalho: (tx: Tx) => Promise<T>,
): Promise<T> {
  const ids = [conta.usuarioId, conta.pessoaId, conta.escolaId].filter((v): v is string => !!v);
  if (!ids.every((v) => UUID.test(v)) || !conta.email.includes("@")) throw new Error("Escopo inválido");
  const variaveis: Record<string, string> = { "app.usuario_id": conta.usuarioId, "app.email": conta.email };
  if (conta.pessoaId) variaveis["app.pessoa_id"] = conta.pessoaId;
  if (conta.escolaId) variaveis["app.escola_id"] = conta.escolaId;
  return comVariaveis(banco, variaveis, trabalho);
}

/** Confere se o banco responde. Não lê nenhuma tabela. */
export async function bancoResponde(banco: Banco): Promise<boolean> {
  try {
    await sql`select 1`.execute(banco);
    return true;
  } catch {
    return false;
  }
}
