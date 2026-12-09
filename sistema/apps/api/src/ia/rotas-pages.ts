/*
 * Rotas de IA do caderno para as funções da Cloudflare Pages (site principal e projeto de teste),
 * enquanto o servidor com banco não está no ar. Chamam um modelo com a interface de chat
 * (por padrão um gratuito da OpenRouter) com as mesmas regras do servidor: leitura com releitura
 * suspeita, instruções e filtro da dica. Sem Node: só fetch e Web Crypto.
 *
 * Segredo: OPENROUTER_KEY. Variáveis opcionais: IA_MODELO, IA_MODELO_RESERVA, IA_URL.
 * Modelo principal sem raciocínio (responde em cerca de 1 s); se ele falhar ou bater no limite da
 * camada gratuita, tenta o de reserva com raciocínio baixo.
 * Sem a chave, a IA fica desligada: o caderno usa a dica pronta e o aluno digita as linhas.
 *
 * Claude (produção): com o segredo ANTHROPIC_API_KEY, a dica do caderno livre é escrita pelo
 * Claude (DICAS_MODELO, padrão claude-haiku-5-5), com as mesmas instruções e o mesmo filtro do
 * servidor. Só texto sai daqui: enunciado, linhas e tipo de erro. A leitura de letra e a foto
 * (imagem do aluno saindo do Brasil) ficam desligadas, a menos que LEITURA_CLAUDE=ligado, que só
 * deve ser posto com a decisão do dono e o termo dos responsáveis. Com a chave da Anthropic, a
 * OpenRouter não é usada, mesmo que OPENROUTER_KEY exista: modelo gratuito não recebe dado de aluno.
 */
import { dicaPronta, TIPOS_ERRO, type TipoErro } from "../dicas-prontas.js";
import { clienteComChave, MODELO_PADRAO } from "./claude.js";
import { geradorClaude } from "./dica-claude.js";
import { geradorProprio, motivoRecusa, PRAZO_DICA_MS, type DicaGerada, type PedidoDica } from "./dica-gerada.js";
import { leitorDeLetra, lerPagina, MAX_FOTO_BYTES, MAX_IMAGEM_BYTES, modeloProprio, type ModeloDeLeitura, type OpcoesProprio } from "./leitura.js";
import { modeloClaude } from "./leitura-claude.js";

export interface AmbienteIA {
  OPENROUTER_KEY?: string;
  IA_MODELO?: string;
  IA_MODELO_RESERVA?: string;
  IA_URL?: string;
  ANTHROPIC_API_KEY?: string;
  DICAS_MODELO?: string;
  LEITURA_CLAUDE?: string;
}

/** Com a chave da Anthropic, o Claude escreve a dica (e só ele: a OpenRouter fica de fora). */
const comClaude = (env: AmbienteIA): env is AmbienteIA & { ANTHROPIC_API_KEY: string } => !!env.ANTHROPIC_API_KEY;

/** Leitura de letra pelo Claude: só com a chave e a decisão explícita (LEITURA_CLAUDE=ligado). */
const leituraClaude = (env: AmbienteIA) => comClaude(env) && env.LEITURA_CLAUDE === "ligado";

const modeloDoClaude = (env: AmbienteIA) => env.DICAS_MODELO || MODELO_PADRAO;

/** Principal e reserva. Na OpenRouter, `reasoning` desliga ou baixa o raciocínio (sem ele, a leitura leva 1 s em vez de 10). */
function modelos(env: AmbienteIA): OpcoesProprio[] {
  const url = env.IA_URL || "https://openrouter.ai/api/v1/chat/completions";
  const chave = env.OPENROUTER_KEY ?? "";
  return [
    { url, chave, modelo: env.IA_MODELO || "nvidia/nemotron-3.5-super-vl:free", maxTokens: 600, corpoExtra: { reasoning: { enabled: false } } },
    { url, chave, modelo: env.IA_MODELO_RESERVA || "meta/muse-ember-1.1:free", maxTokens: 4000, corpoExtra: { reasoning: { effort: "low" } } },
  ];
}

