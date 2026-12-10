import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { sql } from "kysely";
import { comEscopo, type Banco, type LinhaGuardada, type Tx } from "../banco.js";
import { conferirFinal } from "../conferencia.js";
import { DICAS_PRONTAS, dicaPronta, TIPOS_ERRO, type TipoErro } from "../dicas-prontas.js";
import { exigirEscopo } from "../escopo.js";
import { problema, respostaProblema } from "../problema.js";
import type { BuscarSessao } from "../sessao.js";
import { motivoRecusa, PRAZO_DICA_MS } from "../ia/dica-gerada.js";
import { custoUsd } from "../ia/claude.js";
import { IA_DESLIGADA, type ServicosIA } from "../ia/servicos.js";
import type { AmbienteApp } from "../tipos-app.js";

/*
 * Atividades da turma (professor) e resolução no caderno (aluno).
 * docs/backend/09-atividades-painel-e-dicas.md, passo 1; decisões em sistema/docs/0005-atividades.md.
 *
 * Tudo passa pela segurança por linha: o professor só acha atividades das turmas em que
 * leciona; o aluno, as publicadas da própria turma. O gabarito (esquema privado) só é
 * lido depois de a questão ter sido achada pelas regras de app, e nunca volta ao aluno.
 */

const LIMITE_TENTATIVAS_FINAL = 20;

const json = <T extends z.ZodType>(schema: T) => ({ content: { "application/json": { schema } } });
const caminho = (nome: string) => z.uuid().openapi({ param: { name: nome, in: "path" } });
const semSessao = respostaProblema("Sem sessão");
const semPermissao = respostaProblema("Sem permissão");
const naoAchou = respostaProblema("Não encontrado");

const Situacao = z.enum(["rascunho", "publicada", "encerrada"]);
const TipoErroZ = z.enum(TIPOS_ERRO);
const data = z.iso.datetime({ offset: true });

const QuestaoEntrada = z.object({
  tema: z.string().trim().min(1).max(60).nullable().optional(),
  enunciado: z.string().trim().min(1).max(1000),
  gabarito: z.string().trim().min(1).max(200),
});

const AtividadeEntrada = z
  .object({
    titulo: z.string().trim().min(1).max(120),
    abreEm: data.nullable().optional(),
    fechaEm: data.nullable().optional(),
    questoes: z.array(QuestaoEntrada).min(1).max(30),
    publicar: z.boolean().optional(),
    // Dica escrita pela IA nesta atividade (doc 09, passo 2). Só vale com DICAS_IA ligado no servidor
    // e nunca nos anos iniciais (1º ao 5º ano), que recebem só a dica pronta.
    dicaGerada: z.boolean().optional(),
  })
  .refine((a) => !a.abreEm || !a.fechaEm || new Date(a.fechaEm) > new Date(a.abreEm), {
    message: "O prazo precisa ser depois da abertura",
  })
  .openapi("AtividadeEntrada");

const ResumoAtividade = z
  .object({
    id: z.uuid(),
    turmaId: z.uuid(),
    titulo: z.string(),
    situacao: Situacao,
    abreEm: z.string().nullable(),
    fechaEm: z.string().nullable(),
    questoes: z.number().int(),
    alunos: z.number().int(),
    conferidas: z.number().int(),
    criadaEm: z.string(),
  })
  .openapi("ResumoAtividade");

const QuestaoProfessor = z
  .object({ id: z.uuid(), ordem: z.number().int(), tema: z.string().nullable(), enunciado: z.string(), gabarito: z.string() })
  .openapi("QuestaoProfessor");

const AtividadeProfessor = z
  .object({
    id: z.uuid(),
    turmaId: z.uuid(),
    titulo: z.string(),
    situacao: Situacao,
    abreEm: z.string().nullable(),
    fechaEm: z.string().nullable(),
    dicaGerada: z.boolean(),
    questoes: z.array(QuestaoProfessor),
  })
  .openapi("AtividadeProfessor");

const SituacaoAluno = z.enum(["nao_comecou", "fazendo", "travou", "nao_confere", "conferida"]);

const Painel = z
  .object({
    atividade: z.object({ id: z.uuid(), titulo: z.string(), situacao: Situacao, fechaEm: z.string().nullable() }),
    questoes: z.array(z.object({ id: z.uuid(), ordem: z.number().int(), tema: z.string().nullable(), enunciado: z.string() })),
    alunos: z.array(
      z.object({
        pessoaId: z.uuid(),
        nome: z.string(),
        questoes: z.array(
          z.object({
            questaoId: z.uuid(),
            situacao: SituacaoAluno,
            tipoErro: TipoErroZ.nullable(),
            dicas: z.number().int(),
          }),
        ),
      }),
    ),
    errosComuns: z.array(
      z.object({ questaoId: z.uuid(), ordem: z.number().int(), tipoErro: TipoErroZ, nome: z.string(), alunos: z.number().int() }),
    ),
  })
  .openapi("PainelAtividade");

const LinhaZ = z.object({
  texto: z.string().max(300),
  estado: z.enum(["ok", "erro", "aviso", "indeciso", "inicio", "ilegivel", "vazia"]),
  tipo: TipoErroZ.nullable(),
});

const DicaVista = z.object({ linha: z.number().int(), tipoErro: z.string().nullable(), texto: z.string(), origem: z.enum(["pronta", "gerada"]), recusada: z.boolean(), mostradaEm: z.string() });

const ResolucaoProfessor = z
  .object({
    aluno: z.object({ pessoaId: z.uuid(), nome: z.string() }),
    questoes: z.array(
      z.object({
        questaoId: z.uuid(),
        ordem: z.number().int(),
        enunciado: z.string(),
        situacao: SituacaoAluno,
        linhas: z.array(LinhaZ),
        primeiraErrada: z.number().int().nullable(),
        tipoErro: TipoErroZ.nullable(),
        atualizadaEm: z.string().nullable(),
        dicas: z.array(DicaVista),
      }),
    ),
  })
  .openapi("ResolucaoProfessor");

