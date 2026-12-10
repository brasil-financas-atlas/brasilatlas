/*
 * POST /v1/provas/modelo: a pré-correção de provas roda no navegador do professor (o pipeline do
 * protótipo Atlas Ink no Pyodide) e cada chamada ao modelo passa por aqui, que guarda a chave.
 *
 * - Senha do professor no cabeçalho x-senha (segredo SENHA_PROVAS): cada prova custa cerca de US$ 0,01.
 * - O modelo é sempre o do protótipo (Qwen3.6-35B-A3B), nunca um gratuito: provas são material de alunos,
 *   e os gratuitos podem guardar os pedidos para treino (proibido com dados de menores, CNE/CP 1/2026).
 * - provider.data_collection = "deny": a OpenRouter só usa provedores que não guardam nem treinam com os pedidos.
 * - O streaming é repassado como veio: a resposta longa (raciocínio) não para no limite de 100 s sem bytes.
 * - Nada da prova é guardado aqui.
 *
 * Motores, como nas outras rotas de IA: com o segredo ANTHROPIC_API_KEY, o Claude Haiku 5.5 vem primeiro
 * (PROVAS_CLAUDE_MODELO troca o modelo) e a OpenRouter fica de reserva se o Claude falhar antes de responder.
 * O pipeline fala o formato da OpenAI; aqui o pedido vira o da Anthropic (como `_claude_request` do protótipo)
 * e a resposta volta no streaming que o pipeline já lê (delta.content e delta.reasoning).
 */

import { TOKENS_IMAGEM_ESTIMADOS } from "./leitura.js";
import { PROMPTS_PROVAS, type PromptProvaPermitido } from "./prompts-provas.gerado.js";
import {
  exigirSessao,
  lerJsonLimitado,
  MODELO_PROIBIDO,
  registrarChamadaIA,
  somarGastoDiario,
  verificarCotaETeto,
  verificarOrigem,
  type AmbienteSegurancaPages,
} from "./seguranca-pages.js";

export interface AmbienteProvas extends AmbienteSegurancaPages {
  OPENROUTER_KEY?: string;
  SENHA_PROVAS?: string;
  PROVAS_MODELO?: string;
  ANTHROPIC_API_KEY?: string;
  PROVAS_CLAUDE_MODELO?: string;
  /** Páginas de prova são imagens de aluno: só saem com IA_IMAGENS=ligado (decisão do dono, 09/12/2026). */
  IA_IMAGENS?: string;
}

const MODELO_CLAUDE = "claude-haiku-5-5";
const FOLGA_PENSAMENTO = 16_000; // o pensamento conta em max_tokens: espaço para ele e para a resposta
const MAX_TOKENS_CLAUDE = 32_000;
const ERRO_STREAM_GENERICO = "O modelo não conseguiu responder. Tente de novo em instantes.";

type Bloco = Record<string, unknown>;
type Mensagem = { role: string; content: unknown };

/** Mensagens no formato da OpenAI -> (system, mensagens do Claude); imagens em data URL viram blocos base64. */
function paraClaude(mensagens: Mensagem[]): { system: string; messages: { role: string; content: unknown }[] } {
  const system: string[] = [];
  const messages: { role: string; content: unknown }[] = [];
  for (const m of mensagens) {
    const c = m.content;
    if (m.role === "system") {
      system.push(typeof c === "string" ? c : Array.isArray(c) ? c.map((b: Bloco) => String(b.text ?? "")).join(" ") : "");
      continue;
    }
    if (!Array.isArray(c)) {
      messages.push({ role: m.role, content: c });
      continue;
    }
    const blocos: Bloco[] = [];
    for (const b of c as Bloco[]) {
      if (b.type === "image_url") {
        const url = String((b.image_url as Bloco | undefined)?.url ?? "");
        const dm = /^data:(image\/[\w.+-]+);base64,(.*)$/s.exec(url);
        blocos.push({ type: "image", source: dm ? { type: "base64", media_type: dm[1], data: dm[2] } : { type: "url", url } });
      } else if (b.type === "text") {
        blocos.push({ type: "text", text: String(b.text ?? "") });
      }
    }
    messages.push({ role: m.role, content: blocos });
  }
  return { system: system.join("\n\n"), messages };
}

/** Pedido à Anthropic a partir do que o pipeline mandou (exportado para o teste). Sem temperatura: os modelos
 *  atuais do Claude recusam amostragem fora do padrão. Com `reasoning.enabled`, pensamento adaptativo com esforço
 *  médio (o do plano para a revisão de cada item); sem ele, pensamento desligado e esforço baixo. */
