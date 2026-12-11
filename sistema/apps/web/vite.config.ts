import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const RAIZ_WEB = path.dirname(fileURLToPath(import.meta.url));
const PASTA_PYODIDE_NPM = path.join(RAIZ_WEB, "node_modules", "pyodide");
const PASTA_PDFJS_NPM = path.join(RAIZ_WEB, "node_modules", "pdfjs-dist");
const LIMITE_ARQUIVO_CLOUDFLARE = 25 * 1024 * 1024; // 25 MiB

/** Arquivos do pdf.js realmente necessários em #/provas (sem .map, sem sandbox). */
const ARQUIVOS_PDFJS = ["pdf.min.mjs", "pdf.worker.min.mjs"] as const;

/** Arquivos do núcleo do Pyodide realmente necessários no navegador (sem .map, sem console.html, sem .d.ts). */
const ARQUIVOS_NUCLEO_PYODIDE = [
  "pyodide.mjs",
  "pyodide.asm.mjs",
  "pyodide.asm.wasm",
  "python_stdlib.zip",
] as const;

/** Pacotes do lockfile do Pyodide usados pelo caderno e pelas provas. */
const PACOTES_LOCK_NECESSARIOS = ["sympy", "mpmath"] as const;

/** Pacote puro-Python usado em #/provas (parse_latex do SymPy), incluído no lockfile local para dispensar micropip/PyPI. */
const ANTLR4_PACOTE = {
  depends: [] as string[],
  file_name: "antlr4_python3_runtime-4.11.1-py3-none-any.whl",
  imports: ["antlr4"],
  install_dir: "site",
  name: "antlr4-python3-runtime",
  package_type: "package",
  sha256: "ff1954eda1ca9072c02bf500387d0c86cb549bef4dbb3b64f39468b547ec5f6b",
  tool: {},
  unvendored_tests: false,
  version: "4.11.1",
} as const;

interface EntradaPacoteLock {
  file_name: string;
  sha256: string;
  [chave: string]: unknown;
}

interface LockPyodide {
  info: Record<string, unknown>;
  packages: Record<string, EntradaPacoteLock>;
  tool?: Record<string, unknown>;
}

function lerVersaoPacote(pasta: string): string {
  const pkgPath = path.join(pasta, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as { version: string };
  return pkg.version;
}

function sha256Arquivo(caminho: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(caminho)).digest("hex");
}

function sha256Base64(conteudo: string): string {
  return crypto.createHash("sha256").update(conteudo, "utf8").digest("base64");
}

function montarLockEnxuto(): { lock: LockPyodide; wheels: { nome: string; sha256: string }[] } {
  const lockOriginal = JSON.parse(
    fs.readFileSync(path.join(PASTA_PYODIDE_NPM, "pyodide-lock.json"), "utf8"),
  ) as LockPyodide;
  const packages: Record<string, EntradaPacoteLock> = {};
  const wheels: { nome: string; sha256: string }[] = [];

  for (const nome of PACOTES_LOCK_NECESSARIOS) {
    const entrada = lockOriginal.packages[nome];
    if (!entrada) throw new Error(`Pacote ${nome} não encontrado em pyodide-lock.json`);
    packages[nome] = entrada;
    wheels.push({ nome: entrada.file_name, sha256: entrada.sha256 });
  }

  packages["antlr4-python3-runtime"] = { ...ANTLR4_PACOTE };
  wheels.push({ nome: ANTLR4_PACOTE.file_name, sha256: ANTLR4_PACOTE.sha256 });

  const lock: LockPyodide = {
    info: lockOriginal.info,
    packages,
    ...(lockOriginal.tool ? { tool: lockOriginal.tool } : {}),
  };
  return { lock, wheels };
}

const MIME_POR_EXT: Record<string, string> = {
  ".mjs": "application/javascript; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".whl": "application/octet-stream",
  ".json": "application/json; charset=utf-8",
};

/**
 * Empacota o Pyodide (do pacote npm `pyodide`) e os wheels Python locais em `/pyodide/<versao>/`
 * sem baixar nada da rede durante o build, e serve a mesma pasta no `vite dev`.
 */
