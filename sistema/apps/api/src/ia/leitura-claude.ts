/* Leitura de letra pelo Claude (LEITURA_IA=claude). A imagem sai do Brasil: só com a decisão do dono. */
import type Anthropic from "@anthropic-ai/sdk";
import { clienteClaude, MODELO_PADRAO, pensamentoRapido, textoDaResposta } from "./claude.js";
import { base64, ESQUEMA_PAGINA, INSTRUCOES_PAGINA, paginaDeTexto, PRAZO_LEITURA_MS, type ModeloDeLeitura, type PaginaLida } from "./leitura.js";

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

export function modeloClaude(
  modelo: string = MODELO_PADRAO,
  cliente: () => Anthropic = clienteClaude,
  aoUsar?: (uso: { entrada: number; saida: number }) => void,
): ModeloDeLeitura {
  return {
    nome: modelo,
    async ler(png, instrucao, sinal) {
      const r = await cliente().messages.create(pedidoLeituraClaude(png, instrucao, modelo), { signal: sinal, timeout: PRAZO_LEITURA_MS });
      aoUsar?.({ entrada: r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0) + (r.usage.cache_creation_input_tokens ?? 0), saida: r.usage.output_tokens });
      const texto = textoDaResposta(r);
      if (texto === null) throw new Error(`leitura sem resposta (${r.stop_reason})`);
      return texto;
    },
  };
}

/** A foto de uma página pelo Claude, com a saída presa ao esquema {problem, lines} (o mesmo do leitor próprio). */
export async function lerPaginaClaude(
  modelo: string,
  foto: Uint8Array,
  tipo: "image/png" | "image/jpeg",
  sinal: AbortSignal,
  cliente: () => Anthropic = clienteClaude,
): Promise<PaginaLida> {
  const rapido = pensamentoRapido(modelo);
  const r = await cliente().messages.create(
    {
      model: modelo,
      max_tokens: 4000,
      ...rapido,
      output_config: { ...rapido.output_config, format: { type: "json_schema", schema: ESQUEMA_PAGINA } },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: tipo, data: base64(foto) } },
            { type: "text", text: INSTRUCOES_PAGINA },
          ],
        },
      ],
    },
    { signal: sinal, timeout: PRAZO_LEITURA_MS },
  );
  const texto = textoDaResposta(r);
  if (texto === null) throw new Error(`leitura da página sem resposta (${r.stop_reason})`);
  return paginaDeTexto(texto);
}
