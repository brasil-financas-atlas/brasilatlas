import type { ProgressoVerificador } from "./tipos";

/** Peso aproximado (em bytes descomprimidos) dos arquivos do núcleo e dos pacotes do caderno. */
export const PESO_NUCLEO_BYTES = 13_412_482; // pyodide.mjs + lock + asm.mjs + asm.wasm + python_stdlib.zip
export const PESO_PACOTES_BYTES = 4_616_552; // mpmath + sympy

const PESO_ARQUIVO: Record<string, number> = {
  "pyodide.mjs": 17_758,
  "pyodide-lock.json": 1_023,
  "pyodide.asm.mjs": 1_250_259,
  "pyodide.asm.wasm": 9_597_892,
  "python_stdlib.zip": 2_545_550,
};

export function pesoEstimadoDoArquivo(nomeArquivo: string): number {
  if (PESO_ARQUIVO[nomeArquivo]) return PESO_ARQUIVO[nomeArquivo]!;
  if (nomeArquivo.startsWith("sympy-")) return 4_185_567;
  if (nomeArquivo.startsWith("mpmath-")) return 430_985;
  return 200_000;
}

export function calcularPorcentagemEtapa(
  etapa: ProgressoVerificador["etapa"],
  fracao: number,
): number {
  const f = Math.max(0, Math.min(1, Number.isFinite(fracao) ? fracao : 0));
  if (etapa === "motor") return Math.round(f * 65);
  if (etapa === "pacotes") return 65 + Math.round(f * 25);
  return 90 + Math.round(f * 8);
}

/** Texto discreto mostrado ao aluno enquanto o verificador carrega em segundo plano. */
export function textoProgressoVerificador(progresso: ProgressoVerificador | null): string {
  if (!progresso) return "Preparando o verificador... 0%";
  const pct = Math.max(0, Math.min(99, Math.round(progresso.porcentagem)));
  if (progresso.etapa === "iniciando") {
    return `Preparando o verificador... ${pct}% (iniciando)`;
  }
  return `Preparando o verificador... ${pct}%`;
}
