/**
 * Gera as aulas do site novo a partir do que o site antigo (atlas-c2i.pages.dev) mostra.
 *
 * Entradas:
 *   --capturas <pasta>  saída de captura.js: um JSON por aula + _site_content.json (ver LEIA-ME.md)
 *   --dados <pasta>     plataforma/src/data do repositório antigo (matematicaData.js, financasData.js)
 *
 * Saídas (sobrescreve):
 *   apps/web/public/aulas/<id>.json          texto de cada aula publicada, em blocos de HTML
 *   apps/web/src/trilhas/catalogo.gerado.ts  módulos e aulas, com estado e vídeo
 *
 * Só publica o texto das aulas marcadas como "concluída" no painel do site antigo.
 * Roda sem dependências: node scripts/aulas/gerar.mjs --capturas ... --dados ...
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SAIDA_JSON = path.join(RAIZ, "apps", "web", "public", "aulas");
const SAIDA_TS = path.join(RAIZ, "apps", "web", "src", "trilhas", "catalogo.gerado.ts");
const VIDEOS_MP4 = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "videos-mp4.json"), "utf8"));

/** Aulas cujo texto a equipe está escrevendo agora (lista do Lucas, 11/12). As outras sem texto aparecem como "em breve". */
const EM_PRODUCAO = new Set(["fin-1-02", "fin-1-03", "fin-1-07", "fin-1-08", "fin-1-09"]);

const PALAVRAS_POR_MINUTO = 180;

function argumento(nome) {
  const i = process.argv.indexOf(`--${nome}`);
  if (i === -1 || !process.argv[i + 1]) {
    console.error(`Falta --${nome}. Veja scripts/aulas/LEIA-ME.md.`);
    process.exit(1);
  }
  return path.resolve(process.argv[i + 1]);
}

const pastaCapturas = argumento("capturas");
const pastaDados = argumento("dados");

// ---------- Catálogo do site antigo (títulos e ordem) ----------
const contexto = { window: {} };
vm.createContext(contexto);
for (const arquivo of ["matematicaData.js", "financasData.js"]) {
  vm.runInContext(fs.readFileSync(path.join(pastaDados, arquivo), "utf8"), contexto);
}
const MATERIAS = [
  { materia: "matematica", sigla: "mat", dados: contexto.window.matematicaData },
  { materia: "financas", sigla: "fin", dados: contexto.window.financasData },
];

const site = JSON.parse(fs.readFileSync(path.join(pastaCapturas, "_site_content.json"), "utf8"))[0];
const painel = site.data.lessons ?? {};

// ---------- Limpeza do HTML ----------

/** Índice logo depois do </span> que fecha o <span> aberto em `inicio`. */
function fimDoSpan(html, inicio) {
  const re = /<span\b|<\/span>/g;
  re.lastIndex = inicio;
  let profundidade = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m[0] === "</span>") {
      profundidade--;
      if (profundidade === 0) return m.index + m[0].length;
    } else {
      profundidade++;
    }
  }
  throw new Error("span do KaTeX sem fechamento");
}

/**
 * Troca cada fórmula já desenhada pelo KaTeX do site antigo pelo TeX original
 * (<span class="atlas-tex">), que o site novo desenha com o próprio KaTeX. Deixa o arquivo ~10x menor.
 */
export function trocarKatex(html) {
  const abre = /<span class="katex-display">|<span class="katex">/g;
  let saida = "";
  let i = 0;
  for (;;) {
    abre.lastIndex = i;
    const m = abre.exec(html);
    if (!m) return saida + html.slice(i);
    saida += html.slice(i, m.index);
    const fim = fimDoSpan(html, m.index);
    const trecho = html.slice(m.index, fim);
    const tex = /<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/.exec(trecho);
    if (tex) {
      const destaque = m[0].includes("katex-display") ? ' data-display="1"' : "";
      saida += `<span class="atlas-tex"${destaque}>${tex[1].trim()}</span>`;
    } else {
      saida += trecho;
    }
    i = fim;
  }
}

/** Remove o que o site novo não aceita (CSP sem <style> embutido) e qualquer coisa executável. */
export function limpar(html) {
  return html
    .replace(/<(script|style|iframe|object|embed|form|template)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<(link|meta|base|input)\b[^>]*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src|xlink:href)\s*=\s*"\s*javascript:[^"]*"/gi, '$1="#"')
    .replace(/\s+data-mermaid-code="[^"]*"/g, "")
    .replace(/\s+style="(true)?"/g, "")
    .replace(/\n\s*\n/g, "\n")
    .trim();
}

