import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

export interface RegraHeader {
  padrao: string;
  cabecalhos: Array<[nome: string, valor: string]>;
}

const MIME_POR_EXT: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".whl": "application/octet-stream",
  ".py": "text/x-python; charset=utf-8",
  ".ico": "image/x-icon",
};

/** Lê um arquivo `_headers` no formato da Cloudflare Pages. */
export function lerArquivoHeaders(caminho: string): RegraHeader[] {
  const linhas = fs.readFileSync(caminho, "utf8").split(/\r?\n/);
  const regras: RegraHeader[] = [];
  let atual: RegraHeader | null = null;

  for (const linha of linhas) {
    const limpa = linha.trim();
    if (!limpa || limpa.startsWith("#")) continue;

    if (!/^\s/.test(linha)) {
      atual = { padrao: limpa, cabecalhos: [] };
      regras.push(atual);
      continue;
    }

    if (!atual) continue;
    const sep = limpa.indexOf(":");
    if (sep <= 0) continue;
    const nome = limpa.slice(0, sep).trim();
    const valor = limpa.slice(sep + 1).trim();
    atual.cabecalhos.push([nome, valor]);
  }

  return regras;
}

function casaPadrao(padrao: string, pathname: string): boolean {
  if (padrao === "/*") return true;
  if (padrao.endsWith("/*")) {
    const prefixo = padrao.slice(0, -1); // mantém a barra final
    return pathname.startsWith(prefixo);
  }
  return pathname === padrao;
}

export function cabecalhosParaCaminho(regras: RegraHeader[], pathname: string): Map<string, string> {
  const resultado = new Map<string, string>();
  for (const regra of regras) {
    if (!casaPadrao(regra.padrao, pathname)) continue;
    for (const [nome, valor] of regra.cabecalhos) {
      resultado.set(nome, valor);
    }
  }
  return resultado;
}

export interface OpcoesServidor {
  pastaRaiz: string;
  arquivoHeaders?: string;
  estadoIa?: { leitura: boolean; dicaGerada: boolean; teste: boolean; foto: boolean };
}

export interface ServidorTeste {
  url: string;
  porta: number;
  regras: RegraHeader[];
  fechar: () => Promise<void>;
}

/**
 * Sobe um servidor HTTP local que serve uma pasta estática (`dist/` ou site institucional)
 * aplicando exatamente os cabeçalhos definidos no arquivo `_headers` da Cloudflare Pages.
 */
export async function iniciarServidorHeaders(opcoes: OpcoesServidor): Promise<ServidorTeste> {
  const pastaRaiz = path.resolve(opcoes.pastaRaiz);
  const caminhoHeaders = opcoes.arquivoHeaders ?? path.join(pastaRaiz, "_headers");
  const regras = lerArquivoHeaders(caminhoHeaders);
  const estadoIa = opcoes.estadoIa ?? { leitura: false, dicaGerada: false, teste: false, foto: false };

  const server = http.createServer((req, res) => {
    const urlBruta = req.url ?? "/";
    let pathname = "/";
    try {
      pathname = decodeURIComponent(urlBruta.split("?")[0] ?? "/");
    } catch {
      res.statusCode = 400;
      res.end("Caminho invalido");
      return;
    }

    for (const [nome, valor] of cabecalhosParaCaminho(regras, pathname)) {
      res.setHeader(nome, valor);
    }

    if (req.method === "GET" && pathname === "/v1/caderno/ia") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify(estadoIa));
      return;
    }

    if (pathname.startsWith("/v1/") || pathname.startsWith("/api/")) {
      res.statusCode = 503;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify({ erro: "indisponivel" }));
      return;
    }

    const relativo = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const destino = path.resolve(pastaRaiz, relativo);
    if (!destino.startsWith(pastaRaiz + path.sep) && destino !== pastaRaiz) {
      res.statusCode = 403;
      res.end("Proibido");
      return;
    }

    let arquivo = destino;
    if (fs.existsSync(arquivo) && fs.statSync(arquivo).isDirectory()) {
      arquivo = path.join(arquivo, "index.html");
    }

    if (!fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Nao encontrado");
      return;
    }

    const ext = path.extname(arquivo).toLowerCase();
    res.setHeader("Content-Type", MIME_POR_EXT[ext] ?? "application/octet-stream");
    res.setHeader("Content-Length", String(fs.statSync(arquivo).size));
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(arquivo).pipe(res);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const endereco = server.address() as AddressInfo;
  const porta = endereco.port;
  const url = `http://127.0.0.1:${porta}`;

  return {
    url,
    porta,
    regras,
    fechar: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
