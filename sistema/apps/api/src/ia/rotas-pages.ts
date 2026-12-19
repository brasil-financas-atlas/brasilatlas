/*
 * Rotas de IA do caderno para as funções da Cloudflare Pages (site principal e projeto de teste),
 * enquanto o servidor com banco não está no ar, com as mesmas regras do servidor: leitura com releitura
 * suspeita, instruções e filtro da dica.
 *
 * Motores, em ordem (o primeiro que responder vale):
 * 1. Claude Haiku 5.5, quando existe o segredo ANTHROPIC_API_KEY (IA_CLAUDE_MODELO troca o modelo);
 * 2. o Qwen3.6-35B-A3B do protótipo, pela OpenRouter (segredo OPENROUTER_KEY, IA_MODELO troca);
 * 3. reserva paga opcional (IA_MODELO_RESERVA, nunca :free/Nemotron/DeepInfra; só entra na dica com
 *    IA_RESERVA_APROVADA_DICA=1 depois de passar nos filtros da tarefa 01 — senão fica a dica pronta).
 * Ligar o Haiku é só gravar a chave: nada no código muda. Sem nenhuma chave, a IA fica desligada:
 * o caderno usa a dica pronta e o aluno digita as linhas.
 *
 * Imagens de aluno (linha escrita com a caneta, foto da página) só saem com IA_IMAGENS=ligado.
 * Decisão do dono em 09/12/2026: por enquanto só a dica em texto vai para a IA; letra e foto não
 * saem do Brasil. Sem IA_IMAGENS, a chave liga só a dica (enunciado, linhas e tipo de erro).
 */
import Anthropic from "@anthropic-ai/sdk";
import { dicaPronta, TIPOS_ERRO, type TipoErro } from "../dicas-prontas.js";
import { MODELO_PADRAO } from "./claude.js";
import { lerResumo, planoBase, tutorIAPermitido } from "../jornada.js";
import { conversaClaude, lerPedidoConversa } from "./dica-conversa.js";
import { aulaClaude, lerPedidoAula, lerPedidoTrilha, trilhaClaude } from "./obecon-ia.js";
import { AULAS_TUTOR, type AulaTutor } from "./aulas.gerado.js";
import { aulaObecon } from "../obecon/aulas/index.js";
import { fotoQuestaoClaude } from "./questao-foto.js";
import { normalizarRoteiro, podcastClaude, VERSAO_PROMPT_PODCAST } from "./podcast.js";
import { lerContextoCaderno, LIMITE_PERGUNTA, planoClaude, respostaClaude, VERSAO_PROMPT_PERGUNTA, type ContextoCaderno, type TrocaTutor } from "./tutor.js";
import { PERGUNTAS_COMPARTILHADAS } from "./sugestoes-tutor.js";
import { chaveResposta, guardarResposta, lerResposta } from "./cache-respostas.js";
import { classificarFalha, FalhaDosMotores, type Falha } from "./falha.js";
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
  MODELO_PROIBIDO,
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
  /** Com "1", libera IA_MODELO_RESERVA também para dicas (apenas após aprovação nos filtros da tarefa 01). */
  IA_RESERVA_APROVADA_DICA?: string;
  IA_URL?: string;
  IA_IMAGENS?: string;
  /** Foto de qualquer questão no painel do IAguará: precisa de IA_IMAGENS=ligado e também desta, "ligado". */
  IA_FOTO_QUESTAO?: string;
}

/** O que cada motor sabe fazer: ler uma linha, ler uma página e escrever uma dica. */
export interface Motor {
  nome: string;
  ler: ModeloDeLeitura["ler"];
  lerComUso(png: Uint8Array, instrucao: string, sinal: AbortSignal): Promise<RespostaLeitura>;
  pagina(foto: Uint8Array, tipo: "image/png" | "image/jpeg", sinal: AbortSignal): Promise<PaginaLida & { usage: UsoLeitura }>;
  dica(pedido: PedidoDica): Promise<DicaGerada | null>;
}

interface UsoFaturado {
  modelo: string;
  entrada: number;
  saida: number;
}

type ColetorUso = (uso: { entrada: number; saida: number; modelo?: string }) => void;

