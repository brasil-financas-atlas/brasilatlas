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
  await expect(page.getByRole("heading", { level: 1, name: "Trilha BRHSIC", exact: true })).toBeVisible();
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
          trilhas: ["obecon"],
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
  await page.getByRole("button", { name: /Escola e competições/ }).click();
  await page.getByRole("button", { name: "2ª série do médio" }).click();
  await page.getByRole("button", { name: "OBECON, a olimpíada de economia" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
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
  await expect(page.locator(".rica-dia .aviso-ia")).toContainText("Resolução CNE/CP 1/2026");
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

test("#/comecar: \"para que você quer aprender?\" monta a conversa; a frase opcional já sugere IB", async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto("/#/comecar", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Sou aluno/i }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Para que você quer aprender?" })).toBeVisible();
  await page.getByLabel("Se quiser, conte para que é (opcional)").fill("quero trabalhar em IB");
  await page.getByRole("button", { name: /Mercado e trabalho/ }).click();
  await page.getByRole("button", { name: "3ª série do médio" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Você quer trabalhar com mercado financeiro?" })).toBeVisible();
  const ib = page.getByRole("button", { name: /banco de investimento \(IB\)/ });
  await expect(ib).toContainText("pela sua frase");
  await ib.click();
  // O jeito de estudar vem antes de começar: ninguém fica preso a vídeo e texto.
  await expect(page.getByRole("heading", { level: 2, name: "De que jeito você prefere estudar?" })).toBeVisible();
  await page.getByRole("button", { name: "Ouvindo, como um podcast" }).click();
  await page.getByRole("button", { name: "Fazendo exercícios do meu próprio material" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Você faz algumas coisas que envolvem dinheiro?" })).toBeVisible();
  await page.getByRole("button", { name: "Vendo coisas" }).click();
  // A área já veio do foco (IB): a próxima é a de contabilidade, sem perguntar a área de novo.
  await expect(page.getByRole("heading", { level: 2, name: /balanço ou uma DRE/ })).toBeVisible();
  await page.getByRole("button", { name: "Nunca" }).click();
  await page.getByRole("button", { name: /Ir para as continhas/i }).click();
  for (let i = 0; i < 8; i++) await page.getByRole("button", { name: /Pular/i }).first().click();
  await page.getByRole("button", { name: /Ver resultado/i }).click();
  await expect(page.locator(".perg-jornada--trilha")).toContainText("o mercado financeiro");
  const jeitos = page.getByRole("region", { name: "Do seu jeito" });
  await expect(jeitos).toContainText("Ouvir como podcast");
  await expect(jeitos.getByRole("link", { name: "Abrir o caderno livre" })).toHaveAttribute("href", "#/caderno");
  await page.locator(".perg-jornada--trilha").click();
  await expect(page.locator(".trilha-modulo h2").first()).toHaveText("Carreira no mercado financeiro");
  await page.getByRole("main").getByRole("link", { name: "Começar", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "O que faz um banco de investimento" })).toBeVisible();
  await page.locator(".rica-pare").first().getByRole("button", { name: /sócios que venderam/ }).click();
  await expect(page.locator(".rica-pare").first()).toContainText("Isso.");
  expect(erros).toEqual([]);
});

test("aula de texto da BRHSIC abre inteira, sem botão de continuar", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("atlas.boasVindas", "1"));
  const resposta = page.waitForResponse((r) => r.url().endsWith("/aulas/fin-1-04.json"));
  await page.goto("/#/trilha-brhsic/aula?id=fin-1-04", { waitUntil: "networkidle" });
  const { blocos } = (await (await resposta).json()) as { blocos: string[] };
  const secoes = blocos.join("").match(/<h2\b/g)!.length;
  expect(secoes).toBeGreaterThan(2);
  await expect(page.locator(".aula-texto h2")).toHaveCount(secoes);
  await expect(page.getByRole("button", { name: /Continuar a leitura|Ver a aula inteira/ })).toHaveCount(0);
});

test("aula de Matemática tem o texto completo e, ao lado, desenhos e questões", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("atlas.boasVindas", "1"));
  await page.goto("/#/trilha-brhsic/aula?id=mat-2-02", { waitUntil: "networkidle" });
  const versoes = page.getByRole("group", { name: "Como você quer estudar esta aula?" });
  await expect(versoes.getByRole("button", { name: "Aula completa" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".aula-texto")).toContainText("3.555,33");
  await expect(page.locator(".rica")).toHaveCount(0);
  await page.getByRole("button", { name: "Ver desenhos e questões" }).click();
  await expect(page.locator(".rica-exercicio")).toHaveCount(5);
  await expect(page.locator(".aula-texto")).toHaveCount(0);
  // Quem vai ao caderno e volta continua nas questões; um toque volta ao texto.
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".rica-exercicio")).toHaveCount(5);
  await versoes.getByRole("button", { name: "Aula completa" }).click();
  await expect(page.locator(".aula-texto h2").first()).toBeVisible();
});

test("logo Brasil Atlas no topo e no rodapé", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("atlas.boasVindas", "1"));
  await page.goto("/#/trilhas", { waitUntil: "networkidle" });
  const simbolo = page.locator(".topo-marca__simbolo");
  await expect(simbolo).toBeVisible();
  expect(await simbolo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  const logo = page.getByRole("img", { name: "Brasil Atlas" }).last();
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test("caderno confere enquanto digita, sem Enter: a linha errada é marcada numa pausa", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
  });
  await page.goto("/#/caderno?problema=desconto-sucessivo", { waitUntil: "networkidle" });
  const teclado = page.getByRole("button", { name: "Teclado" });
  if ((await teclado.getAttribute("aria-pressed")) !== "true") await teclado.click();
  const linha1 = page.getByRole("textbox", { name: "Linha 1", exact: true });
  await linha1.fill("250 - 10% de 250 = 225");
  await linha1.press("Enter");
  const linha2 = page.getByRole("textbox", { name: "Linha 2", exact: true });
  await linha2.pressSequentially("225 - 5% = 220", { delay: 20 });
  // Sem Enter e sem botão: a pausa de digitação confere a linha.
  await expect(page.locator(".caderno-linha").nth(1)).toHaveClass(/caderno-linha--erro/, { timeout: 30_000 });
});
