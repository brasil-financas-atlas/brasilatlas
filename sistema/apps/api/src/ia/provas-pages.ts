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

import {
  exigirSessao,
  lerJsonLimitado,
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
}

const MODELO_CLAUDE = "claude-haiku-5-5";
const FOLGA_PENSAMENTO = 16_000; // o pensamento conta em max_tokens: espaço para ele e para a resposta
const MAX_TOKENS_CLAUDE = 32_000;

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
  aoUsar?: (uso: { entrada: number; saida: number }) => void,
): ReadableStream<Uint8Array> {
  const de = new TextDecoder();
  const para = new TextEncoder();
  let resto = "";
  let entrou = 0;
  const linha = (obj: unknown) => para.encode(`data: ${JSON.stringify(obj)}\n\n`);
  const delta = (d: Record<string, unknown>, fim: string | null = null) => ({ choices: [{ index: 0, delta: d, finish_reason: fim }] });
  return entrada.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(pedaco, saida) {
        resto += de.decode(pedaco, { stream: true });
        const linhas = resto.split("\n");
        resto = linhas.pop() ?? "";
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
            if (ev.delta?.type === "text_delta") saida.enqueue(linha(delta({ content: ev.delta.text })));
            else if (ev.delta?.type === "thinking_delta") saida.enqueue(linha(delta({ reasoning: ev.delta.thinking })));
          } else if (ev.type === "message_delta") {
            const saiu = ev.usage?.output_tokens ?? 0;
            aoUsar?.({ entrada: entrou, saida: saiu });
            const fim = FIM[ev.delta?.stop_reason] ?? ev.delta?.stop_reason ?? null;
            saida.enqueue(linha({ ...delta({}, fim), usage: { prompt_tokens: entrou, completion_tokens: saiu, total_tokens: entrou + saiu } }));
          } else if (ev.type === "error") {
            saida.enqueue(linha({ error: { message: String(ev.error?.message ?? "erro do Claude") } }));
          }
        }
      },
      flush(saida) {
        saida.enqueue(para.encode("data: [DONE]\n\n"));
      },
    }),
  );
}

async function chamarClaude(corpo: Record<string, unknown>, env: AmbienteProvas): Promise<Response | null> {
  const modelo = env.PROVAS_CLAUDE_MODELO || MODELO_CLAUDE;
  const inicio = performance.now();
  const resposta = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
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
    traduzirStreamingClaude(resposta.body, ({ entrada, saida }) => {
      void somarGastoDiario(env, modelo, entrada, saida).then((custo) => {
        registrarChamadaIA({ rota: "provas", motor: modelo, ms: performance.now() - inicio, tokensEntrada: entrada, tokensSaida: saida, custoUsd: custo, status: 200 });
      });
    }),
    {
      status: 200,
      headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" },
    },
  );
}

const MAX_CORPO_BYTES = 12_000_000;
const MAX_TOKENS = 16_000;

const problema = (status: number, title: string) =>
  new Response(JSON.stringify({ title, status }), {
    status,
    headers: { "content-type": "application/problem+json; charset=utf-8", "cache-control": "no-store" },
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
  return { ...resto, model: modelo, max_tokens: max, stream: true, provider: { data_collection: "deny" } };
}

export type EtapaProva = "transcrever" | "gabarito" | "revisar";

export interface DadosProva {
  etapa: EtapaProva;
  questao?: string;
  enunciado?: string;
  gabarito?: string;
  resolucao?: string;
  imagens?: string[];
}

const CAMPOS_PROVA = new Set(["etapa", "questao", "enunciado", "gabarito", "resolucao", "imagens"]);
const ETAPAS_PROVA = new Set<EtapaProva>(["transcrever", "gabarito", "revisar"]);
const DATA_URL_IMAGEM = /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=\s]+$/;

/** Lista branca estrita para /v1/provas/modelo: recusa messages, system, model, max_tokens ou campos fora da lista. */
export function validarPedidoProva(bruto: unknown): DadosProva | null {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const obj = bruto as Record<string, unknown>;
  for (const chave of Object.keys(obj)) {
    if (!CAMPOS_PROVA.has(chave)) return null;
  }
  if (typeof obj.etapa !== "string" || !ETAPAS_PROVA.has(obj.etapa as EtapaProva)) return null;
  const dados: DadosProva = { etapa: obj.etapa as EtapaProva };

  if (obj.questao !== undefined) {
    if (typeof obj.questao !== "string" || obj.questao.length > 200) return null;
    dados.questao = obj.questao;
  }
  if (obj.enunciado !== undefined) {
    if (typeof obj.enunciado !== "string" || obj.enunciado.length > 4_000) return null;
    dados.enunciado = obj.enunciado;
  }
  if (obj.gabarito !== undefined) {
    if (typeof obj.gabarito !== "string" || obj.gabarito.length > 8_000) return null;
    dados.gabarito = obj.gabarito;
  }
  if (obj.resolucao !== undefined) {
    if (typeof obj.resolucao !== "string" || obj.resolucao.length > 12_000) return null;
    dados.resolucao = obj.resolucao;
  }
  if (obj.imagens !== undefined) {
    if (!Array.isArray(obj.imagens) || obj.imagens.length === 0 || obj.imagens.length > 4) return null;
    for (const img of obj.imagens) {
      if (typeof img !== "string" || img.length > 4_000_000 || !DATA_URL_IMAGEM.test(img)) return null;
    }
    dados.imagens = obj.imagens;
  }

  if (!dados.imagens && !dados.resolucao && !dados.gabarito && !dados.enunciado) return null;
  return dados;
}

