// Recebe o formulário "Leve o Brasil Atlas para a sua escola" (Cloudflare Pages Functions).
// Grava o pedido na tabela contatos_escolas do Supabase e leva a pessoa para /obrigado.
// Variáveis a configurar no painel da Cloudflare (Settings > Variables and Secrets):
//   SUPABASE_URL          endereço do projeto, como https://xxxx.supabase.co
//   SUPABASE_SERVICE_KEY  chave de serviço (marque como secreta; nunca vai para o navegador)

const CAMPOS = ["nome", "escola", "cargo", "cidade", "email", "telefone", "mensagem"];
const LIMITE = 2000;
const MAX_CORPO_BYTES = 32_000;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CABECALHOS_SEGURANCA = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Cache-Control": "no-store",
};

/**
 * @param {Request} request
 * @param {number} limiteBytes
 * @returns {Promise<Uint8Array<ArrayBuffer> | null>}
 */
async function lerCorpoLimitado(request, limiteBytes) {
  const declarado = Number(request.headers.get("content-length"));
  if (Number.isFinite(declarado) && declarado > limiteBytes) return null;
  if (!request.body) return new Uint8Array(new ArrayBuffer(0));
  const leitor = request.body.getReader();
  const partes = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await leitor.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > limiteBytes) {
        await leitor.cancel().catch(() => {});
        return null;
      }
      partes.push(value);
    }
  } finally {
    leitor.releaseLock();
  }
  const buffer = new ArrayBuffer(total);
  const saida = new Uint8Array(buffer);
  let pos = 0;
  for (const p of partes) {
    saida.set(p, pos);
    pos += p.byteLength;
  }
  return saida;
}

/**
 * @param {Request} request
 * @returns {boolean}
 */
function origemPermitida(request) {
  const propria = new URL(request.url).origin;
  const origin = request.headers.get("origin");
  if (origin) return origin === propria;
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin === propria;
    } catch {
      return false;
    }
  }
  return true;
}

/**
 * @param {{ request: Request; env: { SUPABASE_URL?: string; SUPABASE_SERVICE_KEY?: string } }} contexto
 * @returns {Promise<Response>}
 */
export async function onRequestPost({ request, env }) {
  if (!origemPermitida(request)) {
    return pagina(403, "Origem não permitida.");
  }

  const obrigado = new Response(null, {
    status: 303,
    headers: {
      Location: new URL("/obrigado", request.url).toString(),
      ...CABECALHOS_SEGURANCA,
    },
  });

  const corpo = await lerCorpoLimitado(request, MAX_CORPO_BYTES);
  if (corpo === null) {
    return pagina(413, "O envio ficou grande demais. Encurte a mensagem e tente de novo.");
  }

  let dados;
  try {
    const copia = new Request(request.url, {
      method: "POST",
      headers: { "content-type": request.headers.get("content-type") || "" },
      body: corpo,
    });
    dados = await copia.formData();
  } catch {
    return pagina(400, "Não conseguimos ler o formulário. Volte e tente de novo.");
  }

  // Armadilha para robôs: o campo fica fora da tela, fora do Tab e sem preenchimento automático.
  if (dados.get("campo-robo")) return obrigado;

  /** @type {Record<string, string>} */
  const registro = {};
  for (const campo of CAMPOS) {
    registro[campo] = String(dados.get(campo) || "").trim().slice(0, LIMITE);
  }
  if (!registro.nome || !registro.escola || !registro.email || !EMAIL.test(registro.email)) {
    return pagina(400, "Faltou preencher nome, escola ou um e-mail válido. Volte e tente de novo.");
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) {
    return pagina(503, "O formulário ainda está sendo configurado. Tente de novo em breve.");
  }

  let resposta;
  try {
    resposta = await fetch(env.SUPABASE_URL + "/rest/v1/contatos_escolas", {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_KEY,
        Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(registro),
    });
  } catch {
    resposta = null;
  }
  if (!resposta || !resposta.ok) return pagina(502, "Não conseguimos registrar o pedido agora. Tente de novo em alguns minutos.");

  return obrigado;
}

/**
 * @param {number} status
 * @param {string} texto
 * @returns {Response}
 */
function pagina(status, texto) {
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Brasil Atlas</title><link rel="stylesheet" href="/estilo.css"></head><body><main class="obrigado"><div><h1>Quase lá</h1><p>${texto}</p><a class="botao" href="/#contato">Voltar ao formulário</a></div></main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...CABECALHOS_SEGURANCA,
    },
  });
}
