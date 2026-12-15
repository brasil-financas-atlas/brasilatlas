/*
 * O trecho que o aluno selecionou, em texto que dá para ler. As fórmulas das aulas são desenhadas pelo KaTeX,
 * e copiar a seleção direto repete cada fórmula ("x=2x=2x = 2"). Aqui cada fórmula vira uma linha de conta
 * ("(1.400)/(0,39) ≈ 3.555,33"), que serve para o IAguará, para a voz e para a dúvida guardada.
 */

/** Tamanho máximo do trecho que vai com a pergunta. O servidor usa o mesmo (apps/api/src/ia/rotas-pages.ts). */
export const MAXIMO_TRECHO = 1200;

const SIMBOLOS: Record<string, string> = {
  times: "×", cdot: "·", div: "÷", approx: "≈", neq: "≠", ne: "≠", ge: "≥", geq: "≥", le: "≤", leq: "≤", pm: "±",
  Rightarrow: "⇒", Longrightarrow: "⇒", rightarrow: "→", to: "→", pi: "π", Delta: "Δ", tau: "τ", sum: "Σ", prod: "Π",
  cdots: "...", ldots: "...", dots: "...", quad: " ", qquad: " ", ln: "ln ", log: "log ", left: "", right: "",
};

/** Lê {...} a partir da posição i (que aponta para a chave) e devolve o conteúdo e onde termina. */
function grupo(t: string, i: number): [string, number] {
  while (/\s/.test(t[i] ?? "")) i++;
  if (t[i] !== "{") return [t[i] ?? "", i + 1];
  let nivel = 0;
  for (let k = i; k < t.length; k++) {
    if (t[k] === "{") nivel++;
    else if (t[k] === "}" && --nivel === 0) return [t.slice(i + 1, k), k + 1];
  }
  return [t.slice(i + 1), t.length];
}

const entreParenteses = (t: string) => (/^[\wÀ-ÿ.,%]+$/.test(t) ? t : `(${t})`);

/** TeX das aulas em uma linha de conta legível. Comando desconhecido vira o próprio nome. */
export function texLegivel(tex: string): string {
  let saida = "";
  let i = 0;
  const t = tex.replace(/\{,\}/g, ",");
  while (i < t.length) {
    const c = t[i]!;
    if (c === "\\") {
      const nome = /^[a-zA-Z]+/.exec(t.slice(i + 1))?.[0];
      if (!nome) {
        // \% \$ \, \; e barra dupla (quebra de linha)
        const prox = t[i + 1] ?? "";
        saida += /[%$&#_{}]/.test(prox) ? prox : " ";
        i += 2;
        continue;
      }
      i += 1 + nome.length;
      // Só quem tem argumento pula o espaço; depois de um símbolo ele fica ("a ⇒ b").
      if (/^([dt]?frac|sqrt|text|textbf|mathbf|mathrm|boxed|underline|operatorname|hspace)$/.test(nome)) while (t[i] === " ") i++;
      if (/^[dt]?frac$/.test(nome)) {
        const [a, fimA] = grupo(t, i);
        const [b, fimB] = grupo(t, fimA);
        saida += `${entreParenteses(texLegivel(a))}/${entreParenteses(texLegivel(b))}`;
        i = fimB;
      } else if (nome === "sqrt") {
        const indice = /^\[([^\]]*)\]/.exec(t.slice(i));
        const [a, fim] = grupo(t, i + (indice?.[0].length ?? 0));
        saida += `${indice ? `raiz ${indice[1]} de ` : "√"}(${texLegivel(a)})`;
        i = fim;
      } else if (/^(text|textbf|mathbf|mathrm|boxed|underline|operatorname)$/.test(nome)) {
        const [a, fim] = grupo(t, i);
        saida += nome === "text" ? a : texLegivel(a);
        i = fim;
      } else if (nome === "hspace") {
        i = grupo(t, i)[1];
        saida += " ";
      } else {
        saida += SIMBOLOS[nome] ?? nome;
      }
    } else if (c === "^" || c === "_") {
      const [a, fim] = grupo(t, i + 1);
      const dentro = texLegivel(a);
      saida += c + entreParenteses(dentro);
      i = fim;
    } else {
      if (c !== "{" && c !== "}") saida += c;
      i++;
    }
  }
  return saida.replace(/\s+/g, " ").trim();
}

const FORMULA = ".atlas-tex, .rica-tex";
const LETRA = /[\p{L}\p{N}]/u;

/** Quem arrasta o dedo começa e termina no meio de uma palavra: a seleção vai até as pontas dela. */
export function limitesDePalavra(texto: string, inicio: number, fim: number): [number, number] {
  let a = inicio;
  let b = fim;
  if (LETRA.test(texto[a] ?? "")) while (a > 0 && LETRA.test(texto[a - 1]!)) a--;
  if (LETRA.test(texto[b - 1] ?? "")) while (b < texto.length && LETRA.test(texto[b]!)) b++;
  return [a, b];
}

function palavrasInteiras(range: Range): Range {
  const r = range.cloneRange();
  const { startContainer: i, endContainer: f } = range;
  if (i instanceof Text && !i.parentElement?.closest(FORMULA)) r.setStart(i, limitesDePalavra(i.data, range.startOffset, i.data.length)[0]);
  if (f instanceof Text && !f.parentElement?.closest(FORMULA)) r.setEnd(f, limitesDePalavra(f.data, 0, range.endOffset)[1]);
  return r;
}

/** O texto da seleção, com cada fórmula uma vez só e legível. */
export function textoDoTrecho(selecao: Range): string {
  const range = palavrasInteiras(selecao);
  const comum = range.commonAncestorContainer;
  const el = comum instanceof Element ? comum : comum.parentElement;
  const dentroDeFormula = el?.closest(FORMULA);
  // Selecionou só um pedaço de uma fórmula: vale a fórmula inteira.
  if (dentroDeFormula) return texLegivel(dentroDeFormula.getAttribute("aria-label") ?? dentroDeFormula.textContent ?? "");
  const copia = document.createElement("div");
  copia.append(range.cloneContents());
  copia.querySelectorAll(FORMULA).forEach((f) => f.replaceWith(` ${texLegivel(f.getAttribute("aria-label") ?? f.textContent ?? "")} `));
  // O minuto ao lado de cada fala da transcrição do vídeo não faz parte do que foi dito.
  copia.querySelectorAll(".transcricao__minuto").forEach((m) => m.remove());
  // Entre blocos (parágrafos, itens, células) entra um espaço, para as palavras não grudarem.
  copia.querySelectorAll("p, li, h2, h3, h4, td, th, tr, div, br, summary").forEach((b) => b.after(" "));
  return (copia.textContent ?? "").replace(/\s+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();
}
