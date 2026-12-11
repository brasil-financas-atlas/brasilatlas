import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

/*
 * Trilhas, aulas OBECON e trilha pessoal. A IA é simulada interceptando as rotas /v1: o teste confere
 * que a tela usa o que a IA devolve (e o caminho pronto quando ela não responde), não o modelo.
 */

function coletarErros(page: Page) {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erros.push(m.text());
  });
  return erros;
}

async function iaLigada(page: Page) {
  await page.route("**/v1/caderno/ia", (r) =>
    r.fulfill({ json: { leitura: false, dicaGerada: true, teste: true, foto: false, tutor: true } }),
  );
}

test("menu Trilhas abre as trilhas e a rota antiga da BRHSIC continua valendo", async ({ page }) => {
  const erros = coletarErros(page);
  await page.addInitScript(() => localStorage.setItem("atlas.boasVindas", "1"));
  await page.goto("/#/trilhas", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1, name: "Escolha por onde estudar" })).toBeVisible();
  await page.getByRole("link", { name: /Trilha OBECON/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Trilha OBECON" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Oferta e demanda/ })).toBeVisible();

  await page.goto("/#/trilha-brhsic", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1, name: "Trilha BRHSIC completa" })).toBeVisible();
  expect(erros).toEqual([]);
});

test("#/comecar como OBECON: 3 perguntas de economia, trilha pela regra e ajustada pela IA", async ({ page }) => {
  const erros = coletarErros(page);
  await iaLigada(page);
  let pedidoTrilha: Record<string, unknown> | null = null;
  await page.route("**/v1/trilha/personalizar", async (r) => {
    pedidoTrilha = r.request().postDataJSON() as Record<string, unknown>;
    await r.fulfill({
      json: {
        escolha: {
          competicoes: ["obecon"],
          comecarPor: "eco-2",
          enfase: ["eco-4"],
          revisar: [],
          fala: "Você vai começar por Mercados, que é o que mais cai na OBECON, e logo depois ver falhas de mercado.",
        },
      },
    });
  });

  await page.goto("/#/comecar", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Sou aluno/i }).click();
  await page.getByRole("button", { name: "2ª série do médio" }).click();
  await page.getByRole("button", { name: "Competição, como BRHSIC ou OBECON" }).click();
  await page.getByRole("button", { name: "OBECON, a olimpíada de economia" }).click();
  await page.getByRole("button", { name: /Ir para as continhas/i }).click();

  for (let i = 0; i < 5; i++) await page.getByRole("button", { name: /Pular/i }).click();
  await expect(page.getByText(/Pergunta 6 de 8/)).toBeVisible();
  await page.getByRole("button", { name: "Cai", exact: true }).click(); // erra oferta e demanda
  await page.getByRole("button", { name: "R$ 170" }).click();
  await page.getByRole("button", { name: "Sobe a Selic" }).click();
  await page.getByRole("button", { name: /Ver resultado/i }).click();

  const cartao = page.locator(".perg-jornada--trilha");
  await expect(cartao).toContainText("Sua trilha está pronta");
  await expect(cartao).toContainText("começar por Mercados");
  expect(pedidoTrilha).not.toBeNull();
  expect(JSON.stringify(pedidoTrilha)).toContain('"habilidade":"oferta_demanda","confere":false');

  await cartao.click();
  await expect(page.getByRole("heading", { level: 1, name: "Minha trilha" })).toBeVisible();
  await expect(page.locator(".trilha-modulo h2").first()).toHaveText("Mercados");
  await expect(page.locator(".trilha-motivo").first()).toContainText("tropeçou");
  await expect(page.getByText(/usou inteligência artificial/)).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Começar", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Oferta e demanda" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Minha trilha/ })).toBeVisible();
  expect(erros).toEqual([]);
});

test("aula OBECON: exercício com explicação do erro e economia no seu dia mexendo no desenho (IA simulada)", async ({ page }) => {
  const erros = coletarErros(page);
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem(
      "atlas.perguntas.respostas",
      JSON.stringify({ entrada: { versao: 3, perfil: { ano: "2em" }, diagnostico: [] }, resultado: [], acertos: 0, total: 0, enviada: false }),
    );
  });
  await iaLigada(page);
  await page.route("**/v1/aula/ia", async (r) => {
    const corpo = r.request().postDataJSON() as { tipo: string };
    if (corpo.tipo === "erro")
      return r.fulfill({ json: { resposta: "Você olhou só para a procura. E a praga, mexe com quem compra ou com quem vende?", diagrama: null, acao: null } });
    return r.fulfill({
      json: { resposta: "A gripe aviária reduziu a produção: a oferta foi para a esquerda e o preço subiu.", diagrama: "mercado", acao: "oferta_diminui" },
    });
  });

  await page.goto("/#/trilhas/aula?id=eco-2-01&t=obecon", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1, name: "Oferta e demanda" })).toBeVisible();
  await expect(page.locator(".katex").first()).toBeVisible();

  const q1 = page.locator(".rica-exercicio").first();
  await q1.getByRole("button", { name: /O preço e a quantidade sobem/ }).click();
  await expect(q1).toContainText("A A não é a melhor");
  await q1.getByRole("button", { name: "Explicar o meu erro" }).click();
  await expect(q1).toContainText("E a praga, mexe com quem compra ou com quem vende?");
  await q1.getByRole("button", { name: /O preço sobe; a quantidade pode subir ou cair/ }).click();
  await expect(q1.locator(".rica-resolucao")).toContainText("Alternativa");

  await page.getByRole("button", { name: "O preço do ovo subiu muito este mês" }).click();
  const dia = page.locator(".rica-dia");
  await expect(dia).toContainText("a oferta foi para a esquerda");
  await expect(dia.locator(".diag__destaque")).toBeVisible();
  await expect(dia.locator(".diag__leitura")).toContainText("a oferta diminuiu");
  expect(erros).toEqual([]);
});

test("aula OBECON sem IA (ano sem IA): explicação pronta da equipe e nenhum pedido à IA", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem(
      "atlas.perguntas.respostas",
      JSON.stringify({ entrada: { versao: 3, perfil: { ano: "9ef" }, diagnostico: [] }, resultado: [], acertos: 0, total: 0, enviada: false }),
    );
  });
  await iaLigada(page);
  let chamadas = 0;
  await page.route("**/v1/aula/ia", (r) => {
    chamadas++;
    return r.fulfill({ json: { resposta: null } });
  });
  await page.goto("/#/trilhas/aula?id=eco-2-02&t=obecon", { waitUntil: "networkidle" });
  const q1 = page.locator(".rica-exercicio").first();
  await q1.getByRole("button", { name: /R\$ 5 por unidade; R\$ 150/ }).click();
  await expect(q1).toContainText("quem vende absorve parte do imposto");
  await expect(page.getByText(/Do 6º ao 9º ano, a conversa com a IA/)).toBeVisible();
  expect(chamadas).toBe(0);
});

test("build: todo CSS que um chunk pré-carrega existe em dist (a Cloudflare devolve HTML no lugar de arquivo que falta)", () => {
  const assets = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/assets");
  const arquivos = new Set(fs.readdirSync(assets));
  const faltando: string[] = [];
  for (const nome of arquivos) {
    if (!nome.endsWith(".js")) continue;
    const codigo = fs.readFileSync(path.join(assets, nome), "utf8");
    for (const m of codigo.matchAll(/"assets\/([^"]+\.css)"/g)) if (!arquivos.has(m[1]!)) faltando.push(`${nome} -> ${m[1]}`);
  }
  expect(faltando).toEqual([]);
});
