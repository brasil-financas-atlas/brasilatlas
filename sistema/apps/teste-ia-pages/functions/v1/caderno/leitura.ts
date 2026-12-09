import { MAX_IMAGEM_BYTES } from "../../../../api/src/ia/leitura";
import { json, leitor, type Contexto } from "../../../lib/comum";

const PNG = [0x89, 0x50, 0x4e, 0x47];

/* A imagem PNG de uma linha vira o LaTeX da linha. A imagem não é guardada. */
export async function onRequestPost({ request, env }: Contexto): Promise<Response> {
  const tracos = Math.max(0, Math.min(500, Number(new URL(request.url).searchParams.get("tracos") ?? 0) || 0));
  const png = new Uint8Array(await request.arrayBuffer());
  if (png.length === 0 || png.length > MAX_IMAGEM_BYTES || !PNG.every((b, i) => png[i] === b)) {
    return json({ title: "Mande a linha como imagem PNG" }, 400);
  }
  try {
    return json({ latex: await leitor(env).lerLinha(png, tracos, request.signal) });
  } catch (erro) {
    console.log("leitura falhou:", erro instanceof Error ? erro.message : String(erro));
    return json({ title: "O leitor de letra não respondeu. Digite a linha ou tente de novo." }, 502);
  }
}
