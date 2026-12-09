/* Senha antes de tudo: sem ela, nem o site nem as rotas da IA respondem (a chave da OpenRouter tem limite). */
import type { Contexto } from "../lib/comum";

const COOKIE = "atlas_teste_ia";
const MAX_AGE_S = 7 * 24 * 3600;
const MAX_TENTATIVAS = 5;
const JANELA_BLOQUEIO_MS = 15 * 60_000;
const codificar = new TextEncoder();

const CABECALHOS_SEGURANCA = {
  "cache-control": "no-store",
  "x-robots-tag": "noindex",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
};

const tentativasMemoria = new Map<string, { contagem: number; ate: number }>();

/** Limpa o estado em memória entre testes. */
export function limparTentativasEntrar(): void {
  tentativasMemoria.clear();
}

async function assinarHmac(senha: string, mensagem: string): Promise<string> {
  const chave = await crypto.subtle.importKey(
    "raw",
    codificar.encode(`atlas-teste-ia:${senha}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const assinatura = await crypto.subtle.sign("HMAC", chave, codificar.encode(mensagem));
  return [...new Uint8Array(assinatura)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Gera token assinado com expiração e nonce aleatório: `<expMs>.<nonceHex>.<hmac>`. */
async function gerarToken(senha: string, agoraMs = Date.now()): Promise<string> {
  const exp = agoraMs + MAX_AGE_S * 1000;
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const nonce = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const payload = `${exp}.${nonce}`;
  const sig = await assinarHmac(senha, payload);
  return `${payload}.${sig}`;
}

async function tokenValido(senha: string, token: string, agoraMs = Date.now()): Promise<boolean> {
  const partes = token.split(".");
  if (partes.length !== 3) return false;
  const [expStr, nonce, sig] = partes as [string, string, string];
  if (!/^\d+$/.test(expStr) || !/^[0-9a-f]{32}$/.test(nonce) || !/^[0-9a-f]{64}$/.test(sig)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= agoraMs) return false;
  const esperada = await assinarHmac(senha, `${expStr}.${nonce}`);
  return iguais(sig, esperada);
}

/** Comparação sem atalho (o tempo não revela quantos caracteres batem). */
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}

async function chaveIp(request: Request, senha: string): Promise<string> {
  const ip = request.headers.get("cf-connecting-ip")?.trim() || "sem-ip";
  return assinarHmac(senha, `entrar:${ip}`);
}

async function estaBloqueado(chave: string, env: Contexto["env"], agoraMs: number): Promise<boolean> {
  if (env.IA_COTAS) {
    const bruto = await env.IA_COTAS.get(`entrar:${chave}`);
    return Number(bruto ?? "0") >= MAX_TENTATIVAS;
  }
  const atual = tentativasMemoria.get(chave);
  if (!atual) return false;
  if (atual.ate <= agoraMs) {
    tentativasMemoria.delete(chave);
    return false;
  }
  return atual.contagem >= MAX_TENTATIVAS;
}

async function registrarFalha(chave: string, env: Contexto["env"], agoraMs: number): Promise<number> {
  if (env.IA_COTAS) {
    const chaveKv = `entrar:${chave}`;
    const contagem = (Number((await env.IA_COTAS.get(chaveKv)) ?? "0") || 0) + 1;
    await env.IA_COTAS.put(chaveKv, String(contagem), { expirationTtl: Math.ceil(JANELA_BLOQUEIO_MS / 1000) });
    return contagem;
  }
  if (tentativasMemoria.size > 1000) {
    for (const [k, v] of tentativasMemoria) {
      if (v.ate <= agoraMs) tentativasMemoria.delete(k);
    }
  }
  const atual = tentativasMemoria.get(chave);
  const contagem = atual && atual.ate > agoraMs ? atual.contagem + 1 : 1;
  tentativasMemoria.set(chave, { contagem, ate: agoraMs + JANELA_BLOQUEIO_MS });
  return contagem;
}

async function limparFalhas(chave: string, env: Contexto["env"]): Promise<void> {
  tentativasMemoria.delete(chave);
  if (env.IA_COTAS) {
    await env.IA_COTAS.put(`entrar:${chave}`, "0", { expirationTtl: 60 }).catch(() => {});
  }
}

const pagina = (erro: string, status: number, extras: Record<string, string> = {}) =>
  new Response(
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Brasil Atlas: teste</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f6f5f1;color:#1d2433}
form{background:#fff;padding:2rem;border-radius:12px;box-shadow:0 2px 12px #0001;max-width:22rem;width:90%}
input,button{font:inherit;width:100%;padding:.7rem;margin-top:.8rem;box-sizing:border-box;border-radius:8px;border:1px solid #c9ccd3}
button{background:#13306b;color:#fff;border:0;font-weight:600}.erro{color:#a3271f;margin-top:.8rem}</style></head>
<body><form method="post" action="/entrar"><h1>Caderno do Brasil Atlas</h1><p>Versão de teste da inteligência artificial. Digite a senha que você recebeu.</p>
<input type="password" name="senha" autocomplete="current-password" autofocus required><button>Entrar</button>${erro}</form></body></html>`,
    {
      status,
      headers: {
        "content-type": "text/html; charset=utf-8",
        ...CABECALHOS_SEGURANCA,
        ...extras,
      },
    },
  );

export async function onRequest({ request, env, next }: Contexto): Promise<Response> {
  if (!env.SENHA) {
    return new Response("Teste sem senha configurada.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", ...CABECALHOS_SEGURANCA },
    });
  }
  const url = new URL(request.url);
  const agoraMs = Date.now();

  if (url.pathname === "/entrar" && request.method === "POST") {
    const chave = await chaveIp(request, env.SENHA);
    if (await estaBloqueado(chave, env, agoraMs)) {
      return pagina('<p class="erro">Muitas tentativas. Aguarde alguns minutos e tente de novo.</p>', 429, {
        "retry-after": String(Math.ceil(JANELA_BLOQUEIO_MS / 1000)),
      });
    }
    let dados: FormData;
    try {
      dados = await request.formData();
    } catch {
      return pagina('<p class="erro">Pedido inválido.</p>', 400);
    }
    const dada = String(dados.get("senha") ?? "").trim();
    if (!iguais(dada, env.SENHA)) {
      await registrarFalha(chave, env, agoraMs);
      return pagina('<p class="erro">Senha errada.</p>', 401);
    }
    await limparFalhas(chave, env);
    const token = await gerarToken(env.SENHA, agoraMs);
    return new Response(null, {
      status: 302,
      headers: {
        location: "/#/caderno",
        "set-cookie": `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE_S}`,
        ...CABECALHOS_SEGURANCA,
      },
    });
  }

  const cookie = (request.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";
  if (await tokenValido(env.SENHA, cookie, agoraMs)) {
    const resposta = await next();
    if (resposta.headers.has("x-content-type-options")) return resposta;
    const comCabecalho = new Response(resposta.body, resposta);
    comCabecalho.headers.set("x-content-type-options", "nosniff");
    return comCabecalho;
  }
  if (url.pathname.startsWith("/v1/")) {
    return new Response(JSON.stringify({ title: "Entre com a senha de novo (recarregue a página)." }), {
      status: 401,
      headers: { "content-type": "application/json; charset=utf-8", ...CABECALHOS_SEGURANCA },
    });
  }
  return pagina("", 401);
}
