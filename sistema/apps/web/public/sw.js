/* Service Worker do Brasil Atlas (sem bibliotecas).
 * Guarda em cache o Pyodide (/pyodide/<versao>/*), arquivos .py e os assets do aplicativo
 * com "cache primeiro, rede se faltar". O HTML continua vindo da rede (com fallback offline).
 * Nunca guarda /v1/, /api/ nem respostas de IA.
 */
const PYODIDE_VERSAO = "__PYODIDE_VERSAO__";
const PDFJS_VERSAO = "__PDFJS_VERSAO__";
const BUILD_ID = "__BUILD_ID__";
const PRECACHE_SECUNDARIAS = /*__PRECACHE_SECUNDARIAS__*/ [];
const PREFIXO_PYODIDE = `/pyodide/${PYODIDE_VERSAO}/`;
const PREFIXO_PDFJS = `/pdfjs/${PDFJS_VERSAO}/`;
const CACHE_PYODIDE = `atlas-pyodide-${PYODIDE_VERSAO}`;
const CACHE_PDFJS = `atlas-pdfjs-${PDFJS_VERSAO}`;
const CACHE_VERIFICADOR = `atlas-verificador-${BUILD_ID}`;
const CACHES_ATUAIS = new Set([CACHE_PYODIDE, CACHE_PDFJS, CACHE_VERIFICADOR]);

function ehRotaProibida(pathname) {
  return (
    pathname === "/v1" ||
    pathname.startsWith("/v1/") ||
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/sw.js"
  );
}

function ehRecursoApp(pathname) {
  return (
    pathname.endsWith(".py") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/fontes/") ||
    pathname === "/simbolo.svg"
  );
}

async function cachePrimeiro(req, nomeCache) {
  const cache = await caches.open(nomeCache);
  const salvo = await cache.match(req, { ignoreVary: true });
  if (salvo) return salvo;
  const resposta = await fetch(req);
  if (resposta.ok && resposta.type === "basic") {
    await cache.put(req, resposta.clone());
  }
  return resposta;
}

async function redePrimeiroHtml(req) {
  const cache = await caches.open(CACHE_VERIFICADOR);
  try {
    const resposta = await fetch(req);
    if (resposta.ok && resposta.type === "basic") {
      await cache.put("/", resposta.clone());
    }
    return resposta;
  } catch (erro) {
    const salvo = await cache.match("/", { ignoreVary: true });
    if (salvo) return salvo;
    throw erro;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERIFICADOR)
      .then((cache) => cache.add("/"))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((chaves) =>
        Promise.all(chaves.filter((k) => !CACHES_ATUAIS.has(k)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

async function cachearUrls(urls, modoCache) {
  const cache = await caches.open(CACHE_VERIFICADOR);
  for (const bruto of urls) {
    if (typeof bruto !== "string") continue;
    let url;
    try {
      url = new URL(bruto, self.location.origin);
    } catch {
      continue;
    }
    if (url.origin !== self.location.origin) continue;
    if (ehRotaProibida(url.pathname) || !ehRecursoApp(url.pathname)) continue;
    const jaTem = await cache.match(url.href, { ignoreVary: true });
    if (jaTem) continue;
    try {
      const resp = await fetch(url.href, { cache: modoCache });
      if (resp.ok && resp.type === "basic") {
        await cache.put(url.href, resp);
      }
    } catch {
      /* ignora se ficar sem rede durante o aviso */
    }
  }
}

self.addEventListener("message", (event) => {
  const dados = event.data;
  if (!dados) return;
  if (dados.tipo === "cachear-pagina" && Array.isArray(dados.urls)) {
    event.waitUntil(cachearUrls(dados.urls, "force-cache"));
    return;
  }
  if (dados.tipo === "precachear-rotas" && PRECACHE_SECUNDARIAS.length > 0) {
    event.waitUntil(cachearUrls(PRECACHE_SECUNDARIAS, "default"));
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (ehRotaProibida(url.pathname)) return;

  if (req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html")) {
    event.respondWith(redePrimeiroHtml(req));
    return;
  }

  if (url.pathname.startsWith(PREFIXO_PYODIDE)) {
    event.respondWith(cachePrimeiro(req, CACHE_PYODIDE));
    return;
  }

  if (url.pathname.startsWith(PREFIXO_PDFJS)) {
    event.respondWith(cachePrimeiro(req, CACHE_PDFJS));
    return;
  }

  if (ehRecursoApp(url.pathname)) {
    event.respondWith(cachePrimeiro(req, CACHE_VERIFICADOR));
  }
});
