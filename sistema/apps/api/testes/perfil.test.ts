import { describe, expect, it } from "vitest";
import { perfilPages, type AmbientePerfil, type ConsultaBanco } from "../src/perfil-pages.js";
import type { SessaoIA } from "../src/ia/seguranca-pages.js";

/*
 * Perfil inicial do aluno avulso na Neon. O banco é trocado por um mapa em memória que entende
 * só as três consultas da rota; o banco de verdade foi conferido num branch de teste da Neon.
 */

const ID = "0b6c2a8e-1f3d-4c5b-9a7e-2d4f6a8c0e1b";
const comSessao = (usuarioId: string | null, anonimo = false) => async (): Promise<SessaoIA | null> =>
  usuarioId ? { usuarioId, papel: "aluno", ...(anonimo ? { anonimo: true } : {}) } : null;

function bancoFalso() {
  const linhas = new Map<string, Record<string, unknown>>();
  const consultas: string[] = [];
  const consultar: ConsultaBanco = async (texto, valores) => {
    consultas.push(texto);
    const id = valores[0] as string;
    if (texto.startsWith("select")) return linhas.has(id) ? [linhas.get(id)!] : [];
    if (texto.startsWith("delete")) {
      linhas.delete(id);
      return [];
    }
    linhas.set(id, {
      versao: valores[1],
      perfil: JSON.parse(valores[2] as string),
      diagnostico: JSON.parse(valores[3] as string),
      atualizado_em: new Date("2026-12-12T12:00:00Z"),
    });
    return [];
  };
  return { linhas, consultas, consultar };
}

const pedido = (metodo: string, corpo?: unknown) =>
  new Request("https://brasilatlas.org/v1/aluno/perfil", {
    method: metodo,
    headers: { origin: "https://brasilatlas.org", "content-type": "application/json" },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  });

const entrada = {
  versao: 5,
  perfil: { ano: "2em", objetivo: "competicao", nome: "Ana", cidade: "Recife" },
  diagnostico: [{ id: "d1", resposta: "R$ 12,00" }],
};

describe("perfil do aluno na Neon", () => {
  it("grava, lê de volta e apaga", async () => {
    const b = bancoFalso();
    const env: AmbientePerfil = { verificarSessao: comSessao(ID), consultarBanco: b.consultar };

    expect(await (await perfilPages(pedido("GET"), env)).json()).toEqual({ entrada: null });

    const gravado = await perfilPages(pedido("PUT", entrada), env);
    expect(gravado.status).toBe(200);
    const linha = b.linhas.get(ID)!;
    // Só códigos de opção: nome e cidade não são perguntas do perfil e não entram.
    expect(linha.perfil).not.toHaveProperty("nome");
    expect(linha.perfil).not.toHaveProperty("cidade");
    expect(linha.perfil).toMatchObject({ ano: "2em", objetivo: "competicao" });
    // O diagnóstico é conferido no servidor.
    expect(linha.diagnostico).toContainEqual(expect.objectContaining({ id: "d1", habilidade: "porcentagem", confere: true }));

    const lido = (await (await perfilPages(pedido("GET"), env)).json()) as { entrada: { perfil: Record<string, string>; diagnostico: unknown[] } };
    expect(lido.entrada.perfil).toMatchObject({ ano: "2em" });
    expect(lido.entrada.diagnostico).toContainEqual({ id: "d1", resposta: "R$ 12,00" });

    expect((await perfilPages(pedido("DELETE"), env)).status).toBe(200);
    expect(b.linhas.size).toBe(0);
  });

  it("sem login da Neon, anônimo ou id que não é uuid: 401 e nada no banco", async () => {
    for (const sessao of [comSessao(null), comSessao(ID, true), comSessao("professor@escola.br")]) {
      const b = bancoFalso();
      const r = await perfilPages(pedido("PUT", entrada), { verificarSessao: sessao, consultarBanco: b.consultar });
      expect(r.status).toBe(401);
      expect(b.consultas).toHaveLength(0);
    }
  });

  it("sem o segredo do banco, 503: o aplicativo segue só com o aparelho", async () => {
    const r = await perfilPages(pedido("GET"), { verificarSessao: comSessao(ID) });
    expect(r.status).toBe(503);
  });

  it("recusa corpo fora do formato, perfil vazio e pedido de outro site", async () => {
    const b = bancoFalso();
    const env: AmbientePerfil = { verificarSessao: comSessao(ID), consultarBanco: b.consultar };
    expect((await perfilPages(pedido("PUT", { versao: 5, perfil: "texto", diagnostico: [] }), env)).status).toBe(400);
    expect((await perfilPages(pedido("PUT", { versao: 5, perfil: { nome: "Ana" }, diagnostico: [] }), env)).status).toBe(400);
    expect((await perfilPages(pedido("PUT", { ...entrada, perfil: { ano: "x".repeat(100) } }), env)).status).toBe(400);
    const deFora = new Request("https://brasilatlas.org/v1/aluno/perfil", {
      method: "DELETE",
      headers: { origin: "https://golpe.example" },
    });
    expect((await perfilPages(deFora, env)).status).toBe(403);
    expect((await perfilPages(pedido("POST", entrada), env)).status).toBe(405);
    expect(b.linhas.size).toBe(0);
  });

  it("falha do banco vira 503 sem vazar detalhe", async () => {
    const env: AmbientePerfil = {
      verificarSessao: comSessao(ID),
      consultarBanco: async () => {
        throw new Error("password authentication failed for user atlas_funcoes");
      },
    };
    const r = await perfilPages(pedido("GET"), env);
    expect(r.status).toBe(503);
    expect(await r.text()).not.toContain("atlas_funcoes");
  });
});
