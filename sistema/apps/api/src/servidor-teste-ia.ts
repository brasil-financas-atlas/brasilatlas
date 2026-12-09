/*
 * Servidor de TESTE da inteligência artificial do caderno, para uma máquina de desenvolvimento.
 * Sem banco e sem login: responde só às rotas de IA do caderno, usando os mesmos módulos do
 * servidor de verdade (src/ia). Escuta apenas em 127.0.0.1 e nunca vai para produção.
 *
 *   pnpm --filter @atlas/api teste-ia
 *
 * Variáveis (opcionais): IA_URL (padrão: o llama-server do protótipo Atlas Ink, porta 8081),
 * IA_MODELO, PORT (padrão 3000, o endereço que o Vite do aplicativo já encaminha em /v1).
 * Um provedor de fora com a mesma interface (por exemplo a OpenRouter) também serve: IA_URL,
 * IA_MODELO, IA_CHAVE_ARQUIVO (arquivo com a chave, para ela não ficar na linha de comando) e
 * IA_MAX_TOKENS (modelos que raciocinam antes de responder precisam de uns 4000).
 *
 * Para mostrar a outras pessoas por um túnel (cloudflared), sem expor a placa de vídeo:
 * - SENHA_ARQUIVO: arquivo com uma senha compartilhada. Toda página e rota pede a senha antes;
 *   um cookie assinado lembra dela. Sem o arquivo, não há senha (só para uso na própria máquina).
 * - SITE: pasta do aplicativo já gerado (apps/web/dist), servida no mesmo endereço.
 */
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { geradorProprio, motivoRecusa, type PedidoDica } from "./ia/dica-gerada.js";
import { extrairPedidoLeitura, leitorDeLetra, MAX_IMAGEM_BYTES, modeloProprio } from "./ia/leitura.js";
import { TIPOS_ERRO, dicaPronta } from "./dicas-prontas.js";

const url = process.env.IA_URL ?? "http://127.0.0.1:8081/v1/chat/completions";
const modelo = process.env.IA_MODELO;
const porta = Number(process.env.PORT ?? 3000);
const chaveIA = process.env.IA_CHAVE_ARQUIVO ? readFileSync(process.env.IA_CHAVE_ARQUIVO, "utf-8").trim() : "";
const maxTokens = process.env.IA_MAX_TOKENS ? Number(process.env.IA_MAX_TOKENS) : undefined;
const opcoes = { url, ...(modelo ? { modelo } : {}), ...(chaveIA ? { chave: chaveIA } : {}), ...(maxTokens ? { maxTokens } : {}) };
const leitor = leitorDeLetra(modeloProprio(opcoes));
const gerador = geradorProprio(opcoes);

const PedidoDicaZ = z.object({
  enunciado: z.string().max(1000),
  linhas: z.array(z.string().max(300)).max(60),
  linha: z.number().int().min(1).max(60),
  tipoErro: z.enum(TIPOS_ERRO).nullable(),
});

const app = new Hono();

