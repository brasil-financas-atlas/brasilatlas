import { z } from "zod";

const esquema = z.object({
  DATABASE_URL: z.string().startsWith("postgres"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  // Segredo que assina os cookies de sessão. Pelo menos 32 caracteres aleatórios.
  AUTH_SEGREDO: z.string().min(32),
  // Endereço público do aplicativo web. O servidor fica atrás dele, em /api e /v1.
  URL_APLICATIVO: z.url(),
  // Servidor de e-mail, por exemplo smtp://email:1025 (Mailpit) no ambiente local.
  SMTP_URL: z.string().regex(/^smtps?:\/\//),
  EMAIL_REMETENTE: z.string().min(3),
  // Publicação atrás do repasse da Cloudflare Pages (sistema/functions). Quando existe,
  // o servidor só atende pedidos que trazem este segredo, e o endereço de quem pediu
  // vem do cabeçalho que o repasse grava. Vazio no ambiente local.
  SEGREDO_REPASSE: z.string().min(32).optional(),
  // Segredo do Cloudflare Turnstile (verificação contra robôs ao pedir o link). Opcional.
  TURNSTILE_SEGREDO: z.string().min(10).optional(),
});

export type Config = z.infer<typeof esquema>;

export function lerConfig(ambiente: NodeJS.ProcessEnv = process.env): Config {
  const r = esquema.safeParse(ambiente);
  if (!r.success) {
    // Mostra só os nomes das variáveis com problema, nunca os valores (podem ter senha).
    const nomes = r.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Configuração inválida: ${nomes}`);
  }
  return r.data;
}
