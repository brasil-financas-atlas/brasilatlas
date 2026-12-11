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
import { aulaClaude, lerPedidoAula, lerPedidoObjetivos, lerPedidoTrilha, objetivosClaude, trilhaClaude } from "./obecon-ia.js";
import { AULAS_TUTOR, type AulaTutor } from "./aulas.gerado.js";
import { LIMITE_PERGUNTA, planoClaude, respostaClaude, type TrocaTutor } from "./tutor.js";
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

/** GET /v1/caderno/ia. "teste" liga a dica gerada também no caderno livre (rota dica-teste). */
export function estadoIA(env: AmbienteIA): Response {
  const sim = ligada(env);
  const imagens = imagensLigadas(env);
  return json({ leitura: imagens, dicaGerada: sim, teste: sim, foto: imagens, tutor: !!env.ANTHROPIC_API_KEY?.trim() });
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
  if (corpo.tipo === "pergunta") {
    const lidaConversa = lerConversa(corpo.conversa);
    if (typeof corpo.pergunta !== "string" || !corpo.pergunta.trim() || corpo.pergunta.length > LIMITE_PERGUNTA || !lidaConversa) {
      return json({ title: "Pedido inválido" }, 400);
    }
    pergunta = corpo.pergunta.trim();
    conversa = lidaConversa;
    if (corpo.aula !== undefined) {
      if (typeof corpo.aula !== "string" || !/^(mat|fin)-\d-\d{2}$/.test(corpo.aula)) return json({ title: "Pedido inválido" }, 400);
      // Aula ainda sem texto para o tutor (fora de aulas.gerado.ts): a pergunta segue sem ele.
      aula = Object.hasOwn(AULAS_TUTOR, corpo.aula) ? AULAS_TUTOR[corpo.aula] : undefined;
    }
  }
  const semIA = (motivo: string) =>
    corpo.tipo === "plano" ? json({ plano: base, motivo }) : json({ resposta: null, motivo });

  const chave = env.ANTHROPIC_API_KEY?.trim();
  if (!chave) return semIA("desligada");
  // Resolução CNE/CP 1/2026: do 6º ao 9º ano, IA só em atividade aberta pelo professor.
  if (!tutorIAPermitido(resumo.perfil)) return semIA("ano");

  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "tutor", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio.status === 429 ? semIA("limite") : bloqueio;

  const modelo = modeloSeguro(env.IA_CLAUDE_MODELO) || MODELO_PADRAO;
  const cliente = new Anthropic({ apiKey: chave, maxRetries: 0 });
  const inicio = performance.now();
  try {
    const r =
      corpo.tipo === "plano"
        ? await planoClaude(cliente, modelo, resumo, request.signal)
        : await respostaClaude(cliente, modelo, resumo, pergunta, conversa, request.signal, aula);
    const custo = await somarGastoDiario(env, r.uso.modelo, r.uso.entrada, r.uso.saida);
    registrarChamadaIA({
      rota: "tutor",
      motor: r.uso.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: r.uso.entrada,
      tokensSaida: r.uso.saida,
      custoUsd: custo,
      status: 200,
      ...(r.recusa ? { recusa: r.recusa } : {}),
    });
    if ("plano" in r) return json(r.plano ? { plano: r.plano } : { plano: base, motivo: r.recusa ?? "sem_resposta" });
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
 * POST /v1/trilha/objetivos: converte a frase do aluno ("quero trabalhar em IB") em objetivos da lista fechada.
 * Sem chave, no limite ou em falha, devolve leitura null e o aparelho fica com a regra por palavras-chave.
 * O ano não chega aqui; o aparelho só chama do 1º ano do médio em diante.
 */
export async function trilhaObjetivosPages(request: Request, env: AmbienteIA): Promise<Response> {
  const modoAberto = env.IA_ABERTA === "1";
  const erroOrigem = verificarOrigem(request, env, modoAberto);
  if (erroOrigem) return erroOrigem;
  const auth = await exigirSessao(request, env, ["aluno", "professor", "direcao"], fetch, { permitirAnonimo: modoAberto });
  if ("resposta" in auth) return auth.resposta;
  const lido = await lerJsonLimitado(request, 4_000);
  if (!lido.ok) return respostaProblema(lido.status, lido.status === 413 ? "Pedido grande demais." : "Pedido inválido");
  const pedido = lerPedidoObjetivos(lido.dados);
  if (!pedido) return json({ title: "Pedido inválido" }, 400);
  const chave = env.ANTHROPIC_API_KEY?.trim();
  if (!chave) return json({ leitura: null, motivo: "desligada" });
  const bloqueio = await verificarCotaETeto(env, auth.sessao.usuarioId, "trilha", { anonimo: Boolean(auth.sessao.anonimo) });
  if (bloqueio) return bloqueio.status === 429 ? json({ leitura: null, motivo: "limite" }) : bloqueio;
  const modelo = modeloSeguro(env.IA_CLAUDE_MODELO) || MODELO_PADRAO;
  const inicio = performance.now();
  try {
    const r = await objetivosClaude(new Anthropic({ apiKey: chave, maxRetries: 0 }), modelo, pedido.texto, request.signal);
    const custo = await somarGastoDiario(env, r.uso.modelo, r.uso.entrada, r.uso.saida);
    registrarChamadaIA({
      rota: "trilha",
      motor: r.uso.modelo,
      ms: performance.now() - inicio,
      tokensEntrada: r.uso.entrada,
      tokensSaida: r.uso.saida,
      custoUsd: custo,
      status: 200,
      ...(r.recusa ? { recusa: `objetivos_${r.recusa}` } : {}),
    });
    return json(r.leitura ? { leitura: r.leitura } : { leitura: null, motivo: r.recusa });
  } catch (erro) {
    const f = classificarFalha(erro);
    registrarChamadaIA({ rota: "trilha", motor: modelo, ms: performance.now() - inicio, tokensEntrada: 0, tokensSaida: 0, custoUsd: 0, status: 502, recusa: "objetivos_falhou", falhas: [`${modelo}=${f}`] });
    return comFalha(json({ leitura: null, motivo: "falhou" }), f);
  }
}
