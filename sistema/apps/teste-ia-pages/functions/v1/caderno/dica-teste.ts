import { motivoRecusa, type PedidoDica } from "../../../../api/src/ia/dica-gerada";
import { TIPOS_ERRO, dicaPronta, type TipoErro } from "../../../../api/src/dicas-prontas";
import { gerador, json, type Contexto } from "../../../lib/comum";

/** Confere o corpo sem bibliotecas (o mesmo formato do servidor de teste). */
function lerPedido(d: unknown): PedidoDica | null {
  if (!d || typeof d !== "object") return null;
  const { enunciado, linhas, linha, tipoErro } = d as Record<string, unknown>;
  if (typeof enunciado !== "string" || enunciado.length > 1000) return null;
  if (!Array.isArray(linhas) || linhas.length > 60 || !linhas.every((l) => typeof l === "string" && l.length <= 300)) return null;
  if (typeof linha !== "number" || !Number.isInteger(linha) || linha < 1 || linha > 60) return null;
  if (tipoErro !== null && !(TIPOS_ERRO as readonly unknown[]).includes(tipoErro)) return null;
  return { enunciado, linhas: linhas as string[], linha, tipoErro: tipoErro as TipoErro | null };
}

/* Dica do erro no caderno livre (só neste teste), com o mesmo filtro das atividades. Falhou: dica pronta. */
export async function onRequestPost({ request, env }: Contexto): Promise<Response> {
  const pedido = lerPedido(await request.json().catch(() => null));
  if (!pedido) return json({ title: "Pedido inválido" }, 400);
  const pronta = dicaPronta(pedido.tipoErro);
  const g = gerador(env);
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
