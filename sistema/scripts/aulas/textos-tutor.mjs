#!/usr/bin/env node
/*
 * Texto das aulas para o tutor. A pergunta feita dentro de uma aula (POST /v1/caderno/tutor com
 * { aula }) leva o texto dela ao modelo, e o servidor tira esse texto daqui:
 *
 *   catálogo (apps/web/src/trilhas/catalogo.gerado.ts) + apps/web/public/aulas/<id>.json
 *     -> apps/api/src/ia/aulas.gerado.ts
 *
 * Texto puro, fórmulas em TeX, até LIMITE caracteres por aula (as seções de resumo, tabela e erros
 * comuns entram sempre). Roda no fim de gerar.mjs; sozinho: node scripts/aulas/textos-tutor.mjs.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const CATALOGO = path.join(RAIZ, "apps/web/src/trilhas/catalogo.gerado.ts");
const PASTA_AULAS = path.join(RAIZ, "apps/web/public/aulas");
const SAIDA = path.join(RAIZ, "apps/api/src/ia/aulas.gerado.ts");

/** ~2.500 tokens: menos de um centavo de dólar a mais por pergunta. */
export const LIMITE = 9000;
const NOME_MATERIA = { matematica: "Matemática", financas: "Finanças" };
const PRIORIDADE = /resumo|erros? comuns|checklist|tabela/i;
const ENTIDADES = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/** HTML publicado da aula -> texto puro com "## " nos títulos e as fórmulas em TeX. */
export function textoPuro(html) {
  return html
    .replace(/<span class="atlas-tex"( data-display="1")?>([\s\S]*?)<\/span>/g, (_, destaque, tex) =>
      destaque ? `\n${tex.trim()}\n` : ` ${tex.trim()} `,
    )
    .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, "\n## $1\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<\/t[dh]>/gi, " | ")
    .replace(/<\/(p|div|tr|li|ul|ol|table|blockquote|details|summary)>/gi, "\n")
    .replace(/<(br|hr)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(lt|gt|amp|quot|#39|nbsp);/g, (m) => ENTIDADES[m])
    // Um "<" de desigualdade não pode parecer o começo de uma marca como </aula>.
    .replace(/<(?=[a-zA-Z/!])/g, "< ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\n\n(?=- )/g, "\n")
    .trim();
}

/** Corta no limite mantendo a ordem; resumo, tabela e erros comuns entram sempre. */
export function cortar(texto, limite = LIMITE) {
  if (texto.length <= limite) return texto;
  const secoes = texto.split(/\n(?=## )/);
  const fixas = new Set(secoes.filter((s, i) => i > 0 && PRIORIDADE.test(s.split("\n")[0])));
  let resta = Math.max(limite * 0.5, limite - [...fixas].reduce((n, s) => n + s.length + 2, 0));
  const saida = [];
  for (const s of secoes) {
    if (fixas.has(s)) {
      saida.push(s);
    } else if (resta <= 0) {
      if (saida.at(-1) !== "[...]") saida.push("[...]");
    } else if (s.length <= resta) {
      saida.push(s);
      resta -= s.length + 2;
    } else {
      const pedaco = s.slice(0, resta);
      const fim = Math.max(pedaco.lastIndexOf(". "), pedaco.lastIndexOf("\n"));
      saida.push(`${fim > resta * 0.5 ? pedaco.slice(0, fim + 1) : pedaco} [...]`);
      resta = 0;
    }
  }
  return saida.join("\n\n").slice(0, limite);
}

/** Os módulos do catálogo gerado (o arquivo é TS, mas a lista é JSON puro). */
function lerCatalogo() {
  const fonte = fs.readFileSync(CATALOGO, "utf8");
  const inicio = fonte.indexOf("= [");
  return JSON.parse(fonte.slice(inicio + 2, fonte.lastIndexOf("]") + 1));
}

export function gerarTextosTutor() {
  const aulas = {};
  for (const modulo of lerCatalogo()) {
    for (const aula of modulo.aulas) {
      if (aula.estado !== "pronta" && aula.estado !== "so-video") continue;
      const arquivo = path.join(PASTA_AULAS, `${aula.id}.json`);
      const blocos = fs.existsSync(arquivo) ? JSON.parse(fs.readFileSync(arquivo, "utf8")).blocos : [];
      aulas[aula.id] = {
        titulo: aula.titulo,
        onde: `${NOME_MATERIA[modulo.materia]} · Módulo ${modulo.numero}: ${modulo.titulo} · Aula ${aula.numero}`,
        texto: cortar(textoPuro(blocos.join("\n"))),
      };
    }
  }
  const cabecalho = `// Gerado por scripts/aulas/textos-tutor.mjs a partir das aulas publicadas. Não edite à mão: rode o gerador.
// Só o servidor importa este arquivo (o texto vai ao tutor); o aplicativo não deve importar.

export interface AulaTutor {
  titulo: string;
  onde: string;
  /** Texto puro da aula, até ${LIMITE} caracteres; vazio quando a aula só tem vídeo. */
  texto: string;
}

`;
  fs.writeFileSync(SAIDA, `${cabecalho}export const AULAS_TUTOR: Record<string, AulaTutor> = ${JSON.stringify(aulas, null, 2)};\n`);
  const tamanhos = Object.values(aulas).map((a) => a.texto.length);
  console.log(`Texto do tutor: ${tamanhos.length} aulas, até ${Math.max(...tamanhos)} caracteres, em ${path.relative(RAIZ, SAIDA)}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) gerarTextosTutor();
