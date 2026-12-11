/* Aulas que o aluno marcou como estudadas. Fica só neste aparelho (localStorage), sem conta. */

const CHAVE = "atlas.trilhas.estudadas";

export function lerEstudadas(): Set<string> {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    return new Set(Array.isArray(bruto) ? bruto.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function marcarEstudada(id: string, estudada: boolean): Set<string> {
  const atual = lerEstudadas();
  if (estudada) atual.add(id);
  else atual.delete(id);
  try {
    localStorage.setItem(CHAVE, JSON.stringify([...atual]));
  } catch {
    /* modo privado ou armazenamento cheio: segue sem guardar */
  }
  return atual;
}
