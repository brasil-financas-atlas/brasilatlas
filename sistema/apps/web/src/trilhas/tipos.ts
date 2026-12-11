/* Catálogo de aulas (gerado a partir do site antigo) e trilhas montadas com ele. */

export type Materia = "matematica" | "financas" | "economia";

/**
 * pronta: texto revisado (e às vezes vídeo).
 * so-video: vídeo gravado, texto ainda em produção.
 * em-producao: a equipe está escrevendo.
 * em-breve: ainda sem texto nem vídeo.
 */
export type EstadoAula = "pronta" | "so-video" | "em-producao" | "em-breve";

export interface AulaCatalogo {
  /** Curto e estável: mat-1-04, fin-1-05. */
  id: string;
  numero: number;
  titulo: string;
  estado: EstadoAula;
  /** Id da aula no site antigo (para rodar o gerador de novo e conferir). */
  origem: string;
  minutosLeitura?: number;
  /** mp4: nome do arquivo em /videos. youtube: id do vídeo não listado, usado enquanto o mp4 não sobe. */
  video?: { mp4?: string; youtube?: string };
  /** "rica": aula escrita no formato das aulas OBECON (apps/api/src/obecon), com desenhos e exercícios. */
  formato?: "rica";
}

export interface Modulo {
  /** mat-1, fin-2... */
  id: string;
  materia: Materia;
  numero: number;
  titulo: string;
  descricao: string;
  aulas: AulaCatalogo[];
}

export interface Trilha {
  id: string;
  titulo: string;
  descricao: string;
  /** Ids de módulos, na ordem em que a trilha sugere estudar. Uma aula pode estar em várias trilhas. */
  modulos: string[];
}

/** Conteúdo de public/aulas/<id>.json. */
export interface TextoAula {
  id: string;
  titulo: string;
  origem: string;
  capturadoEm: string;
  blocos: string[];
}
