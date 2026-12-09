import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const raizWeb = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const porta = Number(process.env.PLAYWRIGHT_PORT || 4173);
const urlBase = `http://127.0.0.1:${porta}`;

/**
 * Testes de ponta a ponta contra o build de produção servido por `vite preview`.
 * O Pyodide e os pacotes Python (SymPy, mpmath e ANTLR 4.11.1) são servidos do próprio
 * build em `/pyodide/<versao>/`, sem depender de CDN ou PyPI.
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
    baseURL: urlBase,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `vite preview --host 127.0.0.1 --port ${porta} --strictPort`,
    cwd: raizWeb,
    url: urlBase,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
