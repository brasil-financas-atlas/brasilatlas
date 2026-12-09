/**
 * Repasse da Cloudflare Pages para o servidor do produto.
 *
 * Este arquivo não roda no servidor: roda na Cloudflare, importado pelas funções em
 * sistema/functions. Fica aqui para ser testado junto com o servidor. Sem dependências.
 *
 * O aplicativo web e o servidor precisam estar no mesmo endereço para o cookie de
 * login valer. Na publicação de testes o servidor roda no Google Cloud Run; estas
 * funções da Cloudflare Pages (pasta sistema/functions) repassam /api e /v1 para ele.
 *
 * Variáveis no painel da Cloudflare Pages (nunca no código):
 * - API_ORIGEM: endereço do servidor, por exemplo https://atlas-api-xxxx.southamerica-east1.run.app
 * - SEGREDO_REPASSE: o mesmo valor configurado no servidor; sem ele, o servidor recusa o pedido.
 *
 * Sem as duas variáveis (a vitrine de hoje), responde que o acesso ainda não existe.
 */

export interface AmbienteRepasse {
  API_ORIGEM?: string;
  SEGREDO_REPASSE?: string;
}

/** Cabeçalhos que só o repasse pode gravar; os que vierem do navegador são apagados. */
const CABECALHOS_DO_REPASSE = ["x-atlas-repasse", "x-atlas-ip"];

const CABECALHOS_SEGURANCA = {
  "content-type": "application/problem+json",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

function indisponivel() {
  return new Response(
    JSON.stringify({
      type: "about:blank",
      title: "O acesso das escolas ainda não está disponível neste endereço.",
      status: 503,
    }),
    { status: 503, headers: CABECALHOS_SEGURANCA },
  );
}

function caminhoInvalido() {
  return new Response(
    JSON.stringify({
      type: "about:blank",
      title: "Pedido inválido.",
      status: 400,
    }),
    { status: 400, headers: CABECALHOS_SEGURANCA },
  );
}

export const MAX_CORPO_REPASSE_BYTES = 12_000_000;

function grandeDemais() {
  return new Response(
    JSON.stringify({
      type: "about:blank",
      title: "Pedido grande demais.",
      status: 413,
    }),
    { status: 413, headers: CABECALHOS_SEGURANCA },
  );
}

async function lerCorpoLimitado(pedido: Request, limiteBytes: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const tamanhoDeclarado = Number(pedido.headers.get("content-length"));
  if (Number.isFinite(tamanhoDeclarado) && tamanhoDeclarado > limiteBytes) return null;
  if (!pedido.body) return new Uint8Array(new ArrayBuffer(0));
  const leitor = pedido.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > limiteBytes) {
      await leitor.cancel().catch(() => {});
      return null;
    }
    partes.push(value);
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

export async function repassar(
  pedido: Request,
  ambiente: AmbienteRepasse,
  buscar: typeof fetch = fetch,
  limiteCorpoBytes = MAX_CORPO_REPASSE_BYTES,
): Promise<Response> {
  if (!ambiente.API_ORIGEM || !ambiente.SEGREDO_REPASSE) return indisponivel();

  let origem: URL;
  let destino: URL;
  try {
    const entrada = new URL(pedido.url);
    const caminhoBruto = pedido.url.slice(pedido.url.indexOf("/", pedido.url.indexOf("://") + 3)).split(/[?#]/)[0] ?? "";
    if (
      entrada.pathname.includes("//") ||
      entrada.pathname.includes("\\") ||
      /%5c/i.test(entrada.pathname) ||
      caminhoBruto.includes("//") ||
      caminhoBruto.includes("\\")
    ) {
      return caminhoInvalido();
    }
    origem = new URL(ambiente.API_ORIGEM);
    if (origem.protocol !== "https:" && origem.hostname !== "localhost" && origem.hostname !== "127.0.0.1") {
      return indisponivel(); // nunca repassar cookies por conexão sem cadeado
    }
    destino = new URL(entrada.pathname + entrada.search, origem);
    if (destino.origin !== origem.origin) {
      return caminhoInvalido();
    }
  } catch {
    return indisponivel();
  }

  const cabecalhos = new Headers(pedido.headers);
  for (const nome of CABECALHOS_DO_REPASSE) cabecalhos.delete(nome);
  cabecalhos.delete("host");
  cabecalhos.set("x-atlas-repasse", ambiente.SEGREDO_REPASSE);
  // Endereço real de quem pediu, informado pela própria Cloudflare.
  const ip = pedido.headers.get("cf-connecting-ip");
  if (ip) cabecalhos.set("x-atlas-ip", ip);

  const temCorpo = pedido.method !== "GET" && pedido.method !== "HEAD";
  let corpo: Uint8Array<ArrayBuffer> | null = null;
  if (temCorpo) {
    corpo = await lerCorpoLimitado(pedido, limiteCorpoBytes);
    if (corpo === null) return grandeDemais();
  }
  let resposta: Response;
  try {
    resposta = await buscar(destino, {
      method: pedido.method,
      headers: cabecalhos,
      body: corpo,
      // O link de entrada responde com um redirecionamento: ele vai para o navegador como está.
      redirect: "manual",
    });
  } catch {
    return indisponivel();
  }
  const saida = new Response(resposta.body, resposta);
  saida.headers.set("cache-control", "no-store");
  saida.headers.set("x-content-type-options", "nosniff");
  return saida;
}
