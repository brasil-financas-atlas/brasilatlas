/**
 * Verifica que dist/_headers declara Content-Security-Policy com os hashes SHA-256 exatos
 * de todos os blocos <script> e <style> embutidos em dist/index.html (e sem 'unsafe-inline'
 * em script-src ou style-src-elem).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ_SISTEMA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function lerDirAlvo(argv) {
  const idx = argv.indexOf("--dir");
  if (idx !== -1 && argv[idx + 1]) {
    return path.resolve(argv[idx + 1]);
  }
  return path.join(RAIZ_SISTEMA, "apps", "web", "dist");
}

function sha256Base64(conteudo) {
  return crypto.createHash("sha256").update(conteudo, "utf8").digest("base64");
}

function extrairHashesInline(html) {
  const scripts = [];
  for (const m of html.matchAll(/<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    const corpo = (m[1] ?? "").replace(/\r\n?/g, "\n");
    if (corpo.length > 0) {
      scripts.push(`'sha256-${sha256Base64(corpo)}'`);
    }
  }

  const estilos = [];
  for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    const corpo = (m[1] ?? "").replace(/\r\n?/g, "\n");
    if (corpo.length > 0) {
      estilos.push(`'sha256-${sha256Base64(corpo)}'`);
    }
  }

  return { scripts, estilos };
}

function extrairDiretivasCsp(conteudoHeaders) {
  const linhas = conteudoHeaders.split(/\r?\n/);
  const csps = [];
  for (const linha of linhas) {
    const m = linha.match(/^\s*Content-Security-Policy:\s*(.+)$/i);
    if (!m) continue;
    const mapa = new Map();
    for (const trecho of m[1].split(";")) {
      const limpo = trecho.trim();
      if (!limpo) continue;
      const espaco = limpo.search(/\s/);
      const nome = (espaco === -1 ? limpo : limpo.slice(0, espaco)).toLowerCase();
      const valores = espaco === -1 ? [] : limpo.slice(espaco + 1).trim().split(/\s+/).filter(Boolean);
      mapa.set(nome, valores);
    }
    csps.push(mapa);
  }
  return csps;
}

const dirDist = lerDirAlvo(process.argv.slice(2));
const htmlPath = path.join(dirDist, "index.html");
const headersPath = path.join(dirDist, "_headers");
const erros = [];

if (!fs.existsSync(htmlPath)) {
  erros.push(`Arquivo ausente: ${htmlPath}`);
}
if (!fs.existsSync(headersPath)) {
  erros.push(`Arquivo ausente: ${headersPath}`);
}

if (erros.length === 0) {
  const html = fs.readFileSync(htmlPath, "utf8");
  const headers = fs.readFileSync(headersPath, "utf8");
  const { scripts, estilos } = extrairHashesInline(html);

  if (scripts.length === 0) {
    erros.push("dist/index.html não contém bloco <script> embutido para conferir hash na CSP.");
  }
  if (estilos.length === 0) {
    erros.push("dist/index.html não contém bloco <style> embutido para conferir hash na CSP.");
  }

  const csps = extrairDiretivasCsp(headers);
  if (csps.length === 0) {
    erros.push("dist/_headers não declara Content-Security-Policy.");
  } else {
    const csp = csps[0];
    const scriptSrc = csp.get("script-src");
    const styleSrc = csp.get("style-src");
    const styleSrcElem = csp.get("style-src-elem");

    if (!scriptSrc) {
      erros.push("Content-Security-Policy em dist/_headers não contém diretiva script-src.");
    } else {
      if (scriptSrc.includes("'unsafe-inline'")) {
        erros.push("script-src não pode usar 'unsafe-inline'.");
      }
      for (const hash of scripts) {
        if (!scriptSrc.includes(hash)) {
          erros.push(`script-src em dist/_headers não contém o hash do <script> embutido: ${hash}`);
        }
      }
    }

    if (!styleSrc && !styleSrcElem) {
      erros.push("Content-Security-Policy em dist/_headers não contém diretiva style-src nem style-src-elem.");
    } else {
      for (const [nome, valores] of [
        ["style-src", styleSrc],
        ["style-src-elem", styleSrcElem],
      ]) {
        if (!valores) continue;
        if (valores.includes("'unsafe-inline'")) {
          erros.push(`${nome} não pode usar 'unsafe-inline'.`);
        }
        for (const hash of estilos) {
          if (!valores.includes(hash)) {
            erros.push(`${nome} em dist/_headers não contém o hash do <style> embutido: ${hash}`);
          }
        }
      }
    }
  }

  if (erros.length === 0) {
    console.log(
      `OK: dist/_headers tem CSP com ${scripts.length} hash(es) de <script> e ${estilos.length} hash(es) de <style> embutidos.`,
    );
  }
}

if (erros.length > 0) {
  console.error("Erro na verificação da CSP em dist/_headers:");
  for (const erro of erros) {
    console.error(`  - ${erro}`);
  }
  process.exit(1);
}
