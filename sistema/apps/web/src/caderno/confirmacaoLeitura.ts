/*
 * Confirmação de leitura à caneta antes de acusar erro.
 * Quando a linha foi lida de tinta à mão e o verificador marca erro (ou a leitura veio suspeita
 * por poucos traços / releitura), mostramos primeiro "Li: ... Está certo?" (Sim / Corrigir).
 * Linhas digitadas nunca passam por confirmação.
 */
import type { EstadoMarca } from "./MarcaLinha";
import type { EstadoLinha, Resultado } from "./cas/tipos";

/** Tempo sem mexer após o qual o erro pendente aparece automaticamente. */
export const ATRASO_CONFIRMACAO_MS = 6000;

export interface LeituraCaneta {
  texto: string;
  suspeita: boolean;
  confirmada: boolean;
}

/** A linha escrita à caneta deve pedir confirmação do que foi lido? */
export function precisaConfirmarLeitura(
  leitura: LeituraCaneta | undefined,
  estado: EstadoLinha | null | undefined,
): boolean {
  if (!leitura || leitura.confirmada || !leitura.texto.trim()) return false;
  return leitura.suspeita || estado === "erro";
}

/** O erro desta linha deve ficar oculto enquanto o aluno não confirmar a leitura? */
export function erroOcultoPorConfirmacao(
  leitura: LeituraCaneta | undefined,
  estado: EstadoLinha | null | undefined,
): boolean {
  return estado === "erro" && precisaConfirmarLeitura(leitura, estado);
}

/** Estado visual da marca na linha: esconde "erro" enquanto aguarda confirmação da leitura. */
export function estadoVisivelDaLinha(
  estado: EstadoMarca | null,
  leitura: LeituraCaneta | undefined,
  estadoOriginal: EstadoLinha | null | undefined,
): EstadoMarca | null {
  if (erroOcultoPorConfirmacao(leitura, estadoOriginal)) return null;
  return estado;
}

/** Índice (base 0) da linha do primeiro erro que aguarda confirmação, ou null. */
export function linhaComErroPendente(
  resultado: Resultado | null,
  leituras: (LeituraCaneta | undefined)[],
): number | null {
  if (!resultado?.primeiro_erro) return null;
  const idx = resultado.primeiro_erro - 1;
  const r = resultado.linhas[idx];
  return erroOcultoPorConfirmacao(leituras[idx], r?.estado) ? idx : null;
}
