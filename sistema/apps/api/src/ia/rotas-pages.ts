/*
 * Rotas de IA do caderno para as funções da Cloudflare Pages (site principal e projeto de teste),
 * enquanto o servidor com banco não está no ar, com as mesmas regras do servidor: leitura com releitura
 * suspeita, instruções e filtro da dica.
 *
 * Motores, em ordem (o primeiro que responder vale):
 * 1. Claude Haiku 5.5, quando existe o segredo ANTHROPIC_API_KEY (IA_CLAUDE_MODELO troca o modelo);
 * 2. o Qwen3.6-35B-A3B do protótipo, pela OpenRouter (segredo OPENROUTER_KEY, IA_MODELO troca);
 * 3. gratuitos da OpenRouter, com teto diário de pedidos sem crédito (IA_MODELO_RESERVA troca o último).
 * Ligar o Haiku é só gravar a chave: nada no código muda. Sem nenhuma chave, a IA fica desligada:
 * o caderno usa a dica pronta e o aluno digita as linhas.
 */
import Anthropic from "@anthropic-ai/sdk";
import { dicaPronta, TIPOS_ERRO, type TipoErro } from "../dicas-prontas.js";
import { MODELO_PADRAO } from "./claude.js";
import { geradorClaude } from "./dica-claude.js";
import { geradorProprio, motivoRecusa, type DicaGerada, type PedidoDica } from "./dica-gerada.js";
import {
  extrairPedidoLeitura,
  leitorDeLetra,
  lerPagina,
  MAX_FOTO_BYTES,
  MAX_IMAGEM_BYTES,
  modeloProprio,
  type ModeloDeLeitura,
  type OpcoesProprio,
  type PaginaLida,
  type RespostaLeitura,
  type UsoLeitura,
} from "./leitura.js";
import { lerPaginaClaude, modeloClaude } from "./leitura-claude.js";
import {
  exigirSessao,
  lerCorpoLimitado,
  lerJsonLimitado,
  registrarChamadaIA,
  respostaProblema,
  somarGastoDiario,
  verificarCotaETeto,
  verificarOrigem,
  type AmbienteSegurancaPages,
} from "./seguranca-pages.js";

const MAX_DICA_BYTES = 32_000;

export interface AmbienteIA extends AmbienteSegurancaPages {
  ANTHROPIC_API_KEY?: string;
  IA_CLAUDE_MODELO?: string;
  OPENROUTER_KEY?: string;
  IA_MODELO?: string;
  IA_MODELO_RESERVA?: string;
  IA_URL?: string;
}

/** O que cada motor sabe fazer: ler uma linha, ler uma página e escrever uma dica. */
export interface Motor {
  nome: string;
  ler: ModeloDeLeitura["ler"];
  lerComUso(png: Uint8Array, instrucao: string, sinal: AbortSignal): Promise<RespostaLeitura>;
  pagina(foto: Uint8Array, tipo: "image/png" | "image/jpeg", sinal: AbortSignal): Promise<PaginaLida & { usage: UsoLeitura }>;
  dica(pedido: PedidoDica): Promise<DicaGerada | null>;
}

function motorClaude(chave: string, modelo: string): Motor {
  // Nas funções da Cloudflare não há process.env: a chave vem do ambiente da função.
  const cliente = new Anthropic({ apiKey: chave, maxRetries: 0 });
  const daqui = () => cliente;
  const leitor = modeloClaude(modelo, daqui);
  const g = geradorClaude(modelo, daqui);
  return {
    nome: modelo,
    ler: leitor.ler,
    lerComUso: leitor.lerComUso,
    pagina: (foto, tipo, sinal) => lerPaginaClaude(modelo, foto, tipo, sinal, daqui),
    dica: (pedido) => g.gerar(pedido, AbortSignal.timeout(g.prazoMs ?? 6000)),
  };
}

function motorProprio(o: OpcoesProprio): Motor {
  const leitor = modeloProprio(o);
  const g = geradorProprio(o);
  return {
    nome: o.modelo ?? "proprio",
    ler: leitor.ler,
    lerComUso: leitor.lerComUso,
    pagina: (foto, tipo, sinal) => lerPagina(o, foto, tipo, sinal),
    dica: (pedido) => g.gerar(pedido, AbortSignal.timeout(g.prazoMs ?? 20_000)),
  };
}

const MODELO_PROIBIDO = /(?::free$|nemotron|deepinfra)/i;

