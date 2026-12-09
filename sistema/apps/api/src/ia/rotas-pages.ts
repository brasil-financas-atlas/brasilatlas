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
 *
 * Imagens de aluno (linha escrita com a caneta, foto da página) só saem com IA_IMAGENS=ligado.
 * Decisão do dono em 09/12/2026: por enquanto só a dica em texto vai para a IA; letra e foto não
 * saem do Brasil. Sem IA_IMAGENS, a chave liga só a dica (enunciado, linhas e tipo de erro).
 */
import Anthropic from "@anthropic-ai/sdk";
import { dicaPronta, TIPOS_ERRO, type TipoErro } from "../dicas-prontas.js";
import { MODELO_PADRAO } from "./claude.js";
import { geradorClaude } from "./dica-claude.js";
import { geradorProprio, motivoRecusa, type DicaGerada, type PedidoDica } from "./dica-gerada.js";
import { leitorDeLetra, lerPagina, MAX_FOTO_BYTES, MAX_IMAGEM_BYTES, modeloProprio, type ModeloDeLeitura, type OpcoesProprio, type PaginaLida } from "./leitura.js";
import { lerPaginaClaude, modeloClaude } from "./leitura-claude.js";

export interface AmbienteIA {
  ANTHROPIC_API_KEY?: string;
  IA_CLAUDE_MODELO?: string;
  OPENROUTER_KEY?: string;
  IA_MODELO?: string;
  IA_MODELO_RESERVA?: string;
  IA_URL?: string;
  IA_IMAGENS?: string;
}

/** O que cada motor sabe fazer: ler uma linha, ler uma página e escrever uma dica. */
export interface Motor {
  nome: string;
  ler: ModeloDeLeitura["ler"];
  pagina(foto: Uint8Array, tipo: "image/png" | "image/jpeg", sinal: AbortSignal): Promise<PaginaLida>;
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
    pagina: (foto, tipo, sinal) => lerPaginaClaude(modelo, foto, tipo, sinal, daqui),
    dica: (pedido) => g.gerar(pedido, AbortSignal.timeout(g.prazoMs ?? 6000)),
  };
}

function motorProprio(o: OpcoesProprio): Motor {
  const g = geradorProprio(o);
  return {
    nome: o.modelo ?? "proprio",
    ler: modeloProprio(o).ler,
    pagina: (foto, tipo, sinal) => lerPagina(o, foto, tipo, sinal),
    dica: (pedido) => g.gerar(pedido, AbortSignal.timeout(g.prazoMs ?? 20_000)),
  };
}

/** Os motores ligados, em ordem. Exportado para o teste. */
export function motores(env: AmbienteIA): Motor[] {
  const lista: Motor[] = [];
  if (env.ANTHROPIC_API_KEY) lista.push(motorClaude(env.ANTHROPIC_API_KEY, env.IA_CLAUDE_MODELO || MODELO_PADRAO));
  if (env.OPENROUTER_KEY) {
    const url = env.IA_URL || "https://openrouter.ai/api/v1/chat/completions";
    const chave = env.OPENROUTER_KEY;
    const sem = { reasoning: { enabled: false } };
    // Na OpenRouter, `reasoning` desliga ou baixa o raciocínio: sem ele, a leitura leva 1 s em vez de 10.
    lista.push(
      motorProprio({ url, chave, modelo: env.IA_MODELO || "qwen/qwen3.6-35b-a3b", maxTokens: 600, corpoExtra: sem }),
      motorProprio({ url, chave, modelo: "nvidia/nemotron-3.5-super-vl:free", maxTokens: 600, corpoExtra: sem }),
      motorProprio({ url, chave, modelo: env.IA_MODELO_RESERVA || "meta/muse-ember-1.1:free", maxTokens: 4000, corpoExtra: { reasoning: { effort: "low" } } }),
    );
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
      console.log(`${m.nome} falhou:`, erro instanceof Error ? erro.message : String(erro));
    }
  }
  throw ultimo;
}

