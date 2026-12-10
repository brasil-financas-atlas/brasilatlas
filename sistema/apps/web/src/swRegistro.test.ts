import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ehErroConexao } from "./ErroRota";
import { deveRegistrarServiceWorker, filtrarRecursosParaCache } from "./swRegistro";

const pastaWeb = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("swRegistro", () => {
  it("só registra o Service Worker em produção quando o navegador suporta", () => {
    expect(deveRegistrarServiceWorker(true, true)).toBe(true);
    expect(deveRegistrarServiceWorker(false, true)).toBe(false);
    expect(deveRegistrarServiceWorker(true, false)).toBe(false);
  });

  it("filtra apenas recursos estáticos da mesma origem e exclui /v1/, /api/ e externos", () => {
    const origem = "https://brasilatlas.com.br";
    const urls = [
      "https://brasilatlas.com.br/assets/index-abc.js",
      "https://brasilatlas.com.br/assets/casWorker-xyz.js",
      "https://brasilatlas.com.br/fontes/atkinson.woff2",
      "https://brasilatlas.com.br/simbolo.svg",
      "https://brasilatlas.com.br/verificador/cas.py",
      "https://brasilatlas.com.br/v1/caderno/ia",
      "https://brasilatlas.com.br/v1/provas/modelo",
      "https://brasilatlas.com.br/api/entrar",
      "https://brasilatlas.com.br/sw.js",
      "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs",
    ];
    expect(filtrarRecursosParaCache(urls, origem)).toEqual([
      "https://brasilatlas.com.br/assets/index-abc.js",
      "https://brasilatlas.com.br/assets/casWorker-xyz.js",
      "https://brasilatlas.com.br/fontes/atkinson.woff2",
      "https://brasilatlas.com.br/simbolo.svg",
      "https://brasilatlas.com.br/verificador/cas.py",
    ]);
  });

  it("public/sw.js mantém exclusão de /v1/, limpeza de caches antigos e HTML da rede", () => {
    const codigo = fs.readFileSync(path.join(pastaWeb, "public", "sw.js"), "utf8");
    expect(codigo).toContain('pathname.startsWith("/v1/")');
    expect(codigo).toContain('pathname.startsWith("/api/")');
    expect(codigo).toContain("caches.delete");
    expect(codigo).toContain("redePrimeiroHtml");
    expect(codigo).toContain("cachePrimeiro");
    expect(codigo).toContain("__PYODIDE_VERSAO__");
    expect(codigo).toContain("PRECACHE_SECUNDARIAS");
    expect(codigo).toContain("precachear-rotas");
  });

  it("public/_headers define cache imutável para /pyodide/<versao>/* e /pdfjs/<versao>/*", () => {
    const pkgPyo = JSON.parse(
      fs.readFileSync(path.join(pastaWeb, "node_modules", "pyodide", "package.json"), "utf8"),
    ) as { version: string };
    const pkgPdf = JSON.parse(
      fs.readFileSync(path.join(pastaWeb, "node_modules", "pdfjs-dist", "package.json"), "utf8"),
    ) as { version: string };
    const headers = fs.readFileSync(path.join(pastaWeb, "public", "_headers"), "utf8");
    expect(headers).toContain(`/pyodide/${pkgPyo.version}/*`);
    expect(headers).toContain(`/pdfjs/${pkgPdf.version}/*`);
    expect(headers).toContain("Cache-Control: public, max-age=31536000, immutable");
  });

  it("ehErroConexao identifica falhas de pré-carga/rede e modo offline", () => {
    expect(ehErroConexao(new Error("Unable to preload CSS for /assets/AssistenteTela-123.css"), true)).toBe(true);
    expect(ehErroConexao(new Error("Failed to fetch dynamically imported module"), true)).toBe(true);
    expect(ehErroConexao(new Error("erro qualquer"), false)).toBe(true);
    expect(ehErroConexao(new Error("Cannot read properties of undefined"), true)).toBe(false);
  });
});