function empacotarPyodide(versao: string): Plugin {
  let outDir = "dist";
  const prefixoUrl = `/pyodide/${versao}/`;
  const pastaWheels = path.join(RAIZ_WEB, "vendor", "pyodide", versao);

  return {
    name: "empacotar-pyodide",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlSemQuery = (req.url ?? "").split("?")[0] ?? "";
        if (req.method === "GET" && urlSemQuery === "/v1/caderno/ia") {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(JSON.stringify({ leitura: false, dicaGerada: false, teste: false, foto: false }));
          return;
        }
        next();
      });
    },
    configureServer(server) {
      const { lock, wheels } = montarLockEnxuto();
      const lockJson = JSON.stringify(lock);
      const nomesNucleo = new Set<string>(ARQUIVOS_NUCLEO_PYODIDE);
      const nomesWheels = new Set(wheels.map((w) => w.nome));

      server.middlewares.use((req, res, next) => {
        const urlSemQuery = (req.url ?? "").split("?")[0] ?? "";
        if (!urlSemQuery.startsWith(prefixoUrl)) return next();
        const arquivo = urlSemQuery.slice(prefixoUrl.length);
        if (!arquivo || arquivo.includes("/") || arquivo.includes("..")) return next();

        if (arquivo === "pyodide-lock.json") {
          res.setHeader("Content-Type", MIME_POR_EXT[".json"]!);
          res.end(lockJson);
          return;
        }
        let origem: string | null = null;
        if (nomesNucleo.has(arquivo)) origem = path.join(PASTA_PYODIDE_NPM, arquivo);
        else if (nomesWheels.has(arquivo)) origem = path.join(pastaWheels, arquivo);
        if (!origem || !fs.existsSync(origem)) return next();

        const ext = path.extname(arquivo);
        if (MIME_POR_EXT[ext]) res.setHeader("Content-Type", MIME_POR_EXT[ext]!);
        res.setHeader("Content-Length", String(fs.statSync(origem).size));
        fs.createReadStream(origem).pipe(res);
      });
    },
    closeBundle() {
      const raizDist = path.resolve(RAIZ_WEB, outDir);
      if (!fs.existsSync(raizDist)) return;

      // Confere se _headers tem a regra de cache imutável para esta versão.
      const headersPath = path.join(RAIZ_WEB, "public", "_headers");
      if (fs.existsSync(headersPath)) {
        const headers = fs.readFileSync(headersPath, "utf8");
        if (!headers.includes(`/pyodide/${versao}/*`)) {
          throw new Error(`public/_headers precisa declarar Cache-Control para /pyodide/${versao}/*`);
        }
      }

      const destino = path.join(raizDist, "pyodide", versao);
      fs.rmSync(destino, { recursive: true, force: true });
      fs.mkdirSync(destino, { recursive: true });

      const { lock, wheels } = montarLockEnxuto();
      for (const arquivo of ARQUIVOS_NUCLEO_PYODIDE) {
        const origem = path.join(PASTA_PYODIDE_NPM, arquivo);
        if (!fs.existsSync(origem)) throw new Error(`Arquivo ausente em node_modules/pyodide: ${arquivo}`);
        fs.copyFileSync(origem, path.join(destino, arquivo));
      }

      for (const wheel of wheels) {
        const origem = path.join(pastaWheels, wheel.nome);
        if (!fs.existsSync(origem)) {
          throw new Error(`Wheel ausente em vendor/pyodide/${versao}: ${wheel.nome}`);
        }
        const hash = sha256Arquivo(origem);
        if (hash !== wheel.sha256) {
          throw new Error(`SHA-256 divergente em ${wheel.nome}: esperado ${wheel.sha256}, obtido ${hash}`);
        }
        fs.copyFileSync(origem, path.join(destino, wheel.nome));
      }

      fs.writeFileSync(path.join(destino, "pyodide-lock.json"), JSON.stringify(lock));

      // Garante que nenhum arquivo ultrapassa 25 MiB (limite da Cloudflare Pages).
      for (const item of fs.readdirSync(destino)) {
        const caminho = path.join(destino, item);
        const tamanho = fs.statSync(caminho).size;
        if (tamanho > LIMITE_ARQUIVO_CLOUDFLARE) {
          throw new Error(`Arquivo acima de 25 MiB (limite da Cloudflare Pages): ${item} (${tamanho} bytes)`);
        }
      }

      // Se existir dist/sw.js, injeta a versão do Pyodide e a impressão digital do build.
      const swPath = path.join(raizDist, "sw.js");
      if (fs.existsSync(swPath)) {
        const indexHtml = fs.existsSync(path.join(raizDist, "index.html"))
          ? fs.readFileSync(path.join(raizDist, "index.html"), "utf8")
          : "";
        const assetsDir = path.join(raizDist, "assets");
        const listaAssets = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir).sort().join("\n") : "";
        const buildId = crypto
          .createHash("sha256")
          .update(indexHtml)
          .update("\n")
          .update(listaAssets)
          .digest("hex")
          .slice(0, 12);
        const swConteudo = fs
          .readFileSync(swPath, "utf8")
          .replaceAll("__PYODIDE_VERSAO__", versao)
          .replaceAll("__BUILD_ID__", buildId)
          .replace("/*__PRECACHE_SECUNDARIAS__*/ []", JSON.stringify(recursosPrecacheSw));
        fs.writeFileSync(swPath, swConteudo, "utf8");
      }
    },
  };
}