/** Tira o título repetido do começo do texto e rebaixa h1 para h2 (a página da aula já tem o seu h1). */
export function arrumarTitulos(blocos, titulo) {
  const normal = (s) => s.replace(/<[^>]+>/g, "").replace(/^\s*(Unidade|Aula)\s+\d+\s*[:.–-]\s*/i, "").trim().toLowerCase();
  const saida = [...blocos];
  const primeiro = /^\s*<(h[12])\b[^>]*>([\s\S]*?)<\/\1>\s*$/i.exec(saida[0] ?? "");
  if (primeiro && normal(primeiro[2]) === normal(titulo)) saida.shift();
  return saida.map((b) => b.replace(/<(\/?)h1\b/gi, "<$1h2"));
}

function contarPalavras(html) {
  const texto = html.replace(/<span class="atlas-tex"[^>]*>[\s\S]*?<\/span>/g, " x ").replace(/<[^>]+>/g, " ");
  return texto.split(/\s+/).filter(Boolean).length;
}

function youtubeId(url) {
  const m = /(?:embed\/|youtu\.be\/|[?&]v=)([A-Za-z0-9_-]{11})/.exec(url ?? "");
  return m ? m[1] : undefined;
}

// ---------- Geração ----------
fs.mkdirSync(SAIDA_JSON, { recursive: true });
for (const velho of fs.readdirSync(SAIDA_JSON)) {
  if (velho.endsWith(".json")) fs.rmSync(path.join(SAIDA_JSON, velho));
}

const modulos = [];
const resumo = { pronta: 0, "so-video": 0, "em-producao": 0, "em-breve": 0 };

for (const { materia, sigla, dados } of MATERIAS) {
  for (const mod of dados.modulos) {
    const modulo = {
      id: `${sigla}-${mod.numero}`,
      materia,
      numero: mod.numero,
      titulo: String(mod.titulo).replace(/^Módulo \d+:\s*/, ""),
      descricao: mod.descricao ?? "",
      aulas: [],
    };
    for (const aula of mod.aulas ?? []) {
      const id = `${sigla}-${mod.numero}-${String(aula.numero).padStart(2, "0")}`;
      const origem = `${materia}-${mod.slug}-${aula.slug}`;
      const doPainel = painel[origem] ?? {};
      const arquivoCaptura = path.join(pastaCapturas, `${materia}--${mod.slug}--${aula.slug}.json`);
      const captura = fs.existsSync(arquivoCaptura) ? JSON.parse(fs.readFileSync(arquivoCaptura, "utf8")) : null;

      const youtube = youtubeId(doPainel.videoUrl) ?? youtubeId(captura?.videos?.[0]);
      const mp4 = VIDEOS_MP4.includes(id) ? `${id}.mp4` : undefined;
      const temVideo = Boolean(youtube || mp4);
      const pronta = doPainel.isDone === true && captura !== null;

      const estado = pronta ? "pronta" : temVideo ? "so-video" : EM_PRODUCAO.has(id) ? "em-producao" : "em-breve";
      resumo[estado]++;

      const item = {
        id,
        numero: aula.numero,
        // O título que o site antigo mostra (pode ter sido editado no painel); sem captura, o do arquivo.
        titulo: String(captura?.titulo || aula.titulo).replace(/^Aula \d+:\s*/, "").trim(),
        estado,
        origem,
      };
      if (temVideo) item.video = { ...(mp4 ? { mp4 } : {}), ...(youtube ? { youtube } : {}) };

      if (pronta) {
        const blocos = arrumarTitulos(captura.blocos.map((b) => limpar(trocarKatex(b))).filter(Boolean), item.titulo);
        const palavras = blocos.reduce((n, b) => n + contarPalavras(b), 0);
        item.minutosLeitura = Math.max(1, Math.round(palavras / PALAVRAS_POR_MINUTO));
        fs.writeFileSync(
          path.join(SAIDA_JSON, `${id}.json`),
          JSON.stringify({ id, titulo: item.titulo, origem, capturadoEm: captura.capturadoEm, blocos }),
        );
      }
      modulo.aulas.push(item);
    }
    modulos.push(modulo);
  }
}

const cabecalho = `// Gerado por scripts/aulas/gerar.mjs a partir do site antigo. Não edite à mão: rode o gerador de novo.
// Painel do site antigo publicado em ${site.updated_at}.
import type { Modulo } from "./tipos";

`;
fs.writeFileSync(SAIDA_TS, `${cabecalho}export const MODULOS: Modulo[] = ${JSON.stringify(modulos, null, 2)};\n`);

console.log(`Módulos: ${modulos.length}. Aulas: ${JSON.stringify(resumo)}.`);
console.log(`Texto publicado: ${fs.readdirSync(SAIDA_JSON).length} arquivos em ${path.relative(RAIZ, SAIDA_JSON)}.`);

// O tutor lê o texto das aulas (apps/api/src/ia/aulas.gerado.ts): os dois andam juntos.
const { gerarTextosTutor } = await import("./textos-tutor.mjs");
gerarTextosTutor();