/** Modelos gratuitos (:free), Nemotron e DeepInfra são proibidos com material de alunos menores. */
function modeloSeguro(nome: string | undefined): string | null {
  const limpo = nome?.trim();
  if (!limpo || MODELO_PROIBIDO.test(limpo)) return null;
  return limpo;
}

/** Os motores ligados, em ordem. Exportado para o teste. */
export function motores(env: AmbienteIA): Motor[] {
  const lista: Motor[] = [];
  if (env.ANTHROPIC_API_KEY) lista.push(motorClaude(env.ANTHROPIC_API_KEY, env.IA_CLAUDE_MODELO || MODELO_PADRAO));
  if (env.OPENROUTER_KEY) {
    const url = env.IA_URL || "https://openrouter.ai/api/v1/chat/completions";
    const chave = env.OPENROUTER_KEY;
    const sem = { reasoning: { enabled: false }, provider: { data_collection: "deny" } };
    // Na OpenRouter, só modelos pagos com data_collection: "deny" (nunca :free nem Nemotron/DeepInfra).
    const principal = modeloSeguro(env.IA_MODELO) || "qwen/qwen3.6-35b-a3b";
    lista.push(motorProprio({ url, chave, modelo: principal, maxTokens: 600, corpoExtra: sem }));
    const reserva = modeloSeguro(env.IA_MODELO_RESERVA);
    if (reserva && reserva !== principal) {
      lista.push(motorProprio({ url, chave, modelo: reserva, maxTokens: 600, corpoExtra: sem }));
    }
  }
  return lista;
}

/** Tenta cada motor em ordem; o primeiro que responder vale. */
async function comReserva<T>(env: AmbienteIA, fazer: (m: Motor) => Promise<T>): Promise<T> {
  let ultimo: unknown = new Error("nenhum motor de IA ligado");
  for (const m of motores(env)) {
    try {
      return await fazer(m);
    } catch (erro) {
      ultimo = erro;
    }
  }
  throw ultimo;
}

const modeloComReserva = (env: AmbienteIA): ModeloDeLeitura => ({
  nome: "reserva",
  ler: (png, instrucao, sinal) => comReserva(env, (m) => m.ler(png, instrucao, sinal)),
  lerComUso: (png, instrucao, sinal) => comReserva(env, (m) => m.lerComUso(png, instrucao, sinal)),
});

export const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const ligada = (env: AmbienteIA) => !!(env.ANTHROPIC_API_KEY || env.OPENROUTER_KEY);

/** GET /v1/caderno/ia. "teste" liga a dica gerada também no caderno livre (rota dica-teste). */
export function estadoIA(env: AmbienteIA): Response {
  const sim = ligada(env);
  return json({ leitura: sim, dicaGerada: sim, teste: sim, foto: sim });
}

const PNG = [0x89, 0x50, 0x4e, 0x47];

/** POST /v1/caderno/leitura?tracos=N: a imagem PNG de uma linha vira o LaTeX dela. A imagem não é guardada. */
export async function lerLinhaPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  if (!ligada(env)) return json({ title: "Leitura de letra desligada" }, 503);
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "leitura", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio;
  const tracos = Math.max(0, Math.min(500, Number(new URL(request.url).searchParams.get("tracos") ?? 0) || 0));
  const corpo = await lerCorpoLimitado(request, MAX_IMAGEM_BYTES);
  if (corpo === null) return respostaProblema(413, "Imagem grande demais.");
  const pedido = extrairPedidoLeitura(corpo, request.headers.get("content-type"));
  if (!pedido) {
    return json({ title: "Mande a linha como imagem PNG" }, 400);
  }
  const inicio = performance.now();
  try {
    const { latex, usage, suspeita } = await leitorDeLetra(modeloComReserva(env)).lerLinhaComUso(
      pedido.png,
      tracos,
      request.signal,
      pedido.contexto,
    );
    const custo = await somarGastoDiario(env, usage.modelo, usage.tokensEntrada, usage.tokensSaida);
    registrarChamadaIA({
      rota: "leitura",
      motor: usage.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: usage.tokensEntrada,
      tokensSaida: usage.tokensSaida,
      custoUsd: custo,
      status: 200,
      ...(usage.estimado ? { estimado: true } : {}),
    });
    return json(suspeita ? { latex, suspeita: true } : { latex });
  } catch {
    registrarChamadaIA({ rota: "leitura", motor: motores(env)[0]?.nome ?? "nenhum", ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 502 });
    return json({ title: "O leitor de letra não respondeu. Digite a linha ou tente de novo." }, 502);
  }
}

