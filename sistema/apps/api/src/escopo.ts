import { createMiddleware } from "hono/factory";
import { comEscopo, type Banco, type Papel } from "./banco.js";
import type { BuscarSessao } from "./sessao.js";
import type { AmbienteApp } from "./tipos-app.js";
import { problema } from "./problema.js";

/**
 * Protege uma rota: exige sessão e que a pessoa seja membro da escola da sessão.
 * Se `aceitos` for informado, exige também um desses papéis.
 * A conferência de membro roda dentro do escopo, então passa pela segurança por linha.
 */
export function exigirEscopo(banco: Banco, buscarSessao: BuscarSessao, aceitos?: readonly Papel[]) {
  return createMiddleware<AmbienteApp>(async (c, next) => {
    const sessao = await buscarSessao(c);
    if (!sessao) return problema(c, 401, "É preciso entrar");

    const linhas = await comEscopo(banco, sessao, (tx) =>
      tx
        .selectFrom("app.membros")
        .select("papel")
        .where("pessoa_id", "=", sessao.pessoaId)
        .execute(),
    );
    const papeis = linhas.map((l) => l.papel);
    if (papeis.length === 0) return problema(c, 403, "Sem acesso a esta escola");
    if (aceitos && !papeis.some((p) => aceitos.includes(p))) {
      return problema(c, 403, "Sem permissão para esta ação");
    }

    c.set("escopo", sessao);
    c.set("papeis", papeis);
    c.set("registro", c.get("registro").child({ escola_id: sessao.escolaId, pessoa_id: sessao.pessoaId }));
    await next();
  });
}
