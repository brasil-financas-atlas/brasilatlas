import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import type { Banco } from "../banco.js";
import { exigirEscopo } from "../escopo.js";
import { extrairPedidoLeitura, MAX_IMAGEM_BYTES } from "../ia/leitura.js";
import { lerCorpoLimitado } from "../ia/seguranca-pages.js";
import { limitePorHora, type ServicosIA } from "../ia/servicos.js";
import { problema, respostaProblema } from "../problema.js";
import type { BuscarSessao } from "../sessao.js";
import type { AmbienteApp } from "../tipos-app.js";

/*
 * Inteligência artificial do caderno com caneta.
 * - GET /v1/caderno/ia: o que está ligado (o caderno só gera a imagem das linhas se a leitura estiver).
 * - POST /v1/caderno/leitura: a imagem PNG de uma linha pautada vira o LaTeX da linha.
 * Só para quem entrou (aluno ou adulto da escola): cada leitura custa. A imagem não é guardada.
 */

const rotaEstado = createRoute({
  method: "get",
  path: "/v1/caderno/ia",
  tags: ["caderno"],
  summary: "O que o caderno tem ligado de inteligência artificial",
  responses: {
    200: {
      description: "Estado",
      content: { "application/json": { schema: z.object({ leitura: z.boolean(), dicaGerada: z.boolean() }) } },
    },
  },
});

const rotaLeitura = createRoute({
  method: "post",
  path: "/v1/caderno/leitura",
  tags: ["caderno"],
  summary: "Lê a letra de uma linha do caderno (imagem PNG no corpo; traços de caneta em ?tracos=)",
  request: { query: z.object({ tracos: z.coerce.number().int().min(0).max(500).default(0) }) },
  responses: {
    200: {
      description: "LaTeX da linha (vazio se não há nada escrito)",
      content: { "application/json": { schema: z.object({ latex: z.string(), suspeita: z.boolean().optional() }) } },
    },
    400: respostaProblema("Imagem ausente ou fora do formato PNG"),
    401: respostaProblema("Entre para usar a leitura de letra"),
    413: respostaProblema("Imagem grande demais"),
    429: respostaProblema("Leituras demais nesta hora"),
    502: respostaProblema("O leitor não respondeu"),
    503: respostaProblema("Leitura de letra desligada"),
  },
});

export function rotasCaderno(banco: Banco, buscarSessao: BuscarSessao, ia: ServicosIA) {
  const app = new OpenAPIHono<AmbienteApp>();
  const permitir = limitePorHora(ia.leiturasPorHora);
  app.use("/v1/caderno/leitura", exigirEscopo(banco, buscarSessao));

  app.openapi(rotaEstado, (c) => c.json({ leitura: ia.leitor !== null, dicaGerada: ia.dica !== null }, 200));

  app.openapi(rotaLeitura, async (c) => {
    if (!ia.leitor) return problema(c, 503, "Leitura de letra desligada");
    const escopo = c.get("escopo");
    const { tracos } = c.req.valid("query");
    const tamanho = Number(c.req.header("content-length") ?? "0");
    if (Number.isFinite(tamanho) && tamanho > MAX_IMAGEM_BYTES) return problema(c, 413, "Imagem grande demais");
    const corpo = await lerCorpoLimitado(c.req.raw, MAX_IMAGEM_BYTES);
    if (corpo === null) return problema(c, 413, "Imagem grande demais");
    if (corpo.length === 0) {
      return problema(c, 400, "Mande a linha como imagem PNG");
    }
    const pedido = extrairPedidoLeitura(corpo, c.req.header("content-type") ?? null);
    if (!pedido) {
      return problema(c, 400, "Mande a linha como imagem PNG");
    }
    if (!permitir(escopo.pessoaId)) return problema(c, 429, "Leituras demais nesta hora. Digite a linha ou tente mais tarde.");
    try {
      // Se o aluno sair da página, o pedido é cancelado e o leitor para.
      if (ia.leitor.lerLinhaComUso) {
        const { latex, suspeita } = await ia.leitor.lerLinhaComUso(pedido.png, tracos, c.req.raw.signal, pedido.contexto);
        return c.json(suspeita ? { latex, suspeita: true } : { latex }, 200);
      }
      const latex = await ia.leitor.lerLinha(pedido.png, tracos, c.req.raw.signal, pedido.contexto);
      return c.json({ latex }, 200);
    } catch (erro) {
      c.get("registro").warn({ err: erro instanceof Error ? erro.message.slice(0, 120) : "erro", leitor: ia.leitor.nome }, "leitura falhou");
      return problema(c, 502, "O leitor de letra não respondeu. Digite a linha ou tente de novo.");
    }
  });

  return app;
}
