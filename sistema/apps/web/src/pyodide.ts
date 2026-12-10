/** Versão e endereço local do Pyodide empacotado no build (`vite.config.ts`). */
export const PYODIDE_VERSAO = typeof __PYODIDE_VERSAO__ === "string" ? __PYODIDE_VERSAO__ : "314.0.8";

export function urlPyodide(origem: string): string {
  return `${origem}/pyodide/${PYODIDE_VERSAO}/`;
}