function motorClaude(chave: string, modelo: string, aoUsar?: ColetorUso): Motor {
  // Nas funções da Cloudflare não há process.env: a chave vem do ambiente da função.
  const cliente = new Anthropic({ apiKey: chave, maxRetries: 0 });
  const daqui = () => cliente;
  const leitor = modeloClaude(modelo, daqui, aoUsar);
  const g = geradorClaude(modelo, daqui, aoUsar);
  return {
    nome: modelo,
    ler: leitor.ler,
    lerComUso: leitor.lerComUso,
    pagina: (foto, tipo, sinal) => lerPaginaClaude(modelo, foto, tipo, sinal, daqui, aoUsar),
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

/** Modelos gratuitos (:free, /free), Nemotron e DeepInfra são proibidos com material de alunos menores. */
function modeloSeguro(nome: string | undefined): string | null {
  const limpo = nome?.trim();
  if (!limpo || MODELO_PROIBIDO.test(limpo)) return null;
  return limpo;
}

/** Os motores ligados, em ordem. Exportado para o teste.
 *  Na dica, a reserva só entra quando IA_RESERVA_APROVADA_DICA="1" (dica pronta é melhor que dica ruim). */
export function motores(env: AmbienteIA, finalidade: "leitura" | "pagina" | "dica" = "leitura", aoUsar?: ColetorUso): Motor[] {
  const lista: Motor[] = [];
  if (env.ANTHROPIC_API_KEY?.trim()) {
    const modClaude = modeloSeguro(env.IA_CLAUDE_MODELO) || MODELO_PADRAO;
    lista.push(motorClaude(env.ANTHROPIC_API_KEY.trim(), modClaude, aoUsar));
  }
  if (env.OPENROUTER_KEY?.trim()) {
    const url = env.IA_URL?.trim() || "https://openrouter.ai/api/v1/chat/completions";
    const chave = env.OPENROUTER_KEY.trim();
    const sem = { reasoning: { enabled: false }, provider: { data_collection: "deny" } };
    // Na OpenRouter, só modelos pagos com data_collection: "deny" (nunca :free nem Nemotron/DeepInfra).
    const principal = modeloSeguro(env.IA_MODELO) || "qwen/qwen3.6-35b-a3b";
    lista.push(motorProprio({ url, chave, modelo: principal, maxTokens: 600, corpoExtra: sem, ...(aoUsar ? { aoUsar } : {}) }));
    const reserva = modeloSeguro(env.IA_MODELO_RESERVA);
    const podeReserva = finalidade !== "dica" || env.IA_RESERVA_APROVADA_DICA === "1";
    if (reserva && reserva !== principal && podeReserva) {
      lista.push(motorProprio({ url, chave, modelo: reserva, maxTokens: 600, corpoExtra: sem, ...(aoUsar ? { aoUsar } : {}) }));
    }
  }
  return lista;
}

interface ResultadoReserva<T> {
  valor: T;
  motor: string;
  reserva: boolean;
  tentativas: number;
}

/** Tenta cada motor em ordem; o primeiro que responder vale, devolvendo qual motor respondeu e se foi reserva. */
async function comReserva<T>(
  env: AmbienteIA,
  finalidade: "leitura" | "pagina" | "dica",
  fazer: (m: Motor) => Promise<T>,
  aoUsar?: ColetorUso,
): Promise<ResultadoReserva<T>> {
  const falhas: { motor: string; falha: Falha }[] = [];
  const lista = motores(env, finalidade, aoUsar);
  for (let i = 0; i < lista.length; i++) {
    const m = lista[i]!;
    try {
      const valor = await fazer(m);
      return { valor, motor: m.nome, reserva: i > 0, tentativas: i + 1 };
    } catch (erro) {
      falhas.push({ motor: m.nome, falha: classificarFalha(erro) });
    }
  }
  throw new FalhaDosMotores(falhas);
}

async function somarTodosGastos(env: AmbienteIA, usos: UsoFaturado[]): Promise<number> {
  let total = 0;
  for (const u of usos) {
    total += await somarGastoDiario(env, u.modelo, u.entrada, u.saida);
  }
  return total;
}

interface MetaMotor {
  motor: string;
  reserva: boolean;
  tentativas: number;
}

const modeloComReserva = (env: AmbienteIA, meta: MetaMotor, aoUsar?: ColetorUso): ModeloDeLeitura => ({
  nome: "reserva",
  ler: async (png, instrucao, sinal) => {
    const r = await comReserva(env, "leitura", (m) => m.ler(png, instrucao, sinal), aoUsar);
    meta.motor = r.motor;
    meta.reserva = meta.reserva || r.reserva;
    meta.tentativas = Math.max(meta.tentativas, r.tentativas);
    return r.valor;
  },
  lerComUso: async (png, instrucao, sinal) => {
    const r = await comReserva(env, "leitura", (m) => m.lerComUso(png, instrucao, sinal), aoUsar);
    meta.motor = r.motor;
    meta.reserva = meta.reserva || r.reserva;
    meta.tentativas = Math.max(meta.tentativas, r.tentativas);
    return r.valor;
  },
});

export const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

/** Códigos curtos da falha de cada motor ("modelo=motivo"), para o log; nunca a mensagem crua. */
function falhasDe(erro: unknown): { falhas: string[]; principal: string } {
  if (erro instanceof FalhaDosMotores) {
    return { falhas: erro.falhas.map((f) => `${f.motor}=${f.falha}`), principal: erro.principal };
  }
  const f = classificarFalha(erro);
  return { falhas: [f], principal: f };
}

/** Resposta de falha com o motivo no cabeçalho x-ia-falha: dá para ver a causa sem abrir o painel. */
function comFalha(resposta: Response, principal: string): Response {
  resposta.headers.set("x-ia-falha", principal);
  return resposta;
}

const ligada = (env: AmbienteIA) => !!(env.ANTHROPIC_API_KEY?.trim() || env.OPENROUTER_KEY?.trim());

/** Leitura de letra e de foto: além da chave, só com a decisão explícita IA_IMAGENS=ligado. */
const imagensLigadas = (env: AmbienteIA) => ligada(env) && env.IA_IMAGENS === "ligado";
/** Foto de qualquer questão: decisão à parte, porque aparece em todas as aulas (produção só com texto, 11/12/2026). */
const fotoQuestaoLigada = (env: AmbienteIA) => !!env.ANTHROPIC_API_KEY?.trim() && imagensLigadas(env) && env.IA_FOTO_QUESTAO === "ligado";

/** GET /v1/caderno/ia. "teste" liga a dica gerada também no caderno livre (rota dica-teste). */
export function estadoIA(env: AmbienteIA): Response {
  const sim = ligada(env);
  const imagens = imagensLigadas(env);
  return json({ leitura: imagens, dicaGerada: sim, teste: sim, foto: imagens, fotoQuestao: fotoQuestaoLigada(env), tutor: !!env.ANTHROPIC_API_KEY?.trim() });
}

const PNG = [0x89, 0x50, 0x4e, 0x47];

/** POST /v1/caderno/leitura?tracos=N: a imagem PNG de uma linha vira o LaTeX dela. A imagem não é guardada. */
export async function lerLinhaPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  if (!imagensLigadas(env)) return json({ title: "Leitura de letra desligada" }, 503);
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
  const meta: MetaMotor = { motor: motores(env, "leitura")[0]?.nome ?? "nenhum", reserva: false, tentativas: 1 };
  const usosFaturados: UsoFaturado[] = [];
  const coletarUso: ColetorUso = (u) => {
    usosFaturados.push({ modelo: u.modelo || meta.motor, entrada: u.entrada, saida: u.saida });
  };
  try {
    const { latex, usage, suspeita } = await leitorDeLetra(modeloComReserva(env, meta, coletarUso)).lerLinhaComUso(
      pedido.png,
      tracos,
      request.signal,
      pedido.contexto,
    );
    const ms = performance.now() - inicio;
    const motorResp = usage.modelo || meta.motor;
    const custo =
      usosFaturados.length > 0
        ? await somarTodosGastos(env, usosFaturados)
        : await somarGastoDiario(env, motorResp, usage.tokensEntrada, usage.tokensSaida);
    registrarChamadaIA({
      rota: "leitura",
      motor: motorResp,
      ms,
      tokensEntrada: usage.tokensEntrada,
      tokensSaida: usage.tokensSaida,
      custoUsd: custo,
      status: 200,
      ...(usage.estimado ? { estimado: true } : {}),
      ...(meta.reserva ? { reserva: true, tentativas: meta.tentativas } : {}),
    });
    return json(suspeita ? { latex, suspeita: true } : { latex });
  } catch (erro) {
    const ms = performance.now() - inicio;
    const { falhas, principal } = falhasDe(erro);
    const lista = motores(env, "leitura");
    const motorFalha = lista[0]?.nome ?? "nenhum";
    const custo = await somarTodosGastos(env, usosFaturados);
    const entradaTotal = usosFaturados.reduce((s, u) => s + u.entrada, 0);
    const saidaTotal = usosFaturados.reduce((s, u) => s + u.saida, 0);
    registrarChamadaIA({
      rota: "leitura",
      motor: motorFalha,
      ms,
      tokensEntrada: entradaTotal,
      tokensSaida: saidaTotal,
      custoUsd: custo,
      status: 500,
      falhas,
      ...(lista.length > 1 ? { tentativas: lista.length } : {}),
    });
    return comFalha(json({ title: "O leitor de letra não respondeu. Digite a linha ou tente de novo." }, 500), principal);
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
  const usosFaturados: UsoFaturado[] = [];
  const coletarUso: ColetorUso = (u) => {
    usosFaturados.push({ modelo: u.modelo || "proprio", entrada: u.entrada, saida: u.saida });
  };
  try {
    const resp = await comReserva(env, "dica", (m) => m.dica(pedido), coletarUso);
    const gerada = resp.valor;
    const ms = performance.now() - inicio;
    if (!gerada) {
      const custo = await somarTodosGastos(env, usosFaturados);
      const entradaTotal = usosFaturados.reduce((s, u) => s + u.entrada, 0);
      const saidaTotal = usosFaturados.reduce((s, u) => s + u.saida, 0);
      registrarChamadaIA({
        rota: "dica",
        motor: resp.motor,
        ms,
        tokensEntrada: entradaTotal,
        tokensSaida: saidaTotal,
        custoUsd: custo,
        status: 200,
        recusa: "sem_resposta",
        ...(resp.reserva ? { reserva: true, tentativas: resp.tentativas } : {}),
      });
      return json({ texto: pronta, origem: "pronta", recusa: "sem_resposta" });
    }
    const motorResp = gerada.modelo || resp.motor;
    const custo =
      usosFaturados.length > 0
        ? await somarTodosGastos(env, usosFaturados)
        : await somarGastoDiario(env, motorResp, gerada.tokensEntrada, gerada.tokensSaida);
    const recusa = motivoRecusa(gerada.pergunta, { enunciado: pedido.enunciado, linhas: pedido.linhas, gabarito: null });
    registrarChamadaIA({
      rota: "dica",
      motor: motorResp,
      ms,
      tokensEntrada: gerada.tokensEntrada,
      tokensSaida: gerada.tokensSaida,
      custoUsd: custo,
      status: 200,
      ...(gerada.estimado ? { estimado: true } : {}),
      ...(resp.reserva ? { reserva: true, tentativas: resp.tentativas } : {}),
      ...(recusa ? { recusa } : {}),
    });
    return json(recusa ? { texto: pronta, origem: "pronta", recusa } : { texto: gerada.pergunta, origem: "gerada" });
  } catch (erro) {
    const ms = performance.now() - inicio;
    const { falhas, principal } = falhasDe(erro);
    const lista = motores(env, "dica");
    const motorFalha = lista[0]?.nome ?? "nenhum";
    const custo = await somarTodosGastos(env, usosFaturados);
    const entradaTotal = usosFaturados.reduce((s, u) => s + u.entrada, 0);
    const saidaTotal = usosFaturados.reduce((s, u) => s + u.saida, 0);
    registrarChamadaIA({
      rota: "dica",
      motor: motorFalha,
      ms,
      tokensEntrada: entradaTotal,
      tokensSaida: saidaTotal,
      custoUsd: custo,
      status: 502,
      recusa: "falhou",
      falhas,
      ...(lista.length > 1 ? { tentativas: lista.length } : {}),
    });
    return comFalha(json({ texto: pronta, origem: "pronta", recusa: "falhou" }), principal);
  }
}

/** POST /v1/caderno/pagina: a foto de uma página (JPEG ou PNG) vira enunciado e linhas. A foto não é guardada. */
export async function lerPaginaPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  if (!imagensLigadas(env)) return json({ title: "Leitura de foto desligada" }, 503);
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "pagina", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio;
  const foto = await lerCorpoLimitado(request, MAX_FOTO_BYTES);
  if (foto === null) return respostaProblema(413, "Foto grande demais (limite de 3 MB).");
  const jpeg = foto[0] === 0xff && foto[1] === 0xd8;
  const png = PNG.every((b, i) => foto[i] === b);
  if (foto.length === 0 || (!jpeg && !png)) return json({ title: "Mande a foto em JPEG ou PNG, com até 3 MB" }, 400);
  const inicio = performance.now();
  const usosFaturados: UsoFaturado[] = [];
  const coletarUso: ColetorUso = (u) => {
    usosFaturados.push({ modelo: u.modelo || "proprio", entrada: u.entrada, saida: u.saida });
  };
  try {
    const resp = await comReserva(
      env,
      "pagina",
      (m) => m.pagina(foto, jpeg ? "image/jpeg" : "image/png", request.signal),
      coletarUso,
    );
    const pagina = resp.valor;
    const ms = performance.now() - inicio;
    const uso = pagina.usage;
    const motorResp = uso.modelo || resp.motor;
    const custo =
      usosFaturados.length > 0
        ? await somarTodosGastos(env, usosFaturados)
        : await somarGastoDiario(env, motorResp, uso.tokensEntrada, uso.tokensSaida);
    registrarChamadaIA({
      rota: "pagina",
      motor: motorResp,
      ms,
      tokensEntrada: uso.tokensEntrada,
      tokensSaida: uso.tokensSaida,
      custoUsd: custo,
      status: 200,
      ...(uso.estimado ? { estimado: true } : {}),
      ...(resp.reserva ? { reserva: true, tentativas: resp.tentativas } : {}),
    });
    return json({ enunciado: pagina.enunciado, linhas: pagina.linhas });
  } catch (erro) {
    const ms = performance.now() - inicio;
    const { falhas, principal } = falhasDe(erro);
    const lista = motores(env, "pagina");
    const motorFalha = lista[0]?.nome ?? "nenhum";
    const custo = await somarTodosGastos(env, usosFaturados);
    const entradaTotal = usosFaturados.reduce((s, u) => s + u.entrada, 0);
    const saidaTotal = usosFaturados.reduce((s, u) => s + u.saida, 0);
    registrarChamadaIA({
      rota: "pagina",
      motor: motorFalha,
      ms,
      tokensEntrada: entradaTotal,
      tokensSaida: saidaTotal,
      custoUsd: custo,
      status: 503,
      falhas,
      ...(lista.length > 1 ? { tentativas: lista.length } : {}),
    });
    return comFalha(json({ title: "Não deu para ler a foto. Tente com mais luz e a folha inteira no enquadramento." }, 503), principal);
  }
}

const MAX_TUTOR_BYTES = 16_000;
/** O site corta no mesmo tamanho (apps/web/src/ia/trecho.ts). */
export const LIMITE_TRECHO = 1200;

/** O texto da aula para o tutor: as da trilha (aulas.gerado.ts) ou o resumo das aulas OBECON. */
function aulaParaTutor(id: string): AulaTutor | undefined {
  if (Object.hasOwn(AULAS_TUTOR, id)) return AULAS_TUTOR[id];
  const obecon = aulaObecon(id);
  return obecon ? { titulo: obecon.titulo, onde: "Economia (trilha OBECON)", texto: obecon.resumoParaIA } : undefined;
}

function lerConversa(d: unknown): TrocaTutor[] | null {
  if (d === undefined) return [];
  if (!Array.isArray(d) || d.length > 8) return null;
  const lista: TrocaTutor[] = [];
  for (const item of d) {
    const t = item as Record<string, unknown>;
    if ((t?.de !== "aluno" && t?.de !== "tutor") || typeof t.texto !== "string" || t.texto.length > 900) return null;
    lista.push({ de: t.de, texto: t.texto });
  }
  return lista;
}

/**
 * POST /v1/caderno/tutor: o tutor da jornada.
 * Corpo: { tipo: "plano", resumo } ou { tipo: "pergunta", resumo, pergunta, conversa?, aula? }.
 * "aula" é o id de uma aula da trilha (ex.: "mat-2-02"): a pergunta vai com o texto dela.
 * "caderno" é o que está na tela do caderno ({ enunciado, linhas, linhaErro, erro }), sem gabarito.
 * Sem chave do Claude, fora do ensino médio ou com falha, o plano volta automático (origem "base")
 * e a pergunta volta com resposta null: o aplicativo mostra o plano e o guia de conceitos.
 */
export async function tutorPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  const lido = await lerJsonLimitado(request, MAX_TUTOR_BYTES);
  if (!lido.ok) return respostaProblema(lido.status, lido.status === 413 ? "Pedido grande demais." : "Pedido inválido");
  const corpo = (lido.dados ?? {}) as Record<string, unknown>;
  const resumo = lerResumo(corpo.resumo);
  if (!resumo || (corpo.tipo !== "plano" && corpo.tipo !== "pergunta")) return json({ title: "Pedido inválido" }, 400);
  const base = planoBase(resumo);

  let pergunta = "";
  let conversa: TrocaTutor[] = [];
  let aula: AulaTutor | undefined;
  let caderno: ContextoCaderno | undefined;
  if (corpo.tipo === "pergunta") {
    const lidaConversa = lerConversa(corpo.conversa);
    if (typeof corpo.pergunta !== "string" || !corpo.pergunta.trim() || corpo.pergunta.length > LIMITE_PERGUNTA || !lidaConversa) {
      return json({ title: "Pedido inválido" }, 400);
    }
    pergunta = corpo.pergunta.trim();
    // Trecho da aula que o aluno selecionou na tela: vai junto da pergunta (e não entra no cache de respostas).
    if (corpo.trecho !== undefined) {
      if (typeof corpo.trecho !== "string" || corpo.trecho.length > LIMITE_TRECHO) return json({ title: "Pedido inválido" }, 400);
      const trecho = corpo.trecho.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
      if (trecho) pergunta = `Trecho da aula que eu selecionei: "${trecho}"\nMinha pergunta: ${pergunta}`;
    }
    conversa = lidaConversa;
    if (corpo.aula !== undefined) {
      if (typeof corpo.aula !== "string" || !/^[a-z]{3}-\d-\d{2}$/.test(corpo.aula)) return json({ title: "Pedido inválido" }, 400);
      // Aula ainda sem texto para o tutor (fora de aulas.gerado.ts): a pergunta segue sem ele.
      aula = aulaParaTutor(corpo.aula);
    }
    if (corpo.caderno !== undefined) {
      const lido = lerContextoCaderno(corpo.caderno);
      if (!lido) return json({ title: "Pedido inválido" }, 400);
      caderno = lido;
    }
  }
  const semIA = (motivo: string) =>
    corpo.tipo === "plano" ? json({ plano: base, motivo }) : json({ resposta: null, motivo });

  const chave = env.ANTHROPIC_API_KEY?.trim();
  if (!chave) return semIA("desligada");
  // Resolução CNE/CP 1/2026: do 6º ao 9º ano, IA só em atividade aberta pelo professor.
  if (!tutorIAPermitido(resumo.perfil)) return semIA("ano");

  const modelo = modeloSeguro(env.IA_CLAUDE_MODELO) || MODELO_PADRAO;

  // Pergunta pronta sem conversa: a resposta não depende do aluno. Se outro aluno já perguntou o
  // mesmo na mesma tela, devolve a guardada, sem gastar cota nem chamar o modelo.
  const compartilhada = corpo.tipo === "pergunta" && conversa.length === 0 && PERGUNTAS_COMPARTILHADAS.has(pergunta);
  const chaveGuardada = compartilhada
    ? await chaveResposta(request.url, { prompt: VERSAO_PROMPT_PERGUNTA, modelo, pergunta, aula: aula ? [corpo.aula, aula.texto] : null, caderno: caderno ?? null })
    : null;
  if (chaveGuardada) {
    const guardada = await lerResposta(chaveGuardada);
    if (guardada) {
      registrarChamadaIA({ rota: "tutor", motor: "guardada", ms: 0, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 200 });
      return json({ resposta: guardada });
    }
  }

  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "tutor", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio.status === 429 ? semIA("limite") : bloqueio;

  const cliente = new Anthropic({ apiKey: chave, maxRetries: 0 });
  const inicio = performance.now();
  try {
    const r =
      corpo.tipo === "plano"
        ? await planoClaude(cliente, modelo, resumo, request.signal)
        : await respostaClaude(cliente, modelo, compartilhada ? null : resumo, pergunta, conversa, request.signal, { aula, caderno });
    const custo = await somarGastoDiario(env, r.uso.modelo, r.uso.entrada, r.uso.saida);
    registrarChamadaIA({
      rota: "tutor",
      motor: r.uso.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: r.uso.entrada,
      tokensSaida: r.uso.saida,
      custoUsd: custo,
      status: 200,
      ...(r.uso.cacheLido ? { cacheLido: r.uso.cacheLido } : {}),
      ...(r.recusa ? { recusa: r.recusa } : {}),
    });
    if ("plano" in r) return json(r.plano ? { plano: r.plano } : { plano: base, motivo: r.recusa ?? "sem_resposta" });
    if (r.resposta && chaveGuardada) await guardarResposta(chaveGuardada, r.resposta);
    return json(r.resposta ? { resposta: r.resposta } : { resposta: null, motivo: r.recusa ?? "sem_resposta" });
  } catch (erro) {
    const f = classificarFalha(erro);
    registrarChamadaIA({
      rota: "tutor",
      motor: modelo,
      ms: performance.now() - inicio,
      tokensEntrada: 0,
      tokensSaida: 0,
      custoUsd: 0,
      status: 502,
      recusa: "falhou",
      falhas: [`${modelo}=${f}`],
    });
    return comFalha(semIA("falhou"), f);
  }
}

