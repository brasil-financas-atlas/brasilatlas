// Recebe o formulário "Leve o Brasil Atlas para a sua escola" (Cloudflare Pages Functions).
// Grava o pedido na tabela contatos_escolas do Supabase e leva a pessoa para /obrigado.
// Variáveis a configurar no painel da Cloudflare (Settings > Variables and Secrets):
//   SUPABASE_URL          endereço do projeto, como https://xxxx.supabase.co
//   SUPABASE_SERVICE_KEY  chave de serviço (marque como secreta; nunca vai para o navegador)

const CAMPOS = ["nome", "escola", "cargo", "cidade", "email", "telefone", "mensagem"];
const LIMITE = 2000;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @param {{ request: Request; env: { SUPABASE_URL?: string; SUPABASE_SERVICE_KEY?: string } }} contexto
 * @returns {Promise<Response>}
 */
export async function onRequestPost({ request, env }) {
  const obrigado = Response.redirect(new URL("/obrigado", request.url), 303);
  let dados;
  try {
    dados = await request.formData();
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
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
