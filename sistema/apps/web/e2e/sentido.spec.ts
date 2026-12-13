import { expect, test, type Page } from "@playwright/test";

/*
 * Senso do caderno: com as contas certas, o caderno pergunta sobre a montagem (caderno/sentido.ts) e,
 * sob pedido, o IAguará olha o raciocínio (a IA é simulada interceptando /v1/caderno/dica-teste).
 */

type Pedido = { revisao?: boolean; tipoErro: string | null; linhas: string[] };

async function preparar(page: Page, respostaIA: unknown = { texto: null, origem: "gerada", semProblema: true }) {
  const pedidos: Pedido[] = [];
  await page.route("**/v1/caderno/ia", (r) => r.fulfill({ json: { leitura: false, dicaGerada: true, teste: true, foto: false, tutor: true } }));
  await page.route("**/v1/caderno/dica-teste", (r) => {
    pedidos.push(r.request().postDataJSON() as Pedido);
    return r.fulfill({ json: respostaIA });
  });
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
    localStorage.setItem(
      "atlas.perguntas.respostas",
      JSON.stringify({ entrada: { versao: 5, perfil: { ano: "2em" }, diagnostico: [] }, resultado: [], acertos: 0, total: 0, enviada: false }),
    );
  });
  return pedidos;
}

async function escrever(page: Page, linhas: string[]) {
  for (const [i, texto] of linhas.entries()) {
    if (i > 0) await page.getByRole("button", { name: "+ Nova linha" }).click();
    await page.getByRole("textbox", { name: `Linha ${i + 1}`, exact: true }).fill(texto);
  }
  await page.getByRole("button", { name: "Conferir resolução" }).click();
}

const resultado = (page: Page) => page.getByRole("region", { name: "Resultado da conferência" });

test("juros simples no lugar de compostos: a pergunta certa, sem gastar a IA", async ({ page }) => {
  const pedidos = await preparar(page);
  await page.goto("/#/caderno?problema=juros-compostos-1");
  await escrever(page, ["M = 2000 * (1 + 0,1 * 2)", "M = 2400"]);
  await expect(resultado(page)).toContainText("R$ 2.400 é o que dá com juros simples", { timeout: 60_000 });
  await expect(resultado(page)).not.toContainText("juros simples ou compostos, taxa ao mês");
  expect(pedidos).toHaveLength(0);
});

test("caderno livre: dado esquecido vira pergunta, sem marcar erro", async ({ page }) => {
  await preparar(page);
  await page.goto("/#/caderno");
  await page.getByLabel("Enunciado (opcional)").fill("Quanto R$ 2.000 viram depois de 2 anos aplicados a juros compostos de 10% ao ano?");
  await escrever(page, ["M = 2000 * 1,1", "M = 2200"]);
  await expect(resultado(page)).toContainText("O enunciado fala em 2 anos. Onde esse dado entrou nas suas contas?", { timeout: 60_000 });
  await expect(resultado(page)).toContainText("Nenhum erro encontrado");
});

test("caderno livre: o IAguará olha o raciocínio só quando o aluno pede", async ({ page }) => {
  const pedidos = await preparar(page, { texto: "A pergunta pede o total ou só os juros?", origem: "gerada" });
  await page.goto("/#/caderno");
  await page.getByLabel("Enunciado (opcional)").fill("Quanto R$ 2.000 viram depois de 2 anos aplicados a juros compostos de 10% ao ano?");
  await escrever(page, ["J = 2000 * (1,1^2 - 1)", "J = 420"]);
  const botao = page.getByRole("button", { name: "IAguará, confere se o meu raciocínio responde ao enunciado?" });
  await expect(botao).toBeVisible({ timeout: 60_000 });
  expect(pedidos).toHaveLength(0);

  await botao.click();
  await expect(page.getByRole("complementary", { name: "Olhar do IAguará" })).toContainText("A pergunta pede o total ou só os juros?");
  expect(pedidos).toHaveLength(1);
  expect(pedidos[0]).toMatchObject({ revisao: true, tipoErro: null, linhas: ["J = 2000 * (1,1^2 - 1)", "J = 420"] });
});
