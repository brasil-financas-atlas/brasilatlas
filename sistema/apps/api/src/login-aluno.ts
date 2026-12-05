import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import type { BetterAuthPlugin } from "better-auth";
import { sql } from "kysely";
import * as z from "zod";
import { comConta, comEscopo, type Banco } from "./banco.js";
import { conferirVerificador, gastarTempoIgual, normalizarCodigoTurma, separarCodigo } from "./codigos.js";

/*
 * Entrada do aluno, sem e-mail (decisões em sistema/docs/0004-alunos.md).
 *
 * - POST /api/auth/sign-in/codigo-aluno  { codigo }       entra com o código pessoal.
 * - POST /api/auth/aluno/pedir-entrada   { codigoTurma, nome }  pede entrada numa turma.
 *
 * É um complemento da Better Auth para reaproveitar o que ela já faz bem: sessão no
 * banco, cookie HttpOnly assinado, limite de tentativas guardado no banco e conferência
 * da origem do pedido.
 */

/** Erros seguidos que bloqueiam um código pessoal (até a escola gerar outro). */
export const ERROS_PARA_BLOQUEAR = 10;

/**
 * Tentativas por endereço de internet. Uma escola inteira costuma sair por um só endereço,
 * então o limite precisa caber uma turma entrando junta (com erros de digitação).
 * O que segura a tentativa em massa é o bloqueio do código após erros seguidos.
 */
export const LIMITE_CODIGO_ALUNO = { window: 600, max: 150 };
export const LIMITE_PEDIDO_ENTRADA = { window: 600, max: 40 };

/** Pedidos pendentes por turma: acima disso, novos pedidos esperam o professor responder. */
export const MAXIMO_PENDENTES_POR_TURMA = 60;

/** Domínio dos e-mails técnicos dos alunos. ".invalid" é reservado por norma e nunca recebe nada. */
export const DOMINIO_ALUNO = "alunos.invalid";
export const emailDoAluno = (usuarioId: string) => `aluno-${usuarioId}@${DOMINIO_ALUNO}`;

/**
 * Fim do dia em Brasília (UTC-3; o Brasil não tem horário de verão desde 2019).
 * A sessão do aluno termina aí, ou quando ele sai, o que vier primeiro.
 */
export function fimDoDia(agora = new Date()): Date {
  const TRES_HORAS = 3 * 3_600_000;
  const local = new Date(agora.getTime() - TRES_HORAS);
  local.setUTCHours(23, 59, 59, 0);
  return new Date(local.getTime() + TRES_HORAS);
}

const NAO_CONFERE = "Código não confere. Confira com o professor.";

