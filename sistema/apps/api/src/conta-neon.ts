/*
 * Login de alunos avulsos pela Neon Auth (projeto Neon "brasilatlas", branch production, São Paulo).
 * Estes endereços são públicos (o navegador precisa deles); não são segredos. O site e as funções de IA usam
 * o mesmo valor; variáveis de ambiente (VITE_NEON_AUTH_URL no site, NEON_AUTH_BASE_URL e NEON_AUTH_JWKS_URL
 * nas funções) podem trocar, por exemplo, para um branch de teste.
 */
export const NEON_AUTH_BASE_URL_PADRAO = "https://ep-rough-truth-b6mwqlgy.neonauth.c-2.sa-east-1.aws.neon.tech/neondb/auth";
export const NEON_AUTH_JWKS_URL_PADRAO = `${NEON_AUTH_BASE_URL_PADRAO}/.well-known/jwks.json`;
