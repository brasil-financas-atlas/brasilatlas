/*
 * Camada de segurança das rotas de IA na Cloudflare Pages (sem dependências externas).
 * - Sessão obrigatória (cookie via API_ORIGEM/SEGREDO_REPASSE ou JWT via JWKS com cache).
 * - Sem vazar segredos, textos de alunos ou cabeçalhos de autorização.
 */

import { NEON_AUTH_BASE_URL_PADRAO, NEON_AUTH_JWKS_URL_PADRAO } from "../conta-neon.js";
import { custoUsd } from "./claude.js";

export type PapelIA = "aluno" | "professor" | "direcao";
export type RotaIA = "leitura" | "pagina" | "dica" | "provas" | "tutor" | "aula" | "trilha";

export interface ArmazenamentoKV {
  get(chave: string): Promise<string | null>;
  put(chave: string, valor: string, opcoes?: { expirationTtl?: number }): Promise<void>;
}

export interface SessaoIA {
  usuarioId: string;
  papel: PapelIA;
  anonimo?: boolean;
}

export interface AmbienteSegurancaPages {
  API_ORIGEM?: string;
  SEGREDO_REPASSE?: string;
  SUPABASE_JWKS_URL?: string;
  /** Login de alunos avulsos pela Neon Auth: JWKS e URL base do login (públicos, não são segredos). */
  NEON_AUTH_JWKS_URL?: string;
  NEON_AUTH_BASE_URL?: string;
  /** Público esperado no campo `aud` do JWT do Supabase (padrão: "authenticated"). */
  SUPABASE_JWT_AUD?: string;
  /** Emissor esperado no campo `iss` do JWT do Supabase; se definido, precisa bater exatamente. */
  SUPABASE_JWT_ISS?: string;
  /** Com "1", libera as rotas do caderno (leitura, página, dica) sem sessão, com cota por IP. */
  IA_ABERTA?: string;
  /** Sal fixo do ambiente para resumir CF-Connecting-IP em SHA-256 (nunca guarda o IP em claro). */
  SAL_COTA?: string;
  /** Binding KV da Cloudflare Pages para cotas por usuário e teto diário global. */
  IA_COTAS?: ArmazenamentoKV;
  COTA_LEITURA?: string;
  COTA_PAGINA?: string;
  COTA_DICA?: string;
  COTA_PROVAS?: string;
  COTA_TUTOR?: string;
  COTA_AULA?: string;
  COTA_TRILHA?: string;
  COTA_ANONIMA_LEITURA?: string;
  COTA_ANONIMA_PAGINA?: string;
  COTA_ANONIMA_DICA?: string;
  COTA_ANONIMA_TUTOR?: string;
  COTA_ANONIMA_AULA?: string;
  COTA_ANONIMA_TRILHA?: string;
  TETO_DIARIO_USD?: string;
  /** Lista opcional de origens extras separadas por vírgula; sem ela, vale só a mesma origem do site. */
  ORIGENS_PERMITIDAS?: string;
  /** Gancho opcional para testes (evita chamadas de rede). */
  verificarSessao?: (request: Request) => Promise<SessaoIA | null>;
}

/** Modelos gratuitos (:free, /free, free), Nemotron e DeepInfra são proibidos com material de alunos menores. */
export const MODELO_PROIBIDO = /(?:^|\/|:)free(?::|$)|nemotron|deepinfra/i;