// ---------------------------------------------------------------- senha (para o túnel)
const senha = process.env.SENHA_ARQUIVO ? readFileSync(process.env.SENHA_ARQUIVO, "utf-8").trim() : "";
const COOKIE = "atlas_teste_ia";
const chave = createHash("sha256").update(`atlas-teste-ia:${senha}`).digest();
const ficha = createHmac("sha256", chave).update(senha).digest("hex");
const iguais = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const PAGINA_SENHA = (erro: string) => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Brasil Atlas: teste</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f6f5f1;color:#1d2433}
form{background:#fff;padding:2rem;border-radius:12px;box-shadow:0 2px 12px #0001;max-width:22rem;width:90%}
input,button{font:inherit;width:100%;padding:.7rem;margin-top:.8rem;box-sizing:border-box;border-radius:8px;border:1px solid #c9ccd3}
button{background:#13306b;color:#fff;border:0;font-weight:600}.erro{color:#a3271f;margin-top:.8rem}</style></head>
<body><form method="post" action="/entrar"><h1>Caderno do Brasil Atlas</h1><p>Versão de teste da inteligência artificial. Digite a senha que você recebeu.</p>
<input type="password" name="senha" autocomplete="current-password" autofocus required><button>Entrar</button>${erro}</form></body></html>`;

if (senha) {
  app.post("/entrar", async (c) => {
    const corpo = await c.req.parseBody();
    const dada = typeof corpo.senha === "string" ? corpo.senha.trim() : "";
    if (!iguais(dada, senha)) return c.html(PAGINA_SENHA('<p class="erro">Senha errada.</p>'), 401);
    setCookie(c, COOKIE, ficha, { httpOnly: true, sameSite: "Lax", secure: true, path: "/", maxAge: 60 * 60 * 24 * 30 });
    return c.redirect("/#/caderno");
  });
  app.use("*", async (c, next) => {
    if (iguais(getCookie(c, COOKIE) ?? "", ficha)) return next();
    if (c.req.path.startsWith("/v1/")) return c.json({ title: "Entre com a senha de novo (recarregue a página)." }, 401);
    return c.html(PAGINA_SENHA(""), 401);
  });
}

app.get("/v1/caderno/ia", (c) => c.json({ leitura: true, dicaGerada: true, teste: true }));

app.post("/v1/caderno/leitura", async (c) => {
  const tracos = Math.max(0, Math.min(500, Number(c.req.query("tracos") ?? 0) || 0));
  const corpo = new Uint8Array(await c.req.arrayBuffer());
  if (corpo.length === 0 || corpo.length > MAX_IMAGEM_BYTES) return c.json({ title: "Imagem inválida" }, 400);
  const pedido = extrairPedidoLeitura(corpo, c.req.header("content-type") ?? null);
  if (!pedido) return c.json({ title: "Imagem inválida" }, 400);
  const inicio = performance.now();
  try {
    const { latex, suspeita } = await leitor.lerLinhaComUso(pedido.png, tracos, c.req.raw.signal, pedido.contexto);
    console.log(`leitura  ${Math.round(performance.now() - inicio)} ms  ${tracos} traços${suspeita ? "  [suspeita]" : ""}  -> ${latex}`);
    return c.json(suspeita ? { latex, suspeita: true } : { latex });
  } catch (erro) {
    console.log(`leitura falhou: ${erro instanceof Error ? erro.message : erro}`);
    return c.json({ title: "O leitor não respondeu" }, 502);
  }
});

/* Dica do caderno livre: só no teste. No servidor de verdade a dica gerada existe só nas atividades. */
app.post("/v1/caderno/dica-teste", async (c) => {
  const r = PedidoDicaZ.safeParse(await c.req.json().catch(() => null));
  if (!r.success) return c.json({ title: "Pedido inválido" }, 400);
  const pedido: PedidoDica = r.data;
  const pronta = dicaPronta(pedido.tipoErro);
  const inicio = performance.now();
  try {
    const gerada = await gerador.gerar(pedido, AbortSignal.timeout(gerador.prazoMs ?? 20_000));
    const ms = Math.round(performance.now() - inicio);
    if (!gerada) {
      console.log(`dica     ${ms} ms  sem resposta útil -> pronta`);
      return c.json({ texto: pronta, origem: "pronta", recusa: "sem_resposta" });
    }
    const recusa = motivoRecusa(gerada.pergunta, { enunciado: pedido.enunciado, linhas: pedido.linhas, gabarito: null });
    console.log(`dica     ${ms} ms  ${recusa ? `RECUSADA (${recusa})` : "ok"}  -> ${gerada.pergunta}`);
    return c.json(recusa ? { texto: pronta, origem: "pronta", recusa, gerada: gerada.pergunta } : { texto: gerada.pergunta, origem: "gerada" });
  } catch (erro) {
    console.log(`dica falhou: ${erro instanceof Error ? erro.message : erro}`);
    return c.json({ texto: pronta, origem: "pronta", recusa: "falhou" });
  }
});

// ---------------------------------------------------------------- aplicativo gerado
if (process.env.SITE) {
  const raiz = relative(process.cwd(), resolve(process.env.SITE)).replace(/\\/g, "/");
  app.use("/*", serveStatic({ root: raiz }));
  app.get("*", serveStatic({ path: `${raiz}/index.html` }));
}

serve({ fetch: app.fetch, port: porta, hostname: "127.0.0.1" }, (info) => {
  console.log(`servidor de teste da IA em http://127.0.0.1:${info.port} (modelo em ${url})${senha ? ", com senha" : ""}${process.env.SITE ? ", servindo o site" : ""}`);
});
