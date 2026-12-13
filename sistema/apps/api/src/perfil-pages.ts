/*
 * /v1/aluno/perfil: as respostas da primeira visita do aluno avulso, guardadas na Neon
 * (atlas.perfil_aluno, ver banco/neon/). Assim o perfil não some quando o aluno troca de
 * aparelho ou limpa o navegador.
 *
 * - Só aluno logado pela Neon Auth. Sem login, o aplicativo continua guardando no aparelho.
 * - GET devolve a entrada guardada (ou null); PUT grava ou substitui; DELETE apaga.
 * - O servidor limpa o perfil (só códigos de opção) e confere o diagnóstico de novo:
 *   nada de texto livre, nome, idade exata ou escola, nem nota.
 * - Sem NEON_FUNCOES_URL (segredo com o papel atlas_funcoes, que só alcança esta tabela)
 *   responde 503 e o aplicativo segue só com o aparelho.
 */
import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { corrigirDiagnostico, DIAGNOSTICO, limparPerfil, VERSAO_PERGUNTAS } from "./perguntas-iniciais.js";
import {
  lerJsonLimitado,
  respostaProblema,
  sessaoNeon,
  verificarOrigem,
  type AmbienteSegurancaPages,
} from "./ia/seguranca-pages.js";

export type ConsultaBanco = (texto: string, valores: unknown[]) => Promise<Record<string, unknown>[]>;

export interface AmbientePerfil extends AmbienteSegurancaPages {
  /** URL do papel atlas_funcoes na Neon. Segredo: só na Cloudflare e em segredos-atlas.env. */
  NEON_FUNCOES_URL?: string;
  /** Só nos testes: troca o banco de verdade. */
  consultarBanco?: ConsultaBanco;
}

const MAX_BYTES = 4096;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const Entrada = z.object({
  versao: z.number().int().min(1).max(100),
  perfil: z.record(z.string().max(20), z.string().max(60)),
  diagnostico: z.array(z.object({ id: z.string().max(10), resposta: z.string().max(60) })).max(DIAGNOSTICO.length),
});

const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });

function banco(env: AmbientePerfil): ConsultaBanco | null {
  if (env.consultarBanco) return env.consultarBanco;
  const url = env.NEON_FUNCOES_URL?.trim();
  if (!url) return null;
  const sql = neon(url);
  return (texto, valores) => sql.query(texto, valores) as Promise<Record<string, unknown>[]>;
}

export async function perfilPages(request: Request, env: AmbientePerfil): Promise<Response> {
  const metodo = request.method.toUpperCase();
  if (!["GET", "PUT", "DELETE"].includes(metodo)) return respostaProblema(405, "Método não aceito");
  if (metodo !== "GET") {
    const erroOrigem = verificarOrigem(request, env, true);
    if (erroOrigem) return erroOrigem;
  }
  const sessao = await sessaoNeon(request, env);
  if (!sessao || sessao.anonimo || !UUID.test(sessao.usuarioId)) return respostaProblema(401, "É preciso entrar.");
  const consultar = banco(env);
  if (!consultar) return respostaProblema(503, "Perfil na conta desligado.");
  const id = sessao.usuarioId;

  try {
    if (metodo === "GET") {
      const [linha] = await consultar(
        "select versao, perfil, diagnostico, atualizado_em from atlas.perfil_aluno where usuario_id = $1",
        [id],
      );
      if (!linha) return json({ entrada: null });
      const diag = (linha.diagnostico as { id: string; resposta: string }[]) ?? [];
      return json({
        entrada: { versao: linha.versao, perfil: linha.perfil, diagnostico: diag.map((d) => ({ id: d.id, resposta: d.resposta })) },
        atualizadoEm: new Date(String(linha.atualizado_em)).toISOString(),
      });
    }

    if (metodo === "DELETE") {
      await consultar("delete from atlas.perfil_aluno where usuario_id = $1", [id]);
      return json({ ok: true });
    }

    const lido = await lerJsonLimitado(request, MAX_BYTES);
    if (!lido.ok) return respostaProblema(lido.status, lido.status === 413 ? "Pedido grande demais." : "Pedido inválido");
    const entrada = Entrada.safeParse(lido.dados);
    if (!entrada.success) return respostaProblema(400, "Pedido inválido");
    const perfil = limparPerfil(entrada.data.perfil);
    if (!Object.keys(perfil).length) return respostaProblema(400, "Pedido inválido");
    const diagnostico = corrigirDiagnostico(entrada.data.diagnostico, perfil);
    const versao = Math.min(entrada.data.versao, VERSAO_PERGUNTAS);
    await consultar(
      `insert into atlas.perfil_aluno (usuario_id, versao, perfil, diagnostico)
       values ($1, $2, $3::jsonb, $4::jsonb)
       on conflict (usuario_id) do update
         set versao = excluded.versao, perfil = excluded.perfil, diagnostico = excluded.diagnostico, atualizado_em = now()`,
      [id, versao, JSON.stringify(perfil), JSON.stringify(diagnostico)],
    );
    return json({ ok: true });
  } catch (erro) {
    // Só o tipo da falha: nunca o texto do aluno nem a URL do banco.
    console.error(JSON.stringify({ rota: "perfil", metodo, falha: erro instanceof Error ? erro.name : "desconhecida" }));
    return respostaProblema(503, "Perfil indisponível agora.");
  }
}
