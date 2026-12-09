import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** Mantém os sourcemaps ocultos fora de dist/, para não publicá-los em produção. */
function moverSourcemaps(): Plugin {
  let outDir = "dist";
  return {
    name: "mover-sourcemaps",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const raizDist = path.resolve(outDir);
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

export default defineConfig({
  plugins: [react(), moverSourcemaps()],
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
