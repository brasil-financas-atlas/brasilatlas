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

test("caderno: contas certas com resposta final errada mostram um veredito só (teste de 08/12)", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
  });
  await page.goto("/#/caderno?problema=desconto-sucessivo");
  const botaoTeclado = page.getByRole("button", { name: "Teclado" });
  if ((await botaoTeclado.getAttribute("aria-pressed")) !== "true") await botaoTeclado.click();
  await expect(page.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", { timeout: 120_000 });

  // Para no primeiro desconto: a conta está certa, mas não responde ao enunciado.
  const linha1 = page.getByRole("textbox", { name: "Linha 1", exact: true });
  await linha1.fill("250 - 10% de 250 = 225");
  await linha1.press("Enter");
  await page.getByRole("textbox", { name: "Linha 2", exact: true }).fill("R$ 225");
  await page.getByRole("button", { name: "Conferir resolução" }).click();

  const resumo = page.locator(".caderno-resumo");
  await expect(resumo).toContainText("resposta final", { timeout: 30_000 });
  await expect(resumo).toHaveClass(/caderno-resumo--atencao/);
  await expect(page.getByText("Nenhum erro encontrado")).toHaveCount(0);
});

test("caderno confere ao vivo: Enter marca a linha certa e a errada sem apertar Conferir", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  await page.goto("/#/caderno?problema=desconto-sucessivo");
  await expect(page.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", { timeout: 120_000 });

  const linha1 = page.getByRole("textbox", { name: "Linha 1", exact: true });
  await linha1.fill("250 - 10% de 250 = 225");
  await linha1.press("Enter");
  const linha2 = page.getByRole("textbox", { name: "Linha 2", exact: true });
  await linha2.fill("225 - 5% = 220");
  await linha2.press("Enter");

  await expect(page.locator(".caderno-linha").nth(1)).toHaveClass(/caderno-linha--erro/, { timeout: 30_000 });
  await expect(page.locator(".caderno-linha").nth(0)).not.toHaveClass(/caderno-linha--erro/);
  await expect(page.locator(".caderno-dica")).toContainText("Dica para a linha 2");
  // Sem o botão, não há veredito final.
  await expect(page.locator(".caderno-final")).toHaveCount(0);

  // Corrigir a linha 2 tira a marca dela; o Enter confere de novo.
  await linha2.fill("225 - 5% de 225 = 213,75");
  await expect(page.locator(".caderno-linha").nth(1)).not.toHaveClass(/caderno-linha--erro/);
  await linha2.press("Enter");
  await expect(page.locator(".caderno-dica")).toHaveCount(0, { timeout: 30_000 });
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

  // Conceitos saiu do menu (11/12); a tela abre pelos links da jornada e do banco, sem recarregar o site.
  await page.evaluate(() => {
    location.hash = "#/conceitos";
  });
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

async function contarPixelsTinta(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".folha-caneta canvas");
    if (!canvas) return 0;
    const ctx = canvas.getContext("2d");
    if (!ctx) return 0;
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let n = 0;
    for (let i = 0; i < data.length; i += 4) {
      // Tinta da caneta (#123A2C): escura em contraste com o papel e as pautas claras (mesma folga de ~33 por canal).
      if (data[i]! < 51 && data[i + 1]! < 91 && data[i + 2]! < 77 && data[i + 3]! > 200) n++;
    }
    return n;
  });
}

async function desenharTraco(
  page: Page,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  pointerType: "pen" | "touch" | "mouse" = "mouse",
) {
  await page.evaluate(
    ({ x1, y1, x2, y2, pointerType }) => {
      const alvo = document.querySelector<HTMLCanvasElement>(".folha-caneta__escrita");
      if (!alvo) throw new Error("canvas da caneta ausente");
      const r = alvo.getBoundingClientRect();
      const enviar = (tipo: string, x: number, y: number, buttons: number) =>
        alvo.dispatchEvent(
          new PointerEvent(tipo, {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            pointerType,
            button: tipo === "pointermove" ? -1 : 0,
            buttons,
            clientX: r.left + x,
            clientY: r.top + y,
            pressure: pointerType === "pen" ? 0.5 : 0.5,
          }),
        );
      enviar("pointerdown", x1, y1, 1);
      for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        enviar("pointermove", x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 1);
      }
      enviar("pointerup", x2, y2, 0);
    },
    { x1, y1, x2, y2, pointerType },
  );
}