const AtividadeAluno = z
  .object({
    id: z.uuid(),
    titulo: z.string(),
    situacao: Situacao,
    aberta: z.boolean(),
    abreEm: z.string().nullable(),
    fechaEm: z.string().nullable(),
    turma: z.string(),
    questoes: z.array(
      z.object({
        id: z.uuid(),
        ordem: z.number().int(),
        tema: z.string().nullable(),
        enunciado: z.string(),
        situacao: SituacaoAluno,
        versao: z.number().int(),
        linhas: z.array(LinhaZ),
      }),
    ),
  })
  .openapi("AtividadeAluno");

const ResumoAluno = z
  .object({
    id: z.uuid(),
    titulo: z.string(),
    turma: z.string(),
    aberta: z.boolean(),
    fechaEm: z.string().nullable(),
    questoes: z.number().int(),
    conferidas: z.number().int(),
    comecadas: z.number().int(),
  })
  .openapi("ResumoAtividadeAluno");

const SalvarResolucao = z
  .object({
    /** Versão que o aparelho tinha (0 se ainda não havia nada guardado). */
    versao: z.number().int().min(0),
    linhas: z.array(LinhaZ).max(60),
  })
  .openapi("SalvarResolucao");

// ---------------------------------------------------------------- rotas do professor

const rotaListar = createRoute({
  method: "get",
  path: "/v1/escola/turmas/{id}/atividades",
  tags: ["atividades"],
  summary: "Atividades da turma, com quantos alunos já conferiram",
  request: { params: z.object({ id: caminho("id") }) },
  responses: {
    200: { description: "Atividades", ...json(z.object({ atividades: z.array(ResumoAtividade) })) },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
  },
});

const rotaCriar = createRoute({
  method: "post",
  path: "/v1/escola/turmas/{id}/atividades",
  tags: ["atividades"],
  summary: "Cria uma atividade (rascunho, ou já publicada) para a turma em que a pessoa leciona",
  request: { params: z.object({ id: caminho("id") }), body: { ...json(AtividadeEntrada), required: true } },
  responses: {
    201: { description: "Atividade criada", ...json(AtividadeProfessor) },
    400: respostaProblema("Pedido inválido"),
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
  },
});

const rotaVer = createRoute({
  method: "get",
  path: "/v1/escola/atividades/{id}",
  tags: ["atividades"],
  summary: "A atividade com as questões e os gabaritos (só para a equipe)",
  request: { params: z.object({ id: caminho("id") }) },
  responses: {
    200: { description: "Atividade", ...json(AtividadeProfessor) },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
  },
});

const rotaEditar = createRoute({
  method: "put",
  path: "/v1/escola/atividades/{id}",
  tags: ["atividades"],
  summary: "Troca título, datas e questões de um rascunho",
  request: { params: z.object({ id: caminho("id") }), body: { ...json(AtividadeEntrada), required: true } },
  responses: {
    200: { description: "Atividade", ...json(AtividadeProfessor) },
    400: respostaProblema("Pedido inválido"),
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
    409: respostaProblema("Só rascunho pode ser editado"),
  },
});

const rotaSituacao = createRoute({
  method: "post",
  path: "/v1/escola/atividades/{id}/situacao",
  tags: ["atividades"],
  summary: "Publica, encerra ou reabre a atividade",
  request: {
    params: z.object({ id: caminho("id") }),
    body: { ...json(z.object({ situacao: z.enum(["publicada", "encerrada"]) })), required: true },
  },
  responses: {
    200: { description: "Atividade", ...json(AtividadeProfessor) },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
  },
});

const rotaApagar = createRoute({
  method: "delete",
  path: "/v1/escola/atividades/{id}",
  tags: ["atividades"],
  summary: "Apaga um rascunho (publicada se encerra, para não sumir com o trabalho dos alunos)",
  request: { params: z.object({ id: caminho("id") }) },
  responses: {
    204: { description: "Apagada" },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
    409: respostaProblema("Só rascunho pode ser apagado"),
  },
});

const rotaPainel = createRoute({
  method: "get",
  path: "/v1/escola/atividades/{id}/painel",
  tags: ["atividades"],
  summary: "Painel da turma: situação de cada aluno em cada questão e os erros mais comuns",
  request: { params: z.object({ id: caminho("id") }) },
  responses: {
    200: { description: "Painel (indicação, não nota)", ...json(Painel) },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
  },
});

const rotaResolucao = createRoute({
  method: "get",
  path: "/v1/escola/atividades/{id}/alunos/{alunoId}",
  tags: ["atividades"],
  summary: "A resolução de um aluno, linha por linha, com as dicas que ele viu",
  request: { params: z.object({ id: caminho("id"), alunoId: caminho("alunoId") }) },
  responses: {
    200: { description: "Resolução", ...json(ResolucaoProfessor) },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
  },
});

// ---------------------------------------------------------------- rotas do aluno

const rotaParaFazer = createRoute({
  method: "get",
  path: "/v1/aluno/atividades",
  tags: ["atividades"],
  summary: "Atividades da turma do aluno (abertas primeiro)",
  responses: {
    200: { description: "Atividades", ...json(z.object({ atividades: z.array(ResumoAluno) })) },
    401: semSessao,
    403: semPermissao,
  },
});

const rotaAtividadeAluno = createRoute({
  method: "get",
  path: "/v1/aluno/atividades/{id}",
  tags: ["atividades"],
  summary: "A atividade com as questões (sem gabarito) e o que o aluno já escreveu",
  request: { params: z.object({ id: caminho("id") }) },
  responses: {
    200: { description: "Atividade", ...json(AtividadeAluno) },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
  },
});