export function pedidoProvasClaude(corpo: Record<string, unknown>, modelo: string): Record<string, unknown> {
  const pensar = (corpo.reasoning as { enabled?: boolean } | undefined)?.enabled === true;
  const pedido = typeof corpo.max_tokens === "number" ? Math.min(corpo.max_tokens, MAX_TOKENS) : 4000;
  const { system, messages } = paraClaude((corpo.messages as Mensagem[]) ?? []);
  return {
    model: modelo,
    messages,
    ...(system ? { system } : {}),
    stream: true,
    max_tokens: pensar ? Math.min(pedido + FOLGA_PENSAMENTO, MAX_TOKENS_CLAUDE) : pedido,
    thinking: pensar ? { type: "adaptive" } : modelo.startsWith("claude-sonnet-5-5") ? { type: "between_tools" } : { type: "disabled" },
    output_config: { effort: pensar ? "medium" : "low" },
  };
}

const FIM: Record<string, string> = { end_turn: "stop", max_tokens: "length", refusal: "refusal", stop_sequence: "stop" };

/** Streaming da Anthropic -> streaming no formato da OpenAI que `ponte._stream` lê (exportado para o teste). */
export function traduzirStreamingClaude(
  entrada: ReadableStream<Uint8Array>,
  aoUsar?: (uso: { entrada: number; saida: number; estimado?: boolean }) => Promise<void> | void,
  estimativaEntrada = 0,
): ReadableStream<Uint8Array> {
  const de = new TextDecoder();
  const para = new TextEncoder();
  const leitor = entrada.getReader();
  let resto = "";
  let entrou = 0;
  let saiuReal: number | null = null;
  let charsSaida = 0;
  let contabilizado = false;
  const linha = (obj: unknown) => para.encode(`data: ${JSON.stringify(obj)}\n\n`);
  const delta = (d: Record<string, unknown>, fim: string | null = null) => ({ choices: [{ index: 0, delta: d, finish_reason: fim }] });

  const contabilizar = async () => {
    if (contabilizado || !aoUsar) return;
    contabilizado = true;
    if (saiuReal !== null) {
      await aoUsar({ entrada: entrou || estimativaEntrada, saida: saiuReal, estimado: false });
    } else if (entrou > 0 || estimativaEntrada > 0 || charsSaida > 0) {
      await aoUsar({ entrada: entrou || estimativaEntrada, saida: Math.ceil(charsSaida / 3), estimado: true });
    }
  };

  const processarLinhas = (linhas: string[], controller: ReadableStreamDefaultController<Uint8Array>): number => {
    let enfileirados = 0;
    for (const l of linhas) {
      if (!l.startsWith("data:")) continue;
      let ev: Record<string, any>;
      try {
        ev = JSON.parse(l.slice(5).trim());
      } catch {
        continue;
      }
      if (ev.type === "message_start") {
        const u = ev.message?.usage ?? {};
        entrou = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
      } else if (ev.type === "content_block_delta") {
        if (ev.delta?.type === "text_delta") {
          if (typeof ev.delta.text === "string") charsSaida += ev.delta.text.length;
          controller.enqueue(linha(delta({ content: ev.delta.text })));
          enfileirados++;
        } else if (ev.delta?.type === "thinking_delta") {
          if (typeof ev.delta.thinking === "string") charsSaida += ev.delta.thinking.length;
          controller.enqueue(linha(delta({ reasoning: ev.delta.thinking })));
          enfileirados++;
        }
      } else if (ev.type === "message_delta") {
        const saiu = ev.usage?.output_tokens ?? 0;
        saiuReal = saiu;
        const fim = FIM[ev.delta?.stop_reason] ?? ev.delta?.stop_reason ?? null;
        controller.enqueue(linha({ ...delta({}, fim), usage: { prompt_tokens: entrou, completion_tokens: saiu, total_tokens: entrou + saiu } }));
        enfileirados++;
      } else if (ev.type === "error") {
        controller.enqueue(linha({ error: { message: ERRO_STREAM_GENERICO } }));
        enfileirados++;
      }
    }
    return enfileirados;
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      while (true) {
        const { done, value } = await leitor.read();
        if (done) {
          resto += de.decode();
          if (resto) processarLinhas([resto], controller);
          await contabilizar();
          controller.enqueue(para.encode("data: [DONE]\n\n"));
          controller.close();
          return;
        }
        resto += de.decode(value, { stream: true });
        const linhas = resto.split("\n");
        resto = linhas.pop() ?? "";
        if (processarLinhas(linhas, controller) > 0) return;
      }
    },
    async cancel(motivo) {
      await leitor.cancel(motivo).catch(() => {});
      await contabilizar();
    },
  });
}