const modeloComReserva = (env: AmbienteIA): ModeloDeLeitura => ({
  nome: "reserva",
  ler: (png, instrucao, sinal) => comReserva(env, (m) => m.ler(png, instrucao, sinal)),
});

export const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const ligada = (env: AmbienteIA) => !!(env.ANTHROPIC_API_KEY || env.OPENROUTER_KEY);

/** Leitura de letra e de foto: além da chave, só com a decisão explícita IA_IMAGENS=ligado. */
const imagensLigadas = (env: AmbienteIA) => ligada(env) && env.IA_IMAGENS === "ligado";

/** GET /v1/caderno/ia. "teste" liga a dica gerada também no caderno livre (rota dica-teste). */
export function estadoIA(env: AmbienteIA): Response {
  const sim = ligada(env);
  const imagens = imagensLigadas(env);
  return json({ leitura: imagens, dicaGerada: sim, teste: sim, foto: imagens });
}

const PNG = [0x89, 0x50, 0x4e, 0x47];

/** POST /v1/caderno/leitura?tracos=N: a imagem PNG de uma linha vira o LaTeX dela. A imagem não é guardada. */
export async function lerLinhaPages(request: Request, env: AmbienteIA): Promise<Response> {
  if (!imagensLigadas(env)) return json({ title: "Leitura de letra desligada" }, 503);
  const tracos = Math.max(0, Math.min(500, Number(new URL(request.url).searchParams.get("tracos") ?? 0) || 0));
  const png = new Uint8Array(await request.arrayBuffer());
  if (png.length === 0 || png.length > MAX_IMAGEM_BYTES || !PNG.every((b, i) => png[i] === b)) {
    return json({ title: "Mande a linha como imagem PNG" }, 400);
  }
  try {
    return json({ latex: await leitorDeLetra(modeloComReserva(env)).lerLinha(png, tracos, request.signal) });
  } catch (erro) {
    console.log("leitura falhou:", erro instanceof Error ? erro.message : String(erro));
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
  const pedido = lerPedidoDica(await request.json().catch(() => null));
  if (!pedido) return json({ title: "Pedido inválido" }, 400);
  const pronta = dicaPronta(pedido.tipoErro);
  if (!ligada(env)) return json({ texto: pronta, origem: "pronta" });
  try {
    const gerada = await comReserva(env, (m) => m.dica(pedido));
    if (!gerada) return json({ texto: pronta, origem: "pronta", recusa: "sem_resposta" });
    const recusa = motivoRecusa(gerada.pergunta, { enunciado: pedido.enunciado, linhas: pedido.linhas, gabarito: null });
    return json(recusa ? { texto: pronta, origem: "pronta", recusa } : { texto: gerada.pergunta, origem: "gerada" });
  } catch (erro) {
    console.log("dica falhou:", erro instanceof Error ? erro.message : String(erro));
    return json({ texto: pronta, origem: "pronta", recusa: "falhou" });
  }
}

/** POST /v1/caderno/pagina: a foto de uma página (JPEG ou PNG) vira enunciado e linhas. A foto não é guardada. */
export async function lerPaginaPages(request: Request, env: AmbienteIA): Promise<Response> {
  if (!imagensLigadas(env)) return json({ title: "Leitura de foto desligada" }, 503);
  const foto = new Uint8Array(await request.arrayBuffer());
  const jpeg = foto[0] === 0xff && foto[1] === 0xd8;
  const png = PNG.every((b, i) => foto[i] === b);
  if (foto.length === 0 || foto.length > MAX_FOTO_BYTES || (!jpeg && !png)) return json({ title: "Mande a foto em JPEG ou PNG, com até 3 MB" }, 400);
  try {
    const pagina = await comReserva(env, (m) => m.pagina(foto, jpeg ? "image/jpeg" : "image/png", request.signal));
    return json(pagina);
  } catch (erro) {
    console.log("foto falhou:", erro instanceof Error ? erro.message : String(erro));
    return json({ title: "Não deu para ler a foto. Tente com mais luz e a folha inteira no enquadramento." }, 502);
  }
}
