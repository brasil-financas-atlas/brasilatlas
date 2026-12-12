/*
 * Conta de aluno avulso pela Neon Auth (Managed Better Auth). Entrar é por código no e-mail: sem senha.
 *
 * - O cliente @neon/auth só é baixado quando alguém usa a conta (quem nunca entrou não paga o peso).
 * - Para a IA (Pages Functions), o site manda o token da Neon em "Authorization: Bearer". O servidor confere
 *   a assinatura pelo JWKS do projeto (apps/api/src/ia/seguranca-pages.ts). O token vale 15 minutos;
 *   guardamos na memória e pedimos outro perto de vencer.
 * - Nada disso vale nota nem aparece para outros: a conta só libera a leitura da letra e as ajudas da IA.
 */

import { NEON_AUTH_BASE_URL_PADRAO } from "../../../api/src/conta-neon";

/** "0" desliga o login neste build (por exemplo, numa prévia sem a IA ligada). */
const URL_LOGIN: string | undefined =
  import.meta.env.VITE_NEON_AUTH_URL === "0" ? undefined : import.meta.env.VITE_NEON_AUTH_URL || NEON_AUTH_BASE_URL_PADRAO;
/** Marca deste aparelho de que houve login, para não baixar o cliente à toa em cada pedido à IA. */
const CHAVE_LOGADO = "atlas.conta.logado";

export const contaDisponivel = () => Boolean(URL_LOGIN);

/**
 * Os 5 métodos do cliente da Neon que o site usa (documentados em neon.com/docs/reference/javascript-sdk).
 * A tipagem do pacote perde emailOtp e token por diferença de versão entre as dependências internas dele;
 * esta interface explícita evita depender disso.
 */
interface Cliente {
  emailOtp: { sendVerificationOtp(a: { email: string; type: "sign-in" }): Promise<{ error?: unknown }> };
  signIn: { emailOtp(a: { email: string; otp: string }): Promise<{ data?: { user?: { email?: string } } | null; error?: unknown }> };
  getSession(): Promise<{ data?: { user?: { email?: string } } | null }>;
  signOut(): Promise<unknown>;
  token(): Promise<{ data?: { token?: string } | null }>;
}
async function criar(): Promise<Cliente> {
  const { createAuthClient } = await import("@neon/auth");
  return createAuthClient(URL_LOGIN!) as unknown as Cliente;
}
let cliente: Promise<Cliente> | null = null;
const obterCliente = () => (cliente ??= criar());

function marcarLogado(sim: boolean) {
  try {
    if (sim) localStorage.setItem(CHAVE_LOGADO, "1");
    else localStorage.removeItem(CHAVE_LOGADO);
  } catch {
    /* modo privado */
  }
}
/** Este aparelho já entrou (marca local; a sessão de verdade é conferida pela Neon). */
export const estaLogado = () => pareceLogado();
function pareceLogado() {
  try {
    return localStorage.getItem(CHAVE_LOGADO) === "1";
  } catch {
    return false;
  }
}

const ouvintes = new Set<() => void>();
/** Avisa telas (cabeçalho, caderno) quando a pessoa entra ou sai. */
export function aoMudarConta(f: () => void): () => void {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}
const avisar = () => ouvintes.forEach((f) => f());

function mensagemDe(erro: unknown): string {
  const e = erro as { code?: string; status?: number; message?: string } | null;
  const codigo = e?.code ?? "";
  if (/TOO_MANY|RATE/i.test(codigo) || e?.status === 429) return "Muitas tentativas. Espere um pouco e peça outro código.";
  if (/INVALID_OTP|OTP_EXPIRED|EXPIRED/i.test(codigo)) return "Esse código não vale (errado ou vencido). Confira ou peça outro.";
  if (/INVALID_EMAIL/i.test(codigo)) return "Esse e-mail não parece certo. Confira e tente de novo.";
  return "Não deu para falar com o login agora. Confira a internet e tente de novo.";
}

/** Envia o código de entrada para o e-mail. A conta é criada na primeira entrada. */
export async function enviarCodigo(email: string): Promise<{ ok: true } | { ok: false; mensagem: string }> {
  try {
    const c = await obterCliente();
    const { error } = await c.emailOtp.sendVerificationOtp({ email: email.trim(), type: "sign-in" });
    return error ? { ok: false, mensagem: mensagemDe(error) } : { ok: true };
  } catch (erro) {
    return { ok: false, mensagem: mensagemDe(erro) };
  }
}

/** Confere o código e entra. */
export async function entrarComCodigo(email: string, codigo: string): Promise<{ ok: true; email: string } | { ok: false; mensagem: string }> {
  try {
    const c = await obterCliente();
    const { data, error } = await c.signIn.emailOtp({ email: email.trim(), otp: codigo.replace(/\D/g, "") });
    if (error || !data) return { ok: false, mensagem: mensagemDe(error) };
    marcarLogado(true);
    tokenGuardado = null;
    avisar();
    return { ok: true, email: data.user?.email ?? email.trim() };
  } catch (erro) {
    return { ok: false, mensagem: mensagemDe(erro) };
  }
}

/** E-mail de quem está logado, ou null. Só consulta a Neon se este aparelho já entrou alguma vez. */
export async function contaAtual(): Promise<{ email: string } | null> {
  if (!contaDisponivel() || !pareceLogado()) return null;
  try {
    const c = await obterCliente();
    const { data } = await c.getSession();
    const email = data?.user?.email;
    if (!email) {
      marcarLogado(false);
      return null;
    }
    return { email };
  } catch {
    return null;
  }
}

export async function sair(): Promise<void> {
  try {
    if (contaDisponivel()) await (await obterCliente()).signOut();
  } catch {
    /* sai deste aparelho mesmo sem resposta */
  }
  marcarLogado(false);
  tokenGuardado = null;
  avisar();
}

let tokenGuardado: { valor: string; venceEm: number } | null = null;

function venceEm(jwt: string): number {
  try {
    const carga = JSON.parse(atob(jwt.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: number };
    return (carga.exp ?? 0) * 1000;
  } catch {
    return 0;
  }
}

/** Token para a IA, ou null (sem conta). Reaproveita até 1 minuto antes de vencer. */
export async function tokenDaConta(): Promise<string | null> {
  if (!contaDisponivel() || !pareceLogado()) return null;
  if (tokenGuardado && tokenGuardado.venceEm - Date.now() > 60_000) return tokenGuardado.valor;
  try {
    const { data } = await (await obterCliente()).token();
    const valor = data?.token;
    if (!valor) return null;
    tokenGuardado = { valor, venceEm: venceEm(valor) };
    return valor;
  } catch {
    return null;
  }
}

/** Acrescenta "Authorization: Bearer" aos pedidos para a IA quando há conta. Sem conta, devolve o pedido igual. */
export async function comConta(init: RequestInit = {}): Promise<RequestInit> {
  const t = await tokenDaConta();
  if (!t) return init;
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${t}`);
  return { ...init, headers };
}
