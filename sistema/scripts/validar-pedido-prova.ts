/**
 * Utilitário de teste: lê da entrada padrão uma lista JSON de `{ nome, payload }`
 * e executa a função pura `validarPedidoProva` do servidor em cada item.
 */
import { readFileSync } from "node:fs";
import { validarPedidoProva } from "../apps/api/src/ia/provas-pages.js";

interface Caso {
  nome: string;
  payload: unknown;
}

async function main(): Promise<void> {
  const entrada = readFileSync(0, "utf8");
  const casos = JSON.parse(entrada) as Caso[];
  const saida = [];
  for (const c of casos) {
    const res = await validarPedidoProva(c.payload);
    saida.push({ nome: c.nome, ok: res !== null, etapa: res?.etapa ?? null });
  }
  process.stdout.write(JSON.stringify(saida));
}

main().catch((erro: unknown) => {
  console.error(erro);
  process.exit(1);
});