export const respostaProblema = (status: number, title: string) =>
  new Response(JSON.stringify({ type: "about:blank", title, status }), {
    status,
    headers: {
      "content-type": "application/problem+json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

async function sha256Hex(texto: string): Promise<string> {
  const digesto = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(digesto), (b) => b.toString(16).padStart(2, "0")).join("");
}

// ------------------------------------------------------------------ JWKS (cache em memória por isolado)

interface JwkChave {
  kid?: string;
  kty: string;
  alg?: string;
  n?: string;
  e?: string;
  crv?: string;
  x?: string;
  y?: string;
}

const cacheJwks = new Map<string, { expiraEm: number; chaves: JwkChave[] }>();
const TTL_JWKS_MS = 10 * 60_000;

export function limparCacheJwks() {
  cacheJwks.clear();
}

function base64UrlParaBytes(s: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const buf = new ArrayBuffer(bin.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function obterChavesJwks(url: string, buscar: typeof fetch): Promise<JwkChave[]> {
  const agora = Date.now();
  const salvo = cacheJwks.get(url);
  if (salvo && salvo.expiraEm > agora) return salvo.chaves;
  const r = await buscar(url, { method: "GET" }).catch(() => null);
  if (!r || !r.ok) return [];
  const dados = (await r.json().catch(() => null)) as { keys?: JwkChave[] } | null;
  const chaves = Array.isArray(dados?.keys) ? dados.keys : [];
  if (chaves.length > 0) cacheJwks.set(url, { expiraEm: agora + TTL_JWKS_MS, chaves });
  return chaves;
}

async function verificarJwtJwks(
  token: string,
  jwksUrl: string,
  buscar: typeof fetch,
  opcoes?: { audEsperado?: string | null; issEsperado?: string; issOrigem?: string; papelFixo?: PapelIA },
): Promise<SessaoIA | null> {
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  const [cabB64, cargaB64, assB64] = partes as [string, string, string];
  let cab: { alg?: string; kid?: string };
  let carga: {
    sub?: string;
    exp?: number;
    nbf?: number;
    aud?: string | string[];
    iss?: string;
    papel?: string;
    app_metadata?: { papel?: string; role?: string };
    role?: string;
  };
  try {
    cab = JSON.parse(new TextDecoder().decode(base64UrlParaBytes(cabB64)));
    carga = JSON.parse(new TextDecoder().decode(base64UrlParaBytes(cargaB64)));
  } catch {
    return null;
  }
  const agoraMs = Date.now();
  if (!carga.sub || typeof carga.exp !== "number" || carga.exp * 1000 <= agoraMs) return null;
  if (carga.nbf !== undefined && (typeof carga.nbf !== "number" || carga.nbf * 1000 > agoraMs + 60_000)) return null;

  // null: o emissor não usa "aud" fixo (Neon Auth); a chave do JWKS já é exclusiva do projeto.
  if (opcoes?.audEsperado !== null) {
    const audEsperado = opcoes?.audEsperado?.trim() || "authenticated";
    const audOk = typeof carga.aud === "string" ? carga.aud === audEsperado : Array.isArray(carga.aud) && carga.aud.includes(audEsperado);
    if (!audOk) return null;
  }
  const issEsperado = opcoes?.issEsperado?.trim();
  if (issEsperado && carga.iss !== issEsperado) return null;
  // Emissor da mesma origem do login configurado (a URL base completa ou só a origem dela).
  if (opcoes?.issOrigem) {
    try {
      if (typeof carga.iss !== "string" || new URL(carga.iss).origin !== new URL(opcoes.issOrigem).origin) return null;
    } catch {
      return null;
    }
  }

  const alg = cab.alg;
  if (alg !== "RS256" && alg !== "ES256" && alg !== "EdDSA") return null;

  const chaves = await obterChavesJwks(jwksUrl, buscar);
  if (chaves.length > 1 && !cab.kid) return null;
  const candidata = chaves.find((k) => {
    const ktyOk = alg === "RS256" ? k.kty === "RSA" : alg === "EdDSA" ? k.kty === "OKP" && k.crv === "Ed25519" : k.kty === "EC";
    if (!ktyOk) return false;
    if (k.kid !== undefined) return typeof cab.kid === "string" && cab.kid === k.kid;
    return !cab.kid;
  });
  if (!candidata) return null;

  try {
    const algoritmoImport =
      alg === "RS256"
        ? { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }
        : alg === "EdDSA"
          ? { name: "Ed25519" }
          : { name: "ECDSA", namedCurve: candidata.crv ?? "P-256" };
    const algoritmoVerify =
      alg === "RS256"
        ? { name: "RSASSA-PKCS1-v1_5" }
        : alg === "EdDSA"
          ? { name: "Ed25519" }
          : { name: "ECDSA", hash: "SHA-256" };
    const chave = await crypto.subtle.importKey("jwk", candidata as JsonWebKey, algoritmoImport, false, ["verify"]);
    const ok = await crypto.subtle.verify(
      algoritmoVerify,
      chave,
      base64UrlParaBytes(assB64),
      new TextEncoder().encode(`${cabB64}.${cargaB64}`),
    );
    if (!ok) return null;
  } catch {
    return null;
  }

  if (opcoes?.papelFixo) return { usuarioId: carga.sub, papel: opcoes.papelFixo };
  const bruto = carga.papel ?? carga.app_metadata?.papel ?? carga.app_metadata?.role ?? carga.role ?? "aluno";
  const papel: PapelIA = bruto === "direcao" || bruto === "professor" ? bruto : "aluno";
  return { usuarioId: carga.sub, papel };
}

// ------------------------------------------------------------------ Verificação via API_ORIGEM (cookie Better Auth)

async function verificarSessaoCookie(
  request: Request,
  env: AmbienteSegurancaPages,
  buscar: typeof fetch,
): Promise<{ sessao: SessaoIA } | { erro: Response } | null> {
  const cookie = request.headers.get("cookie");
  const apiOrigem = env.API_ORIGEM?.trim();
  const segredoRepasse = env.SEGREDO_REPASSE?.trim();
  if (!cookie || !apiOrigem || !segredoRepasse) return null;

  let origem: URL;
  try {
    origem = new URL(apiOrigem);
  } catch {
    console.error(JSON.stringify({ erro: "api_origem_invalida" }));
    return { erro: respostaProblema(503, "Serviço temporariamente indisponível.") };
  }
  if (origem.protocol !== "https:" && origem.hostname !== "localhost" && origem.hostname !== "127.0.0.1") {
    return { erro: respostaProblema(503, "Serviço temporariamente indisponível.") };
  }

  const headers = { cookie, "x-atlas-repasse": segredoRepasse };

  // Tenta /v1/eu primeiro (direção/professor/aluno com vínculo ativo) e, se 403, tenta /v1/aluno.
  const rEu = await buscar(new URL("/v1/eu", origem), { method: "GET", headers }).catch(() => null);
  if (rEu && rEu.ok) {
    const dados = (await rEu.json().catch(() => null)) as {
      email?: string;
      escolaAtual?: string | null;
      escolas?: { id: string; papeis: string[] }[];
    } | null;
    if (!dados?.email) return null;
    const escolas = Array.isArray(dados.escolas) ? dados.escolas : [];
    if (escolas.length === 0 || !dados.escolaAtual) return null;
    const atual = escolas.find((e) => e.id === dados.escolaAtual);
    if (!atual) return null;
    const papeis = Array.isArray(atual.papeis) ? atual.papeis : [];
    const papel: PapelIA | null = papeis.includes("direcao")
      ? "direcao"
      : papeis.includes("professor")
        ? "professor"
        : papeis.includes("aluno")
          ? "aluno"
          : null;
    if (!papel) return null;
    return { sessao: { usuarioId: dados.email, papel } };
  }

  const rAluno = await buscar(new URL("/v1/aluno", origem), { method: "GET", headers }).catch(() => null);
  if (rAluno && rAluno.ok) {
    const dados = (await rAluno.json().catch(() => null)) as {
      id?: string;
      pessoaId?: string;
      nome?: string;
      escola?: string;
    } | null;
    const identificador = dados?.pessoaId || dados?.id || (dados?.nome ? `${dados.escola ?? ""}:${dados.nome}` : "");
    if (identificador) {
      const sal = env.SAL_COTA?.trim() || segredoRepasse;
      const hash = await sha256Hex(`${sal}:aluno:${identificador}`);
      return { sessao: { usuarioId: `aluno:${hash}`, papel: "aluno" } };
    }
  }
  return null;
}

/** Resume CF-Connecting-IP com SAL_COTA em SHA-256; exige SAL_COTA e cf-connecting-ip (falha fechado). */
export async function identidadeAnonima(request: Request, env: AmbienteSegurancaPages): Promise<string | null> {
  const sal = env.SAL_COTA?.trim();
  const ip = request.headers.get("cf-connecting-ip")?.trim();
  if (!sal || !ip) return null;
  const hex = await sha256Hex(`${sal}:${ip}`);
  return `anon:${hex}`;
}

/** Exige sessão válida com um dos papéis aceitos. Sem sessão -> 401; papel errado -> 403.
 *  Quando permitirAnonimo=true e IA_ABERTA=1, exige SAL_COTA (503 se ausente) e cf-connecting-ip (401 se ausente). */
/**
 * Só o aluno avulso logado pela Neon Auth (token EdDSA da Neon), sem cookie da escola, sem
 * Supabase e sem anônimo: o id volta como o uuid de neon_auth."user". Para o que grava no banco
 * da Neon em nome do aluno (perfil-pages.ts).
 */
export async function sessaoNeon(
  request: Request,
  env: AmbienteSegurancaPages,
  buscar: typeof fetch = fetch,
): Promise<SessaoIA | null> {
  if (env.verificarSessao) return env.verificarSessao(request);
  const auth = request.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const jwks = env.NEON_AUTH_JWKS_URL?.trim() || NEON_AUTH_JWKS_URL_PADRAO;
  const base = env.NEON_AUTH_BASE_URL?.trim() || NEON_AUTH_BASE_URL_PADRAO;
  return verificarJwtJwks(auth.slice(7).trim(), jwks, buscar, { audEsperado: null, issOrigem: base, papelFixo: "aluno" });
}

export async function exigirSessao(
  request: Request,
  env: AmbienteSegurancaPages,
  papeisAceitos: readonly PapelIA[],
  buscar: typeof fetch = fetch,
  opcoes?: { permitirAnonimo?: boolean },
): Promise<{ sessao: SessaoIA } | { resposta: Response }> {
  let sessao: SessaoIA | null = null;
  if (env.verificarSessao) {
    sessao = await env.verificarSessao(request);
  } else {
    const auth = request.headers.get("authorization") ?? "";
    const jwksUrl = env.SUPABASE_JWKS_URL?.trim();
    if (auth.startsWith("Bearer ") && jwksUrl) {
      sessao = await verificarJwtJwks(auth.slice(7).trim(), jwksUrl, buscar, {
        ...(env.SUPABASE_JWT_AUD?.trim() ? { audEsperado: env.SUPABASE_JWT_AUD.trim() } : {}),
        ...(env.SUPABASE_JWT_ISS?.trim() ? { issEsperado: env.SUPABASE_JWT_ISS.trim() } : {}),
      });
    }
    const jwksNeon = env.NEON_AUTH_JWKS_URL?.trim() || NEON_AUTH_JWKS_URL_PADRAO;
    const baseNeon = env.NEON_AUTH_BASE_URL?.trim() || NEON_AUTH_BASE_URL_PADRAO;
    if (!sessao && auth.startsWith("Bearer ") && jwksNeon && baseNeon) {
      // Aluno avulso que entrou pela Neon Auth: o papel é sempre aluno (o token não traz papel nosso).
      sessao = await verificarJwtJwks(auth.slice(7).trim(), jwksNeon, buscar, { audEsperado: null, issOrigem: baseNeon, papelFixo: "aluno" });
    }
    if (!sessao) {
      const resCookie = await verificarSessaoCookie(request, env, buscar);
      if (resCookie && "erro" in resCookie) return { resposta: resCookie.erro };
      if (resCookie) sessao = resCookie.sessao;
    }
  }
  if (!sessao && opcoes?.permitirAnonimo && env.IA_ABERTA === "1") {
    if (!env.SAL_COTA?.trim()) {
      console.error(JSON.stringify({ erro: "sal_cota_ausente", detalhe: "IA_ABERTA=1 exige SAL_COTA configurado." }));
      return { resposta: respostaProblema(503, "Serviço temporariamente indisponível.") };
    }
    const anonId = await identidadeAnonima(request, env);
    if (!anonId) {
      return { resposta: respostaProblema(401, "É preciso entrar.") };
    }
    sessao = { usuarioId: anonId, papel: "aluno", anonimo: true };
  }
  if (!sessao) return { resposta: respostaProblema(401, "É preciso entrar.") };
  if (!papeisAceitos.includes(sessao.papel)) {
    return { resposta: respostaProblema(403, "Sem permissão para esta ação.") };
  }
  return { sessao };
}

// ------------------------------------------------------------------ Leitura limitada do corpo (sem confiar em content-length)

/** Lê o corpo em pedaços e para imediatamente ao passar de maxBytes. Retorna null se estourar o limite. */
export async function lerCorpoLimitado(request: Request, maxBytes: number): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array(0);
  const leitor = request.body.getReader();
  const pedacos: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await leitor.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await leitor.cancel().catch(() => {});
        return null;
      }
      pedacos.push(value);
    }
  } finally {
    leitor.releaseLock();
  }
  const saida = new Uint8Array(total);
  let pos = 0;
  for (const p of pedacos) {
    saida.set(p, pos);
    pos += p.byteLength;
  }
  return saida;
}

