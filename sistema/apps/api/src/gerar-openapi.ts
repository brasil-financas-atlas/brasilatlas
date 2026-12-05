// Gera o arquivo openapi.json a partir das rotas, sem precisar de banco.
// A automação confere se o arquivo guardado está igual ao gerado.
import { writeFileSync } from "node:fs";
import type { Kysely } from "kysely";
import { criarApp } from "./app.js";
import type { Tabelas } from "./banco.js";
import { criarRegistro } from "./registro.js";
import { semLogin } from "./sessao.js";

const app = criarApp({
  banco: {} as Kysely<Tabelas>,
  registro: criarRegistro("silent"),
  buscarConta: semLogin,
  enviarEmail: async () => {},
  urlAplicativo: "http://localhost:5173",
  pimentaCodigos: "apenas-para-gerar-o-documento",
});
const resposta = await app.request("/openapi.json");
const doc = await resposta.json();
writeFileSync(new URL("../openapi.json", import.meta.url), JSON.stringify(doc, null, 2) + "\n");