/**
 * Empacota o pdf.js (do pacote npm `pdfjs-dist`) em `/pdfjs/<versao>/` para carregamento
 * sob demanda em `#/provas`, sem CDN externa, e serve a mesma pasta no `vite dev`.
 */
function empacotarPdfJs(versao: string): Plugin {
  let outDir = "dist";
  const prefixoUrl = `/pdfjs/${versao}/`;
  const pastaBuild = path.join(PASTA_PDFJS_NPM, "build");
  const permitidos = new Set<string>(ARQUIVOS_PDFJS);

  return {
    name: "empacotar-pdfjs",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlSemQuery = (req.url ?? "").split("?")[0] ?? "";
        if (!urlSemQuery.startsWith(prefixoUrl)) return next();
        const arquivo = urlSemQuery.slice(prefixoUrl.length);
        if (!permitidos.has(arquivo)) return next();
        const origem = path.join(pastaBuild, arquivo);
        if (!fs.existsSync(origem)) return next();

        res.setHeader("Content-Type", MIME_POR_EXT[".mjs"]!);
        res.setHeader("Content-Length", String(fs.statSync(origem).size));
        fs.createReadStream(origem).pipe(res);
      });
    },
    closeBundle() {
      const raizDist = path.resolve(RAIZ_WEB, outDir);
      if (!fs.existsSync(raizDist)) return;

      // Confere se _headers tem a regra de cache imutável para esta versão.
      const headersPath = path.join(RAIZ_WEB, "public", "_headers");
      if (fs.existsSync(headersPath)) {
        const headers = fs.readFileSync(headersPath, "utf8");
        if (!headers.includes(`/pdfjs/${versao}/*`)) {
          throw new Error(`public/_headers precisa declarar Cache-Control para /pdfjs/${versao}/*`);
        }
      }

      const destino = path.join(raizDist, "pdfjs", versao);
      fs.rmSync(destino, { recursive: true, force: true });
      fs.mkdirSync(destino, { recursive: true });

      for (const arquivo of ARQUIVOS_PDFJS) {
        const origem = path.join(pastaBuild, arquivo);
        if (!fs.existsSync(origem)) throw new Error(`Arquivo ausente em node_modules/pdfjs-dist/build: ${arquivo}`);
        const tamanho = fs.statSync(origem).size;
        if (tamanho > LIMITE_ARQUIVO_CLOUDFLARE) {
          throw new Error(`Arquivo acima de 25 MiB (limite da Cloudflare Pages): ${arquivo} (${tamanho} bytes)`);
        }
        fs.copyFileSync(origem, path.join(destino, arquivo));
      }

      const swPath = path.join(raizDist, "sw.js");
      if (fs.existsSync(swPath)) {
        const swConteudo = fs.readFileSync(swPath, "utf8").replaceAll("__PDFJS_VERSAO__", versao);
        fs.writeFileSync(swPath, swConteudo, "utf8");
      }
    },
  };
}

/** Rotas de entrada cujos chunks são pré-carregados conforme o hash antes do React montar. */
const ROTAS_PRECARGA: ReadonlyArray<readonly [rota: string, sufixoArquivo: string]> = [
  ["/", "/src/inicio/InicioPage.tsx"],
  ["/comecar", "/src/aluno/PerguntasPage.tsx"],
  ["/caderno", "/src/caderno/CadernoPage.tsx"],
  ["/provas", "/src/provas/ProvasPage.tsx"],
];

