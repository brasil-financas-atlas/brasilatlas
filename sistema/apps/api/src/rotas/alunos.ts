import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { comEscopo, type Banco, type Tx } from "../banco.js";
import {
  codigoTurmaLivre,
  criarAluno,
  fimDoAnoLetivo,
  novoCodigoAluno,
  situacaoCodigos,
} from "../alunos.js";
import { exigirEscopo } from "../escopo.js";
import { lerPlanilha, semAcento } from "../planilha.js";
import { problema, respostaProblema } from "../problema.js";
import type { BuscarSessao } from "../sessao.js";
import type { AmbienteApp } from "../tipos-app.js";

// Alunos das turmas, vistos pela equipe. A direção vê todas as turmas; o professor, só as
// suas: toda rota começa achando a turma por app.turmas, que já passa pela regra turmas_ler.

const IdTurma = z.object({ id: z.uuid().openapi({ param: { name: "id", in: "path" } }) });
const IdPedido = IdTurma.extend({ pedidoId: z.uuid().openapi({ param: { name: "pedidoId", in: "path" } }) });

const SituacaoCodigo = z.enum(["sem_codigo", "ativo", "bloqueado"]);
const Aluno = z
  .object({ pessoaId: z.uuid(), nome: z.string(), matricula: z.string().nullable(), codigo: SituacaoCodigo })
  .openapi("Aluno");
const CodigoTurma = z
  .object({ codigo: z.string(), ativo: z.boolean(), expiraEm: z.iso.datetime() })
  .openapi("CodigoTurma");
const Pedido = z.object({ id: z.uuid(), nome: z.string(), criadoEm: z.iso.datetime() }).openapi("PedidoEntrada");
const CodigoGerado = z.object({ pessoaId: z.uuid(), nome: z.string(), codigo: z.string() }).openapi("CodigoGerado");

const naoAchou = respostaProblema("Turma não encontrada");
const semSessao = respostaProblema("Sem sessão");
const semPermissao = respostaProblema("Sem permissão");
const json = <T extends z.ZodType>(schema: T) => ({ content: { "application/json": { schema } } });

const rotaAlunos = createRoute({
  method: "get",
  path: "/v1/escola/turmas/{id}/alunos",
  tags: ["alunos"],
  summary: "Alunos da turma, com a situação do código de cada um",
  request: { params: IdTurma },
  responses: {
    200: {
      description: "Alunos, código da turma e pedidos pendentes",
      ...json(z.object({ alunos: z.array(Aluno), codigoTurma: CodigoTurma.nullable(), pendentes: z.number().int() })),
    },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
  },
});

const rotaCodigos = createRoute({
  method: "post",
  path: "/v1/escola/turmas/{id}/codigos",
  tags: ["alunos"],
  summary: "Gera códigos pessoais novos (anula os anteriores). Os códigos aparecem só nesta resposta.",
  request: {
    params: IdTurma,
    body: {
      ...json(
        z.object({
          /** Só estes alunos. Sem a lista: todos os da turma que estão sem código ou com código bloqueado. */
          pessoaIds: z.array(z.uuid()).max(200).optional(),
        }),
      ),
      required: true,
    },
  },
  responses: {
    200: { description: "Códigos novos, para a folha de impressão", ...json(z.object({ codigos: z.array(CodigoGerado) })) },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
  },
});

const rotaCodigoTurma = createRoute({
  method: "put",
  path: "/v1/escola/turmas/{id}/codigo-turma",
  tags: ["alunos"],
  summary: "Liga, desliga ou troca o código da turma",
  request: {
    params: IdTurma,
    body: { ...json(z.object({ ativo: z.boolean(), trocar: z.boolean().optional() })), required: true },
  },
  responses: {
    200: { description: "Código da turma", ...json(CodigoTurma) },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
    409: respostaProblema("O ano letivo da turma já acabou"),
  },
});

const rotaPedidos = createRoute({
  method: "get",
  path: "/v1/escola/turmas/{id}/pedidos",
  tags: ["alunos"],
  summary: "Pedidos de entrada pelo código da turma, esperando resposta",
  request: { params: IdTurma },
  responses: {
    200: { description: "Pedidos", ...json(z.object({ pedidos: z.array(Pedido) })) },
    401: semSessao,
    403: semPermissao,
    404: naoAchou,
  },
});

