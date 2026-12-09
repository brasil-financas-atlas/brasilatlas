/*
 * Estado leve da demonstração (#/demonstracao): apenas leitura e limpeza de chaves
 * no sessionStorage, sem puxar os dados fictícios para o pacote inicial.
 */

export const CHAVE_DEMONSTRACAO = "atlas-demonstracao";
export const CHAVE_ROTEIRO = "atlas-roteiro";

export function emDemonstracao(): boolean {
  try {
    const bruto = sessionStorage.getItem(CHAVE_DEMONSTRACAO);
    return bruto !== null && JSON.parse(bruto) !== null;
  } catch {
    return false;
  }
}

export function encerrarDemonstracao() {
  sessionStorage.removeItem(CHAVE_DEMONSTRACAO);
  sessionStorage.removeItem(CHAVE_ROTEIRO);
}

export function passoDoRoteiro(): number | null {
  const v = sessionStorage.getItem(CHAVE_ROTEIRO);
  return v === null ? null : Number(v);
}

export function irParaPasso(passo: number | null) {
  if (passo === null) sessionStorage.removeItem(CHAVE_ROTEIRO);
  else sessionStorage.setItem(CHAVE_ROTEIRO, String(passo));
  window.dispatchEvent(new Event("atlas-roteiro"));
}
