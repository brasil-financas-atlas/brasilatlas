import { expect, test } from "@playwright/test";

/* Abertura da página inicial: a vitrine com os recursos, o caderno ao vivo e as telas de cada recurso. */

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("atlas.boasVindas", "1"));
});

test("vitrine: as seis abas trocam o palco, o teclado anda pelas abas e cada tela carrega", async ({ page }) => {
  await page.goto("/#/", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Estude do seu jeito.");
  const abas = page.getByRole("tablist", { name: "Recursos do Brasil Atlas" }).getByRole("tab");
  await expect(abas).toHaveCount(6);
  const palco = page.getByRole("tabpanel");
  await expect(abas.first()).toHaveAttribute("aria-selected", "true");
  await expect(palco.locator(".cena")).toBeVisible();

  await page.getByRole("tab", { name: /Modo prova/ }).click();
  await expect(page.getByRole("tab", { name: /Modo prova/ })).toHaveAttribute("aria-selected", "true");
  const tela = palco.getByRole("img", { name: /Simulado com o relógio/ });
  await expect(tela).toBeVisible();
  expect(await tela.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  await expect(palco.getByRole("link", { name: "Fazer um simulado" })).toHaveAttribute("href", "#/simulado");
  // Escolher uma aba para a troca automática.
  await expect(page.getByRole("button", { name: "Passar sozinho" })).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Agenda e resumo/ })).toBeFocused();
  await expect(palco.getByRole("img", { name: /agenda de estudos/ })).toBeVisible();
  await page.keyboard.press("End");
  await expect(palco.getByRole("img", { name: /De que jeito você prefere estudar/ })).toBeVisible();
});

test("vitrine no celular: a fileira de recursos desliza sem alargar a página", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/#/", { waitUntil: "networkidle" });
  const estouro = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(estouro).toBeLessThanOrEqual(0);
  await page.getByRole("tab", { name: /Tutor IAguará/ }).click();
  await expect(page.getByRole("tabpanel").getByRole("img", { name: /Conversa com o IAguará/ })).toBeVisible();
});

test("vitrine com menos movimento: não troca sozinha", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#/", { waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: "Passar sozinho" })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByRole("tab").first()).toHaveAttribute("aria-selected", "true");
});
