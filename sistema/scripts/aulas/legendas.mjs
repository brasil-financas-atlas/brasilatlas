#!/usr/bin/env node
/*
 * Legendas dos vídeos das aulas.
 *
 * Fonte: apps/web/public/legendas/<id>.json, [{ s: início em segundos, e?: fim, t: fala }], transcritas no
 * computador com o Whisper (nenhum vídeo vai para fora) e conferidas à mão nas siglas.
 * Gera:
 *   apps/web/public/legendas/<id>.vtt       legenda do próprio player
 *   apps/web/src/trilhas/legendas.gerado.ts lista das aulas com transcrição
 *
 * Uso, na pasta sistema: node scripts/aulas/legendas.mjs
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PASTA = join(RAIZ, "apps/web/public/legendas");
const LISTA = join(RAIZ, "apps/web/src/trilhas/legendas.gerado.ts");

const dois = (n) => String(n).padStart(2, "0");
export const relogio = (seg) => {
  const ms = Math.round(seg * 1000);
  return `${dois(Math.floor(ms / 3600000))}:${dois(Math.floor(ms / 60000) % 60)}:${dois(Math.floor(ms / 1000) % 60)}.${String(ms % 1000).padStart(3, "0")}`;
};

/** Cada fala fica até a próxima começar, no máximo 8 segundos. */
export function paraVtt(falas) {
  const partes = falas.map((f, i) => {
    const prox = falas[i + 1]?.s ?? f.s + 8;
    const fim = Math.max(f.s + 0.5, Math.min(f.e ?? f.s + 8, prox, f.s + 12));
    return `${relogio(f.s)} --> ${relogio(fim)}\n${f.t.replace(/-->/g, "→").replace(/&/g, "&amp;").replace(/</g, "&lt;")}`;
  });
  return `WEBVTT\n\n${partes.join("\n\n")}\n`;
}

function principal() {
  const ids = readdirSync(PASTA).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
  for (const id of ids) {
    const falas = JSON.parse(readFileSync(join(PASTA, `${id}.json`), "utf8"));
    writeFileSync(join(PASTA, `${id}.vtt`), paraVtt(falas));
  }
  writeFileSync(
    LISTA,
    `/* Gerado por scripts/aulas/legendas.mjs. Não edite à mão. Aulas cujo vídeo tem transcrição em public/legendas. */\nexport const COM_LEGENDA: ReadonlySet<string> = new Set(${JSON.stringify(ids, null, 2)});\n`,
  );
  console.log(`Legendas: ${ids.length} vídeos (${ids.join(", ")}).`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) principal();
