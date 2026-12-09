/*
 * Servidor de TESTE da inteligência artificial do caderno, para uma máquina de desenvolvimento.
 * Sem banco e sem login: responde só às rotas de IA do caderno, usando os mesmos módulos do
 * servidor de verdade (src/ia). Escuta apenas em 127.0.0.1 e nunca vai para produção.
 *
 *   pnpm --filter @atlas/api teste-ia
 *
 * Variáveis (opcionais): IA_URL (padrão: o llama-server do protótipo Atlas Ink, porta 8081),
 * IA_MODELO, PORT (padrão 3000, o endereço que o Vite do aplicativo já encaminha em /v1).
 */
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { z } from "zod";
import { geradorProprio, motivoRecusa, type PedidoDica } from "./ia/dica-gerada.js";
import { leitorDeLetra, MAX_IMAGEM_BYTES, modeloProprio } from "./ia/leitura.js";
import { TIPOS_ERRO, dicaPronta } from "./dicas-prontas.js";

const url = process.env.IA_URL ?? "http://127.0.0.1:8081/v1/chat/completions";
const modelo = process.env.IA_MODELO;
const porta = Number(process.env.PORT ?? 3000);
const opcoes = { url, ...(modelo ? { modelo } : {}) };
const leitor = leitorDeLetra(modeloProprio(opcoes));
const gerador = geradorProprio(opcoes);

const PedidoDicaZ = z.object({
  enunciado: z.string().max(1000),
  linhas: z.array(z.string().max(300)).max(60),
  linha: z.number().int().min(1).max(60),
  tipoErro: z.enum(TIPOS_ERRO).nullable(),
});

const app = new Hono();

app.get("/v1/caderno/ia", (c) => c.json({ leitura: true, dicaGerada: true, teste: true }));

app.post("/v1/caderno/leitura", async (c) => {
  const tracos = Math.max(0, Math.min(500, Number(c.req.query("tracos") ?? 0) || 0));
  const png = new Uint8Array(await c.req.arrayBuffer());
  if (png.length === 0 || png.length > MAX_IMAGEM_BYTES) return c.json({ title: "Imagem inválida" }, 400);
  const inicio = performance.now();
  try {
    const latex = await leitor.lerLinha(png, tracos, c.req.raw.signal);
    console.log(`leitura  ${Math.round(performance.now() - inicio)} ms  ${tracos} traços  -> ${latex}`);
    return c.json({ latex });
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

serve({ fetch: app.fetch, port: porta, hostname: "127.0.0.1" }, (info) => {
  console.log(`servidor de teste da IA em http://127.0.0.1:${info.port} (modelo em ${url})`);
});