/** Rotas secundárias cujos pedaços (JS/CSS) o Service Worker pré-cacheia depois da 1ª visita. */
const ROTAS_PRECACHE_SW = ["/src/banco/BancoPage.tsx", "/src/banco/ConceitosPage.tsx"] as const;

let recursosPrecacheSw: string[] = [];

/** Remove formatos legados (.ttf e .woff redundante quando há .woff2) do CSS do KaTeX. */
function otimizarCssKatex(): Plugin {
  return {
    name: "otimizar-css-katex",
    enforce: "pre",
    transform(code, id) {
      const normalizado = id.replace(/\\/g, "/");
      if (!normalizado.endsWith("/katex/dist/katex.min.css")) return null;
      const enxuto = code.replace(/@font-face\{[^}]+\}/g, (bloco) => {
        if (bloco.includes(".woff2")) {
          return bloco
            .replace(/,url\([^)]+\.woff\) format\("woff"\)/g, "")
            .replace(/,url\([^)]+\.ttf\) format\("truetype"\)/g, "");
        }
        return bloco.replace(/,url\([^)]+\.ttf\) format\("truetype"\)/g, "");
      });
      return { code: enxuto, map: null };
    },
  };
}

/**
 * Embute o CSS base pequeno em index.html (evita ida extra bloqueante na 1ª visita) e injeta
 * pré-carga direcionada dos chunks JS/CSS da rota atual pelo hash antes do React montar.
 */
