/*
 * Dúvidas guardadas para mostrar ao professor: o aluno seleciona um trecho da aula e guarda. Ficam
 * só neste aparelho (localStorage); nada é enviado. Funciona em qualquer ano, sem IA.
 */

export interface DuvidaGuardada {
  em: number;
  aula: string;
  titulo: string;
  trecho: string;
}

const CHAVE = "atlas.duvidas.v1";
const MAXIMO = 60;

export function lerDuvidas(aula?: string): DuvidaGuardada[] {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE) ?? "[]") as DuvidaGuardada[];
    if (!Array.isArray(lista)) return [];
    const validas = lista.filter((d) => d && typeof d.trecho === "string" && typeof d.aula === "string" && typeof d.em === "number");
    return aula ? validas.filter((d) => d.aula === aula) : validas;
  } catch {
    return [];
  }
}

function gravar(lista: DuvidaGuardada[]) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista.slice(-MAXIMO)));
  } catch {
    // Armazenamento bloqueado: a dúvida some ao fechar.
  }
  window.dispatchEvent(new Event("atlas:duvidas"));
}

export function guardarDuvida(d: Omit<DuvidaGuardada, "em">): void {
  const trecho = d.trecho.replace(/\s+/g, " ").trim().slice(0, 600);
  if (!trecho) return;
  const lista = lerDuvidas().filter((x) => !(x.aula === d.aula && x.trecho === trecho));
  gravar([...lista, { ...d, trecho, em: Date.now() }]);
}

export function apagarDuvida(em: number): void {
  gravar(lerDuvidas().filter((d) => d.em !== em));
}

/** Texto para copiar e mostrar ao professor. */
export function duvidasEmTexto(lista: DuvidaGuardada[]): string {
  return lista.map((d, i) => `${i + 1}. ${d.titulo}: "${d.trecho}"`).join("\n");
}
