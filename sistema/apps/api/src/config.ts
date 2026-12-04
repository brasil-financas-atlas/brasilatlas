import { z } from "zod";

const esquema = z.object({
  DATABASE_URL: z.string().startsWith("postgres"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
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