const rotaSalvar = createRoute({
  method: "put",
  path: "/v1/aluno/questoes/{id}/resolucao",
  tags: ["atividades"],
  summary: "Guarda o que o aluno escreveu. Recusa (409) se o servidor já tem uma versão mais nova.",
  request: { params: z.object({ id: caminho("id") }), body: { ...json(SalvarResolucao), required: true } },
  responses: {
    200: { description: "Guardado", ...json(z.object({ versao: z.number().int() })) },
    401: semSessao,
    403: respostaProblema("A atividade não está aberta"),
    404: naoAchou,
    409: {
      description: "Outro aparelho guardou uma versão mais nova",
      ...json(z.object({ versao: z.number().int(), linhas: z.array(LinhaZ) })),
    },
  },
});

const rotaTerminar = createRoute({
  method: "post",
  path: "/v1/aluno/questoes/{id}/terminar",
  tags: ["atividades"],
  summary: "Confere a resposta final no servidor. Devolve só se confere; o gabarito nunca vem.",
  request: {
    params: z.object({ id: caminho("id") }),
    body: { ...json(z.object({ resposta: z.string().trim().min(1).max(300) })), required: true },
  },
  responses: {
    200: { description: "Resultado", ...json(z.object({ final: z.enum(["confere", "nao_confere"]) })) },
    401: semSessao,
    403: respostaProblema("A atividade não está aberta"),
    404: naoAchou,
    409: respostaProblema("Guarde a resolução antes de terminar"),
    429: respostaProblema("Tentativas demais nesta questão"),
  },
});

const rotaDica = createRoute({
  method: "post",
  path: "/v1/aluno/questoes/{id}/dica",
  tags: ["atividades"],
  summary: "Dica para a linha errada (ou ajuda sem erro). Fica registrada para o professor.",
  request: {
    params: z.object({ id: caminho("id") }),
    body: {
      ...json(z.object({ linha: z.number().int().min(1).max(60), tipoErro: TipoErroZ.nullable() })),
      required: true,
    },
  },
  responses: {
    200: { description: "Dica", ...json(z.object({ texto: z.string(), origem: z.enum(["pronta", "gerada"]) })) },
    401: semSessao,
    403: respostaProblema("A atividade não está aberta"),
    404: naoAchou,
    409: respostaProblema("Guarde a resolução antes de pedir dica"),
  },
});

// ---------------------------------------------------------------- ajudantes

const iso = (d: Date | null) => (d ? d.toISOString() : null);

const aberta = (a: { situacao: string; abre_em: Date | null; fecha_em: Date | null }, agora = new Date()) =>
  a.situacao === "publicada" && (!a.abre_em || a.abre_em <= agora) && (!a.fecha_em || a.fecha_em > agora);

function situacaoDe(r: { primeira_errada: number | null; final: string | null } | undefined): z.infer<typeof SituacaoAluno> {
  if (!r) return "nao_comecou";
  if (r.primeira_errada) return "travou";
  if (r.final === "confere") return "conferida";
  if (r.final === "nao_confere") return "nao_confere";
  return "fazendo";
}

const tipoOuNulo = (t: string | null) => ((TIPOS_ERRO as readonly string[]).includes(t ?? "") ? (t as TipoErro) : null);

/** Para comparar linhas: o banco (jsonb) devolve as chaves em outra ordem. */
const canonico = (linhas: LinhaGuardada[]) => JSON.stringify(linhas.map((l) => [l.texto, l.estado, l.tipo ?? null]));

/** Primeira linha marcada como errada e o tipo do erro, calculados a partir das linhas. */
function primeiroErro(linhas: LinhaGuardada[]) {
  const i = linhas.findIndex((l) => l.estado === "erro");
  return i < 0 ? { primeira_errada: null, tipo_erro: null } : { primeira_errada: i + 1, tipo_erro: tipoOuNulo(linhas[i]!.tipo) };
}

/** A atividade com questões e gabaritos, se a pessoa a vê pelas regras de app. */
async function carregarAtividade(tx: Tx, id: string) {
  const a = await tx
    .selectFrom("app.atividades")
    .select(["id", "turma_id", "titulo", "situacao", "abre_em", "fecha_em", "dica_gerada"])
    .where("id", "=", id)
    .executeTakeFirst();
  if (!a) return null;
  const questoes = await tx
    .selectFrom("app.questoes")
    .select(["id", "ordem", "tema", "enunciado"])
    .where("atividade_id", "=", id)
    .orderBy("ordem")
    .execute();
  // A questão já foi achada pelas regras de app; só então o gabarito é lido.
  const gabaritos = questoes.length
    ? await tx
        .selectFrom("privado.gabaritos")
        .select(["questao_id", "gabarito"])
        .where("questao_id", "in", questoes.map((q) => q.id))
        .execute()
    : [];
  const porQuestao = new Map(gabaritos.map((g) => [g.questao_id, g.gabarito]));
  return {
    id: a.id,
    turmaId: a.turma_id,
    titulo: a.titulo,
    situacao: a.situacao,
    abreEm: iso(a.abre_em),
    fechaEm: iso(a.fecha_em),
    dicaGerada: a.dica_gerada,
    questoes: questoes.map((q) => ({ ...q, gabarito: porQuestao.get(q.id) ?? "" })),
  };
}