/** Tenta cada modelo em ordem; o primeiro que responder vale. */
async function comReserva<T>(env: AmbienteIA, fazer: (o: OpcoesProprio) => Promise<T>): Promise<T> {
  let ultimo: unknown;
  for (const o of modelos(env)) {
    try {
      return await fazer(o);
    } catch (erro) {
      ultimo = erro;
      console.log(`${o.modelo} falhou:`, erro instanceof Error ? erro.message : String(erro));
    }
  }
  throw ultimo;
}

const modeloComReserva = (env: AmbienteIA): ModeloDeLeitura => ({
  nome: "openrouter",
  ler: (png, instrucao, sinal) => comReserva(env, (o) => modeloProprio(o).ler(png, instrucao, sinal)),
});

export const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const ligada = (env: AmbienteIA) => !!env.OPENROUTER_KEY;

/** GET /v1/caderno/ia. "teste" liga a dica gerada também no caderno livre (rota dica-teste). */
export function estadoIA(env: AmbienteIA): Response {
  if (comClaude(env)) {
    const leitura = leituraClaude(env);
    // A foto da página usa o leitor da OpenRouter; com o Claude, fica desligada.
    return json({ leitura, dicaGerada: true, teste: true, foto: false });
  }
  const sim = ligada(env);
  return json({ leitura: sim, dicaGerada: sim, teste: sim, foto: sim });
}

const PNG = [0x89, 0x50, 0x4e, 0x47];

/** POST /v1/caderno/leitura?tracos=N: a imagem PNG de uma linha vira o LaTeX dela. A imagem não é guardada. */
export async function lerLinhaPages(request: Request, env: AmbienteIA): Promise<Response> {
  const desligada = comClaude(env) ? !leituraClaude(env) : !ligada(env);
  if (desligada) return json({ title: "Leitura de letra desligada" }, 503);
  const tracos = Math.max(0, Math.min(500, Number(new URL(request.url).searchParams.get("tracos") ?? 0) || 0));
  const png = new Uint8Array(await request.arrayBuffer());
  if (png.length === 0 || png.length > MAX_IMAGEM_BYTES || !PNG.every((b, i) => png[i] === b)) {
    return json({ title: "Mande a linha como imagem PNG" }, 400);
  }
  try {
    const chave = env.ANTHROPIC_API_KEY;
    const modelo = chave ? modeloClaude(modeloDoClaude(env), () => clienteComChave(chave)) : modeloComReserva(env);
    return json({ latex: await leitorDeLetra(modelo).lerLinha(png, tracos, request.signal) });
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
  if (!comClaude(env) && !ligada(env)) return json({ texto: pronta, origem: "pronta" });
  try {
    let gerada: DicaGerada | null;
    if (comClaude(env)) {
      const chave = env.ANTHROPIC_API_KEY;
      gerada = await geradorClaude(modeloDoClaude(env), () => clienteComChave(chave)).gerar(pedido, AbortSignal.timeout(PRAZO_DICA_MS));
    } else {
      gerada = await comReserva(env, (o) => {
        const g = geradorProprio(o);
        return g.gerar(pedido, AbortSignal.timeout(g.prazoMs ?? 20_000));
      });
    }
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
  if (comClaude(env) || !ligada(env)) return json({ title: "Leitura de foto desligada" }, 503);
  const foto = new Uint8Array(await request.arrayBuffer());
  const jpeg = foto[0] === 0xff && foto[1] === 0xd8;
  const png = PNG.every((b, i) => foto[i] === b);
  if (foto.length === 0 || foto.length > MAX_FOTO_BYTES || (!jpeg && !png)) return json({ title: "Mande a foto em JPEG ou PNG, com até 3 MB" }, 400);
  try {
    const pagina = await comReserva(env, (o) => lerPagina(o, foto, jpeg ? "image/jpeg" : "image/png", request.signal));
    return json(pagina);
  } catch (erro) {
    console.log("foto falhou:", erro instanceof Error ? erro.message : String(erro));
    return json({ title: "Não deu para ler a foto. Tente com mais luz e a folha inteira no enquadramento." }, 502);
  }
}