async function chamarClaude(
  corpo: Record<string, unknown>,
  env: AmbienteProvas,
  estimativaEntrada: number,
): Promise<Response | null> {
  const modeloBruto = env.PROVAS_CLAUDE_MODELO?.trim();
  const modelo = modeloBruto && !MODELO_PROIBIDO.test(modeloBruto) ? modeloBruto : MODELO_CLAUDE;
  const inicio = performance.now();
  const resposta = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY!.trim(), "anthropic-version": "2023-06-01" },
    body: JSON.stringify(pedidoProvasClaude(corpo, modelo)),
  }).catch(() => null);
  if (!resposta) {
    registrarChamadaIA({ rota: "provas", motor: modelo, ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 502 });
    return null;
  }
  if (!resposta.ok || !resposta.body) {
    await resposta.body?.cancel().catch(() => {});
    registrarChamadaIA({ rota: "provas", motor: modelo, ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: resposta.status });
    return null;
  }
  return new Response(
    traduzirStreamingClaude(
      resposta.body,
      async ({ entrada, saida, estimado }) => {
        const custo = await somarGastoDiario(env, modelo, entrada, saida);
        registrarChamadaIA({
          rota: "provas",
          motor: modelo,
          ms: performance.now() - inicio,
          tokensEntrada: entrada,
          tokensSaida: saida,
          custoUsd: custo,
          status: 200,
          ...(estimado ? { estimado: true } : {}),
        });
      },
      estimativaEntrada,
    ),
    {
      status: 200,
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    },
  );
}

const MAX_CORPO_BYTES = 12_000_000;
const MAX_TOKENS = 16_000;

const problema = (status: number, title: string) =>
  new Response(JSON.stringify({ title, status }), {
    status,
    headers: {
      "content-type": "application/problem+json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

/** Comparação sem atalho de tempo. */
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Monta o pedido à OpenRouter a partir do que o pipeline mandou (exportado para o teste). */
export function pedidoProvas(corpo: Record<string, unknown>, modelo: string): Record<string, unknown> {
  const { chat_template_kwargs: _ignorado, model: _modelo, provider: _provedor, ...resto } = corpo;
  const max = typeof resto.max_tokens === "number" ? Math.min(resto.max_tokens, MAX_TOKENS) : 4000;
  return {
    ...resto,
    model: modelo,
    max_tokens: max,
    stream: true,
    usage: { include: true },
    provider: { data_collection: "deny" },
  };
}

/** Repassa o streaming da OpenRouter e contabiliza usage real ou estimativa (inclusive ao cancelar antes do fim). */
export function acompanharStreamingOpenRouter(
  entrada: ReadableStream<Uint8Array>,
  estimativaEntrada: number,
  aoFinalizar: (uso: { entrada: number; saida: number; estimado: boolean }) => Promise<void> | void,
): ReadableStream<Uint8Array> {
  const de = new TextDecoder();
  const para = new TextEncoder();
  const leitor = entrada.getReader();
  let resto = "";
  let charsSaida = 0;
  let usoReal: { entrada: number; saida: number } | null = null;
  let finalizado = false;

  const finalizar = async () => {
    if (finalizado) return;
    finalizado = true;
    if (usoReal) {
      await aoFinalizar({ entrada: usoReal.entrada, saida: usoReal.saida, estimado: false });
    } else {
      await aoFinalizar({ entrada: estimativaEntrada, saida: Math.ceil(charsSaida / 3), estimado: true });
    }
  };

  const processarLinha = (l: string): string => {
    if (!l.startsWith("data:")) return l;
    const dado = l.slice(5).trim();
    if (!dado || dado === "[DONE]") return l;
    let ev: Record<string, unknown>;
    try {
      ev = JSON.parse(dado) as Record<string, unknown>;
    } catch {
      return l;
    }
    if (ev.error) {
      return `data: ${JSON.stringify({ error: { message: ERRO_STREAM_GENERICO } })}`;
    }
    const escolhas = Array.isArray(ev.choices) ? (ev.choices as Record<string, unknown>[]) : [];
    for (const ch of escolhas) {
      const d = ch.delta as Record<string, unknown> | undefined;
      if (!d) continue;
      if (typeof d.content === "string") charsSaida += d.content.length;
      if (typeof d.reasoning === "string") charsSaida += d.reasoning.length;
      if (typeof d.reasoning_content === "string") charsSaida += d.reasoning_content.length;
    }
    const u = ev.usage as { prompt_tokens?: unknown; completion_tokens?: unknown } | undefined;
    if (
      u &&
      typeof u.prompt_tokens === "number" &&
      typeof u.completion_tokens === "number" &&
      (u.prompt_tokens > 0 || u.completion_tokens > 0)
    ) {
      usoReal = { entrada: u.prompt_tokens, saida: u.completion_tokens };
    }
    return l;
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      while (true) {
        const { done, value } = await leitor.read();
        if (done) {
          resto += de.decode();
          if (resto) controller.enqueue(para.encode(processarLinha(resto)));
          await finalizar();
          controller.close();
          return;
        }
        resto += de.decode(value, { stream: true });
        const linhas = resto.split("\n");
        resto = linhas.pop() ?? "";
        if (linhas.length > 0) {
          for (const l of linhas) {
            controller.enqueue(para.encode(`${processarLinha(l)}\n`));
          }
          return;
        }
      }
    },
    async cancel(motivo) {
      await leitor.cancel(motivo).catch(() => {});
      await finalizar();
    },
  });
}

export type BlocoProva =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type MensagemProva =
  | { role: "system"; content: string }
  | { role: "user"; content: string | BlocoProva[] };

export interface PedidoProvaValidado {
  messages: MensagemProva[];
  etapa: PromptProvaPermitido;
  totalTextoEntrada: number;
  totalImagens: number;
}

const MAX_MENSAGENS_PROVAS = 20;
const MAX_TEXTO_PROVAS = 64_000;
const MAX_IMAGENS_PROVAS = 4;
const MAX_IMAGEM_CHARS = 4_000_000;
const DATA_URL_IMAGEM = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=\s]+)$/;
const ASSINATURA_BASE64: Record<string, string> = {
  png: "iVBOR",
  jpeg: "/9j/",
  webp: "UklGR",
};

