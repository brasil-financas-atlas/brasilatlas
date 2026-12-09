/* Leitura de letra pelo Claude (LEITURA_IA=claude). A imagem sai do Brasil: só com a decisão do dono. */
import type Anthropic from "@anthropic-ai/sdk";
import { clienteClaude, MODELO_PADRAO, pensamentoRapido, textoDaResposta } from "./claude.js";
import {
  base64,
  ESQUEMA_PAGINA,
  estimarUsoImagem,
  INSTRUCOES_PAGINA,
  paginaDeTexto,
  PRAZO_LEITURA_MS,
  type ModeloDeLeitura,
  type PaginaLida,
  type RespostaLeitura,
  type UsoLeitura,
} from "./leitura.js";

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

function extrairUsoClaude(r: Anthropic.Message, modelo: string, instrucao: string, texto: string): UsoLeitura {
  const modeloResp = r.model || modelo;
  const u = r.usage;
  const entrada = (u?.input_tokens ?? 0) + (u?.cache_read_input_tokens ?? 0) + (u?.cache_creation_input_tokens ?? 0);
  const saida = u?.output_tokens ?? 0;
  if (typeof u?.input_tokens === "number" && typeof u?.output_tokens === "number" && (entrada > 0 || saida > 0)) {
    return { modelo: modeloResp, tokensEntrada: entrada, tokensSaida: saida, estimado: false };
  }
  return estimarUsoImagem(modeloResp, instrucao, texto);
}

export function modeloClaude(
  modelo: string = MODELO_PADRAO,
  cliente: () => Anthropic = clienteClaude,
  aoUsar?: (uso: { entrada: number; saida: number; modelo?: string }) => void,
): ModeloDeLeitura & { lerComUso(png: Uint8Array, instrucao: string, sinal: AbortSignal): Promise<RespostaLeitura> } {
  const lerComUso = async (png: Uint8Array, instrucao: string, sinal: AbortSignal): Promise<RespostaLeitura> => {
    const r = await cliente().messages.create(pedidoLeituraClaude(png, instrucao, modelo), { signal: sinal, timeout: PRAZO_LEITURA_MS });
    const texto = textoDaResposta(r);
    const uso = extrairUsoClaude(r, modelo, instrucao, texto ?? "");
    aoUsar?.({ entrada: uso.tokensEntrada, saida: uso.tokensSaida, modelo: uso.modelo });
    if (texto === null) throw new Error(`leitura sem resposta (${r.stop_reason})`);
    return { texto, uso };
  };
  return {
    nome: modelo,
    lerComUso,
    async ler(png, instrucao, sinal) {
      return (await lerComUso(png, instrucao, sinal)).texto;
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
  aoUsar?: (uso: { entrada: number; saida: number; modelo?: string }) => void,
): Promise<PaginaLida & { usage: UsoLeitura }> {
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
  const uso = extrairUsoClaude(r, modelo, INSTRUCOES_PAGINA, texto ?? "");
  aoUsar?.({ entrada: uso.tokensEntrada, saida: uso.tokensSaida, modelo: uso.modelo });
  if (texto === null) throw new Error(`leitura da página sem resposta (${r.stop_reason})`);
  return { ...paginaDeTexto(texto), usage: uso };
}
