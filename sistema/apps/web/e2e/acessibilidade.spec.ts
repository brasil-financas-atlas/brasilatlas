import { expect, test, type Locator, type Page } from "@playwright/test";

async function tabAte(page: Page, alvo: Locator, maximo = 60, reverso = false) {
  const tecla = reverso ? "Shift+Tab" : "Tab";
  for (let i = 0; i < maximo; i++) {
    await page.keyboard.press(tecla);
    const bateu = await alvo.evaluate((el) => document.activeElement === el);
    if (bateu) return;
  }
  const atual = await page.evaluate(() => {
    const el = document.activeElement;
    return el ? `${el.tagName}.${el.className} (${el.textContent?.trim().slice(0, 40)})` : "nenhum";
  });
  throw new Error(`Não chegou ao elemento alvo após ${maximo} pressionamentos de ${tecla}. Foco atual: ${atual}`);
}

test("teclado sozinho (Tab/Enter): escolhe problema no banco, resolve e ouve resultado em aria-live", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/#/problemas", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // 1. Chega à busca só com Tab e filtra a equação do 1º grau.
  const busca = page.getByRole("searchbox", { name: "Buscar problema" });
  await tabAte(page, busca, 30);
  await page.keyboard.type("5x - 2 = 3x + 8");
  await expect(page.locator(".banco-total[role='status']")).toContainText("1 problema");

  // 2. Chega ao link "Resolver" com Tab e abre o caderno com Enter.
  const linkResolver = page.locator(".banco-cartao a.escola-botao").first();
  await expect(linkResolver).toContainText("Resolver");
  await tabAte(page, linkResolver, 30);
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/#\/caderno\?problema=equacao-1/);

  // Espera o verificador local carregar (anunciado na região role="status" aria-live="polite").
  const situacao = page.locator('.caderno-situacao[role="status"][aria-live="polite"]');
  await expect(situacao).not.toContainText("Preparando o verificador", { timeout: 120_000 });

  // 3. Foca a Linha 1 só com Tab e digita uma resolução com erro de sinal na linha 2.
  const linha1 = page.getByRole("textbox", { name: "Linha 1", exact: true });
  await tabAte(page, linha1, 30);
  await page.keyboard.type("5x - 2 = 3x + 8");
  await page.keyboard.press("Enter");

  const linha2 = page.getByRole("textbox", { name: "Linha 2", exact: true });
  await expect(linha2).toBeFocused();
  await page.keyboard.type("5x - 3x = 8 - 2");

  // 4. Vai até "Conferir resolução" só com Tab e aciona com Enter.
  const botaoConferir = page.getByRole("button", { name: "Conferir resolução" });
  await tabAte(page, botaoConferir, 20);
  await page.keyboard.press("Enter");

  // 5. O resultado é anunciado na região aria-live="polite" e a linha errada ganha aria-invalid="true".
  const regiaoResultado = page.locator('section.caderno-resultado[aria-live="polite"]');
  await expect(regiaoResultado).toContainText("Há um erro na linha 2.", { timeout: 30_000 });
  await expect(regiaoResultado).toContainText("Dica para a linha 2");
  await expect(linha2).toHaveAttribute("aria-invalid", "true");

  // 6. Volta com Shift+Tab até a Linha 2, corrige, completa com Enter e confere novamente só com teclado.
  await tabAte(page, linha2, 20, true);
  await page.keyboard.press("Control+A");
  await page.keyboard.type("5x - 3x = 8 + 2");
  await page.keyboard.press("Enter");

  const linha3 = page.getByRole("textbox", { name: "Linha 3", exact: true });
  await expect(linha3).toBeFocused();
  await page.keyboard.type("2x = 10");
  await page.keyboard.press("Enter");

  const linha4 = page.getByRole("textbox", { name: "Linha 4", exact: true });
  await expect(linha4).toBeFocused();
  await page.keyboard.type("x = 5");

  await tabAte(page, botaoConferir, 20);
  await page.keyboard.press("Enter");

  await expect(regiaoResultado).toContainText("confere", { timeout: 30_000 });
  await expect(linha2).not.toHaveAttribute("aria-invalid", "true");
  expect(pageErrors).toEqual([]);
});

