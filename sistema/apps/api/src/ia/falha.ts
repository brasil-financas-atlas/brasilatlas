/*
 * Por que uma chamada de IA falhou, num código curto e seguro de registrar: nunca a mensagem
 * crua (pode trazer trecho do pedido) nem nada da chave. Serve para o log das funções e para o
 * cabeçalho x-ia-falha, que deixa ver a causa sem abrir o painel da Cloudflare.
 */
import Anthropic from "@anthropic-ai/sdk";

export type Falha =
  | "chave_recusada"
  | "sem_permissao"
  | "sem_credito"
  | "limite"
  | "sobrecarga"
  | "modelo_inexistente"
  | "pedido_invalido"
  | "tempo_esgotado"
  | "rede"
  | "formato"
  | "desconhecida";

function porStatus(status: number, texto: string): Falha {
  if (status === 401) return "chave_recusada";
  if (status === 402 || /credit|cr[ée]dito|billing|balance/i.test(texto)) return "sem_credito";
  if (status === 403) return "sem_permissao";
  if (status === 404) return "modelo_inexistente";
  if (status === 408) return "tempo_esgotado";
  if (status === 429) return "limite";
  if (status === 529 || status === 503 || status === 502 || status === 500) return "sobrecarga";
  if (status === 400 || status === 413 || status === 422) return "pedido_invalido";
  return "desconhecida";
}

export function classificarFalha(erro: unknown): Falha {
  if (erro instanceof Anthropic.APIConnectionTimeoutError) return "tempo_esgotado";
  if (erro instanceof Anthropic.APIConnectionError) return "rede";
  if (erro instanceof Anthropic.APIError && typeof erro.status === "number") return porStatus(erro.status, erro.message);
  if (erro instanceof Error) {
    if (erro.name === "TimeoutError" || erro.name === "AbortError") return "tempo_esgotado";
    // Erros do cliente da OpenRouter e do leitor: "... respondeu 401".
    const status = /respondeu (\d{3})/.exec(erro.message)?.[1];
    if (status) return porStatus(Number(status), erro.message);
    if (/fetch failed|network|ECONN|ENOTFOUND/i.test(erro.message)) return "rede";
    if (/formato|JSON|cortado|parse/i.test(erro.message)) return "formato";
  }
  return "desconhecida";
}

/** Falha de todos os motores da cadeia, na ordem em que foram tentados. */
export class FalhaDosMotores extends Error {
  constructor(readonly falhas: { motor: string; falha: Falha }[]) {
    super(`IA falhou: ${falhas.map((f) => `${f.motor}=${f.falha}`).join(", ") || "nenhum motor ligado"}`);
    this.name = "FalhaDosMotores";
  }
  /** A falha do primeiro motor, que é a que importa para o dono consertar. */
  get principal(): Falha | "nenhum_motor" {
    return this.falhas[0]?.falha ?? "nenhum_motor";
  }
}
