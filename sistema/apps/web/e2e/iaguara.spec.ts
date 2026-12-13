import { expect, test, type Page } from "@playwright/test";

/*
 * O IAguará do canto da tela. A IA é simulada interceptando /v1/caderno/tutor: o teste confere que o
 * painel manda o que está na tela (a aula aberta, o caderno) e mostra a resposta, não o modelo.
 */

type Corpo = { tipo: string; pergunta: string; aula?: string; caderno?: { enunciado: string; linhas: string[]; linhaErro: number | null } };

async function preparar(page: Page, ano = "2em") {
  const pedidos: Corpo[] = [];
  await page.route("**/v1/caderno/ia", (r) => r.fulfill({ json: { leitura: false, dicaGerada: true, teste: true, foto: false, tutor: true } }));
  await page.route("**/v1/caderno/tutor", (r) => {
    pedidos.push(r.request().postDataJSON() as Corpo);
    return r.fulfill({ json: { resposta: "Olhe a linha 1: quanto é 10% de 250?" } });
  });
  await page.addInitScript((a) => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
    localStorage.setItem(
      "atlas.perguntas.respostas",
      JSON.stringify({ entrada: { versao: 5, perfil: { ano: a }, diagnostico: [] }, resultado: [], acertos: 0, total: 0, enviada: false }),
    );
  }, ano);
  return pedidos;
}

test("na aula, o atalho do fim abre o IAguará e a pergunta vai com o id da aula", async ({ page }) => {
  const pedidos = await preparar(page);
  await page.goto("/#/trilhas/aula?id=mat-2-02", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Onde eu uso isso na vida real?" }).click();

  const painel = page.getByRole("dialog", { name: "IAguará" });
  await expect(painel).toBeVisible();
  await expect(painel).toContainText("Sobre a aula:");
  await expect(painel).toContainText("Olhe a linha 1");
  expect(pedidos).toHaveLength(1);
  expect(pedidos[0]).toMatchObject({ tipo: "pergunta", pergunta: "Onde eu uso isso na vida real?", aula: "mat-2-02" });
  expect(pedidos[0]!.caderno).toBeUndefined();

  // Esc fecha e o foco volta ao botão do canto.
  await page.keyboard.press("Escape");
  await expect(painel).toBeHidden();
  await expect(page.getByRole("button", { name: "Pergunte ao IAguará" })).toBeFocused();
});

test("no caderno, a pergunta vai com o enunciado e as linhas, sem o gabarito", async ({ page }) => {
  const pedidos = await preparar(page);
  await page.goto("/#/caderno?problema=desconto-sucessivo");
  await page.getByRole("textbox", { name: "Linha 1", exact: true }).fill("250 - 10% de 250 = 220");

  await page.getByRole("button", { name: "Pergunte ao IAguará" }).click();
  const painel = page.getByRole("dialog", { name: "IAguará" });
  await expect(painel).toContainText("Sobre o problema:");
  await painel.getByLabel("Sua pergunta ao IAguará").fill("Estou no caminho certo?");
  await painel.getByLabel("Sua pergunta ao IAguará").press("Enter");
  await expect(painel).toContainText("Olhe a linha 1");

  expect(pedidos).toHaveLength(1);
  const caderno = pedidos[0]!.caderno!;
  expect(caderno.enunciado.length).toBeGreaterThan(20);
  expect(caderno.linhas[0]).toBe("250 - 10% de 250 = 220");
  expect(JSON.stringify(pedidos[0])).not.toMatch(/gabarito|213,75/);
});

test("antes do ensino médio, o painel explica e não chama a IA", async ({ page }) => {
  const pedidos = await preparar(page, "8ef");
  await page.goto("/#/trilhas/aula?id=mat-2-02", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Pergunte ao IAguará" }).click();
  await expect(page.getByRole("dialog", { name: "IAguará" })).toContainText("é para quem está no ensino médio");
  expect(pedidos).toHaveLength(0);
});

test("o botão do IAguará não aparece na página inicial nem na jornada", async ({ page }) => {
  await preparar(page);
  await page.goto("/#/", { waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: "Pergunte ao IAguará" })).toHaveCount(0);
  await page.goto("/#/jornada", { waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: "Pergunte ao IAguará" })).toHaveCount(0);
});
