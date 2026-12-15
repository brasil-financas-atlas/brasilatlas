import { tutorIAPermitido } from "../../../../api/src/jornada";
import { acaoValida, ehDiagrama, type AcaoDiagrama, type IdDiagrama } from "../../../../api/src/obecon/diagramas";
import { tutorLigado } from "../../aluno/jornada";
import { lerRespostasLocais } from "../../aluno/perguntas";
import { comConta } from "../../conta/sessao";

/*
 * IA nas aulas OBECON: economia no seu dia, explicar o erro e dúvida socrática.
 * Regras (doc 0007): só do 1º ano do médio em diante (CNE/CP 1/2026); a IA nunca é obrigatória, cada
 * recurso tem resposta pronta; o que a IA devolve de desenho é conferido contra a lista fechada.
 */

export type EstadoIAAula = "ligada" | "sem_ano" | "ano_sem_ia" | "desligada";

export async function estadoIAAula(buscar: typeof fetch = fetch): Promise<EstadoIAAula> {
  const perfil = lerRespostasLocais()?.entrada.perfil ?? {};
  if (!perfil.ano) return "sem_ano";
  if (!tutorIAPermitido(perfil)) return "ano_sem_ia";
  return (await tutorLigado(buscar)) ? "ligada" : "desligada";
}

/**
 * Mostrar "Perguntar ao IAguará"? Sim com a IA ligada e também quando falta marcar o ano: o painel abre com o
 * trecho e pede o ano ali mesmo. Do 6º ao 9º ano fica só o que não usa IA (Resolução CNE/CP 1/2026).
 */
export const podeAbrirPergunta = (e: EstadoIAAula | null): boolean => e === "ligada" || e === "sem_ano";

export type PedidoIAAula =
  | { tipo: "no-dia"; aulaId: string; texto: string }
  | { tipo: "erro"; exercicioId: string; escolhida: string; texto: string }
  | { tipo: "duvida"; aulaId: string; texto: string; conversa: { de: "aluno" | "iaguara"; texto: string }[] };

export interface RespostaIAAula {
  resposta: string;
  diagrama: IdDiagrama | null;
  acao: AcaoDiagrama | null;
}

/** Devolve null quando a IA não respondeu (sem chave, limite, falha, recusa): a tela usa o caminho pronto. */
export async function pedirIAAula(pedido: PedidoIAAula, buscar: typeof fetch = fetch): Promise<RespostaIAAula | null> {
  try {
    const r = await buscar("/v1/aula/ia", await comConta({
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      // O servidor confere o ano de novo (Resolução CNE/CP 1/2026).
      body: JSON.stringify({ ...pedido, ano: lerRespostasLocais()?.entrada.perfil.ano ?? "" }),
    }));
    if (!r.ok) return null;
    const d = (await r.json()) as { resposta?: unknown; diagrama?: unknown; acao?: unknown };
    if (typeof d.resposta !== "string" || !d.resposta.trim()) return null;
    const diagrama = ehDiagrama(d.diagrama) ? d.diagrama : null;
    const acao = diagrama && acaoValida(diagrama, d.acao) ? d.acao : null;
    return { resposta: d.resposta.trim(), diagrama, acao };
  } catch {
    return null;
  }
}
