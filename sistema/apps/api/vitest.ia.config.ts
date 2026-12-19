import { defineConfig } from "vitest/config";

// Testes da inteligência artificial que não precisam do Postgres em contêiner (rodam sem Docker).
export default defineConfig({
  test: {
    include: [
      "testes/conferencia.test.ts",
      "testes/app-json.test.ts",
      "testes/repasse-pages.test.ts",
      "testes/ia.test.ts",
      "testes/provas.test.ts",
      "testes/bench.test.ts",
      "testes/seguranca-ia.test.ts",
      "testes/seguranca-api.test.ts",
      "testes/falha-ia.test.ts",
      "testes/tutor.test.ts",
      "testes/dica-conversa.test.ts",
      "testes/obecon-ia.test.ts",
      "testes/podcast.test.ts",
      "testes/aulas-padrao.test.ts",
      "testes/questao-foto.test.ts",
      "testes/neon-auth.test.ts",
      "testes/conta-pages.test.ts",
      "testes/perfil.test.ts",
      "testes/estresse-filtros/*.test.ts",
    ],
  },
});