test("caderno modo caneta preserva tinta ao alternar Caneta -> Teclado -> Caneta (achado 2)", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "caneta");
  });
  const { pageErrors } = coletarErros(page);

  await page.goto("/#/caderno?problema=equacao-1");
  await expect(page.locator(".folha-caneta__escrita")).toBeVisible();

  await desenharTraco(page, 90, 35, 220, 45);
  const tintaAntes = await contarPixelsTinta(page);
  expect(tintaAntes).toBeGreaterThan(50);

  await page.getByRole("button", { name: "Teclado" }).click();
  await expect(page.locator(".folha-caneta__escrita")).toBeHidden();

  await page.getByRole("button", { name: "Caneta" }).click();
  await expect(page.locator(".folha-caneta__escrita")).toBeVisible();

  const tintaDepois = await contarPixelsTinta(page);
  expect(tintaDepois).toBe(tintaAntes);

  // Desenhar um segundo traço não pode sobrescrever o primeiro.
  await desenharTraco(page, 90, 120, 220, 130);
  const tintaComSegundo = await contarPixelsTinta(page);
  expect(tintaComSegundo).toBeGreaterThan(tintaAntes);

  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("atlas-caderno:tinta:equacao-1") ?? "[]").length))
    .toBe(2);
  expect(pageErrors).toEqual([]);
});

test("caderno modo caneta grava tinta pendente imediatamente ao trocar de problema ou recarregar (achado 4)", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "caneta");
  });
  const { pageErrors } = coletarErros(page);

  await page.goto("/#/caderno?problema=equacao-1");
  await expect(page.locator(".folha-caneta__escrita")).toBeVisible();

  // Desenha e troca imediatamente de problema (antes do debounce de 500 ms).
  await desenharTraco(page, 90, 35, 220, 45);
  const tinta1 = await contarPixelsTinta(page);
  expect(tinta1).toBeGreaterThan(50);

  await page.evaluate(() => {
    window.location.hash = "#/caderno?problema=juros-compostos-1";
  });
  await expect(page.locator(".caderno-enunciado")).toContainText("2.000");

  await page.evaluate(() => {
    window.location.hash = "#/caderno?problema=equacao-1";
  });
  await expect(page.locator(".folha-caneta__escrita")).toBeVisible();
  expect(await contarPixelsTinta(page)).toBe(tinta1);

  // Desenha um segundo traço e recarrega imediatamente (testa pagehide).
  await desenharTraco(page, 90, 120, 220, 130);
  const tinta2 = await contarPixelsTinta(page);
  expect(tinta2).toBeGreaterThan(tinta1);

  await page.reload();
  await expect(page.locator(".folha-caneta__escrita")).toBeVisible();
  expect(await contarPixelsTinta(page)).toBe(tinta2);

  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("atlas-caderno:tinta:equacao-1") ?? "[]").length))
    .toBe(2);
  expect(pageErrors).toEqual([]);
});