const rotaAprovar = createRoute({
  method: "post",
  path: "/v1/escola/turmas/{id}/pedidos/{pedidoId}/aprovar",
  tags: ["alunos"],
  summary: "Aprova o pedido: o aluno entra na turma e recebe um código pessoal (mostrado só agora)",
  request: { params: IdPedido },
  responses: {
    200: { description: "Aluno criado", ...json(CodigoGerado) },
    401: semSessao,
    403: semPermissao,
    404: respostaProblema("Pedido não encontrado"),
  },
});

const rotaRecusar = createRoute({
  method: "delete",
  path: "/v1/escola/turmas/{id}/pedidos/{pedidoId}",
  tags: ["alunos"],
  summary: "Recusa o pedido de entrada",
  request: { params: IdPedido },
  responses: {
    204: { description: "Pedido recusado" },
    401: semSessao,
    403: semPermissao,
    404: respostaProblema("Pedido não encontrado"),
  },
});

const LinhaImportacao = z
  .object({
    linha: z.number().int(),
    nome: z.string(),
    turma: z.string(),
    matricula: z.string().nullable(),
    resultado: z.enum(["novo", "entra_na_turma", "sem_mudanca", "erro"]),
    erro: z.string().optional(),
  })
  .openapi("LinhaImportacao");

const rotaImportar = createRoute({
  method: "post",
  path: "/v1/escola/importacao",
  tags: ["alunos"],
  summary: "Importa a planilha de alunos (CSV). Com confirmar=false só mostra a prévia, sem gravar nada.",
  request: {
    body: {
      ...json(z.object({ csv: z.string().max(1_000_000), confirmar: z.boolean() })),
      required: true,
    },
  },
  responses: {
    200: {
      description: "Prévia ou resultado. Linhas com erro nunca são gravadas.",
      ...json(
        z.object({
          gravado: z.boolean(),
          resumo: z.object({
            novos: z.number().int(),
            entramNaTurma: z.number().int(),
            semMudanca: z.number().int(),
            erros: z.number().int(),
          }),
          linhas: z.array(LinhaImportacao),
        }),
      ),
    },
    400: respostaProblema("Planilha sem as colunas necessárias"),
    401: semSessao,
    403: semPermissao,
  },
});

const rotaAlunoEu = createRoute({
  method: "get",
  path: "/v1/aluno",
  tags: ["alunos"],
  summary: "Tela inicial do aluno: nome, escola e turmas",
  responses: {
    200: {
      description: "O aluno",
      ...json(
        z.object({
          nome: z.string(),
          escola: z.string(),
          turmas: z.array(z.object({ id: z.uuid(), nome: z.string(), serie: z.string() })),
          sessaoVenceEm: z.iso.datetime().nullable(),
        }),
      ),
    },
    401: semSessao,
    403: semPermissao,
  },
});

/** A turma, se a pessoa do pedido pode vê-la (direção: todas; professor: as suas). */
const turmaVisivel = (tx: Tx, id: string) =>
  tx.selectFrom("app.turmas").select(["id", "ano_letivo"]).where("id", "=", id).executeTakeFirst();

