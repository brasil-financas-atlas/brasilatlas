import { pedirComConta } from "../conta/sessao";
import { reduzirFoto } from "../caderno/ia/leitura";
import { lerRespostasLocais } from "../aluno/perguntas";

/*
 * Foto de qualquer questão (POST /v1/aula/foto-questao): o IAguará lê o enunciado, indica a aula do
 * site que ensina aquilo e dá a primeira pista, sem a resposta. Só ensino médio; o servidor confere.
 */

export interface QuestaoLida {
  enunciado: string;
  aula: string | null;
  pista: string | null;
}

export async function lerQuestaoDaFoto(arquivo: Blob, buscar: typeof fetch = fetch): Promise<QuestaoLida> {
  const jpeg = await reduzirFoto(arquivo);
  const r = await pedirComConta(buscar, "/v1/aula/foto-questao", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "image/jpeg", "x-atlas-ano": lerRespostasLocais()?.entrada.perfil.ano ?? "" },
    body: jpeg,
  });
  if (!r.ok) {
    const corpo = (await r.json().catch(() => ({}))) as { title?: string };
    throw new Error(r.status === 401 ? "Entre na sua conta (no alto da página) para mandar foto." : corpo.title || "Não deu para ler a foto agora. Tente de novo.");
  }
  const d = (await r.json()) as Partial<QuestaoLida>;
  return {
    enunciado: typeof d.enunciado === "string" ? d.enunciado : "",
    aula: typeof d.aula === "string" && /^[a-z]{3}-\d-\d{2}$/.test(d.aula) ? d.aula : null,
    pista: typeof d.pista === "string" && d.pista.trim() ? d.pista.trim() : null,
  };
}