test("corrida em conferir() descarta resultado velho e Terminei reconfere após edição (achado 5)", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
  });
  const { pageErrors } = coletarErros(page);

  // Ativa demonstração e entra como aluno (Igor, K4P9-7RXH) na questão demo-q3 que começa com erro na linha 2.
  await page.goto("/#/demonstracao", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Entrar como direção/i }).click();
  await expect(page).toHaveURL(/#\/escola/);

  await page.goto("/#/aluno/entrar", { waitUntil: "networkidle" });
  await page.fill("#codigo-aluno", "K4P97RXH");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator(".aluno-atividades")).toBeVisible({ timeout: 15_000 });

  await page.goto("/#/caderno?atividade=demo-at1&questao=demo-q3");
  await expect(page.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", {
    timeout: 120_000,
  });

  const linha2 = page.getByRole("textbox", { name: "Linha 2", exact: true });
  const linha3 = page.getByRole("textbox", { name: "Linha 3", exact: true });
  await expect(linha2).toHaveValue("5x - 3x = 8 - 2");

  // Dispara Conferir resolução com o erro antigo e edita imediatamente enquanto a conferência está em voo.
  await page.getByRole("button", { name: "Conferir resolução" }).click();
  await linha2.fill("5x - 3x = 8 + 2");
  await linha3.fill("2x = 10");
  await linha3.press("Enter");
  const linha4 = page.getByRole("textbox", { name: "Linha 4", exact: true });
  await linha4.fill("x = 5");

  // Espera o retorno tardio da conferência antiga (Pyodide + atraso da demo) e garante que não sobrescreveu.
  await page.waitForTimeout(500);
  await expect(page.locator(".caderno-linha--erro")).toHaveCount(0);
  await expect(page.locator(".caderno-dica")).toHaveCount(0);

  // Terminei precisa reconferir as linhas novas e aprovar a resposta final.
  await page.getByRole("button", { name: "Terminei" }).click();
  await expect(page.locator(".caderno-final--ok")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".caderno-final--ok")).toContainText("Resposta final confere");
  await expect(page.locator(".caderno-situacao")).not.toContainText("Antes de terminar");
  await expect(page.locator(".caderno-linha--erro")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("modo avião abre Problemas e Conceitos pré-cacheados e mostra ErrorBoundary em tela não cacheada (achado 6)", async ({
  page,
  context,
}) => {
  await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/)/i, (route) => route.abort());
  await context.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
  });

  // 1ª visita no caderno: ativa SW e espera pré-cache de BancoPage e ConceitosPage.
  await page.goto("/#/caderno?problema=desconto-sucessivo");
  await expect(page.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", {
    timeout: 120_000,
  });
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const nomes = await caches.keys();
          const urls: string[] = [];
          for (const n of nomes) {
            const c = await caches.open(n);
            const reqs = await c.keys();
            for (const r of reqs) urls.push(new URL(r.url).pathname);
          }
          return {
            temBanco: urls.some((u) => /\/assets\/BancoPage-.*\.js$/i.test(u)),
            temConceitos: urls.some((u) => /\/assets\/ConceitosPage-.*\.js$/i.test(u)),
          };
        }),
      { timeout: 15_000 },
    )
    .toEqual({ temBanco: true, temConceitos: true });

  await context.setOffline(true);
  try {
    // Problemas (#/problemas) e Conceitos (#/conceitos) abrem offline sem tela branca.
    await page.getByRole("link", { name: "Escolher outro problema" }).click();
    await expect(page).toHaveURL(/#\/problemas/);
    await expect(page.getByRole("heading", { level: 1, name: /Problemas prontos/i })).toBeVisible();

    await page.getByRole("link", { name: "Guia de conceitos" }).click();
    await expect(page).toHaveURL(/#\/conceitos/);
    await expect(page.getByRole("heading", { level: 1, name: /As ideias por trás das contas/i })).toBeVisible();
    await expect(page.locator("#conceito-juros-compostos .katex")).toBeVisible();

    // Rota lazy não cacheada (#/provas) mostra ErrorBoundary amigável mantendo o cabeçalho.
    await page.evaluate(() => (location.hash = "#/provas")); // Provas saiu do menu (19/12); o endereço continua.
    await expect(page).toHaveURL(/#\/provas/);
    await expect(page.locator("header.topo")).toBeVisible();
    const aviso = page.locator(".erro-rota[role='alert']");
    await expect(aviso).toBeVisible();
    await expect(aviso).toContainText(/sem conexão/i);
    await expect(aviso.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
    await expect(aviso.getByRole("button", { name: "Voltar ao caderno" })).toBeVisible();

    // "Voltar ao caderno" retorna ao caderno offline.
    await aviso.getByRole("button", { name: "Voltar ao caderno" }).click();
    await expect(page).toHaveURL(/#\/caderno/);
    await expect(page.getByRole("heading", { level: 1, name: /Resolva passo a passo/i })).toBeVisible();

    // Voltando a ter conexão, "Tentar de novo" recupera a rota sem precisar recarregar.
    await page.evaluate(() => (location.hash = "#/provas")); // Provas saiu do menu (19/12); o endereço continua.
    await expect(aviso).toBeVisible();
    await context.setOffline(false);
    await aviso.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Pré-correção de provas/i })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test("#/comecar, roteiro (Passo 3 e Voltar) e banco como direção (achados 9, 11 e 12)", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  // Achado 9: #/comecar dá retorno qualitativo sem número de acertos.
  await page.goto("/#/comecar", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Sou aluno/i }).click();
  await page.getByRole("button", { name: /Ir para as continhas/i }).click();
  await page.fill("#conv-d1", "12");
  await page.getByRole("button", { name: "Responder" }).click();
  await page.getByRole("button", { name: /Ver resultado/i }).click();
  await expect(page.locator(".perg-resumo")).toBeVisible();
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toHaveText("Veja por onde começar");
  await expect(titulo).not.toContainText(/\d/);
  await expect(titulo).not.toContainText(/acertou/i);

  const { consoleErrors } = coletarErros(page);

  // Achado 11: Roteiro — Passo 3 abre 9º B (com alunos e botão Gerar códigos) mesmo sem importar no Passo 2; Voltar ao Passo 1 volta a #/escola.
  await page.goto("/#/demonstracao", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Seguir o roteiro guiado/i }).click();
  const roteiro = page.getByRole("complementary", { name: "Roteiro da demonstração" });
  await expect(roteiro).toContainText("Passo 1 de 7");

  await roteiro.getByRole("button", { name: "Começar" }).click();
  await expect(page).toHaveURL(/#\/escola\/importar\?passo=1/);
  await roteiro.getByRole("button", { name: "Voltar" }).click();
  await expect(roteiro).toContainText("Passo 1 de 7");
  await expect(page).toHaveURL(/#\/escola\?passo=0/);

  await roteiro.getByRole("button", { name: "Começar" }).click();
  await roteiro.getByRole("button", { name: "Próximo" }).click();
  await expect(roteiro).toContainText("Passo 3 de 7");
  await expect(page).toHaveURL(/#\/escola\/turma\?id=demo-t2/);
  await expect(page.getByRole("button", { name: /Gerar códigos/i })).toBeVisible();

  // Achado 12: No papel de direção, marcar problema no banco explica que só o professor da turma cria atividades.
  await page.goto("/#/problemas", { waitUntil: "networkidle" });
  await page.locator(".banco-escolher input[type='checkbox']").first().check();
  const barra = page.getByRole("region", { name: "Montar atividade" });
  await expect(barra).toContainText("Só o professor da turma cria atividades");
  await expect(barra).not.toContainText("Crie uma turma");

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test("área da escola escondida: nenhuma tela do aluno leva a ela", async ({ page }) => {
  // Sem isto, a primeira visita a "/" abre #/comecar e a página inicial nunca é conferida.
  await page.addInitScript(() => localStorage.setItem("atlas.boasVindas", "1"));
  await page.goto("/#/", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1, name: /Estude do seu jeito/ })).toBeVisible();
  for (const rota of ["/", "/problemas", "/trilhas", "/jornada", "/provas", "/conta", "/comecar"]) {
    await page.goto(`/#${rota}`);
    // Trocar só o hash não recarrega: recarregar garante que a tela conferida é a desta rota, já montada.
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("h1").first(), rota).toBeVisible();
    await expect(page.locator('a[href^="#/escola"], a[href^="#/demonstracao"], a[href="#/entrar"], a[href="#/aluno/entrar"]'), rota).toHaveCount(0);
    await expect(page.getByText(/área da escola|sou professor/i), rota).toHaveCount(0);
  }
});
