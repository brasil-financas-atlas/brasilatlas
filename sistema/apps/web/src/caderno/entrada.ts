/*
 * Uma questão que chega ao caderno vinda de outra tela (exercício da aula, trecho selecionado, foto
 * de uma questão). O caderno abre com o enunciado já escrito e um link para voltar. Fica na aba
 * (sessionStorage); depois que o aluno escreve, o rascunho do próprio caderno guarda tudo.
 */

export interface EntradaCaderno {
  enunciado: string;
  volta?: { href: string; rotulo: string };
}

const chave = (id: string) => `atlas.caderno.entrada.${id}`;

/** Id estável a partir do texto: a mesma questão abre o mesmo rascunho. */
export function idDoTexto(texto: string): string {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return `texto-${(h >>> 0).toString(36)}`;
}

/** Sem negrito, itálico nem cifrões de fórmula: o caderno mostra o enunciado como texto. */
export function textoSimples(t: string): string {
  return t
    .replace(/R\$/g, "R\u0001")
    .replace(/\*\*([^*]+)\*\*|\*([^*]+)\*/g, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? "")
    .replace(/\$([^$]+)\$/g, "$1")
    .split("\u0001")
    .join("$")
    .trim();
}

export function guardarEntradaCaderno(id: string, entrada: EntradaCaderno): string {
  try {
    sessionStorage.setItem(chave(id), JSON.stringify({ ...entrada, enunciado: entrada.enunciado.slice(0, 2000) }));
  } catch {
    // Sem armazenamento: o caderno abre vazio.
  }
  return `#/caderno?problema=${encodeURIComponent(id)}`;
}

export function lerEntradaCaderno(id: string | null): EntradaCaderno | null {
  if (!id) return null;
  try {
    const d = JSON.parse(sessionStorage.getItem(chave(id)) ?? "null") as EntradaCaderno | null;
    if (!d || typeof d.enunciado !== "string") return null;
    const volta = d.volta && typeof d.volta.href === "string" && d.volta.href.startsWith("#/") && typeof d.volta.rotulo === "string" ? d.volta : undefined;
    return volta ? { enunciado: d.enunciado, volta } : { enunciado: d.enunciado };
  } catch {
    return null;
  }
}
