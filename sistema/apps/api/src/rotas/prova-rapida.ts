import { createHash } from "node:crypto";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import type { Banco } from "../banco.js";
import { problema, respostaProblema } from "../problema.js";
import type { AmbienteApp } from "../tipos-app.js";

const json = <T extends z.ZodType>(schema: T) => ({ content: { "application/json": { schema } } });
const materia = z.enum(["matematica", "economia"]);
const nivel = z.enum(["fundamental_ii", "ensino_medio"]);
const tipo = z.enum(["objetiva", "aberta"]);
const falha = respostaProblema("Pedido inválido");
const indisponivel = respostaProblema("Banco de questões indisponível");

const QuestaoPublica = z.object({
  id: z.uuid(),
  ordem: z.number().int(),
  nivel,
  tipo,
  tema: z.string(),
  enunciado: z.string(),
  alternativas: z.array(z.string()).length(5).nullable(),
});

const EntradaGerar = z.object({ materia, semente: z.uuid() }).openapi("ProvaRapidaEntrada");
const SaidaGerar = z.object({ materia, questoes: z.array(QuestaoPublica).length(25) }).openapi("ProvaRapida");
const EntradaResultado = z
  .object({
    materia,
    questoes: z.array(z.object({ id: z.uuid(), resposta: z.string().max(1000) })).length(25),
  })
  .refine((entrada) => new Set(entrada.questoes.map((q) => q.id)).size === 25)
  .openapi("ProvaRapidaRespostas");
const SaidaResultado = z
  .object({
    acertos: z.number().int(),
    totalObjetivas: z.literal(20),
    abertasParaRevisar: z.literal(5),
    resultados: z.array(
      z.object({ id: z.uuid(), situacao: z.enum(["acertou", "errou", "em_branco", "revisar"]) }),
    ),
  })
  .openapi("ResultadoProvaRapida");

const rotaGerar = createRoute({
  method: "post",
  path: "/v1/provas-rapidas",
  tags: ["provas"],
  summary: "Sorteia 20 questões objetivas e 5 abertas do banco compartilhado",
  request: { body: { ...json(EntradaGerar), required: true } },
  responses: {
    200: { description: "Prova sorteada sem gabarito", ...json(SaidaGerar) },
    400: falha,
    503: indisponivel,
  },
});

const rotaResultado = createRoute({
  method: "post",
  path: "/v1/provas-rapidas/resultado",
  tags: ["provas"],
  summary: "Confere as questões objetivas sem armazenar as respostas",
  request: { body: { ...json(EntradaResultado), required: true } },
  responses: {
    200: { description: "Resultado da prova", ...json(SaidaResultado) },
    400: falha,
    503: indisponivel,
  },
});

type Questao = {
  id: string;
  nivel: "fundamental_ii" | "ensino_medio";
  tipo: "objetiva" | "aberta";
  tema: string;
  enunciado: string;
  alternativas: string[] | null;
};

function ordenarPorSemente<T extends { id: string }>(itens: T[], semente: string): T[] {
  return [...itens].sort((a, b) => {
    const chaveA = createHash("sha256").update(semente).update(a.id).digest("hex");
    const chaveB = createHash("sha256").update(semente).update(b.id).digest("hex");
    return chaveA.localeCompare(chaveB) || a.id.localeCompare(b.id);
  });
}

export function rotasProvaRapida(banco: Banco) {
  const app = new OpenAPIHono<AmbienteApp>();

  app.openapi(rotaGerar, async (c) => {
    const entrada = c.req.valid("json");
    const questoes = await banco
      .selectFrom("privado.prova_rapida_questoes")
      .select(["id", "nivel", "tipo", "tema", "enunciado", "alternativas"])
      .where("disciplina", "=", entrada.materia)
      .execute();
    const objetivas = ordenarPorSemente(questoes.filter((q) => q.tipo === "objetiva"), entrada.semente).slice(0, 20);
    const abertas = ordenarPorSemente(questoes.filter((q) => q.tipo === "aberta"), entrada.semente).slice(0, 5);
    if (objetivas.length !== 20 || abertas.length !== 5) {
      c.get("registro").error(
        { materia: entrada.materia, objetivas: objetivas.length, abertas: abertas.length },
        "banco da prova rápida insuficiente",
      );
      return problema(c, 503, "Banco de questões indisponível");
    }

    const sorteadas = ordenarPorSemente([...objetivas, ...abertas], `${entrada.semente}:ordem`).map((q, i) => ({
      ...q,
      ordem: i + 1,
    }));
    return c.json({ materia: entrada.materia, questoes: sorteadas }, 200);
  });

  app.openapi(rotaResultado, async (c) => {
    const entrada = c.req.valid("json");
    const ids = entrada.questoes.map((q) => q.id);
    const linhas = await banco
      .selectFrom("privado.prova_rapida_questoes")
      .select(["id", "tipo", "gabarito"])
      .where("disciplina", "=", entrada.materia)
      .where("id", "in", ids)
      .execute();
    const objetivas = linhas.filter((q) => q.tipo === "objetiva");
    const abertas = linhas.filter((q) => q.tipo === "aberta");
    if (linhas.length !== 25 || objetivas.length !== 20 || abertas.length !== 5) {
      return problema(c, 400, "As questões não correspondem a uma prova válida");
    }

    const porId = new Map(linhas.map((q) => [q.id, q]));
    const resultados: { id: string; situacao: "acertou" | "errou" | "em_branco" | "revisar" }[] = [];
    for (const { id, resposta } of entrada.questoes) {
      const questao = porId.get(id);
      if (!questao) return problema(c, 400, "As questões não correspondem a uma prova válida");
      const valor = resposta.trim().toUpperCase();
      if (questao.tipo === "objetiva" && valor && !["A", "B", "C", "D", "E"].includes(valor)) {
        return problema(c, 400, "Alternativa inválida");
      }
      const situacao: "acertou" | "errou" | "em_branco" | "revisar" =
        questao.tipo === "aberta"
          ? valor
            ? "revisar"
            : "em_branco"
          : !valor
            ? "em_branco"
            : valor === questao.gabarito
              ? "acertou"
              : "errou";
      resultados.push({ id, situacao });
    }

    return c.json(
      {
        acertos: resultados.filter((r) => r.situacao === "acertou").length,
        totalObjetivas: 20 as const,
        abertasParaRevisar: 5 as const,
        resultados,
      },
      200,
    );
  });

  return app;
}
