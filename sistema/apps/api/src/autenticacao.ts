import { betterAuth } from "better-auth";
import { captcha } from "better-auth/plugins/captcha";
import { magicLink } from "better-auth/plugins/magic-link";
import { sql } from "kysely";
import type { Banco } from "./banco.js";
import type { EnviarEmail } from "./email.js";
import { DOMINIO_ALUNO, loginAluno } from "./login-aluno.js";

export interface OpcoesAutenticacao {
  banco: Banco;
  segredo: string;
  urlAplicativo: string;
  enviarEmail: EnviarEmail;
  /** Limite de tentativas por endereço. Desligado só nos testes. */
  limitarTentativas?: boolean;
  /**
   * Cabeçalho com o endereço de internet de quem pediu. Atrás do repasse da
   * Cloudflare é "x-atlas-ip", que só o repasse grava (o servidor recusa pedidos
   * sem o segredo do repasse). Sem repasse, o padrão (x-forwarded-for).
   */
  cabecalhoIp?: string;
  /** Verificação contra robôs (Cloudflare Turnstile) ao pedir o link de entrada. */
  turnstile?: { segredo: string; enderecoVerificacao?: string };
}

/** Pedidos de link por endereço de internet: no máximo 5 a cada 10 minutos. */
export const LIMITE_PEDIDOS_LINK = { window: 600, max: 5 };

/** Validade do link de entrada enviado por e-mail. */
export const VALIDADE_LINK_MINUTOS = 15;

/**
 * Login de adultos (direção e professores) por link enviado ao e-mail.
 *
 * - Sem senha e sem cadastro aberto: a conta nasce quando a escola convida
 *   (rotas/convites.ts). Para um e-mail sem conta, nenhum link é enviado,
 *   e a resposta é a mesma, para não revelar quem tem conta.
 * - Tabelas no esquema auth, com nomes em português (migração 20261205120000).
 * - Telemetria da Better Auth desligada.
 */
export function criarAutenticacao({
  banco,
  segredo,
  urlAplicativo,
  enviarEmail,
  limitarTentativas = true,
  cabecalhoIp,
  turnstile,
}: OpcoesAutenticacao) {
  const temConta = async (email: string) => {
    const r = await sql<{ existe: boolean }>`
      select exists (select 1 from auth.usuario
                     where email = lower(${email}) and email not like ${"%@" + DOMINIO_ALUNO}) as existe`.execute(banco);
    return r.rows[0]?.existe === true;
  };

  return betterAuth({
    appName: "Brasil Atlas",
    baseURL: urlAplicativo,
    basePath: "/api/auth",
    secret: segredo,
    trustedOrigins: [urlAplicativo],
    telemetry: { enabled: false },
    database: { db: banco, type: "postgres", schemaName: "auth" },
    advanced: {
      cookiePrefix: "atlas",
      // Identificadores UUID gerados pelo próprio Postgres (uuidv7, padrão das colunas).
      database: { generateId: "uuid" },
      ...(cabecalhoIp ? { ipAddress: { ipAddressHeaders: [cabecalhoIp] } } : {}),
    },
    // Guardado no banco: com várias cópias do servidor, todas contam juntas.
    rateLimit: {
      enabled: limitarTentativas,
      storage: "database",
      modelName: "limite_tentativas",
      fields: { key: "chave", count: "contagem", lastRequest: "ultimo_pedido" },
      window: 60,
      max: 60,
      customRules: { "/sign-in/magic-link": LIMITE_PEDIDOS_LINK },
    },
    emailAndPassword: { enabled: false },
    user: {
      modelName: "usuario",
      fields: {
        name: "nome",
        emailVerified: "email_verificado",
        image: "imagem",
        createdAt: "criado_em",
        updatedAt: "atualizado_em",
      },
    },
    session: {
      modelName: "sessao",
      expiresIn: 60 * 60 * 24 * 7, // uma semana
      updateAge: 60 * 60 * 24, // renova uma vez por dia de uso
      fields: {
        userId: "usuario_id",
        expiresAt: "expira_em",
        ipAddress: "endereco_ip",
        userAgent: "aparelho",
        createdAt: "criado_em",
        updatedAt: "atualizado_em",
      },
      additionalFields: {
        escolaId: { type: "string", required: false, input: false, fieldName: "escola_id" },
      },
    },
    account: {
      modelName: "conta",
      fields: {
        userId: "usuario_id",
        providerId: "provedor_id",
        accountId: "conta_id",
        accessToken: "token_acesso",
        refreshToken: "token_renovacao",
        idToken: "token_id",
        accessTokenExpiresAt: "token_acesso_expira_em",
        refreshTokenExpiresAt: "token_renovacao_expira_em",
        scope: "escopo",
        password: "senha",
        createdAt: "criado_em",
        updatedAt: "atualizado_em",
      },
    },
    verification: {
      modelName: "verificacao",
      fields: {
        identifier: "identificador",
        value: "valor",
        expiresAt: "expira_em",
        createdAt: "criado_em",
        updatedAt: "atualizado_em",
      },
    },
    plugins: [
      // Alunos entram com código pessoal, sem e-mail (login-aluno.ts).
      loginAluno(banco, segredo),
      ...(turnstile
        ? [
            captcha({
              provider: "cloudflare-turnstile",
              secretKey: turnstile.segredo,
              endpoints: ["/sign-in/magic-link"],
              ...(turnstile.enderecoVerificacao ? { siteVerifyURLOverride: turnstile.enderecoVerificacao } : {}),
            }),
          ]
        : []),
      magicLink({
        disableSignUp: true,
        expiresIn: VALIDADE_LINK_MINUTOS * 60,
        storeToken: "hashed", // o banco guarda só o resumo do link
        sendMagicLink: async ({ email, url }) => {
          if (!(await temConta(email))) return;
          await enviarEmail({
            para: email,
            assunto: "Seu link para entrar na Brasil Atlas",
            texto:
              `Para entrar, abra este link (vale por ${VALIDADE_LINK_MINUTOS} minutos e uma única vez):\n\n${url}\n\n` +
              "Se você não pediu para entrar, ignore este e-mail.",
          });
        },
      }),
    ],
  });
}

export type Autenticacao = ReturnType<typeof criarAutenticacao>;
