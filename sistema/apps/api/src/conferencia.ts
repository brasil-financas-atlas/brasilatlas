/*
 * Conferência da resposta final no servidor (o gabarito nunca vai para o aparelho do aluno).
 * Compara os números da última linha do aluno com os do gabarito, como conjunto:
 * "x = 2 ou x = 3" confere com "x = 3, x = 2". Aceita o jeito brasileiro de escrever
 * (R$ 2.420,00; 7,69%; −5) e frações simples (3/4).
 *
 * Tolerância: para valores em R$ no gabarito, aceita diferença de até 1 centavo por
 * arredondamento (ex.: R$ 214,24 confere com R$ 214,23; R$ 1.269,70 não confere com
 * R$ 1.269,73). Nos demais decimais, o valor do aluno arredondado para as casas que o
 * gabarito usa tem que dar o gabarito (7,6923 confere com 7,69, mas 7,7 não).
 * Também entende π, raízes (3√2, √12), potência de 10 (2 × 10^3) e unidades: valores com
 * unidades da mesma grandeza são convertidos (20 m/s confere com 72 km/h); de grandezas
 * diferentes nunca conferem (50 kg não confere com 50 km). Uma resposta exata (4π, 2√3) confere
 * com o decimal que o aluno escreveu se ele arredondou certo ou usou π ≈ 3,14.
 * O devolvido é só "confere" ou "não confere": nunca o gabarito nem a diferença.
 */

export type Final = "confere" | "nao_confere";

interface Numero {
  valor: number;
  /** Casas decimais como foi escrito (para a tolerância). */
  casas: number;
  /** Inteiro (incluindo porcentagem inteira como "5%"): exige igualdade, sem arredondar. */
  exato: boolean;
  /** Valor em reais (precedido por "R$"). */
  moeda: boolean;
  /** Valor exato irracional (com π ou raiz não exata): compara com 6 casas. */
  irracional?: boolean;
  /** Unidade reconhecida logo depois do número. */
  unidade?: Unidade;
}

interface Unidade {
  /** Grandeza (comprimento, massa, velocidade...). */
  grandeza: string;
  /** Quanto vale 1 desta unidade na unidade de base da grandeza. */
  fator: number;
}

// Unidades do ensino básico, por grandeza. A ordem não importa: vence a forma mais longa que casar.
const UNIDADES: Record<string, Unidade> = {};
function registrar(grandeza: string, lista: [string[], number][]) {
  for (const [nomes, fator] of lista) for (const n of nomes) UNIDADES[n] = { grandeza, fator };
}
registrar("comprimento", [[["mm"], 1e-3], [["cm"], 1e-2], [["dm"], 1e-1], [["m"], 1], [["km"], 1e3]]);
registrar("area", [
  [["mm²", "mm2", "mm^2"], 1e-6], [["cm²", "cm2", "cm^2"], 1e-4], [["dm²", "dm2", "dm^2"], 1e-2],
  [["m²", "m2", "m^2"], 1], [["km²", "km2", "km^2"], 1e6], [["ha"], 1e4],
]);
registrar("volume", [
  [["mm³", "mm3", "mm^3"], 1e-9], [["cm³", "cm3", "cm^3"], 1e-6], [["dm³", "dm3", "dm^3"], 1e-3],
  [["m³", "m3", "m^3"], 1], [["L", "l"], 1e-3], [["mL", "ml"], 1e-6],
]);
registrar("massa", [[["mg"], 1e-6], [["g"], 1e-3], [["kg"], 1], [["t"], 1e3]]);
registrar("tempo", [[["s"], 1], [["min"], 60], [["h"], 3600]]);
registrar("velocidade", [[["m/s"], 1], [["km/h"], 1 / 3.6]]);
registrar("aceleracao", [[["m/s²", "m/s2", "m/s^2"], 1]]);
registrar("forca", [[["N"], 1], [["kN"], 1e3]]);
registrar("energia", [[["J"], 1], [["kJ"], 1e3], [["Wh"], 3600], [["kWh"], 3.6e6]]);
registrar("potencia", [[["W"], 1], [["kW"], 1e3]]);
registrar("pressao", [[["Pa"], 1], [["kPa"], 1e3]]);
registrar("tensao", [[["V"], 1], [["mV"], 1e-3], [["kV"], 1e3]]);
registrar("corrente", [[["A"], 1], [["mA"], 1e-3]]);
registrar("resistencia", [[["Ω", "ohm", "ohms"], 1], [["kΩ"], 1e3]]);
registrar("densidade", [[["g/cm³", "g/cm3"], 1e3], [["kg/m³", "kg/m3"], 1], [["g/L", "g/l"], 1], [["kg/L", "kg/l"], 1e3]]);
const NOMES_UNIDADES = Object.keys(UNIDADES).sort((a, b) => b.length - a.length);

