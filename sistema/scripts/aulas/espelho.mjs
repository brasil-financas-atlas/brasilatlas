/**
 * Espelho local do site antigo para capturar as aulas (passo 1 do LEIA-ME.md).
 *
 * Serve atlas-c2i.pages.dev em http://127.0.0.1:8765 e grava em <pasta> o que captura.js mandar
 * para POST /salvar. Como a página e o gravador estão na mesma origem, o navegador não bloqueia o envio.
 * Ao iniciar, também baixa a linha publicada do painel (estado "concluída" de cada aula), só leitura,
 * com a chave pública que o próprio site antigo usa (lida do JS dele, não fica neste repositório).
 *
 * Uso: node scripts/aulas/espelho.mjs <pasta-de-saida>
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const ORIGEM = "https://atlas-c2i.pages.dev";
const SUPABASE = "https://wvcjjwvauibsculmqhxi.supabase.co";
const PORTA = 8765;
const SALTAR = new Set(["content-encoding", "transfer-encoding", "connection", "content-length", "content-security-policy", "strict-transport-security"]);

const saida = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (!saida) {
  console.error("Uso: node scripts/aulas/espelho.mjs <pasta-de-saida>");
  process.exit(1);
}
fs.mkdirSync(saida, { recursive: true });

async function baixarPainel() {
  const html = await (await fetch(ORIGEM + "/")).text();
  const js = /src="(\/assets\/index-[^"]+\.js)"/.exec(html)?.[1];
  if (!js) throw new Error("não achei o JS do site antigo");
  const codigo = await (await fetch(ORIGEM + js)).text();
  const chave = /eyJ[\w-]+\.[\w-]+\.[\w-]+/.exec(codigo)?.[0];
  if (!chave) throw new Error("não achei a chave pública do painel");
  const r = await fetch(`${SUPABASE}/rest/v1/site_content?select=updated_at,data&id=eq.1`, {
    headers: { apikey: chave, Authorization: `Bearer ${chave}` },
  });
  if (!r.ok) throw new Error(`painel respondeu ${r.status}`);
  const linhas = await r.json();
  fs.writeFileSync(path.join(saida, "_site_content.json"), JSON.stringify(linhas));
  console.log(`Painel publicado em ${linhas[0]?.updated_at}: ${Object.keys(linhas[0]?.data?.lessons ?? {}).length} aulas com dados.`);
}

const servidor = http.createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/salvar") {
      const partes = [];
      let tamanho = 0;
      for await (const parte of req) {
        tamanho += parte.length;
        if (tamanho > 20_000_000) throw new Error("grande demais");
        partes.push(parte);
      }
      const dados = JSON.parse(Buffer.concat(partes).toString("utf8"));
      const nome = String(dados.arquivo ?? "").replace(/[^a-z0-9-]/g, "");
      if (!nome) {
        res.writeHead(400).end();
        return;
      }
      fs.writeFileSync(path.join(saida, `${nome}.json`), JSON.stringify(dados, null, 1));
      console.log("gravada", nome);
      res.writeHead(200).end("ok");
      return;
    }
    if (req.method !== "GET") {
      res.writeHead(405).end();
      return;
    }
    const r = await fetch(ORIGEM + req.url, { headers: { "accept-encoding": "identity" } });
    const corpo = Buffer.from(await r.arrayBuffer());
    const cabecalhos = {};
    r.headers.forEach((v, k) => {
      if (!SALTAR.has(k)) cabecalhos[k] = v;
    });
    res.writeHead(r.status, { ...cabecalhos, "content-length": corpo.length }).end(corpo);
  } catch (erro) {
    res.writeHead(500).end(String(erro));
  }
});

await baixarPainel();
servidor.listen(PORTA, "127.0.0.1", () => {
  console.log(`Espelho em http://127.0.0.1:${PORTA}/ . Abra no navegador e rode captura.js no console.`);
});