/**
 * POST /v1/caderno/dica-conversa: o aluno questiona a dica de uma linha e o Claude responde no
 * estilo socrático, podendo pedir um desenho de conceito da lista fechada. Usa a cota da dica.
 * Sem chave, com falha ou recusa: { resposta: null } e o aplicativo usa a resposta pronta.
 */
export async function conversaDicaPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  const lido = await lerJsonLimitado(request, MAX_DICA_BYTES);
  if (!lido.ok) return respostaProblema(lido.status, lido.status === 413 ? "Pedido grande demais." : "Pedido inválido");
  const pedido = lerPedidoConversa(lido.dados);
  if (!pedido) return json({ title: "Pedido inválido" }, 400);
  const chave = env.ANTHROPIC_API_KEY?.trim();
  if (!chave) return json({ resposta: null, visual: null, motivo: "desligada" });
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "dica", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio.status === 429 ? json({ resposta: null, visual: null, motivo: "limite" }) : bloqueio;
  const modelo = modeloSeguro(env.IA_CLAUDE_MODELO) || MODELO_PADRAO;
  const inicio = performance.now();
  try {
    const r = await conversaClaude(new Anthropic({ apiKey: chave, maxRetries: 0 }), modelo, pedido, request.signal);
    const custo = await somarGastoDiario(env, r.uso.modelo, r.uso.entrada, r.uso.saida);
    registrarChamadaIA({
      rota: "dica",
      motor: r.uso.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: r.uso.entrada,
      tokensSaida: r.uso.saida,
      custoUsd: custo,
      status: 200,
      ...(r.recusa ? { recusa: `conversa_${r.recusa}` } : {}),
    });
    return json(r.resposta ? { resposta: r.resposta, visual: r.visual } : { resposta: null, visual: r.visual, motivo: r.recusa });
  } catch (erro) {
    const f = classificarFalha(erro);
    registrarChamadaIA({
      rota: "dica",
      motor: modelo,
      ms: performance.now() - inicio,
      tokensEntrada: 0,
      tokensSaida: 0,
      custoUsd: 0,
      status: 502,
      recusa: "conversa_falhou",
      falhas: [`${modelo}=${f}`],
    });
    return comFalha(json({ resposta: null, visual: null, motivo: "falhou" }), f);
  }
}