const SISTEMA_PROVA: Record<EtapaProva, string> = {
  transcrever: "Transcreva com precisão o enunciado e as linhas manuscritas da prova enviada. Não invente passos nem dê nota.",
  gabarito: "Extraia as questões e os gabaritos oficiais da folha enviada em JSON estruturado.",
  revisar:
    "Você auxilia o professor na pré-correção de provas (Resolução CNE/CP 1/2026: apenas sugestões para o professor revisar, nunca atribua nota automática). Aponte erros passo a passo em JSON.",
};

/** O servidor monta o pedido ao modelo a partir dos dados validados da prova. */
export function montarCorpoProva(dados: DadosProva): Record<string, unknown> {
  const partesTexto: string[] = [];
  if (dados.questao) partesTexto.push(`Questão: ${dados.questao}`);
  if (dados.enunciado) partesTexto.push(`Enunciado:\n${dados.enunciado}`);
  if (dados.gabarito) partesTexto.push(`Gabarito:\n${dados.gabarito}`);
  if (dados.resolucao) partesTexto.push(`Resolução do aluno:\n${dados.resolucao}`);

  const blocos: Bloco[] = [];
  for (const url of dados.imagens ?? []) blocos.push({ type: "image_url", image_url: { url } });
  if (partesTexto.length > 0) blocos.push({ type: "text", text: partesTexto.join("\n\n") });

  const pensar = dados.etapa === "revisar";
  return {
    messages: [
      { role: "system", content: SISTEMA_PROVA[dados.etapa] },
      { role: "user", content: blocos },
    ],
    max_tokens: pensar ? 8_000 : 4_000,
    reasoning: { enabled: pensar },
  };
}

export async function modeloProvas(request: Request, env: AmbienteProvas): Promise<Response> {
  const erroOrigem = verificarOrigem(request, env);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["professor", "direcao"]);
  if ("resposta" in auth) return auth.resposta;
  if (!(env.OPENROUTER_KEY || env.ANTHROPIC_API_KEY)) return problema(503, "A correção de provas ainda não foi ligada neste site.");
  if (env.SENHA_PROVAS && !iguais(request.headers.get("x-senha") ?? "", env.SENHA_PROVAS)) return problema(401, "Senha errada.");
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "provas");
  if (bloqueio) return bloqueio;
  const lido = await lerJsonLimitado(request, MAX_CORPO_BYTES);
  if (!lido.ok) return problema(lido.status, lido.status === 413 ? "Pedido grande demais." : "Pedido inválido.");
  const dados = validarPedidoProva(lido.dados);
  if (!dados) return problema(400, "Pedido inválido.");
  const corpo = montarCorpoProva(dados);

  if (env.ANTHROPIC_API_KEY) {
    const doClaude = await chamarClaude(corpo, env);
    if (doClaude) return doClaude;
    if (!env.OPENROUTER_KEY) return problema(502, "O modelo não respondeu. Tente de novo em instantes.");
  }

  const modeloOR = env.PROVAS_MODELO || "qwen/qwen3.6-35b-a3b";
  const inicioOR = performance.now();
  const resposta = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.OPENROUTER_KEY}` },
    body: JSON.stringify(pedidoProvas(corpo, modeloOR)),
  });
  if (!resposta.ok || !resposta.body) {
    await resposta.body?.cancel().catch(() => {});
    registrarChamadaIA({ rota: "provas", motor: modeloOR, ms: performance.now() - inicioOR, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: resposta.status });
    if (resposta.status === 402) return problema(402, "A conta do modelo está sem crédito. Avise quem cuida do site.");
    return problema(502, "O modelo não respondeu. Tente de novo em instantes.");
  }
  registrarChamadaIA({ rota: "provas", motor: modeloOR, ms: performance.now() - inicioOR, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 200 });
  return new Response(resposta.body, {
    status: 200,
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" },
  });
}