export async function lerJsonLimitado(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; dados: unknown } | { ok: false; status: 400 | 413 }> {
  const bytes = await lerCorpoLimitado(request, maxBytes);
  if (bytes === null) return { ok: false, status: 413 };
  try {
    return { ok: true, dados: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    return { ok: false, status: 400 };
  }
}

// ------------------------------------------------------------------ Cotas por usuário e teto diário global (KV)

const COTAS_PADRAO: Record<RotaIA, number> = { leitura: 300, pagina: 20, dica: 60, provas: 30, tutor: 40, aula: 60, trilha: 10 };
const COTAS_ANONIMAS_PADRAO: Record<RotaIA, number> = { leitura: 120, pagina: 8, dica: 30, provas: 0, tutor: 20, aula: 20, trilha: 4 };
const TTL_COTA_S = 172_800; // 48 horas

export function armazenamentoEmMemoria(): ArmazenamentoKV {
  const mapa = new Map<string, string>();
  return {
    async get(chave) {
      return mapa.get(chave) ?? null;
    },
    async put(chave, valor) {
      mapa.set(chave, valor);
    },
  };
}

const memoriaIsolado = armazenamentoEmMemoria();

function diaUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function numeroPositivo(bruto: string | undefined, padrao: number): number {
  if (!bruto || !bruto.trim()) return padrao;
  const n = Number(bruto.trim());
  return Number.isFinite(n) && n >= 0 ? n : padrao;
}

function limiteRota(env: AmbienteSegurancaPages, rota: RotaIA, anonimo = false): number {
  if (anonimo) {
    const mapaAnon: Record<RotaIA, string | undefined> = {
      leitura: env.COTA_ANONIMA_LEITURA,
      pagina: env.COTA_ANONIMA_PAGINA,
      dica: env.COTA_ANONIMA_DICA,
      provas: "0",
      tutor: env.COTA_ANONIMA_TUTOR,
      aula: env.COTA_ANONIMA_AULA,
      trilha: env.COTA_ANONIMA_TRILHA,
    };
    return Math.floor(numeroPositivo(mapaAnon[rota], COTAS_ANONIMAS_PADRAO[rota]));
  }
  const mapa: Record<RotaIA, string | undefined> = {
    leitura: env.COTA_LEITURA,
    pagina: env.COTA_PAGINA,
    dica: env.COTA_DICA,
    provas: env.COTA_PROVAS,
    tutor: env.COTA_TUTOR,
    aula: env.COTA_AULA,
    trilha: env.COTA_TRILHA,
  };
  return Math.floor(numeroPositivo(mapa[rota], COTAS_PADRAO[rota]));
}

export function custoEstimadoUsd(modelo: string, entrada: number, saida: number): number {
  const exato = custoUsd(modelo, entrada, saida);
  if (exato !== null) return exato;
  // Estimativa conservadora para modelos OpenRouter pagos (ex.: Qwen3.6-35B-A3B).
  return (entrada * 0.2 + saida * 0.6) / 1e6;
}

/** Confere teto global em dólar (503) e cota diária do usuário na rota (429), somando 1 pedido. */
export async function verificarCotaETeto(
  env: AmbienteSegurancaPages,
  usuarioId: string,
  rota: RotaIA,
  opcoes?: { anonimo?: boolean },
): Promise<Response | null> {
  const kv = env.IA_COTAS ?? memoriaIsolado;
  const dia = diaUtc();

  const teto = numeroPositivo(env.TETO_DIARIO_USD, 3);
  const gastoAtual = Number((await kv.get(`gasto:${dia}`)) ?? "0") || 0;
  if (gastoAtual >= teto) {
    return respostaProblema(503, "Serviço temporariamente indisponível. Digite a linha no caderno.");
  }

  const limite = limiteRota(env, rota, opcoes?.anonimo);
  const jaResumido = /^(?:anon|aluno):[0-9a-f]{64}$/.test(usuarioId);
  const salCota = env.SAL_COTA?.trim() || env.SEGREDO_REPASSE?.trim() || "";
  const idChave = jaResumido
    ? usuarioId
    : salCota || usuarioId.startsWith("aluno:")
      ? `u:${await sha256Hex(`${salCota}:${usuarioId}`)}`
      : usuarioId;
  const chaveUser = `cota:${dia}:${rota}:${idChave}`;
  const usados = Number((await kv.get(chaveUser)) ?? "0") || 0;
  if (usados >= limite) {
    return respostaProblema(429, "Limite diário atingido. Digite a linha no caderno e tente amanhã.");
  }

  await kv.put(chaveUser, String(usados + 1), { expirationTtl: TTL_COTA_S });
  return null;
}

export async function somarGastoDiario(
  env: AmbienteSegurancaPages,
  modelo: string,
  tokensEntrada: number,
  tokensSaida: number,
): Promise<number> {
  const custo = custoEstimadoUsd(modelo, tokensEntrada, tokensSaida);
  if (custo <= 0) return 0;
  const kv = env.IA_COTAS ?? memoriaIsolado;
  const chave = `gasto:${diaUtc()}`;
  const atual = Number((await kv.get(chave)) ?? "0") || 0;
  await kv.put(chave, (atual + custo).toFixed(6), { expirationTtl: TTL_COTA_S });
  return custo;
}

// ------------------------------------------------------------------ Verificação de Origin (sem CORS aberto)

/**
 * Recusa pedido com cabeçalho Origin de outro site (403).
 * No modo aberto (exigirCabecalho=true, quando IA_ABERTA=1), também recusa pedido sem Origin e sem
 * Referer do próprio site (curl cru). Não é uma barreira forte (cabeçalhos podem ser forjados fora
 * do navegador): serve apenas para barrar o abuso mais preguiçoso, somada às cotas por IP e ao teto global.
 */
export function verificarOrigem(request: Request, env: AmbienteSegurancaPages, exigirCabecalho = false): Response | null {
  const propria = new URL(request.url).origin;
  const extras = (env.ORIGENS_PERMITIDAS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const permitida = (o: string) => o === propria || extras.includes(o);

  const origem = request.headers.get("origin");
  if (origem) {
    return permitida(origem) ? null : respostaProblema(403, "Origem não permitida.");
  }
  if (!exigirCabecalho) return null;

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      if (permitida(new URL(referer).origin)) return null;
    } catch {
      // Referer malformado cai no 403 abaixo.
    }
  }
  return respostaProblema(403, "Origem não permitida.");
}