/* ------------------------- Trilha personalizada e aulas OBECON ------------------------- */

const MAX_OBECON_BYTES = 16_000;

/**
 * POST /v1/trilha/personalizar: a IA ajusta a trilha montada por regra (competições, ênfase, revisões)
 * e escreve a fala do IAguará. Sem chave, no limite ou em falha, devolve escolha null e o aparelho fica
 * com a trilha da regra.
 */
export async function trilhaPersonalizarPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  const lido = await lerJsonLimitado(request, MAX_OBECON_BYTES);
  if (!lido.ok) return respostaProblema(lido.status, lido.status === 413 ? "Pedido grande demais." : "Pedido inválido");
  const pedido = lerPedidoTrilha(lido.dados);
  if (!pedido) return json({ title: "Pedido inválido" }, 400);
  if (!tutorIAPermitido(pedido.perfil)) return json({ escolha: null, motivo: "ano" });
  const chave = env.ANTHROPIC_API_KEY?.trim();
  if (!chave) return json({ escolha: null, motivo: "desligada" });
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "trilha", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio.status === 429 ? json({ escolha: null, motivo: "limite" }) : bloqueio;
  const modelo = modeloSeguro(env.IA_CLAUDE_MODELO) || MODELO_PADRAO;
  const inicio = performance.now();
  try {
    const r = await trilhaClaude(new Anthropic({ apiKey: chave, maxRetries: 0 }), modelo, pedido, request.signal);
    const custo = await somarGastoDiario(env, r.uso.modelo, r.uso.entrada, r.uso.saida);
    registrarChamadaIA({
      rota: "trilha",
      motor: r.uso.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: r.uso.entrada,
      tokensSaida: r.uso.saida,
      custoUsd: custo,
      status: 200,
      ...(r.recusa ? { recusa: `trilha_${r.recusa}` } : {}),
    });
    return json(r.escolha ? { escolha: r.escolha } : { escolha: null, motivo: r.recusa });
  } catch (erro) {
    const f = classificarFalha(erro);
    registrarChamadaIA({ rota: "trilha", motor: modelo, ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 502, recusa: "trilha_falhou", falhas: [`${modelo}=${f}`] });
    return comFalha(json({ escolha: null, motivo: "falhou" }), f);
  }
}

