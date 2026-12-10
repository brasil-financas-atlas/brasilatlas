import type { TipoErro } from "./dicas-prontas.js";

/*
 * Desenhos de conceito que o caderno mostra junto da dica ("Relembre"). A lista é fechada:
 * o aplicativo desenha cada um, o código escolhe qual mostrar (visualPara) e, na conversa sobre
 * a dica, a IA só pode pedir um destes ids. Nenhum desenho mostra a resposta do problema.
 */
export const VISUAIS = [
  "pitagoras",
  "porcentagem",
  "juros-compostos",
  "juros-simples",
  "desconto-sucessivo",
  "balanca",
  "segundo-grau",
  "valor-posicional",
  "divisao-por-zero",
] as const;

export type Visual = (typeof VISUAIS)[number];

export const ehVisual = (v: unknown): v is Visual => (VISUAIS as readonly unknown[]).includes(v);

/** Escolhe o desenho pelo tipo de erro e pelo assunto do enunciado e das linhas. null quando nenhum ajuda. */
export function visualPara(tipo: TipoErro | null, enunciado: string, linhas: string[]): Visual | null {
  const texto = [enunciado, ...linhas].join("\n").toLowerCase();
  const assunto = (): Visual | null => {
    if (/pit[aá]goras|hipotenusa|catet|tri[aâ]ngulo\s+ret[aâ]ngulo/.test(texto)) return "pitagoras";
    if (/juros\s+compostos|\(\s*1\s*\+\s*[\d,.]+\s*\)\s*\^|\b1,\d+\s*\^/.test(texto)) return "juros-compostos";
    if (/juros\s+simples/.test(texto)) return "juros-simples";
    if (/desconto/.test(texto) && (texto.match(/%/g) ?? []).length >= 2) return "desconto-sucessivo";
    if (/x\s*\^\s*2|x²|bh[aá]skara|delta|Δ|2[ºo]\s*grau/.test(texto)) return "segundo-grau";
    if (/%|por\s*cento/.test(texto)) return "porcentagem";
    return null;
  };
  switch (tipo) {
    case "sinal":
    case "algebra":
      return assunto() === "pitagoras" ? "pitagoras" : "balanca";
    case "virgula":
      return "valor-posicional";
    case "perdeu_solucoes":
      return "divisao-por-zero";
    case "faltou_solucao":
    case "raiz_falsa":
    case "ganhou_solucoes":
      return "segundo-grau";
    case "porcentagem":
      return assunto() === "desconto-sucessivo" ? "desconto-sucessivo" : "porcentagem";
    default:
      return assunto();
  }
}
