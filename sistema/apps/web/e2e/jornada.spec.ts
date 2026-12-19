import { expect, test } from "@playwright/test";

/* Menu enxuto e Jornada que responde "o que eu faço agora?" (19/12/2026). */

test("menu com 3 abas e a Jornada começa pela próxima aula da trilha", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem(
      "atlas.perguntas.respostas",
      JSON.stringify({ entrada: { versao: 6, perfil: { ano: "8ef", formato: "ouvir papel" }, diagnostico: [] }, resultado: [], acertos: 0, total: 0, enviada: false }),
    );
  });
  await page.goto("/#/jornada", { waitUntil: "networkidle" });
  const menu = page.getByRole("navigation", { name: "Principal" });
  await expect(menu.getByRole("link", { name: "Provas" })).toHaveCount(0);
  await expect(menu.getByRole("link", { name: "Trilhas" })).toBeVisible();

  const hoje = page.getByRole("region", { name: "Sua primeira aula" });
  await expect(hoje).toContainText("0 de");
  await expect(hoje).toContainText("Do seu jeito: ouvindo, no papel.");
  await expect(hoje).toContainText("Ouvir como podcast");
  await hoje.locator(".jornada-proximo").click();
  await expect(page).toHaveURL(/aula\?id=/);
});

test("sem respostas, a Jornada manda montar a trilha", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("atlas.boasVindas", "1"));
  await page.goto("/#/jornada", { waitUntil: "networkidle" });
  const hoje = page.getByRole("region", { name: "Comece por aqui" });
  await expect(hoje.getByRole("link", { name: "Montar minha trilha" })).toHaveAttribute("href", "#/comecar");
});