/** POST /v1/aula/ia: economia no seu dia, explicar o erro do exercício e dúvida socrática nas aulas OBECON. */
export async function aulaIaPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  const lido = await lerJsonLimitado(request, MAX_OBECON_BYTES);
  if (!lido.ok) return respostaProblema(lido.status, lido.status === 413 ? "Pedido grande demais." : "Pedido inválido");
  const pedido = lerPedidoAula(lido.dados);
  if (!pedido) return json({ title: "Pedido inválido" }, 400);
  const vazio = { resposta: null, diagrama: null, acao: null };
  const chave = env.ANTHROPIC_API_KEY?.trim();
  if (!chave) return json({ ...vazio, motivo: "desligada" });
  // Resolução CNE/CP 1/2026: do 6º ao 9º ano, IA generativa só em atividade com o professor.
  const ano = (lido.dados as Record<string, unknown> | null)?.ano;
  if (!tutorIAPermitido({ ano: typeof ano === "string" ? ano : undefined })) return json({ ...vazio, motivo: "ano" });
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "aula", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio.status === 429 ? json({ ...vazio, motivo: "limite" }) : bloqueio;
  const modelo = modeloSeguro(env.IA_CLAUDE_MODELO) || MODELO_PADRAO;
  const inicio = performance.now();
  try {
    const r = await aulaClaude(new Anthropic({ apiKey: chave, maxRetries: 0 }), modelo, pedido, request.signal);
    const custo = await somarGastoDiario(env, r.uso.modelo, r.uso.entrada, r.uso.saida);
    registrarChamadaIA({
      rota: "aula",
      motor: r.uso.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: r.uso.entrada,
      tokensSaida: r.uso.saida,
      custoUsd: custo,
      status: 200,
      ...(r.recusa ? { recusa: `aula_${pedido.tipo}_${r.recusa}` } : {}),
    });
    return json(r.resposta ? { resposta: r.resposta, diagrama: r.diagrama, acao: r.acao } : { ...vazio, motivo: r.recusa });
  } catch (erro) {
    const f = classificarFalha(erro);
    registrarChamadaIA({ rota: "aula", motor: modelo, ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 502, recusa: `aula_${pedido.tipo}_falhou`, falhas: [`${modelo}=${f}`] });
    return comFalha(json({ ...vazio, motivo: "falhou" }), f);
  }
}

