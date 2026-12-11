/*
 * Vídeos das aulas (/videos/fin-1-04.mp4), lidos do bucket R2 ligado a este projeto Pages com o nome
 * VIDEOS_AULAS. Ficam na mesma origem do site: a CSP continua 'self' e, mais tarde, o aluno pode recortar
 * um quadro do vídeo para perguntar ao IAguará. Atende Range (o player pede o vídeo em pedaços).
 * Sem o bucket ligado, responde 404 e a página usa o vídeo do YouTube como reserva.
 */

interface IntervaloR2 {
  offset?: number;
  length?: number;
  suffix?: number;
}

interface ObjetoR2 {
  size: number;
  httpEtag: string;
  range?: IntervaloR2;
  body?: ReadableStream;
  writeHttpMetadata(headers: Headers): void;
}

interface BucketR2 {
  head(chave: string): Promise<ObjetoR2 | null>;
  get(chave: string, opcoes?: { range?: Headers; onlyIf?: Headers }): Promise<ObjetoR2 | null>;
}

export interface AmbienteVideos {
  VIDEOS_AULAS?: BucketR2;
}

/** Só nomes do catálogo (mat-1-05.mp4): nada de caminho, ponto-ponto ou outra extensão. */
const NOME_VALIDO = /^(mat|fin)-\d{1,2}-\d{2}\.mp4$/;

function naoEncontrado(): Response {
  return new Response("Vídeo não encontrado.", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" },
  });
}

export async function servirVideo(request: Request, env: AmbienteVideos, arquivo: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
  }
  if (!NOME_VALIDO.test(arquivo) || !env.VIDEOS_AULAS) return naoEncontrado();

  const cabecalhos = new Headers({
    "content-type": "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=86400",
    "x-content-type-options": "nosniff",
  });

  if (request.method === "HEAD") {
    const info = await env.VIDEOS_AULAS.head(arquivo);
    if (!info) return naoEncontrado();
    cabecalhos.set("etag", info.httpEtag);
    cabecalhos.set("content-length", String(info.size));
    return new Response(null, { status: 200, headers: cabecalhos });
  }

  const objeto = await env.VIDEOS_AULAS.get(arquivo, { range: request.headers, onlyIf: request.headers });
  if (!objeto) return naoEncontrado();
  objeto.writeHttpMetadata(cabecalhos);
  cabecalhos.set("content-type", "video/mp4");
  cabecalhos.set("etag", objeto.httpEtag);
  // Sem corpo: a condição (If-None-Match etc.) não passou.
  if (!objeto.body) return new Response(null, { status: 304, headers: cabecalhos });

  const pediuPedaco = request.headers.has("range") && objeto.range !== undefined;
  if (!pediuPedaco) {
    cabecalhos.set("content-length", String(objeto.size));
    return new Response(objeto.body, { status: 200, headers: cabecalhos });
  }

  const r = objeto.range ?? {};
  const inicio = r.suffix !== undefined ? Math.max(0, objeto.size - r.suffix) : (r.offset ?? 0);
  const tamanho = r.suffix !== undefined ? objeto.size - inicio : (r.length ?? objeto.size - inicio);
  cabecalhos.set("content-range", `bytes ${inicio}-${inicio + tamanho - 1}/${objeto.size}`);
  cabecalhos.set("content-length", String(tamanho));
  return new Response(objeto.body, { status: 206, headers: cabecalhos });
}

export const onRequest = (contexto: { request: Request; env: AmbienteVideos; params: { arquivo?: string | string[] } }) => {
  const { arquivo } = contexto.params;
  const nome = Array.isArray(arquivo) ? arquivo.join("/") : (arquivo ?? "");
  return servirVideo(contexto.request, contexto.env, nome);
};
