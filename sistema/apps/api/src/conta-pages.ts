/*
 * Login pelo próprio endereço do site (plano B), para navegadores que bloqueiam o cookie da Neon.
 *
 * O login mora em outro domínio (neonauth...neon.tech). Safari anterior ao 26.2 recusa esse cookie: a pessoa
 * acerta a senha e continua "sem entrar". Nesse caso o site refaz a entrada por aqui (/v1/conta/auth/...), e o
 * cookie passa a ser do brasilatlas.org.
 *
 * Por que não é o caminho de todos: a Neon limita tentativas de entrar por IP e ignora cabeçalhos de IP
 * (medido em 11/12/2026: 9 tentativas em sequência e depois 429). Por aqui, todos chegam com o IP da Cloudflare e dividem
 * esse limite. Por isso só vem quem precisa, e cada IP tem um limite próprio menor.
 *
 * Só passam as operações da lista; criar conta e trocar senha não dependem de cookie e vão direto à Neon.
 * Roda na Cloudflare (sistema/functions/v1/conta/auth). Sem dependências.
 */
import { NEON_AUTH_BASE_URL_PADRAO } from "./conta-neon.js";
import { armazenamentoEmMemoria, lerCorpoLimitado, type ArmazenamentoKV } from "./ia/seguranca-pages.js";

export interface AmbienteConta {
  NEON_AUTH_BASE_URL?: string;
  IA_COTAS?: ArmazenamentoKV;
  SAL_COTA?: string;
}

export const CAMINHO_CONTA = "/v1/conta/auth";
const OPERACOES: Record<string, "GET" | "POST"> = {
  "/get-session": "GET",
  "/token": "GET",
  "/sign-in/email": "POST",
  "/sign-out": "POST",
};
const PREFIXO_COOKIE = "__Secure-neon-auth.";
const MAX_CORPO_BYTES = 4_096;
const JANELA_S = 600;
/** Por IP a cada 10 minutos. Folgado porque uma escola inteira pode sair pelo mesmo IP. */
export const MAX_ENTRADAS_POR_IP = 30;
const TEMPO_LIMITE_MS = 10_000;

const memoria = armazenamentoEmMemoria();

const responder = (status: number, code: string, message: string) =>
  new Response(JSON.stringify({ code, message }), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });

/** Conta uma tentativa de entrar. Devolve false quando o IP passou do limite. O IP nunca é gravado em claro. */
async function contarEntrada(pedido: Request, env: AmbienteConta): Promise<boolean> {
  const ip = pedido.headers.get("cf-connecting-ip") ?? "sem-ip";
  const sal = env.SAL_COTA?.trim();
  // Sem sal, o resumo de um IP seria fácil de desfazer: conta só na memória.
  const kv = sal && env.IA_COTAS ? env.IA_COTAS : memoria;
  const resumo = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${sal ?? ""}:entrar:${ip}`));
  const id = [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const chave = `entrar:${Math.floor(Date.now() / 1000 / JANELA_S)}:${id}`;
  const usados = Number((await kv.get(chave)) ?? "0") || 0;
  if (usados >= MAX_ENTRADAS_POR_IP) return false;
  await kv.put(chave, String(usados + 1), { expirationTtl: JANELA_S * 2 });
  return true;
}

/** Cookie da Neon vira cookie deste site: só para este caminho, só em pedidos feitos pelo próprio site. */
export function cookieDoSite(setCookie: string): string | null {
  const [par, ...atributos] = setCookie.split(";").map((p) => p.trim());
  if (!par?.startsWith(PREFIXO_COOKIE)) return null;
  const validade = atributos.filter((a) => /^(?:max-age|expires)=/i.test(a));
  return [par, ...validade, `Path=${CAMINHO_CONTA}`, "HttpOnly", "Secure", "SameSite=Strict"].join("; ");
}

export async function contaPages(pedido: Request, env: AmbienteConta, buscar: typeof fetch = fetch): Promise<Response> {
  const url = new URL(pedido.url);
  const operacao = url.pathname.startsWith(`${CAMINHO_CONTA}/`) ? url.pathname.slice(CAMINHO_CONTA.length) : "";
  const metodo = Object.hasOwn(OPERACOES, operacao) ? OPERACOES[operacao] : undefined;
  if (!metodo) return responder(404, "NOT_FOUND", "Operação não disponível.");
  if (pedido.method !== metodo) return responder(405, "METHOD_NOT_ALLOWED", "Método não aceito.");

  // Só o próprio site: outro endereço não entra, não sai nem lê a conta de ninguém.
  const origem = pedido.headers.get("origin");
  const vindoDe = pedido.headers.get("sec-fetch-site");
  if ((origem && origem !== url.origin) || (metodo === "POST" && !origem) || (vindoDe && vindoDe !== "same-origin"))
    return responder(403, "INVALID_ORIGIN", "Pedido de outro endereço.");

  let corpo: string | undefined;
  if (metodo === "POST") {
    const bytes = await lerCorpoLimitado(pedido, MAX_CORPO_BYTES);
    if (bytes === null) return responder(413, "TOO_LARGE", "Pedido grande demais.");
    corpo = new TextDecoder().decode(bytes) || "{}";
  }
  if (operacao === "/sign-in/email" && !(await contarEntrada(pedido, env)))
    return responder(429, "TOO_MANY_REQUESTS", "Muitas tentativas. Espere um pouco.");

  const cabecalhos = new Headers({ origin: url.origin });
  if (corpo !== undefined) cabecalhos.set("content-type", "application/json");
  const agente = pedido.headers.get("user-agent");
  if (agente) cabecalhos.set("user-agent", agente);
  // Só os cookies do login seguem para a Neon.
  const cookies = (pedido.headers.get("cookie") ?? "")
    .split(";")
    .map((c) => c.trim())
    .filter((c) => c.startsWith(PREFIXO_COOKIE));
  if (cookies.length) cabecalhos.set("cookie", cookies.join("; "));

  const alvo = `${(env.NEON_AUTH_BASE_URL?.trim() || NEON_AUTH_BASE_URL_PADRAO).replace(/\/+$/, "")}${operacao}`;
  let resposta: Response | null = null;
  // O banco da Neon dorme sem uso e o primeiro pedido pode falhar enquanto ele acorda: leituras tentam de novo.
  // Entrar e sair não repetem, para não contar duas vezes.
  for (let restam = metodo === "GET" ? 2 : 1; restam > 0 && !resposta; restam--) {
    try {
      resposta = await buscar(alvo, {
        method: metodo,
        headers: cabecalhos,
        ...(corpo !== undefined ? { body: corpo } : {}),
        redirect: "manual",
        signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      });
    } catch (erro) {
      console.error(JSON.stringify({ erro: "login_neon_falhou", operacao, tipo: erro instanceof Error ? erro.name : "?" }));
    }
  }
  if (!resposta) return responder(502, "LOGIN_UNAVAILABLE", "O login não respondeu agora.");

  const saida = new Headers({
    "content-type": resposta.headers.get("content-type") ?? "application/json",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  for (const c of resposta.headers.getSetCookie()) {
    const doSite = cookieDoSite(c);
    if (doSite) saida.append("set-cookie", doSite);
  }
  return new Response(resposta.body, { status: resposta.status, headers: saida });
}
