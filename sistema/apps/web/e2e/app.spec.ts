import { expect, test, type Page } from "@playwright/test";

// PNG 1x1 branco sintético para simular páginas enviadas em #/provas sem depender de arquivos binários no repositório.
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC",
  "base64",
);

function coletarErros(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  return { consoleErrors, pageErrors };
}

test.describe("Página inicial (#/)", () => {
  for (const largura of [375, 1280] as const) {
    test(`carrega sem erro de console e sem estouro horizontal em ${largura} px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.addInitScript(() => {
        localStorage.setItem("atlas.boasVindas", "1");
      });
      const { consoleErrors, pageErrors } = coletarErros(page);

      await page.goto("/#/", { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const medidas = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));

      expect(medidas.scrollWidth, `estouro horizontal em ${largura} px`).toBeLessThanOrEqual(medidas.innerWidth);
      expect(consoleErrors, "erros de console em #/").toEqual([]);
      expect(pageErrors, "exceções não tratadas em #/").toEqual([]);
    });
  }
});

test("caderno (#/caderno?problema=desconto-sucessivo) no modo teclado sem CDN: certa confere e 225 - 5% = 220 marca linha 2 com dica pronta", async ({
  page,
  context,
}) => {
  // Bloqueia qualquer pedido externo (CDN, PyPI etc.): o verificador precisa vir 100% do próprio site.
  const pedidosExternos: string[] = [];
  await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/)/i, (route) => {
    pedidosExternos.push(route.request().url());
    return route.abort();
  });

  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  const recursosPyodide: string[] = [];
  page.on("response", (res) => {
    if (res.url().includes("/pyodide/") && res.status() < 400) {
      recursosPyodide.push(res.url());
    }
  });

  await page.goto("/#/caderno?problema=desconto-sucessivo");

  const botaoTeclado = page.getByRole("button", { name: "Teclado" });
  if ((await botaoTeclado.getAttribute("aria-pressed")) !== "true") {
    await botaoTeclado.click();
  }

  // Espera o Pyodide local terminar de carregar o verificador simbólico.
  await expect(page.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", {
    timeout: 120_000,
  });
  expect(pedidosExternos, "caderno não pode depender de CDN externa").toEqual([]);
  expect(recursosPyodide.length, "Pyodide deve carregar de /pyodide/<versao>/").toBeGreaterThanOrEqual(7);

  // 1. Resolução certa linha a linha -> confere.
  const linha1 = page.getByRole("textbox", { name: "Linha 1", exact: true });
  await linha1.fill("250 - 10% de 250 = 225");
  await linha1.press("Enter");

  const linha2 = page.getByRole("textbox", { name: "Linha 2", exact: true });
  await linha2.fill("225 - 5% de 225 = 213,75");
  await linha2.press("Enter");

  const linha3 = page.getByRole("textbox", { name: "Linha 3", exact: true });
  await linha3.fill("R$ 213,75");

  await page.getByRole("button", { name: "Conferir resolução" }).click();

  await expect(page.locator(".caderno-final--ok")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".caderno-final--ok")).toContainText("confere");
  await expect(page.locator(".caderno-linha--erro")).toHaveCount(0);

  // 2. Linha 2 errada ("225 - 5% = 220") -> marca a linha 2 com erro e mostra a dica pronta.
  await page.getByRole("button", { name: "Começar de novo" }).click();

  const novaLinha1 = page.getByRole("textbox", { name: "Linha 1", exact: true });
  await novaLinha1.fill("250 - 10% de 250 = 225");
  await novaLinha1.press("Enter");

  const novaLinha2 = page.getByRole("textbox", { name: "Linha 2", exact: true });
  await novaLinha2.fill("225 - 5% = 220");

  await page.getByRole("button", { name: "Conferir resolução" }).click();

  await expect(page.locator(".caderno-resumo--erro")).toContainText("linha 2", { timeout: 30_000 });
  await expect(page.locator(".caderno-linha").nth(1)).toHaveClass(/caderno-linha--erro/);
  const dica = page.locator(".caderno-dica");
  await expect(dica).toBeVisible();
  await expect(dica).toContainText("Dica para a linha 2");
  await expect(dica.locator(".caderno-dica__texto")).not.toBeEmpty();
  expect(pedidosExternos).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test("caderno (#/caderno?problema=parcela-price): arredondamento intermediário mostra aviso na última linha sem parecer erro", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/#/caderno?problema=parcela-price");

  const botaoTeclado = page.getByRole("button", { name: "Teclado" });
  if ((await botaoTeclado.getAttribute("aria-pressed")) !== "true") {
    await botaoTeclado.click();
  }

  await expect(page.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", {
    timeout: 120_000,
  });

  const linha1 = page.getByRole("textbox", { name: "Linha 1", exact: true });
  await linha1.fill("PMT = 1200 * 2% / (1 - (1 + 2%)^(-6))");
  await linha1.press("Enter");

  const linha2 = page.getByRole("textbox", { name: "Linha 2", exact: true });
  await linha2.fill("PMT = 24 / (1 - 0,8880)");
  await linha2.press("Enter");

  const linha3 = page.getByRole("textbox", { name: "Linha 3", exact: true });
  await linha3.fill("PMT = 24 / 0,112");
  await linha3.press("Enter");

  const linha4 = page.getByRole("textbox", { name: "Linha 4", exact: true });
  await linha4.fill("PMT = R$ 214,29");

  await page.getByRole("button", { name: "Conferir resolução" }).click();

  await expect(page.locator(".caderno-final--ok")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".caderno-final--ok")).toContainText("confere");
  await expect(page.locator(".caderno-linha--erro")).toHaveCount(0);
  await expect(page.locator(".caderno-resumo--erro")).toHaveCount(0);
  await expect(page.locator(".caderno-dica")).toHaveCount(0);

  const ultimaLinha = page.locator(".caderno-linha").nth(3);
  await expect(ultimaLinha).toHaveClass(/caderno-linha--aviso/);
  await expect(ultimaLinha.getByRole("img", { name: "Atenção" })).toBeVisible();
  await expect(ultimaLinha.locator(".caderno-nota--aviso")).toHaveText(
    "Certo pelo caminho que você fez. Com mais casas no meio da conta, o valor exato é R$ 214,23.",
  );
  expect(pageErrors).toEqual([]);
});

test("caderno confere em modo avião na segunda visita (cache do Service Worker)", async ({ page, context }) => {
  await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/)/i, (route) => route.abort());
  await context.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
  });

  // 1ª visita: ativa o Service Worker e guarda o aplicativo e /pyodide/<versao>/* em cache.
  await page.goto("/#/caderno?problema=desconto-sucessivo");
  await expect(page.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", {
    timeout: 120_000,
  });
  const swAtivo = await page.evaluate(() => !!navigator.serviceWorker?.controller);
  expect(swAtivo, "Service Worker deve controlar a página em produção").toBe(true);
  await page.close();

  // 2ª visita em modo avião (offline): abre o caderno do cache e confere sem internet.
  await context.setOffline(true);
  const pageOffline = await context.newPage();
  const pageErrors: string[] = [];
  pageOffline.on("pageerror", (err) => pageErrors.push(err.message));

  try {
    await pageOffline.goto("/#/caderno?problema=desconto-sucessivo");
    await expect(pageOffline.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", {
      timeout: 60_000,
    });

    const linha1 = pageOffline.getByRole("textbox", { name: "Linha 1", exact: true });
    await linha1.fill("250 - 10% de 250 = 225");
    await linha1.press("Enter");
    const linha2 = pageOffline.getByRole("textbox", { name: "Linha 2", exact: true });
    await linha2.fill("225 - 5% de 225 = 213,75");
    await linha2.press("Enter");
    const linha3 = pageOffline.getByRole("textbox", { name: "Linha 3", exact: true });
    await linha3.fill("R$ 213,75");

    await pageOffline.getByRole("button", { name: "Conferir resolução" }).click();
    await expect(pageOffline.locator(".caderno-final--ok")).toBeVisible({ timeout: 30_000 });
    await expect(pageOffline.locator(".caderno-final--ok")).toContainText("confere");
    expect(pageErrors).toEqual([]);
  } finally {
    await context.setOffline(false);
    await pageOffline.close();
  }
});

test("#/conceitos abre uma fórmula com KaTeX carregado sob demanda", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
  });
  const { consoleErrors, pageErrors } = coletarErros(page);

  const recursosKatex: string[] = [];
  page.on("response", (res) => {
    if (/katex/i.test(res.url()) && res.status() < 400) {
      recursosKatex.push(res.url());
    }
  });

  await page.goto("/#/", { waitUntil: "networkidle" });
  expect(recursosKatex, "KaTeX não deve carregar antes de abrir #/conceitos").toEqual([]);

  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Conceitos" }).click();
  await expect(page).toHaveURL(/#\/conceitos$/);

  const cartaoJuros = page.locator("#conceito-juros-compostos");
  await expect(cartaoJuros).toBeVisible();
  await expect(cartaoJuros.locator(".guia-formula .katex")).toBeVisible();
  expect(recursosKatex.length, "KaTeX deve ser carregado sob demanda em #/conceitos").toBeGreaterThan(0);

  // Navega pelo índice até um conceito com fórmula.
  await page.getByRole("navigation", { name: "Conceitos" }).getByRole("link", { name: "Juros compostos" }).click();
  await expect(cartaoJuros.locator(".guia-formula .katex-html")).toBeVisible();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test("#/demonstracao percorre o roteiro guiado inteiro", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
  });
  const { consoleErrors, pageErrors } = coletarErros(page);

  await page.goto("/#/demonstracao", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Seguir o roteiro guiado/i }).click();

  const roteiro = page.getByRole("complementary", { name: "Roteiro da demonstração" });
  await expect(roteiro).toBeVisible();

  const titulosEsperados = [
    "Como os alunos entram no sistema",
    "A secretaria manda a planilha",
    "Códigos para imprimir e recortar",
    "O aluno entra com o código",
    "Quem não veio na planilha",
    "O painel da atividade",
    "O que vem a seguir",
  ];

  for (let i = 0; i < titulosEsperados.length; i++) {
    await expect(roteiro).toContainText(`Passo ${i + 1} de ${titulosEsperados.length}`);
    await expect(roteiro.getByRole("heading", { level: 2 })).toHaveText(titulosEsperados[i]!);

    if (i === 0) {
      await roteiro.getByRole("button", { name: "Começar" }).click();
    } else if (i < titulosEsperados.length - 1) {
      await roteiro.getByRole("button", { name: "Próximo" }).click();
    } else {
      await roteiro.getByRole("button", { name: "Concluir" }).click();
    }
  }

  await expect(roteiro).toBeHidden();
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test("#/provas sem servidor e sem CDN mostra mensagem de indisponibilidade sem travar", async ({ page, context }) => {
  const pedidosExternos: string[] = [];
  await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/)/i, (route) => {
    pedidosExternos.push(route.request().url());
    return route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/#/provas", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1, name: /Pré-correção de provas/i })).toBeVisible();

  await page.getByLabel("Senha da correção de provas").fill("teste-sem-servidor");
  const arquivos = page.locator('input[type="file"]');
  await arquivos.nth(0).setInputFiles({ name: "gabarito.png", mimeType: "image/png", buffer: PNG_1X1 });
  await arquivos.nth(1).setInputFiles({ name: "aluno.png", mimeType: "image/png", buffer: PNG_1X1 });

  const botao = page.getByRole("button", { name: "Pré-corrigir" });
  await botao.click();

  // Sem backend no vite preview, a chamada a /v1/provas/modelo falha; a tela deve mostrar mensagem clara de indisponibilidade e liberar o botão.
  const alerta = page.locator(".provas-falha[role='alert']");
  await expect(alerta).toBeVisible({ timeout: 150_000 });
  await expect(alerta).toContainText("A correção de provas não está disponível neste endereço agora.");
  await expect(alerta).not.toContainText(/erro 500/i);
  await expect(botao).toBeEnabled();
  await expect(botao).toHaveText("Pré-corrigir");
  expect(pedidosExternos, "#/provas não pode depender de CDN/PyPI para Pyodide, SymPy ou ANTLR").toEqual([]);
  expect(pageErrors).toEqual([]);
});