async function gravarQuestoes(tx: Tx, escolaId: string, atividadeId: string, questoes: z.infer<typeof QuestaoEntrada>[]) {
  await tx.deleteFrom("app.questoes").where("atividade_id", "=", atividadeId).execute();
  for (const [i, q] of questoes.entries()) {
    const nova = await tx
      .insertInto("app.questoes")
      .values({ escola_id: escolaId, atividade_id: atividadeId, ordem: i + 1, tema: q.tema ?? null, enunciado: q.enunciado })
      .returning("id")
      .executeTakeFirstOrThrow();
    await tx
      .insertInto("privado.gabaritos")
      .values({ questao_id: nova.id, escola_id: escolaId, atividade_id: atividadeId, gabarito: q.gabarito })
      .execute();
  }
}

/** A questão, com a atividade, se o aluno a vê (atividade publicada ou encerrada da turma dele). */
const questaoDoAluno = (tx: Tx, questaoId: string) =>
  tx
    .selectFrom("app.questoes as q")
    .innerJoin("app.atividades as a", "a.id", "q.atividade_id")
    .select(["q.id", "q.atividade_id", "q.enunciado", "a.turma_id", "a.situacao", "a.abre_em", "a.fecha_em", "a.dica_gerada"])
    .where("q.id", "=", questaoId)
    .executeTakeFirst();

const minhaResolucao = (tx: Tx, questaoId: string, alunoId: string) =>
  tx
    .selectFrom("app.resolucoes")
    .select(["id", "turma_id", "versao", "linhas", "final", "tentativas_final"])
    .where("questao_id", "=", questaoId)
    .where("aluno_id", "=", alunoId)
    .executeTakeFirst();

// ---------------------------------------------------------------- rotas

