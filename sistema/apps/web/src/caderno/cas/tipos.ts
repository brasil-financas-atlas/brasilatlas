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
  | "faltou_solucao";

export type Final = "confere" | "nao_confere" | "raiz_falsa" | "faltou_solucao" | "sem_valor" | "sem_gabarito";

export interface ResultadoLinha {
  linha: number;
  estado: EstadoLinha;
  tipo: TipoErro | null;
  nota: string | null;
  latex: string | null;
}

export interface Resultado {
  linhas: ResultadoLinha[];
  primeiro_erro: number | null;
  tipo_erro: TipoErro | null;
  final: Final;
}

export type Pedido =
  | { id: number; tipo: "preparar" }
  | { id: number; tipo: "verificar"; linhas: string[]; gabarito: string | null };

export type Resposta =
  | { id: number; ok: true; resultado?: Resultado }
  | { id: number; ok: false; erro: string };