/** Unidade escrita logo depois de um número (em "50 km/h, ..." devolve km/h). */
function unidadeDepois(texto: string): Unidade | undefined {
  const resto = texto.replace(/^\s+/, "");
  for (const nome of NOMES_UNIDADES) {
    if (!resto.startsWith(nome)) continue;
    const seguinte = resto.charAt(nome.length);
    if (seguinte && /[\p{L}\d²³^/]/u.test(seguinte)) continue; // "m" de "mas", "min" de "minutos"...
    return UNIDADES[nome];
  }
  return undefined;
}

interface Atribuicao {
  variavel: string | null;
  numero: Numero;
}

const NUMERO = /[-−]?\s?\d[\d.]*(?:,\d+)?(?:\s?\/\s?[-−]?\d[\d.]*(?:,\d+)?)?(?:\s*%)?/g;
const PONTO_DECIMAL_CLARO = /\b0\.\d+|\b\d+\.\d{1,2}(?!\d)|\b\d+\.\d{4,}|\b\d{4,}\.\d+/;
const RS_ANTES = /R\s*\\?\$\s*$/;
const CONECTIVO_INICIO = /^(?:logo|ent[aã]o|portanto|assim|da[ií]|resp(?:osta)?\.?|r)\s*[:,-]?\s+/i;
const VAR_ATRIB = /^([A-Za-z])(?:_\{?[1-9]\}?|[1-9]|'{1,3}|[′″])?$/;
const SEPARADOR_ATRIBUICOES = /(?:\s+\b(?:ou|or|e|and)\b\s+|,(?!\d)|;|\n)/i;

function extrairVariavel(bruto: string): string | null {
  let limpo = bruto.replace(/\$/g, "").trim();
  limpo = limpo.replace(CONECTIVO_INICIO, "").trim();
  const m = limpo.match(VAR_ATRIB);
  return m?.[1] ? m[1].toLowerCase() : null;
}

/** "2.420,00" → 2420; "1,5" → 1.5; "0.125" → 0.125; "7,69%" → 0.0769; "3/4" → 0.75. */
function lerNumero(bruto: string, pontoDecimal = false, moeda = false): Numero | null {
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
  return { valor, casas, exato, moeda: moeda && !porcento };
}

const NUM_SIMPLES = String.raw`\d[\d.]*(?:,\d+)?`;
const VEZES = String.raw`\s*(?:[*·×x]|\\cdot|\\times)?\s*`;
// a × 10^k (notação científica)
const CIENTIFICA = new RegExp(String.raw`([-−]?\s?${NUM_SIMPLES})${VEZES}10\s*\^\s*\{?\s*([-−]?\d+)\s*\}?`, "g");
// a√b ou √b, com ou sem parênteses e com \sqrt{b}
const RAIZ = new RegExp(String.raw`([-−]?\s?${NUM_SIMPLES})?${VEZES}(?:√|\\sqrt)\s*[({]?\s*(${NUM_SIMPLES})\s*[)}]?`, "g");
// a·π ou π sozinho
const PI = new RegExp(String.raw`([-−]?\s?${NUM_SIMPLES})?${VEZES}(?:π|\\pi(?![A-Za-z])|\bpi\b)`, "g");

/**
 * Acha π, raízes e potências de 10 num lado da resposta, devolve os números e apaga o trecho
 * (com espaços do mesmo tamanho, para as posições continuarem valendo).
 */
function quantidadesEspeciais(lado: string, pontoDecimal: boolean): { texto: string; achados: { fim: number; numero: Numero }[] } {
  const achados: { fim: number; numero: Numero }[] = [];
  let texto = lado;
  const apagar = (ini: number, fim: number) => {
    texto = texto.slice(0, ini) + " ".repeat(fim - ini) + texto.slice(fim);
  };
  const coef = (bruto: string | undefined): number | null => {
    if (bruto === undefined) return 1;
    const t = bruto.replace(/\s/g, "");
    if (t === "-" || t === "−") return -1;
    return lerNumero(t, pontoDecimal)?.valor ?? null;
  };
  for (const m of [...texto.matchAll(CIENTIFICA)]) {
    const base = coef(m[1]);
    const exp = Number((m[2] ?? "").replace("−", "-"));
    if (base === null || !Number.isFinite(exp)) continue;
    const ini = m.index ?? 0;
    const casasBase = lerNumero((m[1] ?? "").replace(/\s/g, ""), pontoDecimal)?.casas ?? 0;
    achados.push({ fim: ini + m[0].length, numero: { valor: base * 10 ** exp, casas: Math.max(0, casasBase - exp), exato: casasBase - exp <= 0, moeda: false } });
    apagar(ini, ini + m[0].length);
  }
  for (const m of [...texto.matchAll(RAIZ)]) {
    const a = coef(m[1]);
    const b = lerNumero((m[2] ?? "").replace(/\s/g, ""), pontoDecimal)?.valor;
    if (a === null || b === undefined || b < 0) continue;
    const r = Math.sqrt(b);
    const exata = Number.isInteger(r);
    const ini = m.index ?? 0;
    achados.push({ fim: ini + m[0].length, numero: { valor: a * r, casas: exata ? 0 : 6, exato: exata && Number.isInteger(a), moeda: false, irracional: !exata } });
    apagar(ini, ini + m[0].length);
  }
  for (const m of [...texto.matchAll(PI)]) {
    const a = coef(m[1]);
    if (a === null) continue;
    const ini = m.index ?? 0;
    achados.push({ fim: ini + m[0].length, numero: { valor: a * Math.PI, casas: 6, exato: false, moeda: false, irracional: true } });
    apagar(ini, ini + m[0].length);
  }
  return { texto, achados };
}

function atribuicoesDe(texto: string): Atribuicao[] {
  const normalizado = texto
    .replace(/\{,\}/g, ",")
    .replace(/\\text\s*\{\s*(ou|or|e|and)\s*\}/gi, " $1 ")
    .replace(/\\(?:vee|lor)(?![A-Za-z])/g, " ou ")
    .replace(/\\(?:wedge|land)(?![A-Za-z])/g, " e ")
    .replace(/\\(?:d|t)?frac\s*\{\s*([^{}]+?)\s*\}\s*\{\s*([^{}]+?)\s*\}/g, "$1/$2");
  const pontoDecimal = PONTO_DECIMAL_CLARO.test(
    normalizado.replace(/\^\s*[-−]?\d+(?:[.,]\d+)?/g, " ").replace(/[A-Za-z]\d+/g, " ")
  );
  // Separa atribuições por "ou", "e", vírgula fora de decimal (,(?!\d)), ";" ou quebra de linha.
  const pedacos = normalizado.split(SEPARADOR_ATRIBUICOES);
  const achados: Atribuicao[] = [];
  for (const pedaco of pedacos) {
    const partes = pedaco.split("=");
    const variavel = partes.length >= 2 ? extrairVariavel(partes[0] ?? "") : null;
    const ladoBruto = partes[partes.length - 1] ?? "";
    const especiais = quantidadesEspeciais(ladoBruto, pontoDecimal);
    for (const e of especiais.achados) {
      const unidade = unidadeDepois(ladoBruto.slice(e.fim));
      achados.push({ variavel, numero: unidade ? { ...e.numero, unidade } : e.numero });
    }
    // Mesmo tamanho do texto original: as posições servem para achar a unidade depois do número.
    const lado = especiais.texto
      .replace(/\^\s*[-−]?\d+(?:[.,]\d+)?/g, (t) => " ".repeat(t.length))
      .replace(/[A-Za-z]\d+/g, (t) => " ".repeat(t.length));
    for (const m of lado.matchAll(NUMERO)) {
      const moeda = RS_ANTES.test(lado.slice(0, m.index ?? 0));
      const n = lerNumero(m[0], pontoDecimal, moeda);
      if (!n) continue;
      const unidade = moeda ? undefined : unidadeDepois(ladoBruto.slice((m.index ?? 0) + m[0].length));
      achados.push({ variavel, numero: unidade ? { ...n, unidade } : n });
    }
  }
  return achados;
}

/**
 * Números de um texto. Converte frações LaTeX (\frac{a}{b}), ignora expoentes com ^
 * e números colados a letras (como o 2 de "x2"), que não são valores da resposta.
 */
export function numerosDe(texto: string): Numero[] {
  return atribuicoesDe(texto).map((a) => a.numero);
}

function arredondar(valor: number, casas: number): number {
  const f = 10 ** casas;
  return Math.round(valor * f) / f;
}

function mesmoValor(alunoBruto: Numero, certo: Numero): boolean {
  let aluno = alunoBruto;
  if (aluno.unidade && certo.unidade) {
    // Grandezas diferentes nunca conferem; da mesma grandeza, converte para a unidade do gabarito.
    if (aluno.unidade.grandeza !== certo.unidade.grandeza) return false;
    const valor = (aluno.valor * aluno.unidade.fator) / certo.unidade.fator;
    const convertido = Math.abs(valor - Math.round(valor)) < 1e-9 * Math.max(1, Math.abs(valor)) ? Math.round(valor) : valor;
    aluno = { ...aluno, valor: convertido };
  }
  if (certo.irracional && aluno.irracional) {
    // Duas formas exatas (√12 e 2√3, 36π e 36π): têm que ser o mesmo número.
    return Math.abs(aluno.valor - certo.valor) < 1e-9 * Math.max(1, Math.abs(certo.valor));
  }
  if (certo.irracional) {
    // Gabarito exato (4π, 2√3) e aluno com decimal: vale o arredondamento certo ou π ≈ 3,14.
    // Inteiro não vale (113 para 36π), como no verificador do caderno.
    if (aluno.casas < 1 || aluno.valor * certo.valor <= 0) return false;
    if (Math.abs(arredondar(certo.valor, aluno.casas) - aluno.valor) < 10 ** -(aluno.casas + 3)) return true;
    return Math.abs(aluno.valor - certo.valor) <= 1e-3 * Math.abs(certo.valor);
  }
  if (certo.moeda && certo.valor !== 0 && aluno.valor * certo.valor > 0) {
    if (Math.abs(aluno.valor - certo.valor) <= 0.01 + 1e-9) return true;
  }
  if (certo.exato) return Math.abs(aluno.valor - certo.valor) < 1e-9 * Math.max(1, Math.abs(certo.valor));
  const casas = Math.min(Math.max(certo.casas, 0), 6);
  return Math.abs(arredondar(aluno.valor, casas) - certo.valor) < 10 ** -(casas + 3);
}

/** Confere a resposta final do aluno com o gabarito. */
export function conferirFinal(resposta: string, gabarito: string): Final {
  const certos = atribuicoesDe(gabarito);
  const doAluno = atribuicoesDe(resposta);
  if (certos.length === 0 || doAluno.length !== certos.length) return "nao_confere";

  const varsGab = new Set(certos.map((c) => c.variavel).filter((v): v is string => v !== null));
  const varsAluno = new Set(doAluno.map((a) => a.variavel).filter((v): v is string => v !== null));
  const compararPorVariavel = varsGab.size >= 2 || (varsGab.size === 1 && varsAluno.size >= 2);

  // Cada valor certo precisa achar um valor do aluno (sem repetir).
  const livres = [...doAluno];
  for (const certo of certos) {
    const i = livres.findIndex(
      (a) =>
        (!compararPorVariavel || (certo.variavel !== null && a.variavel === certo.variavel)) &&
        mesmoValor(a.numero, certo.numero)
    );
    if (i < 0) return "nao_confere";
    livres.splice(i, 1);
  }
  return "confere";
}
