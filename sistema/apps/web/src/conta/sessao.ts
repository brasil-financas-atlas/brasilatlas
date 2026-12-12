/*
 * Conta de aluno avulso pela Neon Auth (Managed Better Auth): e-mail e senha. Esqueceu a senha? Um código
 * chega no e-mail e o aluno escolhe outra.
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
 * Os métodos do cliente da Neon que o site usa (documentados em neon.com/docs/reference/javascript-sdk).
 * A tipagem do pacote perde emailOtp e token por diferença de versão entre as dependências internas dele;
 * esta interface explícita evita depender disso.
 */
type RespostaUsuario = Promise<{ data?: { user?: { email?: string } } | null; error?: unknown }>;
interface Cliente {
  emailOtp: {
    sendVerificationOtp(a: { email: string; type: "forget-password" }): Promise<{ error?: unknown }>;
    resetPassword(a: { email: string; otp: string; password: string }): Promise<{ error?: unknown }>;
  };
  signIn: { email(a: { email: string; password: string }): RespostaUsuario };
  signUp: { email(a: { email: string; password: string; name: string }): RespostaUsuario };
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
  if (/INVALID_EMAIL_OR_PASSWORD|INVALID_PASSWORD|CREDENTIAL/i.test(codigo) || e?.status === 401) return "E-mail ou senha não conferem.";
  if (/USER_ALREADY_EXISTS|ALREADY/i.test(codigo)) return "Já existe uma conta com esse e-mail. Use Entrar.";
  if (/PASSWORD_TOO_SHORT/i.test(codigo)) return "A senha precisa de pelo menos 8 caracteres.";
  if (/PASSWORD_TOO_LONG/i.test(codigo)) return "Essa senha é longa demais.";
  if (/INVALID_EMAIL/i.test(codigo)) return "Esse e-mail não parece certo. Confira e tente de novo.";
  return "Não deu para falar com o login agora. Confira a internet e tente de novo.";
}

type Resultado = { ok: true; email: string } | { ok: false; mensagem: string };

function entrou(email: string): Resultado {
  marcarLogado(true);
  tokenGuardado = null;
  avisar();
  return { ok: true, email };
}

/** Entra com e-mail e senha. */
export async function entrarComSenha(email: string, senha: string): Promise<Resultado> {
  try {
    const { data, error } = await (await obterCliente()).signIn.email({ email: email.trim(), password: senha });
    if (error || !data) return { ok: false, mensagem: mensagemDe(error) };
    return entrou(data.user?.email ?? email.trim());
  } catch (erro) {
    return { ok: false, mensagem: mensagemDe(erro) };
  }
}

/** Cria a conta e já entra. O nome que a Neon exige vem do próprio e-mail: não pedimos nome ao aluno. */
export async function criarConta(email: string, senha: string): Promise<Resultado> {
  try {
    const limpo = email.trim();
    const { data, error } = await (await obterCliente()).signUp.email({ email: limpo, password: senha, name: limpo.split("@")[0]! });
    if (error || !data) return { ok: false, mensagem: mensagemDe(error) };
    return entrou(data.user?.email ?? limpo);
  } catch (erro) {
    return { ok: false, mensagem: mensagemDe(erro) };
  }
}

/** Esqueceu a senha: manda um código para o e-mail. */
export async function pedirCodigoDeSenha(email: string): Promise<{ ok: true } | { ok: false; mensagem: string }> {
  try {
    const { error } = await (await obterCliente()).emailOtp.sendVerificationOtp({ email: email.trim(), type: "forget-password" });
    return error ? { ok: false, mensagem: mensagemDe(error) } : { ok: true };
  } catch (erro) {
    return { ok: false, mensagem: mensagemDe(erro) };
  }
}

/** Troca a senha com o código do e-mail e já entra com a senha nova. */
export async function trocarSenha(email: string, codigo: string, senhaNova: string): Promise<Resultado> {
  try {
    const { error } = await (await obterCliente()).emailOtp.resetPassword({ email: email.trim(), otp: codigo.replace(/\D/g, ""), password: senhaNova });
    if (error) return { ok: false, mensagem: mensagemDe(error) };
    return entrarComSenha(email, senhaNova);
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
