import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const raizWeb = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Testes de ponta a ponta contra o build de produção servido por `vite preview`.
 * Os tempos limites são folgados porque o Pyodide (SymPy no caderno e micropip/antlr4
 * em #/provas) é baixado da CDN na primeira execução.
 */
export default defineConfig({
  testDir: ".",
  outputDir: "../test-results",
  timeout: 180_000,
  expect: {
    timeout: 30_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "vite preview --host 127.0.0.1 --port 4173 --strictPort",
    cwd: raizWeb,
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
