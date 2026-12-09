/*
 * Conferência da resposta final no servidor (o gabarito nunca vai para o aparelho do aluno).
 * Compara os números da última linha do aluno com os do gabarito, como conjunto:
 * "x = 2 ou x = 3" confere com "x = 3, x = 2". Aceita o jeito brasileiro de escrever
 * (R$ 2.420,00; 7,69%; −5) e frações simples (3/4).
 *
 * Tolerância: o valor do aluno, arredondado para as casas que o gabarito usa, tem que
 * dar o gabarito. Assim 7,6923 confere com 7,69, mas 7,7 não (ficou faltando precisão).
 * O devolvido é só "confere" ou "não confere": nunca o gabarito nem a diferença.
 */

export type Final = "confere" | "nao_confere";

interface Numero {
  valor: number;
  /** Casas decimais como foi escrito (para a tolerância). */
  casas: number;
  /** Inteiro (incluindo porcentagem inteira como "5%"): exige igualdade, sem arredondar. */
  exato: boolean;
}

const NUMERO = /[-−]?\s?\d[\d.]*(?:,\d+)?(?:\s?\/\s?[-−]?\d[\d.]*(?:,\d+)?)?(?:\s*%)?/g;
const PONTO_DECIMAL_CLARO = /\b0\.\d+|\b\d+\.\d{1,2}(?!\d)|\b\d+\.\d{4,}|\b\d{4,}\.\d+/;

/** "2.420,00" → 2420; "1,5" → 1.5; "0.125" → 0.125; "7,69%" → 0.0769; "3/4" → 0.75. */
function lerNumero(bruto: string, pontoDecimal = false): Numero | null {
  let texto = bruto.replace(/\s/g, "").replace(/−/g, "-");
  const porcento = texto.endsWith("%");
  if (porcento) texto = texto.slice(0, -1);

  const negativo = texto.startsWith("-");
  if (negativo) texto = texto.slice(1);

  const [cima, baixo] = texto.split("/");
  const parte = (s: string): { valor: number; casas: number } | null => {
    let limpo = s;
    let casas = 0;
    const neg = limpo.startsWith("-");
    if (neg) limpo = limpo.slice(1);
    if (limpo.includes(",")) {
      // Vírgula é a casa decimal; pontos antes dela separam milhares.
      const [inteira = "", decimal = ""] = limpo.split(",");
      limpo = `${inteira.replace(/\./g, "")}.${decimal}`;
      casas = decimal.length;
    } else if (!pontoDecimal && /^[1-9]\d{0,2}(\.\d{3})+$/.test(limpo)) {
      limpo = limpo.replace(/\./g, ""); // 2.420 → 2420 (nunca 0.125)
    } else if (/^[1-9]\d{0,2}(\.\d{3}){2,}$/.test(limpo)) {
      limpo = limpo.replace(/\./g, ""); // 1.000.000 → 1000000
    } else if (limpo.includes(".")) {
      casas = limpo.split(".")[1]?.length ?? 0; // 0.125 ou 2.5 escrito com ponto
    }
    const valor = Number(limpo);
    return Number.isFinite(valor) ? { valor: neg ? -valor : valor, casas } : null;
  };

  const a = cima ? parte(cima) : null;
  if (!a) return null;

  let valor: number;
  let casas: number;
  let exato: boolean;
  if (baixo === undefined) {
    valor = negativo ? -a.valor : a.valor;
    casas = a.casas;
    exato = a.casas === 0;
  } else {
    const b = parte(baixo);
    if (!b || b.valor === 0) return null;
    // Fração: compara com muitas casas (é um valor exato).
    valor = (negativo ? -1 : 1) * (a.valor / b.valor);
    casas = 6;
    exato = false;
  }

  if (porcento) {
    valor /= 100;
    casas += 2;
  }
  return { valor, casas, exato };
}

/**
 * Números de um texto. Converte frações LaTeX (\frac{a}{b}), ignora expoentes com ^
 * e números colados a letras (como o 2 de "x2"), que não são valores da resposta.
 */
export function numerosDe(texto: string): Numero[] {
  const comFracoes = texto.replace(/\\(?:d|t)?frac\s*\{\s*([^{}]+?)\s*\}\s*\{\s*([^{}]+?)\s*\}/g, "$1/$2");
  const semExpoente = comFracoes.replace(/\^\s*[-−]?\d+(?:[.,]\d+)?/g, " ").replace(/[A-Za-z]\d+/g, " ");
  // Só o lado direito de cada igualdade conta ("M = 2.420" → 2.420; "x = 5" → 5).
  const lados = semExpoente.split(/\bou\b|;|\n/).map((pedaco) => {
    const partes = pedaco.split("=");
    return partes[partes.length - 1] ?? "";
  });
  const pontoDecimal = PONTO_DECIMAL_CLARO.test(semExpoente);
  const achados: Numero[] = [];
  for (const lado of lados) {
    for (const m of lado.matchAll(NUMERO)) {
      const n = lerNumero(m[0], pontoDecimal);
      if (n) achados.push(n);
    }
  }
  return achados;
}

function arredondar(valor: number, casas: number): number {
  const f = 10 ** casas;
  return Math.round(valor * f) / f;
}

function mesmoValor(aluno: Numero, certo: Numero): boolean {
  if (certo.exato) return Math.abs(aluno.valor - certo.valor) < 1e-9;
  const casas = Math.min(Math.max(certo.casas, 0), 6);
  return Math.abs(arredondar(aluno.valor, casas) - certo.valor) < 10 ** -(casas + 3);
}

/** Confere a resposta final do aluno com o gabarito. */
export function conferirFinal(resposta: string, gabarito: string): Final {
  const certos = numerosDe(gabarito);
  const doAluno = numerosDe(resposta);
  if (certos.length === 0 || doAluno.length !== certos.length) return "nao_confere";
  // Cada valor certo precisa achar um valor do aluno (sem repetir).
  const livres = [...doAluno];
  for (const certo of certos) {
    const i = livres.findIndex((n) => mesmoValor(n, certo));
    if (i < 0) return "nao_confere";
    livres.splice(i, 1);
  }
  return "confere";
}
