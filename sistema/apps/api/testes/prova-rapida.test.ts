import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import pg from "pg";
import { criarApp } from "../src/app.js";
import { criarBanco } from "../src/banco.js";
import { criarRegistro } from "../src/registro.js";

const banco = criarBanco(inject("urlApi"), 2);
const admin = new pg.Client({ connectionString: inject("urlAdmin") });
const app = criarApp({
  banco,
  registro: criarRegistro("silent"),
  buscarConta: async () => null,
  enviarEmail: async () => {},
  urlAplicativo: "http://localhost:5173",
  pimentaCodigos: "pimenta-de-teste",
});

beforeAll(() => admin.connect());
afterAll(async () => {
  await admin.end();
  await banco.destroy();
});

const gerar = (materia: "matematica" | "economia", semente: string) =>
  app.request("/v1/provas-rapidas", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ materia, semente }),
  });

describe("Prova Rápida", () => {
  it.each(["matematica", "economia"] as const)(
    "gera 20 objetivas e 5 abertas para %s, sem expor o gabarito e com sorteio repetível",
    async (materia) => {
      const semente = randomUUID();
      const primeira = await gerar(materia, semente);
      expect(primeira.status).toBe(200);
      const prova = (await primeira.json()) as {
        materia: string;
        questoes: {
          id: string;
          tipo: string;
          nivel: string;
          alternativas: string[] | null;
        }[];
      };

      expect(prova.materia).toBe(materia);
      expect(prova.questoes).toHaveLength(25);
      expect(prova.questoes.filter((q) => q.tipo === "objetiva")).toHaveLength(20);
      expect(prova.questoes.filter((q) => q.tipo === "aberta")).toHaveLength(5);
      expect(new Set(prova.questoes.map((q) => q.nivel))).toEqual(new Set(["fundamental_ii", "ensino_medio"]));
      for (const q of prova.questoes) {
        expect(q).not.toHaveProperty("gabarito");
        expect(q).not.toHaveProperty("explicacao");
        if (q.tipo === "objetiva") expect(q.alternativas).toHaveLength(5);
        else expect(q.alternativas).toBeNull();
      }

      const repetida = await gerar(materia, semente);
      expect(await repetida.json()).toEqual(prova);
    },
  );

  it("confere objetivas, sinaliza abertas para revisão e não ecoa respostas abertas", async () => {
    const gerada = await gerar("matematica", randomUUID());
    const prova = (await gerada.json()) as {
      questoes: { id: string; tipo: "objetiva" | "aberta" }[];
    };
    const ids = prova.questoes.map((q) => q.id);
    const gabaritos = await admin.query<{ id: string; gabarito: string; tipo: string }>(
      "select id, gabarito, tipo from privado.prova_rapida_questoes where id = any($1::uuid[])",
      [ids],
    );
    const porId = new Map(gabaritos.rows.map((q) => [q.id, q]));
    const textoAberto = "Resposta aberta que não deve ser armazenada nem devolvida.";
    const questoes = prova.questoes.map((q) => ({
      id: q.id,
      resposta: q.tipo === "aberta" ? textoAberto : porId.get(q.id)!.gabarito,
    }));

    const resposta = await app.request("/v1/provas-rapidas/resultado", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ materia: "matematica", questoes }),
    });
    expect(resposta.status).toBe(200);
    const resultado = await resposta.json();
    expect(resultado).toMatchObject({ acertos: 20, totalObjetivas: 20, abertasParaRevisar: 5 });
    expect(JSON.stringify(resultado)).not.toContain(textoAberto);
  });

  it("rejeita lista incompleta, repetida, de outra matéria ou com alternativa inválida", async () => {
    const gerada = await gerar("matematica", randomUUID());
    const prova = (await gerada.json()) as { questoes: { id: string; tipo: "objetiva" | "aberta" }[] };
    const respostas = prova.questoes.map(({ id }) => ({ id, resposta: "" }));

    const incompleta = await app.request("/v1/provas-rapidas/resultado", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ materia: "matematica", questoes: respostas.slice(0, 24) }),
    });
    expect(incompleta.status).toBe(400);

    const repetida = await app.request("/v1/provas-rapidas/resultado", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ materia: "matematica", questoes: [...respostas.slice(0, 24), respostas[0]] }),
    });
    expect(repetida.status).toBe(400);

    const outraMateria = await app.request("/v1/provas-rapidas/resultado", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ materia: "economia", questoes: respostas }),
    });
    expect(outraMateria.status).toBe(400);

    const primeiraObjetiva = prova.questoes.find((q) => q.tipo === "objetiva");
    expect(primeiraObjetiva).toBeDefined();
    const alternativaInvalida = await app.request("/v1/provas-rapidas/resultado", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        materia: "matematica",
        questoes: respostas.map((q) => (q.id === primeiraObjetiva?.id ? { ...q, resposta: "Z" } : q)),
      }),
    });
    expect(alternativaInvalida.status).toBe(400);
  });
});
