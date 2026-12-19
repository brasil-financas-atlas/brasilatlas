import { expect, test } from "@playwright/test";

/*
 * Rotina do aluno: revisão no tempo certo, modo prova (simulado cronometrado), agenda de estudos e
 * resumo do dia. Tudo sem IA e sem servidor: os dados ficam no aparelho.
 */

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("posto")) return;
    sessionStorage.setItem("posto", "1");
    const ontem = Date.now() - 86_400_000;
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem(
      "atlas.perguntas.respostas",
      JSON.stringify({ entrada: { versao: 6, perfil: { ano: "1em", tempo: "60" }, diagnostico: [] }, resultado: [], acertos: 0, total: 0, enviada: false }),
    );
    localStorage.setItem(
      "atlas.erros-aula.v1",
      JSON.stringify([{ em: ontem, aula: "mat-2-02", exercicio: "mat-2-02-x1", numero: 1, escolhida: "B", acertou: false }]),
    );
  });
});

test("jornada: a questão errada ontem volta hoje e a revisão abre no modo prova", async ({ page }) => {
  await page.goto("/#/jornada", { waitUntil: "networkidle" });
  const rotina = page.getByRole("region", { name: "Sua rotina" });
  await expect(rotina).toContainText("1 questão que você errou volta hoje");
  await rotina.getByRole("link", { name: "Revisar agora" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Revisão de hoje" })).toBeVisible();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByText("Questão 1 de 1 · Juros simples e compostos")).toBeVisible();
  await page.getByRole("radio", { name: /R\$ 3\.600,00/ }).click();
  await page.getByRole("button", { name: "Entregar prova" }).click();
  await expect(page.getByRole("heading", { name: "1 de 1" })).toBeVisible();

  // Acertou a revisão: a próxima volta em 3 dias.
  await page.goto("/#/jornada", { waitUntil: "networkidle" });
  await expect(page.getByRole("region", { name: "Sua rotina" })).toContainText("A próxima volta em 3 dias");
});

test("simulado: escolhe área e tamanho, entrega com questão em branco e vê o gabarito comentado", async ({ page }) => {
  await page.goto("/#/simulado", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Economia" }).click();
  await page.getByRole("button", { name: /^5 questões/ }).click();
  await page.getByRole("button", { name: "Começar a prova" }).click();
  await expect(page.getByRole("timer")).toContainText("12:");
  await page.getByRole("radio").first().click();
  await expect(page.getByText("1 de 5 respondidas")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Entregar prova" }).click();
  await expect(page.getByText(/4 em branco/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gabarito comentado" })).toBeVisible();
  await expect(page.locator(".simulado-gabarito > li")).toHaveCount(5);
});

test("agenda e resumo do dia: link do Google Agenda com os dias escolhidos e resumo em texto", async ({ page }) => {
  await page.goto("/#/jornada", { waitUntil: "networkidle" });
  const rotina = page.getByRole("region", { name: "Sua rotina" });
  await rotina.getByRole("button", { name: "Sáb" }).click();
  const link = rotina.getByRole("link", { name: "Pôr no Google Agenda" });
  const href = (await link.getAttribute("href"))!;
  expect(new URL(href).hostname).toBe("calendar.google.com");
  expect(new URL(href).searchParams.get("recur")).toBe("RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR,SA");
  const download = page.waitForEvent("download");
  await rotina.getByRole("button", { name: "Baixar para o celular (.ics)" }).click();
  expect((await download).suggestedFilename()).toBe("estudos-brasil-atlas.ics");
  await rotina.getByText("Ler o resumo").click();
  await expect(rotina).toContainText("Hoje você ainda não estudou por aqui");
});