test("WCAG 2.2 AA: semântica, abas por teclado, contraste de ícones, alvos >= 24 px, zoom 400% e movimento reduzido", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
  });

  // 1. #/ : landmark <main>, abas de CadernoEmAcao com setas + tabpanel + sem aria-label em span genérico.
  await page.goto("/#/", { waitUntil: "networkidle" });
  await expect(page.locator("main")).toHaveCount(1);

  const abaEquacao = page.locator("#cena-aba-0");
  await abaEquacao.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#cena-aba-1")).toBeFocused();
  await expect(page.locator("#cena-aba-1")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#cena-aba-sua-vez")).toBeFocused();
  await expect(page.locator("#cena-painel-sua-vez[role='tabpanel']")).toBeVisible();

  const ariaInvalidoInicio = await page.evaluate(
    () =>
      [...document.querySelectorAll("span[aria-label], div[aria-label]")].filter((el) => !el.getAttribute("role"))
        .length,
  );
  expect(ariaInvalidoInicio).toBe(0);

  // 2. #/problemas : sem estouro horizontal em zoom 400% (320 px) e links de resolver diferenciados.
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto("/#/problemas", { waitUntil: "networkidle" });
  await expect(page.locator(".banco-grade")).toBeVisible();
  const estouroProblemas = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(estouroProblemas, "sem estouro horizontal em #/problemas a 320 px").toBeLessThanOrEqual(0);

  const nomesResolver = await page.evaluate(() =>
    [...document.querySelectorAll(".banco-cartao a.escola-botao")].map((a) => a.textContent?.replace(/\s+/g, " ").trim()),
  );
  expect(new Set(nomesResolver).size).toBe(nomesResolver.length);

  // 3. #/caderno : botão de apagar linha com contraste >= 3:1 (sem opacity 0.55) e sem estouro em 320 px.
  await page.goto("/#/caderno?problema=desconto-sucessivo", { waitUntil: "networkidle" });
  await expect(page.locator(".caderno-remover")).toBeVisible();
  const opacidadeRemover = await page.locator(".caderno-remover").evaluate((el) => parseFloat(getComputedStyle(el).opacity));
  expect(opacidadeRemover).toBeGreaterThanOrEqual(0.85);
  const estouroCaderno = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(estouroCaderno, "sem estouro horizontal em #/caderno a 320 px").toBeLessThanOrEqual(0);

  // 4. #/aluno e #/aluno/atividade (em modo demonstração): sem aria-label inválido, alvo >= 24 px, movimento reduzido.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#/demonstracao", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Professor/i }).first().click();
  await page.goto("/#/aluno/entrar", { waitUntil: "networkidle" });
  await page.fill("#codigo-aluno", "K4P97RXH");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator(".aluno-atividades")).toBeVisible({ timeout: 15_000 });

  const alunoChecagens = await page.evaluate(() => {
    const ariaInvalido = [...document.querySelectorAll("span[aria-label], div[aria-label]")].filter(
      (el) => !el.getAttribute("role"),
    ).length;
    const transicaoTransform = [...document.querySelectorAll(".aluno-atividades a, .aluno-problemas a")].filter(
      (el) => getComputedStyle(el).transitionDuration !== "0s",
    ).length;
    return { ariaInvalido, transicaoTransform };
  });
  expect(alunoChecagens.ariaInvalido).toBe(0);
  expect(alunoChecagens.transicaoTransform).toBe(0);

  await page.goto("/#/aluno/atividade?id=demo-at1", { waitUntil: "networkidle" });
  await expect(page.locator(".aluno-questoes")).toBeVisible({ timeout: 15_000 });
  const alturaVoltar = await page.locator(".aluno-pagina .escola-voltar").evaluate((el) => el.getBoundingClientRect().height);
  expect(alturaVoltar, "link Voltar deve ter alvo >= 24 px").toBeGreaterThanOrEqual(24);
  const transicaoQuestao = await page
    .locator(".aluno-questao")
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(transicaoQuestao).toBe("0s");
});
