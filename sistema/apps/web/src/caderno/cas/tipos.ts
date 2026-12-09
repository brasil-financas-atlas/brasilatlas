/** Resultado do verificador (espelha o dicionário devolvido por cas.verificar em cas.py). */

export type EstadoLinha = "ok" | "erro" | "aviso" | "indeciso" | "inicio" | "ilegivel" | "vazia";

export type TipoErro =
  | "sinal"
  | "porcentagem"
  | "virgula"
  | "arredondamento"
  | "conta"
  | "algebra"
  | "perdeu_solucoes"
  | "ganhou_solucoes"
  | "raiz_falsa"
  | "faltou_solucao"
  | "interpretacao";

export type Final = "confere" | "nao_confere" | "raiz_falsa" | "faltou_solucao" | "sem_valor" | "sem_gabarito" | "indeciso";

export interface ResultadoLinha {
  linha: number;
  estado: EstadoLinha;
  tipo: TipoErro | null;
  /** Código curto: arredondamento, descartou_raiz_falsa, substituicao, integral, continua_linha, enunciado... */
  nota: string | null;
  /** Frase para o aluno quando a linha não pôde ser conferida (nunca o texto de erro do leitor). */
  motivo?: string | null;
  /** Número da linha que esta continua, quando não é a de cima (contas ao lado no meio). */
  continua?: number;
  latex: string | null;
}

export interface Resultado {
  linhas: ResultadoLinha[];
  primeiro_erro: number | null;
  tipo_erro: TipoErro | null;
  final: Final;
}

export interface ProgressoVerificador {
  porcentagem: number;
  etapa: "motor" | "pacotes" | "iniciando";
}

export type Pedido =
  | { id: number; tipo: "preparar" }
  | { id: number; tipo: "verificar"; linhas: string[]; gabarito: string | null; enunciado: string | null };

export type Resposta =
  | { id: number; ok: true; resultado?: Resultado }
  | { id: number; ok: false; erro: string }
  | { tipo: "progresso"; progresso: ProgressoVerificador };
