import { expect, test } from "@playwright/test";

for (const largura of [320, 360, 390, 768, 1280]) {
  test(`topo em ${largura}px: o nome aparece inteiro e não bate no link da conta`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.addInitScript(() => {
      localStorage.setItem("atlas.boasVindas", "1");
      localStorage.setItem("atlas.conta.logado", "1");
    });
    await page.goto("/#/", { waitUntil: "networkidle" });
    const marca = page.locator(".topo-marca");
    await expect(marca).toContainText("Brasil Atlas");
    const m = await marca.evaluate((e) => ({ cabe: e.scrollWidth <= e.clientWidth, direita: e.getBoundingClientRect().right, meio: e.getBoundingClientRect().top + e.clientHeight / 2 }));
    const conta = (await page.getByRole("link", { name: "Minha conta" }).boundingBox())!;
    expect(m.cabe).toBe(true);
    expect(conta.x).toBeGreaterThanOrEqual(m.direita);
    expect(Math.abs(conta.y + conta.height / 2 - m.meio)).toBeLessThan(6); // mesma linha
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
