/* Senha antes de tudo: sem ela, nem o site nem as rotas da IA respondem (a chave da OpenRouter tem limite). */
import type { Contexto } from "../lib/comum";

const COOKIE = "atlas_teste_ia";
const codificar = new TextEncoder();

async function ficha(senha: string): Promise<string> {
  const chave = await crypto.subtle.importKey("raw", codificar.encode(`atlas-teste-ia:${senha}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const assinatura = await crypto.subtle.sign("HMAC", chave, codificar.encode(senha));
  return [...new Uint8Array(assinatura)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Comparação sem atalho (o tempo não revela quantos caracteres batem). */
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}

const pagina = (erro: string, status: number) =>
  new Response(
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Brasil Atlas: teste</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f6f5f1;color:#1d2433}
form{background:#fff;padding:2rem;border-radius:12px;box-shadow:0 2px 12px #0001;max-width:22rem;width:90%}
input,button{font:inherit;width:100%;padding:.7rem;margin-top:.8rem;box-sizing:border-box;border-radius:8px;border:1px solid #c9ccd3}
button{background:#13306b;color:#fff;border:0;font-weight:600}.erro{color:#a3271f;margin-top:.8rem}</style></head>
<body><form method="post" action="/entrar"><h1>Caderno do Brasil Atlas</h1><p>Versão de teste da inteligência artificial. Digite a senha que você recebeu.</p>
<input type="password" name="senha" autocomplete="current-password" autofocus required><button>Entrar</button>${erro}</form></body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } },
  );

export async function onRequest({ request, env, next }: Contexto): Promise<Response> {
  if (!env.SENHA) return new Response("Teste sem senha configurada.", { status: 503 });
  const certa = await ficha(env.SENHA);
  const url = new URL(request.url);

  if (url.pathname === "/entrar" && request.method === "POST") {
    const dados = await request.formData();
    const dada = String(dados.get("senha") ?? "").trim();
    if (!iguais(dada, env.SENHA)) return pagina('<p class="erro">Senha errada.</p>', 401);
    return new Response(null, {
      status: 302,
      headers: {
        location: "/#/caderno",
        "set-cookie": `${COOKIE}=${certa}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`,
      },
    });
  }

  const cookie = (request.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";
  if (iguais(cookie, certa)) return next();
  if (url.pathname.startsWith("/v1/")) {
    return new Response(JSON.stringify({ title: "Entre com a senha de novo (recarregue a página)." }), {
      status: 401,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }
  return pagina("", 401);
}