export function rotasAlunos(banco: Banco, buscarSessao: BuscarSessao, pimenta: string) {
  const app = new OpenAPIHono<AmbienteApp>();
  const equipe = exigirEscopo(banco, buscarSessao, ["direcao", "professor"]);
  for (const caminho of ["alunos", "codigos", "codigo-turma", "pedidos", "pedidos/*"]) {
    app.use(`/v1/escola/turmas/:id/${caminho}`, equipe);
  }
  app.use("/v1/escola/importacao", exigirEscopo(banco, buscarSessao, ["direcao"]));
  app.use("/v1/aluno", exigirEscopo(banco, buscarSessao, ["aluno"]));

  app.openapi(rotaAlunoEu, async (c) => {
    const escopo = c.get("escopo");
    const r = await comEscopo(banco, escopo, async (tx) => ({
      pessoa: await tx.selectFrom("app.pessoas").select(["nome", "usuario_id"]).where("id", "=", escopo.pessoaId).executeTakeFirstOrThrow(),
      escola: await tx.selectFrom("app.escolas").select("nome").where("id", "=", escopo.escolaId).executeTakeFirstOrThrow(),
      // A regra turmas_ler mostra ao aluno só as turmas em que está ativo.
      turmas: await tx.selectFrom("app.turmas").select(["id", "nome", "serie"]).orderBy("ano_letivo", "desc").orderBy("nome").execute(),
    }));
    const sessao = r.pessoa.usuario_id
      ? await banco
          .selectFrom("auth.sessao")
          .select((eb) => eb.fn.max("expira_em").as("vence"))
          .where("usuario_id", "=", r.pessoa.usuario_id)
          .where("escola_id", "=", escopo.escolaId)
          .executeTakeFirst()
      : undefined;
    const vence = sessao?.vence ? new Date(sessao.vence as Date).toISOString() : null;
    return c.json({ nome: r.pessoa.nome, escola: r.escola.nome, turmas: r.turmas, sessaoVenceEm: vence }, 200);
  });

  app.openapi(rotaAlunos, async (c) => {
    const { id } = c.req.valid("param");
    const r = await comEscopo(banco, c.get("escopo"), async (tx) => {
      if (!(await turmaVisivel(tx, id))) return null;
      const linhas = await tx
        .selectFrom("app.alunos_turma as at")
        .innerJoin("app.pessoas as p", "p.id", "at.pessoa_id")
        .innerJoin("app.membros as m", (j) => j.onRef("m.pessoa_id", "=", "at.pessoa_id").on("m.papel", "=", "aluno"))
        .select(["p.id", "p.nome", "p.usuario_id", "m.matricula"])
        .where("at.turma_id", "=", id)
        .orderBy("p.nome")
        .limit(500)
        .execute();
      const codigos = await situacaoCodigos(
        tx,
        linhas.map((l) => l.usuario_id).filter((u): u is string => !!u),
      );
      const codigoTurma = await tx
        .selectFrom("auth.codigo_turma")
        .select(["codigo", "ativo", "expira_em"])
        .where("turma_id", "=", id)
        .executeTakeFirst();
      const pendentes = await tx
        .selectFrom("auth.pedido_entrada")
        .select((eb) => eb.fn.countAll<string>().as("n"))
        .where("turma_id", "=", id)
        .executeTakeFirstOrThrow();
      return {
        alunos: linhas.map((l) => ({
          pessoaId: l.id,
          nome: l.nome,
          matricula: l.matricula,
          codigo: (l.usuario_id && codigos.get(l.usuario_id)) || ("sem_codigo" as const),
        })),
        codigoTurma: codigoTurma
          ? { codigo: codigoTurma.codigo, ativo: codigoTurma.ativo, expiraEm: codigoTurma.expira_em.toISOString() }
          : null,
        pendentes: Number(pendentes.n),
      };
    });
    if (!r) return problema(c, 404, "Turma não encontrada");
    return c.json(r, 200);
  });

  app.openapi(rotaCodigos, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const { pessoaIds } = c.req.valid("json");
    const r = await comEscopo(banco, escopo, async (tx) => {
      if (!(await turmaVisivel(tx, id))) return null;
      let alunos = await tx
        .selectFrom("app.alunos_turma as at")
        .innerJoin("app.pessoas as p", "p.id", "at.pessoa_id")
        .select(["p.id", "p.nome", "p.usuario_id"])
        .where("at.turma_id", "=", id)
        .$if(!!pessoaIds, (q) => q.where("p.id", "in", pessoaIds!.length ? pessoaIds! : ["00000000-0000-0000-0000-000000000000"]))
        .orderBy("p.nome")
        .limit(500)
        .execute();
      if (!pessoaIds) {
        const situacao = await situacaoCodigos(tx, alunos.map((a) => a.usuario_id).filter((u): u is string => !!u));
        alunos = alunos.filter((a) => !a.usuario_id || situacao.get(a.usuario_id) !== "ativo");
      }
      const codigos = [];
      for (const a of alunos) {
        if (!a.usuario_id) continue; // toda pessoa de aluno tem conta; por garantia
        codigos.push({ pessoaId: a.id, nome: a.nome, codigo: await novoCodigoAluno(tx, a.usuario_id, escopo.escolaId, pimenta) });
      }
      if (codigos.length > 0) {
        await tx
          .insertInto("app.auditoria")
          .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: "codigos_gerados", alvo: id })
          .execute();
      }
      return codigos;
    });
    if (!r) return problema(c, 404, "Turma não encontrada");
    return c.json({ codigos: r }, 200);
  });

  app.openapi(rotaCodigoTurma, async (c) => {
    const escopo = c.get("escopo");
    const { id } = c.req.valid("param");
    const { ativo, trocar } = c.req.valid("json");
    const r = await comEscopo(banco, escopo, async (tx) => {
      const turma = await turmaVisivel(tx, id);
      if (!turma) return { erro: 404 as const };
      const expiraEm = fimDoAnoLetivo(turma.ano_letivo);
      if (ativo && expiraEm <= new Date()) return { erro: 409 as const };
      const atual = await tx.selectFrom("auth.codigo_turma").select("codigo").where("turma_id", "=", id).executeTakeFirst();
      const codigo = !atual || trocar ? await codigoTurmaLivre(tx) : atual.codigo;
      await tx
        .insertInto("auth.codigo_turma")
        .values({ turma_id: id, escola_id: escopo.escolaId, codigo, ativo, expira_em: expiraEm })
        .onConflict((oc) => oc.column("turma_id").doUpdateSet({ codigo, ativo, expira_em: expiraEm }))
        .execute();
      await tx
        .insertInto("app.auditoria")
        .values({
          escola_id: escopo.escolaId,
          pessoa_id: escopo.pessoaId,
          acao: ativo ? (trocar ? "codigo_turma_trocado" : "codigo_turma_ligado") : "codigo_turma_desligado",
          alvo: id,
        })
        .execute();
      return { codigo, ativo, expiraEm: expiraEm.toISOString() };
    });
    if ("erro" in r) {
      return r.erro === 404 ? problema(c, 404, "Turma não encontrada") : problema(c, 409, "O ano letivo da turma já acabou");
    }
    return c.json(r, 200);
  });

  app.openapi(rotaPedidos, async (c) => {
    const { id } = c.req.valid("param");
    const r = await comEscopo(banco, c.get("escopo"), async (tx) => {
      if (!(await turmaVisivel(tx, id))) return null;
      return tx
        .selectFrom("auth.pedido_entrada")
        .select(["id", "nome", "criado_em"])
        .where("turma_id", "=", id)
        .orderBy("criado_em")
        .limit(200)
        .execute();
    });
    if (!r) return problema(c, 404, "Turma não encontrada");
    return c.json({ pedidos: r.map((p) => ({ id: p.id, nome: p.nome, criadoEm: p.criado_em.toISOString() })) }, 200);
  });

  /** Acha o pedido só dentro de uma turma que a pessoa vê. */
  const acharPedido = async (tx: Tx, turmaId: string, pedidoId: string) =>
    (await turmaVisivel(tx, turmaId))
      ? tx
          .selectFrom("auth.pedido_entrada")
          .select(["id", "nome"])
          .where("id", "=", pedidoId)
          .where("turma_id", "=", turmaId)
          .executeTakeFirst()
      : undefined;

  app.openapi(rotaAprovar, async (c) => {
    const escopo = c.get("escopo");
    const { id, pedidoId } = c.req.valid("param");
    const r = await comEscopo(banco, escopo, async (tx) => {
      const pedido = await acharPedido(tx, id, pedidoId);
      if (!pedido) return null;
      const aluno = await criarAluno(tx, { escolaId: escopo.escolaId, turmaId: id, nome: pedido.nome, matricula: null });
      const codigo = await novoCodigoAluno(tx, aluno.usuarioId, escopo.escolaId, pimenta);
      await tx.deleteFrom("auth.pedido_entrada").where("id", "=", pedido.id).execute();
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: "pedido_aprovado", alvo: aluno.pessoaId })
        .execute();
      return { pessoaId: aluno.pessoaId, nome: pedido.nome, codigo };
    });
    if (!r) return problema(c, 404, "Pedido não encontrado");
    return c.json(r, 200);
  });

  app.openapi(rotaRecusar, async (c) => {
    const escopo = c.get("escopo");
    const { id, pedidoId } = c.req.valid("param");
    const ok = await comEscopo(banco, escopo, async (tx) => {
      const pedido = await acharPedido(tx, id, pedidoId);
      if (!pedido) return false;
      await tx.deleteFrom("auth.pedido_entrada").where("id", "=", pedido.id).execute();
      await tx
        .insertInto("app.auditoria")
        .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: "pedido_recusado", alvo: id })
        .execute();
      return true;
    });
    if (!ok) return problema(c, 404, "Pedido não encontrado");
    return c.body(null, 204);
  });

  app.openapi(rotaImportar, async (c) => {
    const escopo = c.get("escopo");
    const { csv, confirmar } = c.req.valid("json");
    const leitura = lerPlanilha(csv);
    if (!leitura.ok) return problema(c, 400, leitura.erro);

    const r = await comEscopo(banco, escopo, async (tx) => {
      // Turmas pelo nome; com o mesmo nome em anos diferentes, vale a do ano mais recente.
      const turmas = new Map<string, string>();
      const todasTurmas = await tx.selectFrom("app.turmas").select(["id", "nome"]).orderBy("ano_letivo", "asc").execute();
      for (const t of todasTurmas) turmas.set(semAcento(t.nome), t.id);

      const existentes = await tx
        .selectFrom("app.membros as m")
        .innerJoin("app.pessoas as p", "p.id", "m.pessoa_id")
        .leftJoin("app.alunos_turma as at", "at.pessoa_id", "m.pessoa_id")
        .select(["p.id", "p.nome", "m.matricula", "at.turma_id"])
        .where("m.papel", "=", "aluno")
        .execute();
      const porMatricula = new Map<string, string>();
      const porNomeNaTurma = new Map<string, string>();
      const turmasDe = new Map<string, Set<string>>();
      const matriculaDe = new Map<string, string | null>();
      for (const e of existentes) {
        if (e.matricula) porMatricula.set(e.matricula, e.id);
        if (e.turma_id) porNomeNaTurma.set(`${e.turma_id}|${semAcento(e.nome)}`, e.id);
        if (!turmasDe.has(e.id)) turmasDe.set(e.id, new Set());
        if (e.turma_id) turmasDe.get(e.id)!.add(e.turma_id);
        matriculaDe.set(e.id, e.matricula);
      }

      const vistas = new Set<string>();
      const linhas = [];
      let gravou = 0;
      for (const l of leitura.linhas) {
        const base = { linha: l.linha, nome: l.nome, turma: l.turma, matricula: l.matricula };
        const erro = (texto: string) => ({ ...base, resultado: "erro" as const, erro: texto });
        if (l.nome.length < 2 || l.nome.length > 120) {
          linhas.push(erro("Nome vazio ou longo demais"));
          continue;
        }
        if (l.matricula && l.matricula.length > 40) {
          linhas.push(erro("Matrícula longa demais"));
          continue;
        }
        const turmaId = turmas.get(semAcento(l.turma));
        if (!turmaId) {
          linhas.push(erro(l.turma ? `Turma "${l.turma}" não existe. Crie a turma antes.` : "Turma vazia"));
          continue;
        }
        const chave = l.matricula ? `m|${l.matricula}` : `n|${turmaId}|${semAcento(l.nome)}`;
        if (vistas.has(chave)) {
          linhas.push(erro("Aluno repetido na planilha"));
          continue;
        }
        vistas.add(chave);

        // O mesmo aluno: pela matrícula; sem matrícula, pelo nome na mesma turma.
        const pessoaId =
          (l.matricula && porMatricula.get(l.matricula)) || porNomeNaTurma.get(`${turmaId}|${semAcento(l.nome)}`);
        if (!pessoaId) {
          if (confirmar) {
            await criarAluno(tx, { escolaId: escopo.escolaId, turmaId, nome: l.nome, matricula: l.matricula });
            gravou++;
          }
          linhas.push({ ...base, resultado: "novo" as const });
        } else if (!turmasDe.get(pessoaId)?.has(turmaId)) {
          if (confirmar) {
            await tx
              .insertInto("app.alunos_turma")
              .values({ turma_id: turmaId, escola_id: escopo.escolaId, pessoa_id: pessoaId })
              .onConflict((oc) => oc.doNothing())
              .execute();
            gravou++;
          }
          linhas.push({ ...base, resultado: "entra_na_turma" as const });
        } else {
          // Já está lá. Se a planilha trouxe a matrícula que faltava, guarda.
          if (confirmar && l.matricula && !matriculaDe.get(pessoaId)) {
            await tx
              .updateTable("app.membros")
              .set({ matricula: l.matricula })
              .where("pessoa_id", "=", pessoaId)
              .where("papel", "=", "aluno")
              .execute();
          }
          linhas.push({ ...base, resultado: "sem_mudanca" as const });
        }
      }
      if (confirmar && gravou > 0) {
        await tx
          .insertInto("app.auditoria")
          .values({ escola_id: escopo.escolaId, pessoa_id: escopo.pessoaId, acao: "alunos_importados", alvo: null })
          .execute();
      }
      return linhas;
    });

    const contar = (resultado: string) => r.filter((l) => l.resultado === resultado).length;
    return c.json(
      {
        gravado: confirmar,
        resumo: {
          novos: contar("novo"),
          entramNaTurma: contar("entra_na_turma"),
          semMudanca: contar("sem_mudanca"),
          erros: contar("erro"),
        },
        linhas: r,
      },
      200,
    );
  });

  return app;
}
