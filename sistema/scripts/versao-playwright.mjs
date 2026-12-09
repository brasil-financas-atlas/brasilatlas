/**
 * Imprime a versão instalada de @playwright/test (usada como chave de cache do navegador no CI).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ_SISTEMA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkgPath = path.join(RAIZ_SISTEMA, "apps", "web", "node_modules", "@playwright", "test", "package.json");

if (!fs.existsSync(pkgPath)) {
  console.error(`Erro: pacote @playwright/test não encontrado em ${pkgPath}`);
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
if (!pkg.version || typeof pkg.version !== "string") {
  console.error(`Erro: versão ausente em ${pkgPath}`);
  process.exit(1);
}

process.stdout.write(`${pkg.version}\n`);
