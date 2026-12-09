/* Dica escrita pelo Claude (DICAS_IA=ligado). Instruções, formato e filtro ficam em dica-gerada.ts. */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { clienteClaude, MODELO_PADRAO } from "./claude.js";
import { INSTRUCOES_DICA, montarMensagem, PRAZO_DICA_MS, Saida, textoSimples, type GeradorDica, type PedidoDica } from "./dica-gerada.js";

/** Corpo do pedido ao Claude (exportado para o teste conferir o que sai do servidor). */
export function montarPedido(p: PedidoDica, modelo: string) {
  return {
    model: modelo,
    max_tokens: 2000,
    system: INSTRUCOES_DICA,
    // Pensamento ligado no nível mais baixo: é uma pergunta curta (doc 09, "Como a chamada é feita").
    thinking: { type: "adaptive" as const },
    output_config: { effort: "low" as const, format: zodOutputFormat(Saida) },
    messages: [{ role: "user" as const, content: montarMensagem(p) }],
  };
}

export function geradorClaude(
  modelo: string = MODELO_PADRAO,
  cliente: () => Anthropic = clienteClaude,
  aoUsar?: (uso: { entrada: number; saida: number; modelo?: string }) => void,
): GeradorDica {
  return {
    async gerar(pedido, sinal) {
      const r = await cliente().messages.parse(montarPedido(pedido, modelo), { signal: sinal, timeout: PRAZO_DICA_MS });
      const tokensEntrada =
        (r.usage?.input_tokens ?? 0) +
        (r.usage?.cache_read_input_tokens ?? 0) +
        (r.usage?.cache_creation_input_tokens ?? 0);
      const tokensSaida = r.usage?.output_tokens ?? 0;
      const modeloResp = r.model || modelo;
      if (tokensEntrada > 0 || tokensSaida > 0) {
        aoUsar?.({ entrada: tokensEntrada, saida: tokensSaida, modelo: modeloResp });
      }
      // Recusa do filtro de segurança da Anthropic ou resposta cortada: fica a dica pronta.
      if (r.stop_reason === "refusal" || r.stop_reason === "max_tokens" || !r.parsed_output) return null;
      return {
        pergunta: textoSimples(r.parsed_output.pergunta),
        modelo: modeloResp,
        tokensEntrada,
        tokensSaida,
      };
    },
  };
}
