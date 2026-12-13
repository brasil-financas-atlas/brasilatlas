/*
 * Respostas do IAguará guardadas no cache da Cloudflare (por data center, 7 dias).
 * Só para as perguntas prontas de sugestoes-tutor.ts, sem conversa e sem o resumo do aluno:
 * a chave é o hash da tela (aula com o texto dela, ou caderno), da pergunta, do modelo e das instruções,
 * então mudar o prompt ou o texto da aula invalida tudo sozinho. Fora da Cloudflare (testes, Node) não guarda nada.
 */
const SETE_DIAS = 7 * 24 * 3600;

function cacheDaBorda(): Cache | null {
  const c = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  return c ?? null;
}

async function sha256(texto: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A chave é um GET sintético na mesma origem (o Cache API só aceita GET). */
export async function chaveResposta(url: string, partes: Record<string, unknown>): Promise<Request> {
  const u = new URL(url);
  return new Request(`${u.origin}/__respostas/tutor/${await sha256(JSON.stringify(partes))}`, { method: "GET" });
}

export async function lerResposta(chave: Request): Promise<string | null> {
  const cache = cacheDaBorda();
  if (!cache) return null;
  try {
    const r = await cache.match(chave);
    if (!r) return null;
    const d = (await r.json()) as { resposta?: unknown };
    return typeof d.resposta === "string" && d.resposta ? d.resposta : null;
  } catch {
    return null;
  }
}

export async function guardarResposta(chave: Request, resposta: string): Promise<void> {
  const cache = cacheDaBorda();
  if (!cache) return;
  try {
    await cache.put(
      chave,
      new Response(JSON.stringify({ resposta }), {
        headers: { "content-type": "application/json", "cache-control": `public, max-age=${SETE_DIAS}` },
      }),
    );
  } catch {
    // Cache é economia, não requisito: se falhar, a próxima pergunta chama o modelo.
  }
}
