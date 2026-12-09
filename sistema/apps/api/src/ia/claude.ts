/*
 * Cliente do Claude (Anthropic) para a dica gerada e, se o dono escolher, a leitura de letra.
 * A chave vem do ambiente do servidor (ANTHROPIC_API_KEY, ou o perfil do `ant auth login` no
 * computador de quem desenvolve); nunca do código nem do aparelho do aluno.
 */
import Anthropic from "@anthropic-ai/sdk";

export const MODELO_PADRAO = "claude-haiku-5-5";

/** Preço em dólar por milhão de tokens (entrada, saída), para o registro de custo. */
export const PRECOS: Record<string, readonly [number, number]> = {
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-sonnet-5-5": [2, 10],
  "claude-opus-5-5": [4, 20],
};

export function custoUsd(modelo: string, entrada: number, saida: number): number | null {
  const p = PRECOS[modelo];
  return p ? (entrada * p[0] + saida * p[1]) / 1e6 : null;
}

let cliente: Anthropic | null = null;

/** Um cliente para o processo todo. Sem novas tentativas: quem chama tem prazo curto e cai na dica pronta. */
export function clienteClaude(): Anthropic {
  cliente ??= new Anthropic({ maxRetries: 0 });
  return cliente;
}

const porChave = new Map<string, Anthropic>();

/**
 * Cliente com a chave dada. Nas funções da Cloudflare Pages a chave chega no `env` de cada pedido
 * (não existe process.env lá), então ela é passada aqui em vez de lida do ambiente.
 */
export function clienteComChave(apiKey: string): Anthropic {
  let c = porChave.get(apiKey);
  if (!c) {
    c = new Anthropic({ apiKey, maxRetries: 0 });
    porChave.set(apiKey, c);
  }
  return c;
}

/**
 * Pensamento para um pedido curto (uma pergunta, uma linha lida). Cada modelo aceita uma forma:
 * Haiku 5.5 desliga com "disabled"; Sonnet 5.5 recusa "disabled" e desliga com "between_tools";
 * Opus 5.5 não desliga, então roda com esforço baixo.
 */
export function pensamentoRapido(modelo: string): Pick<Anthropic.MessageCreateParamsNonStreaming, "thinking" | "output_config"> {
  if (modelo.startsWith("claude-sonnet-5-5")) return { thinking: { type: "between_tools" }, output_config: { effort: "low" } };
  if (modelo.startsWith("claude-opus-5-5")) return { output_config: { effort: "low" } };
  return { thinking: { type: "disabled" }, output_config: { effort: "low" } };
}

/** Texto da resposta, ou null quando o modelo recusou ou foi cortado. */
export function textoDaResposta(resposta: Anthropic.Message): string | null {
  if (resposta.stop_reason === "refusal" || resposta.stop_reason === "max_tokens") return null;
  return resposta.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}
