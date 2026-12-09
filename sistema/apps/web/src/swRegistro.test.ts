import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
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
  });

  it("public/_headers define cache imutável para /pyodide/<versao>/*", () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(pastaWeb, "node_modules", "pyodide", "package.json"), "utf8"),
    ) as { version: string };
    const headers = fs.readFileSync(path.join(pastaWeb, "public", "_headers"), "utf8");
    expect(headers).toContain(`/pyodide/${pkg.version}/*`);
    expect(headers).toContain("immutable");
  });
});