/**
 * POST /v1/aula/podcast: a aula vira uma conversa entre Bia e Téo para ouvir (ia/podcast.ts).
 * Corpo: { aula: "mat-1-02", ano }. O roteiro não depende do aluno e fica guardado no cache: quem abre
 * a mesma aula depois recebe o mesmo, sem gastar cota. Sem chave, do 6º ao 9º ano, sem texto na aula,
 * no limite ou em falha: { roteiro: null, motivo } e o aplicativo lê o texto da aula com a voz do aparelho.
 */
export async function podcastPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  const lido = await lerJsonLimitado(request, 1000);
  if (!lido.ok) return respostaProblema(lido.status, lido.status === 413 ? "Pedido grande demais." : "Pedido inválido");
  const corpo = (lido.dados ?? {}) as Record<string, unknown>;
  if (typeof corpo.aula !== "string" || !/^[a-z]{3}-\d-\d{2}$/.test(corpo.aula)) return json({ title: "Pedido inválido" }, 400);
  const semRoteiro = (motivo: string) => json({ roteiro: null, motivo });
  const aula = Object.hasOwn(AULAS_TUTOR, corpo.aula) ? AULAS_TUTOR[corpo.aula] : undefined;
  if (!aula || aula.texto.trim().length < 400) return semRoteiro("sem_texto");
  const chave = env.ANTHROPIC_API_KEY?.trim();
  if (!chave) return semRoteiro("desligada");
  // Resolução CNE/CP 1/2026: do 6º ao 9º ano, IA generativa só em atividade com o professor.
  if (!tutorIAPermitido({ ano: typeof corpo.ano === "string" ? corpo.ano : undefined })) return semRoteiro("ano");

  const modelo = modeloSeguro(env.IA_CLAUDE_MODELO) || MODELO_PADRAO;
  const chaveGuardada = await chaveResposta(request.url, { prompt: VERSAO_PROMPT_PODCAST, modelo, aula: [corpo.aula, aula.texto] });
  const guardada = await lerResposta(chaveGuardada);
  if (guardada) {
    try {
      const roteiro = normalizarRoteiro(JSON.parse(guardada));
      if (roteiro) {
        registrarChamadaIA({ rota: "aula", motor: "guardada", ms: 0, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 200 });
        return json({ roteiro });
      }
    } catch {
      // Guardado estragado: gera de novo.
    }
  }

  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "aula", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio.status === 429 ? semRoteiro("limite") : bloqueio;
  const inicio = performance.now();
  try {
    const r = await podcastClaude(new Anthropic({ apiKey: chave, maxRetries: 0 }), modelo, aula, request.signal);
    const custo = await somarGastoDiario(env, r.uso.modelo, r.uso.entrada, r.uso.saida);
    registrarChamadaIA({
      rota: "aula",
      motor: r.uso.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: r.uso.entrada,
      tokensSaida: r.uso.saida,
      custoUsd: custo,
      status: 200,
      ...(r.recusa ? { recusa: `aula_podcast_${r.recusa}` } : {}),
    });
    if (!r.roteiro) return semRoteiro(r.recusa ?? "sem_resposta");
    await guardarResposta(chaveGuardada, JSON.stringify(r.roteiro));
    return json({ roteiro: r.roteiro });
  } catch (erro) {
    const f = classificarFalha(erro);
    registrarChamadaIA({ rota: "aula", motor: modelo, ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 502, recusa: "aula_podcast_falhou", falhas: [`${modelo}=${f}`] });
    return comFalha(semRoteiro("falhou"), f);
  }
}