function ehDataUrlImagemReal(url: string): boolean {
  const m = DATA_URL_IMAGEM.exec(url);
  if (!m) return false;
  const tipo = m[1]!;
  const dados = m[2]!.replace(/\s+/g, "");
  const prefixo = ASSINATURA_BASE64[tipo];
  if (!prefixo || !dados.startsWith(prefixo)) return false;
  try {
    const amostra = dados.slice(0, 16);
    const pad = amostra.length % 4 === 0 ? amostra : amostra + "=".repeat(4 - (amostra.length % 4));
    const bin = atob(pad);
    if (tipo === "webp" && bin.length >= 12 && bin.slice(8, 12) !== "WEBP") return false;
    return bin.length >= 3;
  } catch {
    return false;
  }
}

function objetoPlano(valor: unknown): valor is Record<string, unknown> {
  return Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);
}

function somenteChaves(obj: Record<string, unknown>, permitidas: readonly string[]): boolean {
  for (const chave of Object.keys(obj)) {
    if (!permitidas.includes(chave)) return false;
  }
  return true;
}

async function sha256Hex(texto: string): Promise<string> {
  const digesto = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(digesto), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Validação pura de /v1/provas/modelo:
 * - aceita apenas `{ messages }` (proíbe model, max_tokens, reasoning, tools, provider ou extras);
 * - exige exatamente uma mensagem `system` no início cujo SHA-256 esteja na lista branca do protótipo;
 * - as demais mensagens só podem ser `user`/`assistant`, com blocos `text` ou `image_url` PNG/JPEG;
 * - aplica limites de tamanho total de texto e quantidade/tamanho de imagens.
 */
export async function validarPedidoProva(bruto: unknown): Promise<PedidoProvaValidado | null> {
  if (!objetoPlano(bruto) || !somenteChaves(bruto, ["messages"])) return null;
  if (!Array.isArray(bruto.messages)) return null;
  const lista = bruto.messages;
  if (lista.length < 2 || lista.length > MAX_MENSAGENS_PROVAS) return null;

  const primeira = lista[0];
  if (!objetoPlano(primeira) || !somenteChaves(primeira, ["role", "content"])) return null;
  if (primeira.role !== "system" || typeof primeira.content !== "string") return null;

  const resumo = await sha256Hex(primeira.content);
  const etapa = PROMPTS_PROVAS[resumo];
  if (!etapa) return null;

  const messages: MensagemProva[] = [{ role: "system", content: primeira.content }];
  let totalTexto = 0;
  let totalImagens = 0;

  for (let i = 1; i < lista.length; i++) {
    const m = lista[i];
    if (!objetoPlano(m) || !somenteChaves(m, ["role", "content"])) return null;
    if (m.role !== "user") return null;

    if (typeof m.content === "string") {
      totalTexto += m.content.length;
      if (totalTexto > MAX_TEXTO_PROVAS) return null;
      messages.push({ role: "user", content: m.content });
      continue;
    }

    if (!Array.isArray(m.content) || m.content.length === 0) return null;
    const blocos: BlocoProva[] = [];
    for (const b of m.content) {
      if (!objetoPlano(b)) return null;
      if (b.type === "text") {
        if (!somenteChaves(b, ["type", "text"]) || typeof b.text !== "string") return null;
        totalTexto += b.text.length;
        if (totalTexto > MAX_TEXTO_PROVAS) return null;
        blocos.push({ type: "text", text: b.text });
      } else if (b.type === "image_url") {
        if (!somenteChaves(b, ["type", "image_url"]) || !objetoPlano(b.image_url) || !somenteChaves(b.image_url, ["url"])) {
          return null;
        }
        const url = b.image_url.url;
        if (typeof url !== "string" || url.length > MAX_IMAGEM_CHARS || !ehDataUrlImagemReal(url)) return null;
        totalImagens += 1;
        if (totalImagens > MAX_IMAGENS_PROVAS) return null;
        blocos.push({ type: "image_url", image_url: { url } });
      } else {
        return null;
      }
    }
    messages.push({ role: "user", content: blocos });
  }

  if (totalTexto === 0 && totalImagens === 0) return null;
  return {
    messages,
    etapa,
    totalTextoEntrada: totalTexto + primeira.content.length,
    totalImagens,
  };
}

export async function modeloProvas(request: Request, env: AmbienteProvas): Promise<Response> {
  const erroOrigem = verificarOrigem(request, env);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["professor", "direcao"]);
  if ("resposta" in auth) return auth.resposta;
  if (!(env.OPENROUTER_KEY || env.ANTHROPIC_API_KEY) || env.IA_IMAGENS !== "ligado") return problema(503, "A correção de provas ainda não foi ligada neste site.");
  if (env.SENHA_PROVAS && !iguais(request.headers.get("x-senha") ?? "", env.SENHA_PROVAS)) return problema(401, "Senha errada.");
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "provas");
  if (bloqueio) return bloqueio;
  const lido = await lerJsonLimitado(request, MAX_CORPO_BYTES);
  if (!lido.ok) return problema(lido.status, lido.status === 413 ? "Pedido grande demais." : "Pedido inválido.");
  const validado = await validarPedidoProva(lido.dados);
  if (!validado) return problema(400, "Pedido inválido.");
  const corpo = {
    messages: validado.messages,
    max_tokens: validado.etapa.maxTokens,
    reasoning: { enabled: validado.etapa.pensar },
  };

  const estimativaEntrada = validado.totalImagens * TOKENS_IMAGEM_ESTIMADOS + Math.ceil(validado.totalTextoEntrada / 3);

  if (env.ANTHROPIC_API_KEY?.trim()) {
    const doClaude = await chamarClaude(corpo, env, estimativaEntrada);
    if (doClaude) return doClaude;
    if (!env.OPENROUTER_KEY?.trim()) return problema(502, "O modelo não respondeu. Tente de novo em instantes.");
  }

  const modeloBruto = env.PROVAS_MODELO?.trim();
  const modeloOR = modeloBruto && !MODELO_PROIBIDO.test(modeloBruto) ? modeloBruto : "qwen/qwen3.6-35b-a3b";
  const inicioOR = performance.now();
  const resposta = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.OPENROUTER_KEY!.trim()}` },
    body: JSON.stringify(pedidoProvas(corpo, modeloOR)),
  }).catch(() => null);
  if (!resposta) {
    registrarChamadaIA({ rota: "provas", motor: modeloOR, ms: performance.now() - inicioOR, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 502 });
    return problema(502, "O modelo não respondeu. Tente de novo em instantes.");
  }
  if (!resposta.ok || !resposta.body) {
    await resposta.body?.cancel().catch(() => {});
    registrarChamadaIA({ rota: "provas", motor: modeloOR, ms: performance.now() - inicioOR, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: resposta.status });
    if (resposta.status === 402) return problema(402, "A correção de provas está indisponível agora.");
    return problema(502, "O modelo não respondeu. Tente de novo em instantes.");
  }
  return new Response(
    acompanharStreamingOpenRouter(resposta.body, estimativaEntrada, async ({ entrada, saida, estimado }) => {
      const custo = await somarGastoDiario(env, modeloOR, entrada, saida);
      registrarChamadaIA({
        rota: "provas",
        motor: modeloOR,
        ms: performance.now() - inicioOR,
        tokensEntrada: entrada,
        tokensSaida: saida,
        custoUsd: custo,
        status: 200,
        ...(estimado ? { estimado: true } : {}),
      });
    }),
    {
      status: 200,
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    },
  );
}