// ------------------------------------------------------------------ Registros limpos (só metadados)

export interface RegistroIA {
  rota: RotaIA;
  motor: string;
  ms: number;
  tokensEntrada: number;
  tokensSaida: number;
  custoUsd: number;
  status: number;
  estimado?: boolean;
  /** True quando a chamada caiu para um motor reserva da cadeia. */
  reserva?: boolean;
  /** Quantos motores foram tentados até responder (omitido quando 1). */
  tentativas?: number;
  /** Motivo de recusa do filtro da dica (somente código curto, nunca texto do aluno). */
  recusa?: string;
  /** Tokens de entrada lidos do cache de prompt (para conferir que o cache funciona). */
  cacheLido?: number;
  /** Por que cada motor falhou ("modelo=motivo", ver falha.ts); nunca a mensagem crua. */
  falhas?: string[];
}

/** Registra apenas metadados da chamada: nunca texto/imagem do aluno, cabeçalhos ou chaves. */
export function registrarChamadaIA(reg: RegistroIA): void {
  console.log(
    JSON.stringify({
      rota: reg.rota,
      motor: reg.motor,
      ms: Math.max(0, Math.round(reg.ms)),
      tokensEntrada: reg.tokensEntrada,
      tokensSaida: reg.tokensSaida,
      custoUsd: Number(reg.custoUsd.toFixed(6)),
      status: reg.status,
      ...(reg.estimado ? { estimado: true } : {}),
      ...(reg.reserva ? { reserva: true } : {}),
      ...(reg.tentativas && reg.tentativas > 1 ? { tentativas: reg.tentativas } : {}),
      ...(reg.cacheLido ? { cacheLido: reg.cacheLido } : {}),
      ...(reg.recusa ? { recusa: reg.recusa } : {}),
      ...(reg.falhas?.length ? { falhas: reg.falhas } : {}),
    }),
  );
}
