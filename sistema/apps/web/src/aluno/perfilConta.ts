import { comConta, contaAtual, estaLogado } from "../conta/sessao";
import { guardarRespostasLocais, lerRespostasLocais, respondeuPerguntas, type RespostasLocais } from "./perguntas";
import type { PerguntasEntrada } from "../escola/api";

/*
 * Respostas da primeira visita na conta do aluno avulso (Neon, /v1/aluno/perfil).
 *
 * - Com login e respostas no aparelho que ainda não subiram para esta conta: envia.
 *   Vale também para quem já estava logado antes desta versão: a primeira abertura do site sobe tudo.
 * - Com login e nada no aparelho (celular novo, navegador limpo): traz da conta.
 * - Com login e só o ano no aparelho (informado no painel do IAguará): as respostas da conta valem, com o ano novo.
 *   Sem isso, informar o ano num aparelho novo apagaria o diagnóstico guardado na conta.
 * - Sem login: nada sai do aparelho.
 * A marca "atlas.perfil.naConta" guarda o e-mail da conta que já recebeu as respostas atuais;
 * responder de novo apaga a marca (guardarRespostasLocais), e a próxima sincronização reenvia.
 */

export const CHAVE_NA_CONTA = "atlas.perfil.naConta";
const ENDERECO = "/v1/aluno/perfil";

export type Sincronia = "enviado" | "trazido" | "em_dia" | "sem_conta" | "falhou";

function lerMarca(): string | null {
  try {
    return localStorage.getItem(CHAVE_NA_CONTA);
  } catch {
    return null;
  }
}

function marcar(email: string) {
  try {
    localStorage.setItem(CHAVE_NA_CONTA, email);
  } catch {
    // Sem armazenamento: a próxima abertura tenta de novo, sem prejuízo.
  }
}

let emAndamento: Promise<Sincronia> | null = null;

/** Sincroniza aparelho e conta. Seguro chamar várias vezes: uma de cada vez, e sem rede quando não há login. */
export function sincronizarPerfil(buscar: typeof fetch = fetch): Promise<Sincronia> {
  emAndamento ??= sincronizar(buscar).finally(() => {
    emAndamento = null;
  });
  return emAndamento;
}

async function sincronizar(buscar: typeof fetch): Promise<Sincronia> {
  if (!estaLogado()) return "sem_conta";
  const conta = await contaAtual();
  if (!conta) return "sem_conta";
  const local = lerRespostasLocais();
  const enviar = async (r: RespostasLocais): Promise<Sincronia> => {
    const resposta = await buscar(ENDERECO, await comConta({ method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(r.entrada) }));
    if (!resposta.ok) return "falhou";
    marcar(conta.email);
    return "enviado";
  };
  try {
    if (local && lerMarca() === conta.email) return "em_dia";
    if (local && respondeuPerguntas(local)) return await enviar(local);
    const r = await buscar(ENDERECO, await comConta({ method: "GET" }));
    if (!r.ok) return "falhou";
    const { entrada } = (await r.json()) as { entrada?: PerguntasEntrada | null };
    if (!entrada) return local ? await enviar(local) : "em_dia";
    const ano = local?.entrada.perfil.ano;
    const juntas = guardarRespostasLocais({ ...entrada.perfil, ...(ano ? { ano } : {}) }, entrada.diagnostico);
    if (ano && ano !== entrada.perfil.ano) {
      if ((await enviar(juntas)) === "falhou") return "falhou";
    } else marcar(conta.email);
    return "trazido";
  } catch {
    return "falhou";
  }
}

/** Apaga as respostas da conta e do aparelho (LGPD: o aluno pode apagar o que é dele). */
export async function apagarPerfil(buscar: typeof fetch = fetch): Promise<boolean> {
  const r = await buscar(ENDERECO, await comConta({ method: "DELETE" })).catch(() => null);
  if (!r?.ok) return false;
  try {
    localStorage.removeItem(CHAVE_NA_CONTA);
    localStorage.removeItem("atlas.perguntas.respostas");
  } catch {
    // Já saiu da conta; o aparelho fica como estava.
  }
  return true;
}

