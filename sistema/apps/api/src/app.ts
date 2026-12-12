import { OpenAPIHono } from "@hono/zod-openapi";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import type { Logger } from "pino";
import type { Banco } from "./banco.js";
import { problema } from "./problema.js";
import type { Autenticacao } from "./autenticacao.js";
import type { EnviarEmail } from "./email.js";
import { exigirRepasse } from "./repasse.js";
import { rotasAlunos } from "./rotas/alunos.js";
import { rotasAtividades } from "./rotas/atividades.js";
import { rotasCaderno } from "./rotas/caderno.js";
import { IA_DESLIGADA, type ServicosIA } from "./ia/servicos.js";
import { rotasConvites } from "./rotas/convites.js";
import { rotasEu } from "./rotas/eu.js";
import { rotasMembros } from "./rotas/membros.js";
import { rotasPerguntas } from "./rotas/perguntas.js";
import { rotasProvaRapida } from "./rotas/prova-rapida.js";
import { rotasSaude } from "./rotas/saude.js";
import { rotasTurmas } from "./rotas/turmas.js";
import { sessaoDaConta, type BuscarConta } from "./sessao.js";
import type { AmbienteApp } from "./tipos-app.js";

export interface Dependencias {
  banco: Banco;
  registro: Logger;
  buscarConta: BuscarConta;
  enviarEmail: EnviarEmail;
  urlAplicativo: string;
  /** Chave do servidor misturada ao resumo dos códigos dos alunos (a mesma AUTH_SEGREDO do login). */
  pimentaCodigos: string;
  /** Login (Better Auth). Ausente só ao gerar o openapi.json e em testes sem login real. */
  auth?: Autenticacao;
  /** Segredo do repasse da Cloudflare Pages. Quando existe, pedidos sem ele são recusados. */
  segredoRepasse?: string;
  /** Inteligência artificial (dica gerada, leitura de letra). Ausente = tudo desligado. */
  ia?: ServicosIA;
}

export function criarApp({ banco, registro, buscarConta, enviarEmail, urlAplicativo, pimentaCodigos, auth, segredoRepasse, ia = IA_DESLIGADA }: Dependencias) {
  const buscarSessao = sessaoDaConta(buscarConta);
  const app = new OpenAPIHono<AmbienteApp>({
    // Erros de validação viram 400 sem repetir o que foi enviado.
    defaultHook: (resultado, c) => {
      if (!resultado.success) return problema(c, 400, "Pedido inválido");
      return undefined;
    },
  });

  const limitarCorpoPadrao = bodyLimit({
    maxSize: 2 * 1024 * 1024,
    onError: (c) => problema(c, 413, "Pedido grande demais"),
  });

  app.use(requestId({ limitLength: 64 }));
  app.use(secureHeaders());
  app.use(async (c, next) => {
    await next();
    if (!c.res.headers.has("cache-control")) {
      c.res.headers.set("cache-control", "no-store");
    }
  });
  app.use("*", async (c, next) => {
    // /v1/caderno/leitura usa leitura limitada própria em MAX_IMAGEM_BYTES (400 KB) sem encher a RAM antes.
    if (c.req.path === "/v1/caderno/leitura") return next();
    return limitarCorpoPadrao(c, next);
  });
  if (segredoRepasse) app.use(exigirRepasse(segredoRepasse));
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

  // Rotas da Better Auth: pedir link de entrada, confirmar o link, sair.
  if (auth) app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

  app.route("/", rotasSaude(banco));
  app.route("/", rotasEu(banco, buscarConta));
  app.route("/", rotasMembros(banco, buscarSessao));
  app.route("/", rotasConvites(banco, buscarSessao, enviarEmail, urlAplicativo));
  app.route("/", rotasTurmas(banco, buscarSessao));
  app.route("/", rotasAlunos(banco, buscarSessao, pimentaCodigos));
  app.route("/", rotasAtividades(banco, buscarSessao, ia));
  app.route("/", rotasCaderno(banco, buscarSessao, ia));
  app.route("/", rotasPerguntas(banco, buscarSessao));
  // Banco didático compartilhado; não usa dados de escolas nem exige sessão.
  app.route("/", rotasProvaRapida(banco));

  app.doc31("/openapi.json", {
    openapi: "3.1.0",
    info: { title: "Brasil Atlas", version: "0.0.0" },
  });

  app.notFound((c) => problema(c, 404, "Não encontrado"));
  app.onError((erro, c) => {
    if (erro instanceof SyntaxError || (erro instanceof HTTPException && erro.status === 400)) {
      return problema(c, 400, "Pedido inválido");
    }
    (c.get("registro") ?? registro).error({ err: erro }, "erro não tratado");
    return problema(c, 500, "Erro interno");
  });

  return app;
}
