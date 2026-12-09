/* Formatos trocados entre a página de provas, o trabalhador (Pyodide) e o pipeline do protótipo Atlas Ink. */

/** Uma página pronta no aparelho: imagem (data URL, lado maior até 1600 px) e, num PDF digital, o texto. */
export interface Pagina {
  imagem: string;
  texto: string;
  largura: number;
  altura: number;
}

export type Modo = "hibrido" | "cascata";

export interface PedidoRevisao {
  gabarito: Pagina[];
  aluno: Pagina[];
  pontuacao: boolean;
  modo: Modo;
  senha: string;
}

/** Um item revisado, como o protótipo devolve (só os campos que a página mostra). */
export interface ItemRevisado {
  item: string;
  status: "sem_erros" | "com_erros" | "incompleto" | "verificar" | "nao_feito" | string;
  revisar?: string | null;
  source?: string | null;
  student_answer?: string | null;
  official_answer?: string | null;
  first_error?: string | null;
  error_type?: string | null;
  explanation?: string | null;
  hint?: string | null;
  points_suggested?: number | null;
  points_max?: number | null;
  ia_remark?: { explanation?: string } | null;
  cas?: { result: string; official: string; why?: string }[];
  rereads?: { antes: string; depois: string }[];
  guards?: string[];
}

export interface ResultadoRevisao {
  results: Record<string, ItemRevisado[]>;
  specs: Record<string, [number[], number[]]>;
  stats: { calls: Record<string, number>; prompt_tokens: number; completion_tokens: number; seconds: number; wall: number };
}

export type MensagemTrabalhador =
  | { tipo: "log"; texto: string }
  | { tipo: "previa"; q: string; estagio: string; itens: ItemRevisado[] }
  | { tipo: "pronto"; resultado: ResultadoRevisao }
  | { tipo: "erro"; texto: string };