export function rotasAtividades(banco: Banco, buscarSessao: BuscarSessao, ia: ServicosIA = IA_DESLIGADA) {
  const app = new OpenAPIHono<AmbienteApp>();
  const equipe = exigirEscopo(banco, buscarSessao, ["direcao", "professor"]);
  const aluno = exigirEscopo(banco, buscarSessao, ["aluno"]);
  app.use("/v1/escola/turmas/:id/atividades", equipe);
  app.use("/v1/escola/atividades/*", equipe);
  app.use("/v1/aluno/atividades", aluno);
  app.use("/v1/aluno/atividades/*", aluno);
  app.use("/v1/aluno/questoes/*", aluno);

  app.openapi(rotaListar, async (c) => {
    const { id } = c.req.valid("param");
    const r = await comEscopo(banco, c.get("escopo"), async (tx) => {
      const turma = await tx.selectFrom("app.turmas").select("id").where("id", "=", id).executeTakeFirst();
      if (!turma) return null;
      const alunos = await tx
        .selectFrom("app.alunos_turma")
        .select((eb) => eb.fn.countAll<string>().as("n"))
        .where("turma_id", "=", id)
        .where("situacao", "=", "ativo")
        .executeTakeFirstOrThrow();
      const atividades = await tx
        .selectFrom("app.atividades as a")
        .select((eb) => [
          "a.id",
          "a.turma_id",
          "a.titulo",
          "a.situacao",
          "a.abre_em",
          "a.fecha_em",
          "a.criada_em",
          eb.selectFrom("app.questoes as q").select(eb.fn.countAll<string>().as("n")).whereRef("q.atividade_id", "=", "a.id").as("questoes"),
          eb
            .selectFrom("app.resolucoes as r")
            .select(eb.fn.countAll<string>().as("n"))
            .whereRef("r.atividade_id", "=", "a.id")
            .where("r.final", "=", "confere")
            .as("conferidas"),
        ])
        .where("a.turma_id", "=", id)
        .orderBy("a.criada_em", "desc")
        .limit(200)
        .execute();
      return atividades.map((a) => ({
        id: a.id,
        turmaId: a.turma_id,
        titulo: a.titulo,
        situacao: a.situacao,
        abreEm: iso(a.abre_em),
        fechaEm: iso(a.fecha_em),
        questoes: Number(a.questoes ?? 0),
        alunos: Number(alunos.n),
        conferidas: Number(a.conferidas ?? 0),
        criadaEm: a.criada_em.toISOString(),
      }));
    });
    if (!r) return problema(c, 404, "Turma não encontrada");
    return c.json({ atividades: r }, 200);
  });

  app.openapi(rotaCriar, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const dados = c.req.valid("json");
    const r = await comEscopo(banco, escopo, async (tx) => {
      const turma = await tx.selectFrom("app.turmas").select("id").where("id", "=", id).executeTakeFirst();
      if (!turma) return { erro: 404 as const };
      // Só quem leciona na turma cria (a direção vê a turma, mas não é autora de atividade).
      const leciona = await sql<{ ok: boolean }>`select app.leciona(${id}::uuid) as ok`.execute(tx);
      if (!leciona.rows[0]?.ok) return { erro: 403 as const };
      const nova = await tx
        .insertInto("app.atividades")
        .values({
          escola_id: escopo.escolaId,
          turma_id: id,
          autor_id: escopo.pessoaId,
          titulo: dados.titulo,
          abre_em: dados.abreEm ? new Date(dados.abreEm) : null,
          fecha_em: dados.fechaEm ? new Date(dados.fechaEm) : null,
          dica_gerada: dados.dicaGerada ?? false,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      await gravarQuestoes(tx, escopo.escolaId, nova.id, dados.questoes);
      if (dados.publicar) {
        await tx.updateTable("app.atividades").set({ situacao: "publicada", atualizada_em: new Date() }).where("id", "=", nova.id).execute();
      }
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: dados.publicar ? "atividade_publicada" : "atividade_criada", alvo: nova.id })
        .execute();
      return { atividade: (await carregarAtividade(tx, nova.id))! };
    });
    if ("erro" in r) return r.erro === 404 ? problema(c, 404, "Turma não encontrada") : problema(c, 403, "Só quem leciona na turma cria atividades");
    return c.json(r.atividade, 201);
  });

  app.openapi(rotaVer, async (c) => {
    const { id } = c.req.valid("param");
    const r = await comEscopo(banco, c.get("escopo"), (tx) => carregarAtividade(tx, id));
    if (!r) return problema(c, 404, "Atividade não encontrada");
    return c.json(r, 200);
  });

  app.openapi(rotaEditar, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const dados = c.req.valid("json");
    const r = await comEscopo(banco, escopo, async (tx) => {
      const a = await tx.selectFrom("app.atividades").select(["id", "situacao"]).where("id", "=", id).executeTakeFirst();
      if (!a) return { erro: 404 as const };
      if (a.situacao !== "rascunho") return { erro: 409 as const };
      const mudou = await tx
        .updateTable("app.atividades")
        .set({
          titulo: dados.titulo,
          abre_em: dados.abreEm ? new Date(dados.abreEm) : null,
          fecha_em: dados.fechaEm ? new Date(dados.fechaEm) : null,
          dica_gerada: dados.dicaGerada ?? false,
          atualizada_em: new Date(),
        })
        .where("id", "=", id)
        .executeTakeFirst();
      // A regra atividades_alterar decide: a direção vê, mas só quem leciona (ou a direção) altera.
      if (mudou.numUpdatedRows === 0n) return { erro: 404 as const };
      // As questões mudam enquanto ainda é rascunho (a regra questoes_gravar exige); depois publica.
      await gravarQuestoes(tx, escopo.escolaId, id, dados.questoes);
      if (dados.publicar) {
        await tx.updateTable("app.atividades").set({ situacao: "publicada" }).where("id", "=", id).execute();
      }
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: dados.publicar ? "atividade_publicada" : "atividade_editada", alvo: id })
        .execute();
      return { atividade: (await carregarAtividade(tx, id))! };
    });
    if ("erro" in r) return r.erro === 404 ? problema(c, 404, "Atividade não encontrada") : problema(c, 409, "Só rascunho pode ser editado");
    return c.json(r.atividade, 200);
  });

  app.openapi(rotaSituacao, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const { situacao } = c.req.valid("json");
    const r = await comEscopo(banco, escopo, async (tx) => {
      const mudou = await tx
        .updateTable("app.atividades")
        .set({ situacao, atualizada_em: new Date() })
        .where("id", "=", id)
        .executeTakeFirst();
      if (mudou.numUpdatedRows === 0n) return null;
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: situacao === "publicada" ? "atividade_publicada" : "atividade_encerrada", alvo: id })
        .execute();
      return carregarAtividade(tx, id);
    });
    if (!r) return problema(c, 404, "Atividade não encontrada");
    return c.json(r, 200);
  });

  app.openapi(rotaApagar, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const r = await comEscopo(banco, escopo, async (tx) => {
      const a = await tx.selectFrom("app.atividades").select("situacao").where("id", "=", id).executeTakeFirst();
      if (!a) return 404;
      if (a.situacao !== "rascunho") return 409;
      const apagou = await tx.deleteFrom("app.atividades").where("id", "=", id).executeTakeFirst();
      if (apagou.numDeletedRows === 0n) return 404;
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: "atividade_apagada", alvo: id })
        .execute();
      return 204;
    });
    if (r === 404) return problema(c, 404, "Atividade não encontrada");
    if (r === 409) return problema(c, 409, "Só rascunho pode ser apagado");
    return c.body(null, 204);
  });

  app.openapi(rotaPainel, async (c) => {
    const { id } = c.req.valid("param");
    const r = await comEscopo(banco, c.get("escopo"), async (tx) => {
      const a = await tx
        .selectFrom("app.atividades")
        .select(["id", "turma_id", "titulo", "situacao", "fecha_em"])
        .where("id", "=", id)
        .executeTakeFirst();
      if (!a) return null;
      const questoes = await tx
        .selectFrom("app.questoes")
        .select(["id", "ordem", "tema", "enunciado"])
        .where("atividade_id", "=", id)
        .orderBy("ordem")
        .execute();
      const alunos = await tx
        .selectFrom("app.alunos_turma as at")
        .innerJoin("app.pessoas as p", "p.id", "at.pessoa_id")
        .select(["p.id", "p.nome"])
        .where("at.turma_id", "=", a.turma_id)
        .where("at.situacao", "=", "ativo")
        .orderBy("p.nome")
        .limit(500)
        .execute();
      const resolucoes = await tx
        .selectFrom("app.resolucoes")
        .select(["id", "aluno_id", "questao_id", "primeira_errada", "tipo_erro", "final"])
        .where("atividade_id", "=", id)
        .execute();
      const dicas = await tx
        .selectFrom("app.dicas_mostradas as d")
        .innerJoin("app.resolucoes as r", "r.id", "d.resolucao_id")
        .select(["r.questao_id", "d.aluno_id", "d.tipo_erro", "d.resolucao_id"])
        .where("r.atividade_id", "=", id)
        // A dica gerada que o filtro recusou não foi vista pelo aluno (ele viu a pronta, registrada à parte).
        .where("d.recusada", "=", false)
        .execute();
      return { a, questoes, alunos, resolucoes, dicas };
    });
    if (!r) return problema(c, 404, "Atividade não encontrada");

    const porChave = new Map(r.resolucoes.map((x) => [`${x.aluno_id}|${x.questao_id}`, x]));
    const dicasPorResolucao = new Map<string, number>();
    for (const d of r.dicas) dicasPorResolucao.set(d.resolucao_id, (dicasPorResolucao.get(d.resolucao_id) ?? 0) + 1);

    // Erros mais comuns: pelo registro das dicas (pega também o erro que o aluno já corrigiu).
    const contagem = new Map<string, Set<string>>();
    for (const d of r.dicas) {
      const tipo = tipoOuNulo(d.tipo_erro);
      if (!tipo) continue;
      const chave = `${d.questao_id}|${tipo}`;
      if (!contagem.has(chave)) contagem.set(chave, new Set());
      contagem.get(chave)!.add(d.aluno_id);
    }
    const ordemDe = new Map(r.questoes.map((q) => [q.id, q.ordem]));
    const errosComuns = [...contagem.entries()]
      .map(([chave, alunos]) => {
        const [questaoId = "", tipo = ""] = chave.split("|");
        const tipoErro = tipo as TipoErro;
        return { questaoId, ordem: ordemDe.get(questaoId) ?? 0, tipoErro, nome: DICAS_PRONTAS[tipoErro].nome, alunos: alunos.size };
      })
      .sort((x, y) => y.alunos - x.alunos || x.ordem - y.ordem)
      .slice(0, 8);

    return c.json(
      {
        atividade: { id: r.a.id, titulo: r.a.titulo, situacao: r.a.situacao, fechaEm: iso(r.a.fecha_em) },
        questoes: r.questoes,
        alunos: r.alunos.map((p) => ({
          pessoaId: p.id,
          nome: p.nome,
          questoes: r.questoes.map((q) => {
            const res = porChave.get(`${p.id}|${q.id}`);
            return {
              questaoId: q.id,
              situacao: situacaoDe(res),
              tipoErro: res ? tipoOuNulo(res.tipo_erro) : null,
              dicas: res ? (dicasPorResolucao.get(res.id) ?? 0) : 0,
            };
          }),
        })),
        errosComuns,
      },
      200,
    );
  });

  app.openapi(rotaResolucao, async (c) => {
    const escopo = c.get("escopo");
    const { id, alunoId } = c.req.valid("param");
    const r = await comEscopo(banco, escopo, async (tx) => {
      const a = await tx.selectFrom("app.atividades").select(["id", "turma_id"]).where("id", "=", id).executeTakeFirst();
      if (!a) return null;
      // O aluno precisa ser da turma da atividade (e visível para a pessoa do pedido).
      const pessoa = await tx
        .selectFrom("app.alunos_turma as at")
        .innerJoin("app.pessoas as p", "p.id", "at.pessoa_id")
        .select(["p.id", "p.nome"])
        .where("at.turma_id", "=", a.turma_id)
        .where("at.pessoa_id", "=", alunoId)
        .executeTakeFirst();
      if (!pessoa) return null;
      const questoes = await tx
        .selectFrom("app.questoes")
        .select(["id", "ordem", "enunciado"])
        .where("atividade_id", "=", id)
        .orderBy("ordem")
        .execute();
      const resolucoes = await tx
        .selectFrom("app.resolucoes")
        .select(["id", "questao_id", "linhas", "primeira_errada", "tipo_erro", "final", "atualizada_em"])
        .where("atividade_id", "=", id)
        .where("aluno_id", "=", alunoId)
        .execute();
      const dicas = resolucoes.length
        ? await tx
            .selectFrom("app.dicas_mostradas")
            .select(["resolucao_id", "linha", "tipo_erro", "texto", "origem", "recusada", "mostrada_em"])
            .where("resolucao_id", "in", resolucoes.map((x) => x.id))
            .orderBy("mostrada_em")
            .execute()
        : [];
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: "resolucao_vista", alvo: alunoId })
        .execute();
      return { pessoa, questoes, resolucoes, dicas };
    });
    if (!r) return problema(c, 404, "Não encontrado");
    const porQuestao = new Map(r.resolucoes.map((x) => [x.questao_id, x]));
    return c.json(
      {
        aluno: { pessoaId: r.pessoa.id, nome: r.pessoa.nome },
        questoes: r.questoes.map((q) => {
          const res = porQuestao.get(q.id);
          return {
            questaoId: q.id,
            ordem: q.ordem,
            enunciado: q.enunciado,
            situacao: situacaoDe(res),
            linhas: (res?.linhas ?? []) as z.infer<typeof LinhaZ>[],
            primeiraErrada: res?.primeira_errada ?? null,
            tipoErro: res ? tipoOuNulo(res.tipo_erro) : null,
            atualizadaEm: res ? res.atualizada_em.toISOString() : null,
            dicas: r.dicas
              .filter((d) => d.resolucao_id === res?.id)
              .map((d) => ({ linha: d.linha, tipoErro: d.tipo_erro, texto: d.texto, origem: d.origem, recusada: d.recusada, mostradaEm: d.mostrada_em.toISOString() })),
          };
        }),
      },
      200,
    );
  });

  // ---------------------------------------------------------------- aluno

  app.openapi(rotaParaFazer, async (c) => {
    const escopo = c.get("escopo");
    const r = await comEscopo(banco, escopo, async (tx) => {
      // A regra atividades_ler só mostra ao aluno as publicadas e encerradas da turma dele.
      const atividades = await tx
        .selectFrom("app.atividades as a")
        .innerJoin("app.turmas as t", "t.id", "a.turma_id")
        .select((eb) => [
          "a.id",
          "a.titulo",
          "a.situacao",
          "a.abre_em",
          "a.fecha_em",
          "t.nome as turma",
          eb.selectFrom("app.questoes as q").select(eb.fn.countAll<string>().as("n")).whereRef("q.atividade_id", "=", "a.id").as("questoes"),
        ])
        .orderBy("a.criada_em", "desc")
        .limit(100)
        .execute();
      const minhas = await tx
        .selectFrom("app.resolucoes")
        .select(["atividade_id", "final"])
        .where("aluno_id", "=", escopo.pessoaId)
        .execute();
      return { atividades, minhas };
    });
    const agora = new Date();
    const lista = r.atividades
      .filter((a) => !a.abre_em || a.abre_em <= agora)
      .map((a) => {
        const minhas = r.minhas.filter((m) => m.atividade_id === a.id);
        return {
          id: a.id,
          titulo: a.titulo,
          turma: a.turma,
          aberta: aberta(a, agora),
          fechaEm: iso(a.fecha_em),
          questoes: Number(a.questoes ?? 0),
          conferidas: minhas.filter((m) => m.final === "confere").length,
          comecadas: minhas.length,
        };
      })
      // Abertas primeiro; entre elas, o prazo mais perto.
      .sort((x, y) => Number(y.aberta) - Number(x.aberta) || (x.fechaEm ?? "9").localeCompare(y.fechaEm ?? "9"));
    return c.json({ atividades: lista }, 200);
  });

  app.openapi(rotaAtividadeAluno, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const r = await comEscopo(banco, escopo, async (tx) => {
      const a = await tx
        .selectFrom("app.atividades as a")
        .innerJoin("app.turmas as t", "t.id", "a.turma_id")
        .select(["a.id", "a.titulo", "a.situacao", "a.abre_em", "a.fecha_em", "t.nome as turma"])
        .where("a.id", "=", id)
        .executeTakeFirst();
      if (!a || (a.abre_em && a.abre_em > new Date())) return null;
      // Sem gabarito: só colunas de app.questoes.
      const questoes = await tx
        .selectFrom("app.questoes")
        .select(["id", "ordem", "tema", "enunciado"])
        .where("atividade_id", "=", id)
        .orderBy("ordem")
        .execute();
      const resolucoes = await tx
        .selectFrom("app.resolucoes")
        .select(["questao_id", "versao", "linhas", "primeira_errada", "final"])
        .where("atividade_id", "=", id)
        .where("aluno_id", "=", escopo.pessoaId)
        .execute();
      return { a, questoes, resolucoes };
    });
    if (!r) return problema(c, 404, "Atividade não encontrada");
    const porQuestao = new Map(r.resolucoes.map((x) => [x.questao_id, x]));
    return c.json(
      {
        id: r.a.id,
        titulo: r.a.titulo,
        situacao: r.a.situacao,
        aberta: aberta(r.a),
        abreEm: iso(r.a.abre_em),
        fechaEm: iso(r.a.fecha_em),
        turma: r.a.turma,
        questoes: r.questoes.map((q) => {
          const res = porQuestao.get(q.id);
          return {
            ...q,
            situacao: situacaoDe(res),
            versao: res?.versao ?? 0,
            linhas: (res?.linhas ?? []) as z.infer<typeof LinhaZ>[],
          };
        }),
      },
      200,
    );
  });

  app.openapi(rotaSalvar, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const { versao, linhas } = c.req.valid("json");
    const r = await comEscopo(banco, escopo, async (tx) => {
      const q = await questaoDoAluno(tx, id);
      if (!q) return { erro: 404 as const };
      if (!aberta(q)) return { erro: 403 as const };
      const atual = await minhaResolucao(tx, id, escopo.pessoaId);
      const erro = primeiroErro(linhas);
      const texto = JSON.stringify(linhas);
      if (!atual) {
        if (versao !== 0) return { erro: 409 as const, versao: 0, linhas: [] };
        const nova = await tx
          .insertInto("app.resolucoes")
          .values({
            escola_id: escopo.escolaId,
            turma_id: q.turma_id,
            atividade_id: q.atividade_id,
            questao_id: id,
            aluno_id: escopo.pessoaId,
            linhas: texto,
            ...erro,
          })
          .onConflict((oc) => oc.doNothing())
          .returning("versao")
          .executeTakeFirst();
        if (!nova) {
          // Outro pedido do mesmo aluno criou a linha ao mesmo tempo.
          const agora = await minhaResolucao(tx, id, escopo.pessoaId);
          return { erro: 409 as const, versao: agora?.versao ?? 0, linhas: agora?.linhas ?? [] };
        }
        return { versao: nova.versao };
      }
      // Envio repetido (internet ruim): o que chegou é o que já está guardado.
      const igual = canonico(atual.linhas) === canonico(linhas);
      if (versao === atual.versao - 1 && igual) return { versao: atual.versao };
      if (versao !== atual.versao) return { erro: 409 as const, versao: atual.versao, linhas: atual.linhas };
      // Linhas mudaram: a resposta final precisa ser conferida de novo.
      const mudou = !igual;
      const nova = await tx
        .updateTable("app.resolucoes")
        .set({
          linhas: texto,
          versao: atual.versao + 1,
          atualizada_em: new Date(),
          ...erro,
          ...(mudou ? { final: null, final_em: null } : {}),
        })
        .where("id", "=", atual.id)
        .where("versao", "=", atual.versao)
        .returning("versao")
        .executeTakeFirst();
      if (!nova) return { erro: 409 as const, versao: atual.versao, linhas: atual.linhas };
      return { versao: nova.versao };
    });
    if ("erro" in r) {
      if (r.erro === 404) return problema(c, 404, "Questão não encontrada");
      if (r.erro === 403) return problema(c, 403, "A atividade não está aberta");
      return c.json({ versao: r.versao, linhas: r.linhas as z.infer<typeof LinhaZ>[] }, 409);
    }
    return c.json({ versao: r.versao }, 200);
  });

  app.openapi(rotaTerminar, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const { resposta } = c.req.valid("json");
    const r = await comEscopo(banco, escopo, async (tx) => {
      const q = await questaoDoAluno(tx, id);
      if (!q) return 404;
      if (!aberta(q)) return 403;
      const res = await minhaResolucao(tx, id, escopo.pessoaId);
      if (!res) return 409;
      if (res.tentativas_final >= LIMITE_TENTATIVAS_FINAL) return 429;
      // A questão foi achada pelas regras de app (o aluno a vê); só então o gabarito é lido.
      const g = await tx.selectFrom("privado.gabaritos").select("gabarito").where("questao_id", "=", id).executeTakeFirst();
      if (!g) return 404;
      const final = conferirFinal(resposta, g.gabarito);
      const atualizado = await tx
        .updateTable("app.resolucoes")
        .set((eb) => ({
          final,
          final_em: new Date(),
          tentativas_final: eb("tentativas_final", "+", 1),
        }))
        .where("id", "=", res.id)
        .where("tentativas_final", "<", LIMITE_TENTATIVAS_FINAL)
        .executeTakeFirst();
      if (!atualizado || atualizado.numUpdatedRows === 0n) return 429;
      return { final };
    });
    if (r === 404) return problema(c, 404, "Questão não encontrada");
    if (r === 403) return problema(c, 403, "A atividade não está aberta");
    if (r === 409) return problema(c, 409, "Guarde a resolução antes de terminar");
    if (r === 429) return problema(c, 429, "Tentativas demais nesta questão. Fale com o professor.");
    return c.json(r, 200);
  });

  app.openapi(rotaDica, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const { linha, tipoErro } = c.req.valid("json");

    // 1. Confere o pedido e junta o que a dica gerada precisa (numa transação curta).
    const r = await comEscopo(banco, escopo, async (tx) => {
      const q = await questaoDoAluno(tx, id);
      if (!q) return 404;
      if (!aberta(q)) return 403;
      const res = await minhaResolucao(tx, id, escopo.pessoaId);
      if (!res) return 409;
      if (!ia.dica || !q.dica_gerada) return { q, res, gerar: false as const };
      // Regras por idade (doc 09): anos iniciais só dica pronta, sempre. Anos finais só com a
      // atividade aberta, o que a rota já exige. Ensino médio quando o professor ligar.
      const turma = await tx.selectFrom("app.turmas").select("etapa").where("id", "=", res.turma_id).executeTakeFirst();
      if (!turma || turma.etapa === "anos_iniciais") return { q, res, gerar: false as const };
      const { n } = await tx
        .selectFrom("app.dicas_mostradas")
        .select((eb) => eb.fn.countAll<string>().as("n"))
        .where("aluno_id", "=", escopo.pessoaId)
        .where("origem", "=", "gerada")
        .where("mostrada_em", ">", sql<Date>`now() - interval '1 hour'`)
        .executeTakeFirstOrThrow();
      if (Number(n) >= ia.dicasPorHora) return { q, res, gerar: false as const };
      // O gabarito só serve ao filtro: nunca vai para o Claude nem para o aluno.
      const g = await tx.selectFrom("privado.gabaritos").select("gabarito").where("questao_id", "=", id).executeTakeFirst();
      return { q, res, gerar: true as const, gabarito: g?.gabarito ?? null };
    });
    if (r === 404) return problema(c, 404, "Questão não encontrada");
    if (r === 403) return problema(c, 403, "A atividade não está aberta");
    if (r === 409) return problema(c, 409, "Guarde a resolução antes de pedir dica");

    // 2. A dica gerada, fora da transação (até 6 segundos no Claude). Qualquer falha fica com a pronta.
    let texto = dicaPronta(tipoErro);
    let origem: "pronta" | "gerada" = "pronta";
    let modelo: string | null = null;
    if (r.gerar && ia.dica) {
      const linhas = r.res.linhas.map((l) => l.texto);
      try {
        const gerada = await ia.dica.gerar(
          { enunciado: r.q.enunciado, linhas, linha, tipoErro },
          AbortSignal.timeout(ia.dica.prazoMs ?? PRAZO_DICA_MS),
        );
        if (gerada) {
          modelo = gerada.modelo.slice(0, 80);
          const motivo = motivoRecusa(gerada.pergunta, { enunciado: r.q.enunciado, linhas, gabarito: r.gabarito });
          // Registro sem dados do aluno: modelo, tokens, custo e, se houver, o motivo da recusa.
          c.get("registro").info(
            {
              modelo,
              tokensEntrada: gerada.tokensEntrada,
              tokensSaida: gerada.tokensSaida,
              custoUsd: custoUsd(gerada.modelo, gerada.tokensEntrada, gerada.tokensSaida),
              recusa: motivo,
            },
            "dica gerada",
          );
          if (motivo) {
            // O professor vê no painel o que o Claude escreveu, mesmo o que o filtro recusou.
            await comEscopo(banco, escopo, (tx) =>
              tx
                .insertInto("app.dicas_mostradas")
                .values({
                  escola_id: escopo.escolaId,
                  turma_id: r.res.turma_id,
                  aluno_id: escopo.pessoaId,
                  resolucao_id: r.res.id,
                  linha,
                  tipo_erro: tipoErro,
                  texto: gerada.pergunta.slice(0, 600) || "(vazia)",
                  origem: "gerada",
                  modelo,
                  recusada: true,
                })
                .execute(),
            );
          } else {
            texto = gerada.pergunta;
            origem = "gerada";
          }
        }
      } catch (erro) {
        c.get("registro").warn({ err: erro instanceof Error ? erro.name : "erro" }, "dica gerada falhou; vale a pronta");
      }
    }

    // 3. Registra o que o aluno viu.
    await comEscopo(banco, escopo, (tx) =>
      tx
        .insertInto("app.dicas_mostradas")
        .values({
          escola_id: escopo.escolaId,
          turma_id: r.res.turma_id,
          aluno_id: escopo.pessoaId,
          resolucao_id: r.res.id,
          linha,
          tipo_erro: tipoErro,
          texto,
          origem,
          modelo: origem === "gerada" ? modelo : null,
          recusada: false,
        })
        .execute(),
    );
    return c.json({ texto, origem }, 200);
  });

  return app;
}