function otimizarHtmlInicial(): Plugin {
  return {
    name: "otimizar-html-inicial",
    enforce: "post",
    generateBundle(_options, bundle) {
      const htmlAsset = bundle["index.html"];
      if (!htmlAsset || htmlAsset.type !== "asset" || typeof htmlAsset.source !== "string") return;

      let html = htmlAsset.source;

      // 0. Prioriza o script principal de entrada acima das fontes pré-carregadas.
      html = html.replace(
        /<script type="module" crossorigin src="(\/assets\/index-[^"]+\.js)"><\/script>/,
        '<script type="module" crossorigin fetchpriority="high" src="$1"></script>',
      );

      // 1. Embute o CSS base de entrada (< 5 kB) para evitar bloqueio de renderização em rede lenta.
      const matchCss = html.match(/<link rel="stylesheet"[^>]*href="\/(assets\/index-[^"]+\.css)"[^>]*>/);
      if (matchCss) {
        const cssFile = matchCss[1]!;
        const cssAsset = bundle[cssFile];
        if (cssAsset && cssAsset.type === "asset" && typeof cssAsset.source === "string") {
          html = html.replace(matchCss[0], `<style>${cssAsset.source}</style>`);
          // O arquivo fica no build: chunks que importam componentes da entrada (o IAguará, por exemplo)
          // listam este CSS no pré-carregamento. Apagado, a Cloudflare devolve HTML no lugar e a tela quebra.
        }
      }

      // 2. Coleta chunks já referenciados no HTML inicial para não duplicar preloads.
      const jaNoHtml = new Set<string>();
      for (const m of html.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)) {
        jaNoHtml.add(m[1]!);
      }

      const chunksPorArquivo = new Map<
        string,
        { fileName: string; facadeModuleId: string | null; imports: string[]; importedCss: string[] }
      >();
      for (const item of Object.values(bundle)) {
        if (item.type !== "chunk") continue;
        const meta = (item as { viteMetadata?: { importedCss?: Set<string> } }).viteMetadata;
        chunksPorArquivo.set(item.fileName, {
          fileName: item.fileName,
          facadeModuleId: item.facadeModuleId ? item.facadeModuleId.replace(/\\/g, "/") : null,
          imports: item.imports,
          importedCss: meta?.importedCss ? Array.from(meta.importedCss) : [],
        });
      }

      const mapaRotas: Record<string, [string[], string[], string[]?]> = {};
      for (const [rota, sufixo] of ROTAS_PRECARGA) {
        const raiz = Array.from(chunksPorArquivo.values()).find((c) => c.facadeModuleId?.endsWith(sufixo));
        if (!raiz) continue;
        const js = new Set<string>();
        const css = new Set<string>();
        const visitados = new Set<string>();
        const percorrer = (arquivo: string) => {
          if (visitados.has(arquivo)) return;
          visitados.add(arquivo);
          const c = chunksPorArquivo.get(arquivo);
          if (!c) return;
          if (!jaNoHtml.has(c.fileName)) js.add(c.fileName);
          for (const folha of c.importedCss) {
            if (!jaNoHtml.has(folha) && bundle[folha]) css.add(folha);
          }
          for (const dep of c.imports) percorrer(dep);
        };
        percorrer(raiz.fileName);
        if (js.size || css.size) {
          // A fonte única (Bricolage Grotesque) desenha o <h1> (LCP) da apresentação.
          const fontes = rota === "/" ? ["fontes/bricolage-grotesque.woff2"] : undefined;
          mapaRotas[rota] = fontes ? [Array.from(js), Array.from(css), fontes] : [Array.from(js), Array.from(css)];
        }
      }

      const precacheSw = new Set<string>();
      for (const sufixo of ROTAS_PRECACHE_SW) {
        const raiz = Array.from(chunksPorArquivo.values()).find((c) => c.facadeModuleId?.endsWith(sufixo));
        if (!raiz) continue;
        const visitados = new Set<string>();
        const percorrerSw = (arquivo: string) => {
          if (visitados.has(arquivo)) return;
          visitados.add(arquivo);
          const c = chunksPorArquivo.get(arquivo);
          if (!c) return;
          if (bundle[c.fileName]) precacheSw.add(`/${c.fileName}`);
          for (const folha of c.importedCss) {
            if (bundle[folha]) precacheSw.add(`/${folha}`);
          }
          for (const dep of c.imports) percorrerSw(dep);
        };
        percorrerSw(raiz.fileName);
      }
      recursosPrecacheSw = Array.from(precacheSw).sort();

      if (Object.keys(mapaRotas).length > 0) {
        const script =
          `<script>(function(){var r=${JSON.stringify(mapaRotas)};` +
          `var h=(location.hash||"").replace(/^#/,"").split("?")[0]||"/";` +
          `if(h==="/"){try{if(localStorage.getItem("atlas.boasVindas")!=="1"&&!sessionStorage.getItem("atlas-demonstracao"))h="/comecar"}catch{}}` +
          `var a=r[h];if(!a)return;var d=document,hd=d.head;` +
          `a[0].forEach(function(u){var l=d.createElement("link");l.rel="modulepreload";l.crossOrigin="";l.href="/"+u;hd.appendChild(l)});` +
          `a[1].forEach(function(u){var l=d.createElement("link");l.rel="preload";l.as="style";l.crossOrigin="";l.fetchPriority="low";l.href="/"+u;hd.appendChild(l)});` +
          `(a[2]||[]).forEach(function(u){var l=d.createElement("link");l.rel="preload";l.as="font";l.type="font/woff2";l.crossOrigin="";l.fetchPriority="low";l.href="/"+u;hd.appendChild(l)})` +
          `})();</script>`;
        html = html.replace("</head>", `    ${script}\n  </head>`);
      }

      htmlAsset.source = html;
    },
  };
}

/**
 * Calcula os hashes SHA-256 dos blocos <style> e <script> embutidos em dist/index.html
 * (gerados por otimizarHtmlInicial) e injeta nas diretivas da CSP em dist/_headers.
 */
