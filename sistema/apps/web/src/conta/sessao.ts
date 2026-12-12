/*
 * Conta de aluno avulso pela Neon Auth (Managed Better Auth): e-mail e senha. Esqueceu a senha? Um código
 * chega no e-mail e o aluno escolhe outra.
 *
 * - O cliente @neon/auth só é baixado quando alguém usa a conta (quem nunca entrou não paga o peso).
 * - Para a IA (Pages Functions), o site manda o token da Neon em "Authorization: Bearer". O servidor confere
 *   a assinatura pelo JWKS do projeto (apps/api/src/ia/seguranca-pages.ts). O token vale 15 minutos;
 *   guardamos na memória e pedimos outro perto de vencer.
 * - Alguns navegadores (Safari anterior ao 26.2) bloqueiam o cookie da Neon, que é de outro endereço. Quando isso
 *   acontece, o site refaz a entrada por /v1/conta/auth, no próprio endereço (apps/api/src/conta-pages.ts).
 * - Nada disso vale nota nem aparece para outros: a conta só libera a leitura da letra e as ajudas da IA.
 */

import { NEON_AUTH_BASE_URL_PADRAO } from "../../../api/src/conta-neon";

/** "0" desliga o login neste build (por exemplo, numa prévia sem a IA ligada). */
const URL_LOGIN: string | undefined =
  import.meta.env.VITE_NEON_AUTH_URL === "0" ? undefined : import.meta.env.VITE_NEON_AUTH_URL || NEON_AUTH_BASE_URL_PADRAO;
/** Marca deste aparelho de que houve login, para não baixar o cliente à toa em cada pedido à IA. */
const CHAVE_LOGADO = "atlas.conta.logado";
/** Marca de que este navegador bloqueia o cookie da Neon e a sessão está no endereço do site. */
const CHAVE_PELO_SITE = "atlas.conta.peloSite";
const CAMINHO_PELO_SITE = "/v1/conta/auth";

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
}
const enderecoLogin = () => (pelaConexaoDoSite() ? window.location.origin + CAMINHO_PELO_SITE : URL_LOGIN!);

async function criar(): Promise<Cliente> {
  const { createAuthClient } = await import("@neon/auth");
  return createAuthClient(enderecoLogin()) as unknown as Cliente;
}
let cliente: Promise<Cliente> | null = null;
const obterCliente = () => (cliente ??= criar());

function pelaConexaoDoSite() {
  try {
    return localStorage.getItem(CHAVE_PELO_SITE) === "1";
  } catch {
    return false;
  }
}
function usarConexaoDoSite(sim: boolean) {
  if (sim === pelaConexaoDoSite()) return;
  try {
    if (sim) localStorage.setItem(CHAVE_PELO_SITE, "1");
    else localStorage.removeItem(CHAVE_PELO_SITE);
  } catch {
    /* modo privado */
  }
  cliente = null;
}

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

/**
 * Pede o token sem passar pelo cliente @neon/auth: ele guarda a sessão por 1 minuto e, nesse tempo, responde a
 * token() com a sessão guardada, sem token. A caneta pedia para entrar com o aluno já logado.
 */
async function pedirToken(): Promise<{ status: number; token: string | null }> {
  const r = await fetch(`${enderecoLogin()}/token`, { credentials: "include", headers: { accept: "application/json" } });
  const corpo = r.ok ? ((await r.json()) as { token?: string } | null) : null;
  return { status: r.status, token: corpo?.token ?? null };
}

/** A senha conferiu, mas a Neon não reconhece a sessão logo em seguida: o navegador não guardou o cookie. */
async function cookieBloqueado(): Promise<boolean> {
  try {
    return (await pedirToken()).status === 401;
  } catch {
    return false; // falha de rede não é cookie bloqueado
  }
}

/** Refaz a entrada pelo endereço do site. Se nem assim a sessão ficar, avisa em vez de fingir que entrou. */
async function entrarPeloSite(email: string, senha: string): Promise<Resultado> {
  usarConexaoDoSite(true);
  let falha: unknown = null;
  try {
    const c = await obterCliente();
    const { data, error } = await c.signIn.email({ email, password: senha });
    if (!error && data && !(await cookieBloqueado())) return entrou(data.user?.email ?? email);
    falha = error;
  } catch (erro) {
    falha = erro;
  }
  usarConexaoDoSite(false);
  return {
    ok: false,
    mensagem: falha ? mensagemDe(falha) : "Este navegador não deixou guardar a sua entrada. Ative os cookies ou tente outro navegador.",
  };
}

/** Entra com e-mail e senha. */
export async function entrarComSenha(email: string, senha: string): Promise<Resultado> {
  const limpo = email.trim();
  usarConexaoDoSite(false);
  try {
    const c = await obterCliente();
    const { data, error } = await c.signIn.email({ email: limpo, password: senha });
    if (error || !data) return { ok: false, mensagem: mensagemDe(error) };
    if (await cookieBloqueado()) return await entrarPeloSite(limpo, senha);
    return entrou(data.user?.email ?? limpo);
  } catch (erro) {
    return { ok: false, mensagem: mensagemDe(erro) };
  }
}

/** Cria a conta e já entra. O nome que a Neon exige vem do próprio e-mail: não pedimos nome ao aluno. */
export async function criarConta(email: string, senha: string): Promise<Resultado> {
  const limpo = email.trim();
  usarConexaoDoSite(false);
  try {
    const c = await obterCliente();
    const { data, error } = await c.signUp.email({ email: limpo, password: senha, name: limpo.split("@")[0]! });
    if (error || !data) return { ok: false, mensagem: mensagemDe(error) };
    if (await cookieBloqueado()) return await entrarPeloSite(limpo, senha);
    return entrou(data.user?.email ?? limpo);
  } catch (erro) {
    return { ok: false, mensagem: mensagemDe(erro) };
  }
}

/** Esqueceu a senha: manda um código para o e-mail. */
export async function pedirCodigoDeSenha(email: string): Promise<{ ok: true } | { ok: false; mensagem: string }> {
  usarConexaoDoSite(false); // não depende de cookie: direto na Neon
  try {
    const { error } = await (await obterCliente()).emailOtp.sendVerificationOtp({ email: email.trim(), type: "forget-password" });
    return error ? { ok: false, mensagem: mensagemDe(error) } : { ok: true };
  } catch (erro) {
    return { ok: false, mensagem: mensagemDe(erro) };
  }
}

/** Troca a senha com o código do e-mail e já entra com a senha nova. */
export async function trocarSenha(email: string, codigo: string, senhaNova: string): Promise<Resultado> {
  usarConexaoDoSite(false);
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
  usarConexaoDoSite(false);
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
    const { status, token: valor } = await pedirToken();
    if (status === 401) {
      // A sessão acabou de verdade: o topo volta a mostrar "Entrar" em vez de fingir que há conta.
      marcarLogado(false);
      usarConexaoDoSite(false);
      avisar();
    }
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

/**
 * Pedido que exige conta (ler a letra). Para quem já entrou:
 * - token recusado é renovado uma vez antes de desistir;
 * - login fora do ar é falha passageira (lança erro), não "entre na sua conta".
 */
export async function pedirComConta(buscar: typeof fetch, endereco: string, init: RequestInit): Promise<Response> {
  const enviar = async () => {
    const comToken = await comConta(init);
    if (comToken === init && pareceLogado()) throw new Error("login indisponível agora");
    return buscar(endereco, comToken);
  };
  const r = await enviar();
  if (r.status !== 401 || !pareceLogado()) return r;
  tokenGuardado = null;
  return enviar();
}