/**
 * POST /v1/aula/foto-questao: foto (JPEG ou PNG, até 3 MB) de uma questão qualquer. Devolve o enunciado
 * lido, a aula do site que ensina aquilo e a primeira pista, sem a resposta. O ano vem no cabeçalho
 * x-atlas-ano (o corpo é a imagem). Usa a cota da foto do caderno.
 */
export async function fotoQuestaoPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  const chave = env.ANTHROPIC_API_KEY?.trim();
  if (!chave || !fotoQuestaoLigada(env)) return json({ title: "Leitura de foto desligada" }, 503);
  if (!tutorIAPermitido({ ano: request.headers.get("x-atlas-ano") ?? undefined })) return json({ title: "Só para o ensino médio", motivo: "ano" }, 403);
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "pagina", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio;
  const foto = await lerCorpoLimitado(request, MAX_FOTO_BYTES);
  if (foto === null) return respostaProblema(413, "Foto grande demais (limite de 3 MB).");
  const jpeg = foto[0] === 0xff && foto[1] === 0xd8;
  const png = PNG.every((b, i) => foto[i] === b);
  if (foto.length === 0 || (!jpeg && !png)) return json({ title: "Mande a foto em JPEG ou PNG, com até 3 MB" }, 400);
  const modelo = modeloSeguro(env.IA_CLAUDE_MODELO) || MODELO_PADRAO;
  const inicio = performance.now();
  try {
    const r = await fotoQuestaoClaude(new Anthropic({ apiKey: chave, maxRetries: 0 }), modelo, foto, jpeg ? "image/jpeg" : "image/png", request.signal);
    const custo = await somarGastoDiario(env, r.uso.modelo, r.uso.entrada, r.uso.saida);
    registrarChamadaIA({
      rota: "pagina",
      motor: r.uso.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: r.uso.entrada,
      tokensSaida: r.uso.saida,
      custoUsd: custo,
      status: 200,
      ...(r.recusa ? { recusa: `questao_${r.recusa}` } : {}),
    });
    return json({ enunciado: r.enunciado, aula: r.aula, pista: r.pista });
  } catch (erro) {
    const f = classificarFalha(erro);
    registrarChamadaIA({ rota: "pagina", motor: modelo, ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 502, recusa: "questao_falhou", falhas: [`${modelo}=${f}`] });
    return comFalha(json({ title: "Não deu para ler a foto. Tente com mais luz e a questão inteira no enquadramento." }, 503), f);
  }
}