export function loginAluno(banco: Banco, pimenta: string) {
  return {
    id: "atlas-aluno",
    rateLimit: [
      { pathMatcher: (p: string) => p.startsWith("/sign-in/codigo-aluno"), ...LIMITE_CODIGO_ALUNO },
      { pathMatcher: (p: string) => p.startsWith("/aluno/pedir-entrada"), ...LIMITE_PEDIDO_ENTRADA },
    ],
    endpoints: {
      entrarComCodigo: createAuthEndpoint(
        "/sign-in/codigo-aluno",
        { method: "POST", body: z.object({ codigo: z.string().max(40) }) },
        async (ctx) => {
          const partes = separarCodigo(ctx.body.codigo);
          if (!partes) throw new APIError("UNAUTHORIZED", { message: NAO_CONFERE });

          const registro = await banco
            .selectFrom("auth.codigo_aluno")
            .selectAll()
            .where("seletor", "=", partes.seletor)
            .where("revogado_em", "is", null)
            .executeTakeFirst();
          if (!registro) {
            await gastarTempoIgual(pimenta); // mesmo tempo de resposta de um código que existe
            throw new APIError("UNAUTHORIZED", { message: NAO_CONFERE });
          }
          if (registro.bloqueado_em) {
            throw new APIError("FORBIDDEN", { message: "Este código foi bloqueado por muitos erros. Peça um novo ao professor." });
          }

          const certo = await conferirVerificador(partes.verificador, registro.sal, registro.resumo, pimenta);
          if (!certo) {
            // Conta o erro no banco, de uma vez, para cópias do servidor não se atrapalharem.
            await sql`
              update auth.codigo_aluno
                 set erros = erros + 1,
                     bloqueado_em = case when erros + 1 >= ${ERROS_PARA_BLOQUEAR} then now() else bloqueado_em end
               where id = ${registro.id}`.execute(banco);
            throw new APIError("UNAUTHORIZED", { message: NAO_CONFERE });
          }
          if (registro.erros > 0) {
            await banco.updateTable("auth.codigo_aluno").set({ erros: 0 }).where("id", "=", registro.id).execute();
          }

          // O aluno ainda está na escola? (pode ter sido tirado depois de receber o código)
          const usuario = await banco
            .selectFrom("auth.usuario")
            .select(["id", "email"])
            .where("id", "=", registro.usuario_id)
            .executeTakeFirst();
          if (!usuario) throw new APIError("UNAUTHORIZED", { message: NAO_CONFERE });
          const pessoa = await comConta(banco, { usuarioId: usuario.id, email: usuario.email }, (tx) =>
            tx.selectFrom("app.pessoas").select("id").where("usuario_id", "=", usuario.id).executeTakeFirst(),
          );
          const ativo =
            pessoa &&
            (await comEscopo(banco, { escolaId: registro.escola_id, pessoaId: pessoa.id }, async (tx) => {
              const membro = await tx
                .selectFrom("app.membros")
                .select("papel")
                .where("pessoa_id", "=", pessoa.id)
                .where("papel", "=", "aluno")
                .executeTakeFirst();
              if (!membro) return false;
              await tx
                .insertInto("app.auditoria")
                .values({ escola_id: registro.escola_id, pessoa_id: pessoa.id, acao: "aluno_entrou" })
                .execute();
              return true;
            }));
          if (!ativo) throw new APIError("UNAUTHORIZED", { message: NAO_CONFERE });

          // Sessão curta: vence no fim do dia, não renova sozinha e o cookie some ao fechar o navegador.
          const sessao = await ctx.context.internalAdapter.createSession(
            usuario.id,
            true,
            { escolaId: registro.escola_id, expiresAt: fimDoDia() },
            true,
          );
          if (!sessao) throw new APIError("INTERNAL_SERVER_ERROR", { message: "Não foi possível entrar" });
          const user = await ctx.context.internalAdapter.findUserById(usuario.id);
          if (!user) throw new APIError("UNAUTHORIZED", { message: NAO_CONFERE });
          await setSessionCookie(ctx, { session: sessao, user }, true);
          return ctx.json({ escolaId: registro.escola_id });
        },
      ),

      pedirEntrada: createAuthEndpoint(
        "/aluno/pedir-entrada",
        {
          method: "POST",
          body: z.object({ codigoTurma: z.string().max(20), nome: z.string().trim().min(2).max(120) }),
        },
        async (ctx) => {
          const codigo = normalizarCodigoTurma(ctx.body.codigoTurma);
          const turma =
            codigo &&
            (await banco
              .selectFrom("auth.codigo_turma")
              .select(["turma_id", "escola_id"])
              .where("codigo", "=", codigo)
              .where("ativo", "=", true)
              .where("expira_em", ">", new Date())
              .executeTakeFirst());
          if (!turma) throw new APIError("NOT_FOUND", { message: "Código da turma não encontrado ou desligado." });

          const pendentes = await banco
            .selectFrom("auth.pedido_entrada")
            .select((eb) => eb.fn.countAll<string>().as("n"))
            .where("turma_id", "=", turma.turma_id)
            .executeTakeFirstOrThrow();
          if (Number(pendentes.n) >= MAXIMO_PENDENTES_POR_TURMA) {
            throw new APIError("TOO_MANY_REQUESTS", { message: "A turma tem muitos pedidos esperando. Fale com o professor." });
          }

          await banco
            .insertInto("auth.pedido_entrada")
            .values({ turma_id: turma.turma_id, escola_id: turma.escola_id, nome: ctx.body.nome.replace(/\s+/g, " ") })
            .execute();
          return ctx.json({ situacao: "pendente" as const });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}
