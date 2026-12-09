/**
 * Falha se existir qualquer arquivo .map dentro do diretório de build (padrão: apps/web/dist).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ_SISTEMA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function lerDirAlvo(argv) {
  const idx = argv.indexOf("--dir");
  if (idx !== -1 && argv[idx + 1]) {
    return path.resolve(argv[idx + 1]);
  }
  return path.join(RAIZ_SISTEMA, "apps", "web", "dist");
}

function coletarMaps(dir, base, encontrados) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const caminho = path.join(dir, item.name);
    if (item.isDirectory()) {
      coletarMaps(caminho, base, encontrados);
    } else if (item.name.endsWith(".map")) {
      encontrados.push(path.relative(base, caminho).replace(/\\/g, "/"));
    }
  }
}

const dirDist = lerDirAlvo(process.argv.slice(2));
if (!fs.existsSync(dirDist)) {
  console.error(`Erro: diretório de build não encontrado: ${dirDist}`);
  process.exit(1);
}

const maps = [];
coletarMaps(dirDist, dirDist, maps);

if (maps.length > 0) {
  console.error(`Erro: ${maps.length} arquivo(s) .map encontrado(s) em ${dirDist}:`);
  for (const arq of maps) {
    console.error(`  - ${arq}`);
  }
  process.exit(1);
}

console.log(`OK: nenhum arquivo .map encontrado em ${path.relative(RAIZ_SISTEMA, dirDist) || dirDist}.`);
