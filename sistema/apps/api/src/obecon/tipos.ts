/*
 * Aulas da trilha OBECON (Olimpíada Brasileira de Economia). Texto, desenhos e exercícios são
 * originais da equipe: as provas da OBECON (CC BY-NC-ND) serviram só para escolher o que ensinar.
 *
 * O aplicativo (apps/web) desenha as aulas a partir destes dados. O servidor usa o mesmo arquivo
 * para dar contexto à IA (resumo da aula, exercícios) e para conferir os ids que a IA devolve.
 *
 * Texto corrido aceita uma marcação mínima, desenhada sem HTML:
 *   **negrito**, *itálico* e $fórmula em TeX$.
 */

import type { AcaoDiagrama, IdDiagrama } from "./diagramas.js";

export type EstiloQuadro = "ideia" | "exemplo" | "cuidado" | "obecon" | "historia";

export type Bloco =
  | { tipo: "p"; texto: string }
  | { tipo: "lista"; itens: string[]; numerada?: boolean }
  | { tipo: "quadro"; estilo: EstiloQuadro; titulo: string; texto: string[] }
  | { tipo: "formula"; tex: string; legenda?: string }
  | { tipo: "tabela"; cabecalho: string[]; linhas: string[][]; legenda?: string }
  | {
      tipo: "diagrama";
      diagrama: IdDiagrama;
      /** Estado inicial do desenho (uma das ações da lista fechada). */
      acao?: AcaoDiagrama;
      titulo: string;
      /** O que olhar no desenho; também é o texto para leitor de tela. */
      legenda: string;
    }
  /** Pausa no meio do texto: uma pergunta rápida, com resposta na hora (sem nota). Quebra a leitura longa. */
  | { tipo: "pare"; pergunta: string; opcoes: { texto: string; certa?: true; porQue: string }[] }
  /** Passo a passo com conta: cada passo tem uma frase e, se quiser, uma fórmula. */
  | { tipo: "passos"; titulo: string; passos: { texto: string; tex?: string }[] };

export interface Secao {
  titulo: string;
  blocos: Bloco[];
}

export type Letra = "A" | "B" | "C" | "D" | "E";

export interface Alternativa {
  letra: Letra;
  texto: string;
  /** Por que esta alternativa está certa ou errada. É a explicação pronta quando a IA não responde. */
  porQue: string;
}

export interface Exercicio {
  /** eco-2-01-x1 */
  id: string;
  enunciado: string[];
  alternativas: Alternativa[];
  correta: Letra;
  /** Resolução completa, mostrada depois de acertar ou depois da segunda tentativa. */
  resolucao: string[];
}

export interface AulaObecon {
  id: string;
  titulo: string;
  /** Uma frase que aparece no topo e no cartão da trilha. */
  chamada: string;
  minutosLeitura: number;
  /** Até 900 caracteres: o que a IA precisa saber da aula para conversar sobre ela. Nada de dado de aluno. */
  resumoParaIA: string;
  /** Desenhos desta aula (a IA prefere estes ao explicar). */
  diagramas: IdDiagrama[];
  secoes: Secao[];
  exercicios: Exercicio[];
}
