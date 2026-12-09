/*
 * Rotas de IA do caderno para as funções da Cloudflare Pages (site principal e projeto de teste),
 * enquanto o servidor com banco não está no ar. Chamam um modelo com a interface de chat
 * (por padrão um gratuito da OpenRouter) com as mesmas regras do servidor: leitura com releitura
 * suspeita, instruções e filtro da dica. Sem Node: só fetch e Web Crypto.
 *
 * Segredo: OPENROUTER_KEY. Variáveis opcionais: IA_MODELO, IA_URL.
 * Sem a chave, a IA fica desligada: o caderno usa a dica pronta e o aluno digita as linhas.
 */
import { dicaPronta, TIPOS_ERRO, type TipoErro } from "../dicas-prontas.js";
import { geradorProprio, motivoRecusa, type PedidoDica } from "./dica-gerada.js";
import { leitorDeLetra, MAX_IMAGEM_BYTES, modeloProprio } from "./leitura.js";

export interface AmbienteIA {
  OPENROUTER_KEY?: string;
  IA_MODELO?: string;
  IA_URL?: string;
}

const opcoes = (env: AmbienteIA) => ({
  url: env.IA_URL || "https://openrouter.ai/api/v1/chat/completions",
  modelo: env.IA_MODELO || "meta/muse-ember-1.1:free",
  chave: env.OPENROUTER_KEY ?? "",
  // O modelo gratuito raciocina antes de responder: precisa de espaço.
  maxTokens: 4000,
});

export const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const ligada = (env: AmbienteIA) => !!env.OPENROUTER_KEY;

/** GET /v1/caderno/ia. "teste" liga a dica gerada também no caderno livre (rota dica-teste). */
export function estadoIA(env: AmbienteIA): Response {
  const sim = ligada(env);
  return json({ leitura: sim, dicaGerada: sim, teste: sim });
}

const PNG = [0x89, 0x50, 0x4e, 0x47];

/** POST /v1/caderno/leitura?tracos=N: a imagem PNG de uma linha vira o LaTeX dela. A imagem não é guardada. */
export async function lerLinhaPages(request: Request, env: AmbienteIA): Promise<Response> {
  if (!ligada(env)) return json({ title: "Leitura de letra desligada" }, 503);
  const tracos = Math.max(0, Math.min(500, Number(new URL(request.url).searchParams.get("tracos") ?? 0) || 0));
  const png = new Uint8Array(await request.arrayBuffer());
  if (png.length === 0 || png.length > MAX_IMAGEM_BYTES || !PNG.every((b, i) => png[i] === b)) {
    return json({ title: "Mande a linha como imagem PNG" }, 400);
  }
  try {
    return json({ latex: await leitorDeLetra(modeloProprio(opcoes(env))).lerLinha(png, tracos, request.signal) });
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
  const g = geradorProprio(opcoes(env));
  try {
    const gerada = await g.gerar(pedido, AbortSignal.timeout(g.prazoMs ?? 20_000));
    if (!gerada) return json({ texto: pronta, origem: "pronta", recusa: "sem_resposta" });
    const recusa = motivoRecusa(gerada.pergunta, { enunciado: pedido.enunciado, linhas: pedido.linhas, gabarito: null });
    return json(recusa ? { texto: pronta, origem: "pronta", recusa } : { texto: gerada.pergunta, origem: "gerada" });
  } catch (erro) {
    console.log("dica falhou:", erro instanceof Error ? erro.message : String(erro));
    return json({ texto: pronta, origem: "pronta", recusa: "falhou" });
  }
}