/** Confere o corpo da dica sem bibliotecas. */
export function lerPedidoDica(d: unknown): PedidoDica | null {
  if (!d || typeof d !== "object") return null;
  const { enunciado, linhas, linha, tipoErro } = d as Record<string, unknown>;
  if (typeof enunciado !== "string" || enunciado.length > 1000) return null;
  if (!Array.isArray(linhas) || linhas.length > 60 || !linhas.every((l) => typeof l === "string" && l.length <= 300)) return null;
  if (typeof linha !== "number" || !Number.isInteger(linha) || linha < 1 || linha > 60) return null;
  if (tipoErro !== null && !(TIPOS_ERRO as readonly unknown[]).includes(tipoErro)) return null;
  return { enunciado, linhas: linhas as string[], linha, tipoErro: tipoErro as TipoErro | null };
}

/** POST /v1/caderno/dica-teste: dica do erro no caderno livre, com o filtro das atividades. Falhou: dica pronta. */
export async function dicaPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "dica", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio;
  const lido = await lerJsonLimitado(request, MAX_DICA_BYTES);
  if (!lido.ok) return respostaProblema(lido.status, lido.status === 413 ? "Pedido grande demais." : "Pedido inválido");
  const pedido = lerPedidoDica(lido.dados);
  if (!pedido) return json({ title: "Pedido inválido" }, 400);
  const pronta = dicaPronta(pedido.tipoErro);
  if (!ligada(env)) return json({ texto: pronta, origem: "pronta" });
  const inicio = performance.now();
  try {
    const gerada = await comReserva(env, (m) => m.dica(pedido));
    if (!gerada) {
      registrarChamadaIA({ rota: "dica", motor: motores(env)[0]?.nome ?? "nenhum", ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 200 });
      return json({ texto: pronta, origem: "pronta", recusa: "sem_resposta" });
    }
    const custo = await somarGastoDiario(env, gerada.modelo, gerada.tokensEntrada, gerada.tokensSaida);
    registrarChamadaIA({
      rota: "dica",
      motor: gerada.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: gerada.tokensEntrada,
      tokensSaida: gerada.tokensSaida,
      custoUsd: custo,
      status: 200,
      ...(gerada.estimado ? { estimado: true } : {}),
    });
    const recusa = motivoRecusa(gerada.pergunta, { enunciado: pedido.enunciado, linhas: pedido.linhas, gabarito: null });
    return json(recusa ? { texto: pronta, origem: "pronta", recusa } : { texto: gerada.pergunta, origem: "gerada" });
  } catch {
    registrarChamadaIA({ rota: "dica", motor: motores(env)[0]?.nome ?? "nenhum", ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 502 });
    return json({ texto: pronta, origem: "pronta", recusa: "falhou" });
  }
}

/** POST /v1/caderno/pagina: a foto de uma página (JPEG ou PNG) vira enunciado e linhas. A foto não é guardada. */
export async function lerPaginaPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  if (!ligada(env)) return json({ title: "Leitura de foto desligada" }, 503);
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "pagina", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio;
  const foto = await lerCorpoLimitado(request, MAX_FOTO_BYTES);
  if (foto === null) return respostaProblema(413, "Foto grande demais (limite de 3 MB).");
  const jpeg = foto[0] === 0xff && foto[1] === 0xd8;
  const png = PNG.every((b, i) => foto[i] === b);
  if (foto.length === 0 || (!jpeg && !png)) return json({ title: "Mande a foto em JPEG ou PNG, com até 3 MB" }, 400);
  const inicio = performance.now();
  try {
    const pagina = await comReserva(env, (m) => m.pagina(foto, jpeg ? "image/jpeg" : "image/png", request.signal));
    const uso = pagina.usage;
    const custo = await somarGastoDiario(env, uso.modelo, uso.tokensEntrada, uso.tokensSaida);
    registrarChamadaIA({
      rota: "pagina",
      motor: uso.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: uso.tokensEntrada,
      tokensSaida: uso.tokensSaida,
      custoUsd: custo,
      status: 200,
      ...(uso.estimado ? { estimado: true } : {}),
    });
    return json({ enunciado: pagina.enunciado, linhas: pagina.linhas });
  } catch {
    registrarChamadaIA({ rota: "pagina", motor: motores(env)[0]?.nome ?? "nenhum", ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 502 });
    return json({ title: "Não deu para ler a foto. Tente com mais luz e a folha inteira no enquadramento." }, 502);
  }
}