function injetarHashesCsp(): Plugin {
  let outDir = "dist";
  return {
    name: "injetar-hashes-csp",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const raizDist = path.resolve(RAIZ_WEB, outDir);
      const htmlPath = path.join(raizDist, "index.html");
      const headersPath = path.join(raizDist, "_headers");
      if (!fs.existsSync(htmlPath) || !fs.existsSync(headersPath)) return;

      const html = fs.readFileSync(htmlPath, "utf8");
      const hashesScript: string[] = [];
      for (const m of html.matchAll(/<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)) {
        const corpo = m[1]!.replace(/\r\n?/g, "\n");
        if (corpo.length > 0) hashesScript.push(`'sha256-${sha256Base64(corpo)}'`);
      }

      const hashesEstilo: string[] = [];
      for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
        const corpo = m[1]!.replace(/\r\n?/g, "\n");
        if (corpo.length > 0) hashesEstilo.push(`'sha256-${sha256Base64(corpo)}'`);
      }

      const acrescentar = (valor: string, extras: string[]) => {
        const partes = valor.trim().split(/\s+/).filter(Boolean);
        for (const extra of extras) {
          if (!partes.includes(extra)) partes.push(extra);
        }
        return partes.join(" ");
      };

      const linhas = fs.readFileSync(headersPath, "utf8").split(/\r?\n/);
      let encontrouCsp = false;
      const atualizadas = linhas.map((linha) => {
        const m = linha.match(/^(\s*Content-Security-Policy:\s*)(.+)$/i);
        if (!m) return linha;
        encontrouCsp = true;
        const diretivas = m[2]!
          .split(";")
          .map((d) => d.trim())
          .filter(Boolean)
          .map((d) => {
            const espaco = d.search(/\s/);
            const nome = (espaco === -1 ? d : d.slice(0, espaco)).toLowerCase();
            const valor = espaco === -1 ? "" : d.slice(espaco + 1);
            if (nome === "script-src" && hashesScript.length > 0) {
              return `script-src ${acrescentar(valor, hashesScript)}`;
            }
            if ((nome === "style-src" || nome === "style-src-elem") && hashesEstilo.length > 0) {
              return `${nome} ${acrescentar(valor, hashesEstilo)}`;
            }
            return d;
          });
        return `${m[1]}${diretivas.join("; ")}`;
      });

      if (!encontrouCsp) {
        throw new Error("dist/_headers precisa declarar Content-Security-Policy");
      }
      fs.writeFileSync(headersPath, atualizadas.join("\n"), "utf8");
    },
  };
}

/** Mantém os sourcemaps ocultos fora de dist/, para não publicá-los em produção. */
function moverSourcemaps(): Plugin {
  let outDir = "dist";
  return {
    name: "mover-sourcemaps",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const raizDist = path.resolve(RAIZ_WEB, outDir);
      const destinoBase = path.resolve(path.dirname(raizDist), "sourcemaps");
      if (!fs.existsSync(raizDist)) return;
      fs.rmSync(destinoBase, { recursive: true, force: true });
      const percorrer = (dir: string) => {
        for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
          const origem = path.join(dir, item.name);
          if (item.isDirectory()) {
            percorrer(origem);
          } else if (item.name.endsWith(".map")) {
            const rel = path.relative(raizDist, origem);
            const destino = path.join(destinoBase, rel);
            fs.mkdirSync(path.dirname(destino), { recursive: true });
            fs.renameSync(origem, destino);
          }
        }
      };
      percorrer(raizDist);
    },
  };
}

const PYODIDE_VERSAO = lerVersaoPacote(PASTA_PYODIDE_NPM);
const PDFJS_VERSAO = lerVersaoPacote(PASTA_PDFJS_NPM);

export default defineConfig({
  define: {
    __PYODIDE_VERSAO__: JSON.stringify(PYODIDE_VERSAO),
    __PDFJS_VERSAO__: JSON.stringify(PDFJS_VERSAO),
  },
  plugins: [
    react(),
    otimizarCssKatex(),
    otimizarHtmlInicial(),
    empacotarPyodide(PYODIDE_VERSAO),
    empacotarPdfJs(PDFJS_VERSAO),
    injetarHashesCsp(),
    moverSourcemaps(),
  ],
  worker: { format: "es" },
  build: {
    outDir: "dist",
    sourcemap: "hidden",
    target: "es2022",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "katex",
              test: /[\\/]node_modules[\\/]katex[\\/]/,
              priority: 25,
            },
            {
              name: "conceitos-comum",
              test: /[\\/]src[\\/](?:conceitos[\\/]|katex\.ts|voz\.tsx|assistente[\\/]sala\.css)|[\\/]api[\\/]src[\\/]dicas-prontas\.ts/,
              includeDependenciesRecursively: false,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    // No ambiente local, o servidor (apps/api) responde no mesmo endereço do aplicativo,
    // para o cookie de sessão valer: /api (login) e /v1 (dados).
    proxy: {
      "/api": "http://localhost:3000",
      "/v1": "http://localhost:3000",
    },
  },
});
