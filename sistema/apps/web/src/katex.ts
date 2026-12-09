/* Carregamento sob demanda do KaTeX (JS + CSS), só quando alguma fórmula precisa ser desenhada. */

type ModuloKatex = typeof import("katex").default;

let promessa: Promise<ModuloKatex> | null = null;

export function carregarKatex(): Promise<ModuloKatex> {
  if (!promessa) {
    promessa = Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(([m]) => m.default);
  }
  return promessa;
}
