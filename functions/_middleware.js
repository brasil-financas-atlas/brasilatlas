// A Cloudflare Pages publica a pasta inteira do repositório. Este filtro garante que só o site
// seja servido: código do sistema, documentos internos e configurações devolvem 404.
// Os arquivos públicos (página, estilos, fotos, fontes) nem passam por aqui: ver _routes.json.

const PUBLICOS = new Set(["/", "/index.html", "/obrigado", "/obrigado.html", "/estilo.css", "/script.js"]);
const PREFIXOS_PUBLICOS = ["/img/", "/fontes/", "/api/"];

/**
 * @param {string} url
 * @returns {string | null}
 */
function caminhoNormalizado(url) {
  let caminho = new URL(url).pathname;
  for (let i = 0; i < 3; i++) {
    let decodificado;
    try {
      decodificado = decodeURIComponent(caminho);
    } catch {
      return null;
    }
    if (decodificado === caminho) break;
    caminho = decodificado;
  }
  if (caminho.includes("%")) return null;
  return caminho.replace(/\\/g, "/").replace(/\/{2,}/g, "/");
}

/**
 * @param {{ request: Request; next: () => Promise<Response> }} contexto
 * @returns {Promise<Response>}
 */
export async function onRequest({ request, next }) {
  const caminho = caminhoNormalizado(request.url);
  const publico =
    caminho !== null &&
    !caminho.includes("..") &&
    (PUBLICOS.has(caminho) || PREFIXOS_PUBLICOS.some((p) => caminho.startsWith(p)));
  if (!publico) {
    return new Response("Não encontrado", {
      status: 404,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        "x-robots-tag": "noindex",
        "x-content-type-options": "nosniff",
      },
    });
  }
  return next();
}
