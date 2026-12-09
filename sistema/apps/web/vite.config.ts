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
          .replaceAll("__BUILD_ID__", buildId);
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
  plugins: [react(), empacotarPyodide(PYODIDE_VERSAO), empacotarPdfJs(PDFJS_VERSAO), moverSourcemaps()],
  worker: { format: "es" },
  build: { outDir: "dist", sourcemap: "hidden" },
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
