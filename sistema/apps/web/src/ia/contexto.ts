import { useEffect, useSyncExternalStore } from "react";
import type { TipoErro } from "../caderno/cas/tipos";
// O servidor reconhece estes textos e guarda a resposta para todos: não reescreva aqui.
import { MAXIMO_TRECHO } from "./trecho";
import { SUGESTOES_AULA, SUGESTOES_CADERNO, SUGESTOES_CADERNO_COM_ERRO, SUGESTOES_GERAIS } from "../../../api/src/ia/sugestoes-tutor";

/*
 * Onde o aluno está, para o IAguará do canto da tela. Cada página diz o que tem na tela (a aula
 * aberta, o problema do caderno) e o painel lê isso na hora de perguntar. Nada sai do aparelho
 * até o aluno enviar uma pergunta; o caderno nunca manda o gabarito.
 */

export interface CadernoNaTela {
  enunciado: string;
  linhas: string[];
  /** Linha (1 a n) do primeiro erro que o verificador achou, ou null. */
  linhaErro: number | null;
  erro: TipoErro | null;
}

export type FonteIA =
  | { tipo: "aula"; aula: string; titulo: string }
  | { tipo: "caderno"; titulo: string; ler: () => CadernoNaTela | null };

interface Estado {
  fonte: FonteIA | null;
  aberto: boolean;
  /** Pergunta pedida por fora do painel (botão "Ficou com dúvida?", convite do caderno). */
  pedido: { pergunta: string; vez: number } | null;
  /** Trecho da aula que o aluno selecionou e quer perguntar sobre ele (vai junto da próxima pergunta). */
  trecho: string | null;
}

let estado: Estado = { fonte: null, aberto: false, pedido: null, trecho: null };
const ouvintes = new Set<() => void>();

function mudar(novo: Partial<Estado>) {
  estado = { ...estado, ...novo };
  for (const o of ouvintes) o();
}

function assinar(o: () => void) {
  ouvintes.add(o);
  return () => ouvintes.delete(o);
}

export const lerEstadoIA = () => estado;

export function useEstadoIA(): Estado {
  return useSyncExternalStore(assinar, lerEstadoIA, lerEstadoIA);
}

/** A página diz o que está na tela enquanto estiver aberta. */
export function useFonteIA(fonte: FonteIA | null, chave: string) {
  useEffect(() => {
    mudar({ fonte });
    return () => {
      if (estado.fonte === fonte) mudar({ fonte: null });
    };
    // A fonte muda quando a chave muda (outra aula, outro problema); "ler" já busca o que está na tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
}

/** Abre o painel; com pergunta, ela já vai para o IAguará. */
export function abrirIAguara(pergunta?: string) {
  mudar({ aberto: true, pedido: pergunta ? { pergunta, vez: (estado.pedido?.vez ?? 0) + 1 } : estado.pedido });
}

export function fecharIAguara() {
  mudar({ aberto: false, pedido: null, trecho: null });
}

/** Abre o painel com um trecho selecionado da aula; o aluno escreve a pergunta sobre ele. */
export function perguntarSobreTrecho(trecho: string) {
  const limpo = trecho.replace(/\s+/g, " ").trim().slice(0, MAXIMO_TRECHO);
  if (limpo) mudar({ aberto: true, trecho: limpo });
}

/**
 * Abre o painel com um contexto (pausa da aula, pergunta de depois do vídeo, minuto do vídeo) e já manda
 * a pergunta do aluno. O contexto vai como trecho: o servidor limita o tamanho e nunca guarda a resposta.
 */
export function conversarSobre(contexto: string, pergunta: string) {
  const limpo = contexto.replace(/\s+/g, " ").trim().slice(0, MAXIMO_TRECHO);
  const p = pergunta.replace(/\s+/g, " ").trim().slice(0, 300);
  if (!limpo || !p) return;
  mudar({ aberto: true, trecho: limpo, pedido: { pergunta: p, vez: (estado.pedido?.vez ?? 0) + 1 } });
}

export function esquecerTrecho() {
  mudar({ trecho: null });
}

/** Perguntas prontas sobre um trecho selecionado (a resposta depende do trecho: não fica guardada). */
export const SUGESTOES_TRECHO = ["Explique este trecho de outro jeito", "Me dê um exemplo do dia a dia", "Por que isso é verdade?"];

export function esquecerPedido() {
  mudar({ pedido: null });
}

/** Chave da conversa: cada aula e cada problema têm a sua (some quando a aba fecha). */
export function chaveConversa(fonte: FonteIA | null): string {
  if (!fonte) return "geral";
  return fonte.tipo === "aula" ? `aula:${fonte.aula}` : `caderno:${fonte.titulo}`;
}

/** Sugestões de pergunta para o que está na tela. */
export function sugestoesPara(fonte: FonteIA | null, caderno: CadernoNaTela | null): string[] {
  if (fonte?.tipo === "aula") return SUGESTOES_AULA;
  if (fonte?.tipo === "caderno") return caderno?.linhaErro ? SUGESTOES_CADERNO_COM_ERRO : SUGESTOES_CADERNO;
  return SUGESTOES_GERAIS;
}
