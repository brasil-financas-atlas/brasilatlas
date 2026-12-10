/**
 * Falha se aparecer URL de CDN (jsdelivr, unpkg, cdnjs) em qualquer arquivo de dist/
 * fora de dist/pyodide/.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ_SISTEMA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const PADRAO_CDN =
  /(?:https?:\/\/|\/\/)[^\s"'`<>()\\]*(?:jsdelivr|unpkg|cdnjs)[^\s"'`<>()\\]*|\b(?:cdn\.)?(?:jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)\b/gi;

function lerDirAlvo(argv) {
  const idx = argv.indexOf("--dir");
  if (idx !== -1 && argv[idx + 1]) {
    return path.resolve(argv[idx + 1]);
  }
  return path.join(RAIZ_SISTEMA, "apps", "web", "dist");
}

function percorrerForaDePyodide(dir, base, arquivos) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const caminho = path.join(dir, item.name);
    const rel = path.relative(base, caminho).replace(/\\/g, "/");
    if (item.isDirectory()) {
      if (rel === "pyodide") continue;
      percorrerForaDePyodide(caminho, base, arquivos);
    } else {
      arquivos.push({ caminho, rel });
    }
  }
}

const dirDist = lerDirAlvo(process.argv.slice(2));
if (!fs.existsSync(dirDist)) {
  console.error(`Erro: diretório de build não encontrado: ${dirDist}`);
  process.exit(1);
}

const arquivos = [];
percorrerForaDePyodide(dirDist, dirDist, arquivos);

const ocorrencias = [];
for (const { caminho, rel } of arquivos) {
  const texto = fs.readFileSync(caminho, "latin1");
  const matches = texto.match(PADRAO_CDN);
  if (matches && matches.length > 0) {
    const unicos = Array.from(new Set(matches));
    ocorrencias.push({ rel, unicos });
  }
}

if (ocorrencias.length > 0) {
  console.error(`Erro: referência(s) a CDN (jsdelivr/unpkg/cdnjs) encontrada(s) fora de dist/pyodide/:`);
  for (const { rel, unicos } of ocorrencias) {
    console.error(`  - ${rel}: ${unicos.join(", ")}`);
  }
  process.exit(1);
}

console.log(`OK: nenhuma URL de CDN (jsdelivr/unpkg/cdnjs) em ${arquivos.length} arquivo(s) fora de dist/pyodide/.`);
