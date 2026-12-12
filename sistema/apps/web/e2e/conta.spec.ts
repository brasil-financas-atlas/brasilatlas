import { expect, test } from "@playwright/test";

/*
 * Conta de aluno avulso (Neon Auth). As respostas da Neon são simuladas: o teste confere a tela, o fluxo do
 * código e que o pedido à IA leva o token. A assinatura do token é conferida no servidor (apps/api/testes/neon-auth).
 */

const carga = Buffer.from(JSON.stringify({ sub: "u1", exp: Math.floor(Date.now() / 1000) + 900 })).toString("base64url");
const TOKEN = `eyJhbGciOiJFZERTQSJ9.${carga}.assinatura`;

test("entrar com código no e-mail, voltar para a aula e a IA recebe o token", async ({ page }) => {
  let logado = false;
  const pedidos: string[] = [];
  await page.route(/neonauth/, async (r) => {
    const caminho = new URL(r.request().url()).pathname;
    pedidos.push(caminho.replace(/^.*\/auth/, ""));
    if (caminho.endsWith("/get-session"))
      return r.fulfill({ json: logado ? { session: { id: "s1", userId: "u1" }, user: { id: "u1", email: "aluna@exemplo.com" } } : null });
    if (caminho.endsWith("/email-otp/send-verification-otp")) return r.fulfill({ json: { success: true } });
    if (caminho.endsWith("/sign-in/email-otp")) {
      logado = true;
      return r.fulfill({ json: { token: "sessao", user: { id: "u1", email: "aluna@exemplo.com" } } });
    }
    if (caminho.endsWith("/token")) return r.fulfill({ json: { token: TOKEN } });
    return r.fulfill({ json: {} });
  });
  await page.route("**/v1/caderno/ia", (r) => r.fulfill({ json: { leitura: false, dicaGerada: true, teste: true, foto: false, tutor: true } }));
  let autorizacao: string | null = null;
  await page.route("**/v1/aula/ia", (r) => {
    autorizacao = r.request().headers()["authorization"] ?? null;
    return r.fulfill({ json: { resposta: "A oferta de ovos caiu, então o preço subiu.", diagrama: "mercado", acao: "oferta_diminui" } });
  });
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem(
      "atlas.perguntas.respostas",
      JSON.stringify({ entrada: { versao: 5, perfil: { ano: "2em" }, diagnostico: [] }, resultado: [], acertos: 0, total: 0, enviada: false }),
    );
  });

  await page.goto(`/#/conta?volta=${encodeURIComponent("#/trilhas/aula?id=eco-2-01&t=obecon")}`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1, name: "Entrar com o seu e-mail" })).toBeVisible();
  await page.getByLabel("Seu e-mail").fill("aluna@exemplo.com");
  // Sem caixa de autorização: um e-mail válido já libera o botão (a linha de dados fica discreta embaixo).
  await expect(page.getByText(/Ao entrar, você concorda/)).toBeVisible();
  await page.getByRole("button", { name: "Receber o código" }).click();
  await expect(page.getByText("Mandamos um código para")).toBeVisible();
  await page.getByLabel("Código de 6 números").fill("123456");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Oferta e demanda" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Minha conta" })).toBeVisible();
  expect(pedidos).toEqual(expect.arrayContaining(["/email-otp/send-verification-otp", "/sign-in/email-otp"]));

  await page.getByRole("button", { name: "O preço do ovo subiu muito este mês" }).click();
  await expect(page.locator(".rica-dia")).toContainText("A oferta de ovos caiu");
  expect(autorizacao).toBe(`Bearer ${TOKEN}`);
});

test("sem conta, o caderno na caneta oferece entrar quando o servidor pede login", async ({ page }) => {
  await page.route("**/v1/caderno/ia", (r) => r.fulfill({ json: { leitura: true, dicaGerada: true, teste: true, foto: true, tutor: true } }));
  await page.route("**/v1/caderno/leitura**", (r) => r.fulfill({ status: 401, json: { title: "É preciso entrar." } }));
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "caneta");
  });
  await page.goto("/#/caderno?problema=equacao-1", { waitUntil: "networkidle" });
  const folha = page.locator(".folha-caneta__escrita, .folha-caneta canvas").first();
  const caixa = (await folha.boundingBox())!;
  await page.mouse.move(caixa.x + 90, caixa.y + 30);
  await page.mouse.down();
  await page.mouse.move(caixa.x + 140, caixa.y + 60, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByText(/Para a caneta ler a sua letra, entre com o seu e-mail/).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".caderno-entrar-link")).toHaveAttribute("href", /#\/conta\?volta=/);
});
