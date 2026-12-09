/* Leitura de letra pelo Claude (LEITURA_IA=claude). A imagem sai do Brasil: só com a decisão do dono. */
import type Anthropic from "@anthropic-ai/sdk";
import { clienteClaude, MODELO_PADRAO, pensamentoRapido, textoDaResposta } from "./claude.js";
import { base64, PRAZO_LEITURA_MS, type ModeloDeLeitura } from "./leitura.js";

/** Corpo do pedido ao Claude (exportado para o teste). */
export function pedidoLeituraClaude(png: Uint8Array, instrucao: string, modelo: string) {
  return {
    model: modelo,
    max_tokens: 400,
    ...pensamentoRapido(modelo),
    messages: [
      {
        role: "user" as const,
        content: [
          { type: "image" as const, source: { type: "base64" as const, media_type: "image/png" as const, data: base64(png) } },
          { type: "text" as const, text: instrucao },
        ],
      },
    ],
  };
}

export function modeloClaude(modelo: string = MODELO_PADRAO, cliente: () => Anthropic = clienteClaude): ModeloDeLeitura {
  return {
    nome: modelo,
    async ler(png, instrucao, sinal) {
      const r = await cliente().messages.create(pedidoLeituraClaude(png, instrucao, modelo), { signal: sinal, timeout: PRAZO_LEITURA_MS });
      const texto = textoDaResposta(r);
      if (texto === null) throw new Error(`leitura sem resposta (${r.stop_reason})`);
      return texto;
    },
  };
}
