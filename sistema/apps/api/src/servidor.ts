import { serve } from "@hono/node-server";
import { criarApp } from "./app.js";
import { criarBanco } from "./banco.js";
import { lerConfig } from "./config.js";
import { criarRegistro } from "./registro.js";
import { criarAutenticacao } from "./autenticacao.js";
import { criarEnvioSmtp } from "./email.js";
import { CABECALHO_IP } from "./repasse.js";
import { contaBetterAuth } from "./sessao.js";
import { servicosIA } from "./ia/servicos.js";

const config = lerConfig();
const registro = criarRegistro(config.LOG_LEVEL);
const banco = criarBanco(config.DATABASE_URL);

const enviarEmail = criarEnvioSmtp(config.SMTP_URL, config.EMAIL_REMETENTE);
const auth = criarAutenticacao({
  banco,
  segredo: config.AUTH_SEGREDO,
  urlAplicativo: config.URL_APLICATIVO,
  enviarEmail,
  ...(config.SEGREDO_REPASSE ? { cabecalhoIp: CABECALHO_IP } : {}),
  ...(config.TURNSTILE_SEGREDO ? { turnstile: { segredo: config.TURNSTILE_SEGREDO } } : {}),
});
const app = criarApp({
  banco,
  registro,
  buscarConta: contaBetterAuth(auth, banco),
  enviarEmail,
  urlAplicativo: config.URL_APLICATIVO,
  pimentaCodigos: config.AUTH_SEGREDO,
  auth,
  ia: servicosIA(config),
  ...(config.SEGREDO_REPASSE ? { segredoRepasse: config.SEGREDO_REPASSE } : {}),
});

registro.info(
  { dicaGerada: config.DICAS_IA === "ligado" ? config.DICAS_MODELO : config.DICAS_IA, leitura: config.LEITURA_IA },
  "inteligência artificial",
);

const servidor = serve({ fetch: app.fetch, port: config.PORT }, (info) => {
  registro.info({ porta: info.port }, "servidor no ar");
});

// Desligamento limpo: para de aceitar pedidos, termina os que estão em andamento e fecha o banco.
let desligando = false;
function desligar(sinal: string) {
  if (desligando) return;
  desligando = true;
  registro.info({ sinal }, "desligando");
  const limite = setTimeout(() => process.exit(1), 10_000);
  limite.unref();
  servidor.close(async () => {
    await banco.destroy();
    process.exit(0);
  });
}
process.on("SIGTERM", () => desligar("SIGTERM"));
process.on("SIGINT", () => desligar("SIGINT"));
