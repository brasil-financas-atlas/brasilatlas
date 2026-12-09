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
 */

export interface AmbienteProvas {
  OPENROUTER_KEY?: string;
  SENHA_PROVAS?: string;
  PROVAS_MODELO?: string;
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

export async function modeloProvas(request: Request, env: AmbienteProvas): Promise<Response> {
  if (!env.OPENROUTER_KEY || !env.SENHA_PROVAS) return problema(503, "A correção de provas ainda não foi ligada neste site.");
  if (!iguais(request.headers.get("x-senha") ?? "", env.SENHA_PROVAS)) return problema(401, "Senha errada.");
  const tamanho = Number(request.headers.get("content-length") ?? "0");
  if (tamanho > MAX_CORPO_BYTES) return problema(413, "Pedido grande demais.");
  const corpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!corpo || !Array.isArray(corpo.messages)) return problema(400, "Pedido inválido.");

  const resposta = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.OPENROUTER_KEY}` },
    body: JSON.stringify(pedidoProvas(corpo, env.PROVAS_MODELO || "qwen/qwen3.6-35b-a3b")),
  });
  if (!resposta.ok || !resposta.body) {
    const detalhe = await resposta.text().catch(() => "");
    console.log("provas: modelo respondeu", resposta.status, detalhe.slice(0, 200));
    if (resposta.status === 402) return problema(402, "A conta do modelo está sem crédito. Avise quem cuida do site.");
    return problema(502, "O modelo não respondeu. Tente de novo em instantes.");
  }
  return new Response(resposta.body, {
    status: 200,
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" },
  });
}
