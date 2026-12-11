/*
 * Conferência ao vivo enquanto o aluno digita: depois de uma pausa curta, a linha é conferida se parecer
 * completa. Linha pela metade ("2x + 3 =", "250 - 10% de") não é marcada como erro antes da hora.
 */

/** Pausa de digitação que dispara a conferência da linha. */
export const PAUSA_DIGITACAO_VIVO_MS = 900;

/** A linha tem um "=" com algo depois e não termina em operador, vírgula ou parêntese aberto. */
export function pareceCompleta(linha: string): boolean {
  const t = linha.trim();
  if (!t) return false;
  if (/[+\-*/^×÷·(=,.:]$/.test(t)) return false;
  const lados = t.split("=");
  if (lados.length < 2) return false;
  return lados.every((l) => l.trim().length > 0);
}
