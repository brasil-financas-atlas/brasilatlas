import { OpenAPIHono } from "@hono/zod-openapi";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import type { Logger } from "pino";
import type { Banco } from "./banco.js";
import { problema } from "./problema.js";
import { rotasMembros } from "./rotas/membros.js";
import { rotasSaude } from "./rotas/saude.js";
import type { BuscarSessao } from "./sessao.js";
import type { AmbienteApp } from "./tipos-app.js";

export interface Dependencias {
  banco: Banco;
  registro: Logger;
  buscarSessao: BuscarSessao;
}

export function criarApp({ banco, registro, buscarSessao }: Dependencias) {
  const app = new OpenAPIHono<AmbienteApp>({
    // Erros de validação viram 400 sem repetir o que foi enviado.
    defaultHook: (resultado, c) => {
      if (!resultado.success) return problema(c, 400, "Pedido inválido");
      return undefined;
    },
  });

  app.use(requestId({ limitLength: 64 }));
  app.use(secureHeaders());
  app.use(async (c, next) => {
    const inicio = performance.now();
    c.set("registro", registro.child({ pedido: c.get("requestId") }));
    await next();
    // Só o caminho, sem parâmetros de busca (podem ter dados pessoais).
    c.get("registro").info(
      { metodo: c.req.method, caminho: c.req.path, status: c.res.status, ms: Math.round(performance.now() - inicio) },
      "pedido",
    );
  });

  app.route("/", rotasSaude(banco));
  app.route("/", rotasMembros(banco, buscarSessao));

  app.doc31("/openapi.json", {
    openapi: "3.1.0",
    info: { title: "Brasil Atlas", version: "0.0.0" },
  });

  app.notFound((c) => problema(c, 404, "Não encontrado"));
  app.onError((erro, c) => {
    (c.get("registro") ?? registro).error({ err: erro }, "erro não tratado");
    return problema(c, 500, "Erro interno");
  });

  return app;
}
