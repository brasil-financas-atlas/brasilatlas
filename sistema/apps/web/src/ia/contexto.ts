import { useEffect, useSyncExternalStore } from "react";
import type { TipoErro } from "../caderno/cas/tipos";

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
}

let estado: Estado = { fonte: null, aberto: false, pedido: null };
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
  mudar({ aberto: false, pedido: null });
}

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
  if (fonte?.tipo === "aula") {
    return ["Explica esta aula de outro jeito", "Onde eu uso isso na vida real?", "Qual é o erro mais comum nesse assunto?"];
  }
  if (fonte?.tipo === "caderno") {
    if (caderno?.linhaErro) return ["Onde eu errei?", "Me dá uma pista sem a resposta", "Que conceito eu preciso revisar?"];
    return ["Por onde eu começo?", "Qual fórmula serve aqui?", "Estou no caminho certo?"];
  }
  return ["O que eu mais erro?", "O que estudar hoje?", "Me explica juros compostos"];
}
