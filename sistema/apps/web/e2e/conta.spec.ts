import { expect, test } from "@playwright/test";

/*
 * Conta de aluno avulso (Neon Auth, e-mail e senha). As respostas da Neon são simuladas: o teste confere a tela,
 * os fluxos (criar, entrar, esqueci a senha) e que o pedido à IA leva o token. A assinatura do token é conferida no servidor (apps/api/testes/neon-auth).
 */

const carga = Buffer.from(JSON.stringify({ sub: "u1", exp: Math.floor(Date.now() / 1000) + 900 })).toString("base64url");
const TOKEN = `eyJhbGciOiJFZERTQSJ9.${carga}.assinatura`;

type Rota = Parameters<Parameters<import("@playwright/test").Page["route"]>[1]>[0];

/** Neon simulada: cria conta, entra com senha (só "senha-certa-123"), troca senha por código. */
function neonSimulada(pedidos: string[]) {
  let logado = false;
  return async (r: Rota) => {
    const caminho = new URL(r.request().url()).pathname.replace(/^.*\/auth/, "");
    pedidos.push(caminho);
    const corpo = (r.request().postDataJSON() ?? {}) as { password?: string };
    const usuario = { id: "u1", email: "aluna@exemplo.com" };
    if (caminho === "/get-session") return r.fulfill({ json: logado ? { session: { id: "s1", userId: "u1" }, user: usuario } : null });
    if (caminho === "/sign-up/email") {
      logado = true;
      return r.fulfill({ json: { token: "sessao", user: usuario } });
    }
    if (caminho === "/sign-in/email") {
      if (corpo.password !== "senha-certa-123")
        return r.fulfill({ status: 401, json: { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" } });
      logado = true;
      return r.fulfill({ json: { token: "sessao", user: usuario } });
    }
    if (caminho === "/email-otp/send-verification-otp" || caminho === "/forget-password/email-otp") return r.fulfill({ json: { success: true } });
    if (caminho === "/email-otp/reset-password") return r.fulfill({ json: { success: true } });
    if (caminho === "/token") return r.fulfill({ json: { token: TOKEN } });
    return r.fulfill({ json: {} });
  };
}

test("criar conta com e-mail e senha, voltar para a aula e a IA recebe o token", async ({ page }) => {
  const pedidos: string[] = [];
  await page.route(/neonauth/, neonSimulada(pedidos));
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
  await page.getByRole("button", { name: "Criar conta" }).first().click();
  await page.getByLabel("E-mail").fill("aluna@exemplo.com");
  await page.getByLabel("Crie uma senha").fill("curta");
  const criar = page.locator("form").getByRole("button", { name: "Criar conta" }).last();
  await expect(criar).toBeDisabled(); // menos de 8 caracteres
  await page.getByLabel("Crie uma senha").fill("senha-certa-123");
  await criar.click();

  await expect(page.getByRole("heading", { level: 1, name: "Oferta e demanda" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Minha conta" })).toBeVisible();
  expect(pedidos).toContain("/sign-up/email");

  await page.getByRole("button", { name: "O preço do ovo subiu muito este mês" }).click();
  await expect(page.locator(".rica-dia")).toContainText("A oferta de ovos caiu");
  expect(autorizacao).toBe(`Bearer ${TOKEN}`);
});

test("senha errada avisa; esqueci a senha troca por código e entra", async ({ page }) => {
  const pedidos: string[] = [];
  await page.route(/neonauth/, neonSimulada(pedidos));
  await page.addInitScript(() => localStorage.setItem("atlas.boasVindas", "1"));
  await page.goto("/#/conta", { waitUntil: "networkidle" });
  await page.getByLabel("E-mail").fill("aluna@exemplo.com");
  await page.getByLabel("Senha", { exact: true }).fill("errada-123");
  await page.locator("form").getByRole("button", { name: "Entrar", exact: true }).last().click();
  await expect(page.getByRole("alert")).toContainText("E-mail ou senha não conferem");

  await page.getByRole("button", { name: "Esqueci minha senha" }).click();
  await page.getByRole("button", { name: "Receber o código" }).click();
  await page.getByLabel("Código de 6 números").fill("123456");
  await page.getByLabel("Nova senha").fill("senha-certa-123");
  await page.getByRole("button", { name: "Salvar e entrar" }).click();
  await expect(page).toHaveURL(/#\/trilhas/);
  expect(pedidos).toEqual(expect.arrayContaining(["/email-otp/reset-password", "/sign-in/email"]));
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
  await expect(page.getByText(/Para a caneta ler a sua letra, entre na sua conta/).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".caderno-entrar-link")).toHaveAttribute("href", /#\/conta\?volta=/);
});

/** Navegador que bloqueia o cookie da Neon (Safari anterior ao 26.2): a senha confere, mas a sessão não fica. */
async function cookieDaNeonBloqueado(page: import("@playwright/test").Page, token: { status: number; json: object }) {
  const usuario = { id: "u1", email: "aluna@exemplo.com" };
  const diretos: string[] = [];
  const peloSite: string[] = [];
  await page.route(/neonauth/, (r) => {
    const op = new URL(r.request().url()).pathname.replace(/^.*\/auth/, "");
    diretos.push(op);
    if (op === "/token") return r.fulfill({ status: 401, json: { code: "UNAUTHORIZED", message: "Unauthorized" } });
    if (op === "/get-session") return r.fulfill({ json: null });
    return r.fulfill({ json: { token: "sessao", user: usuario } });
  });
  await page.route("**/v1/conta/auth/**", (r) => {
    const op = new URL(r.request().url()).pathname.replace("/v1/conta/auth", "");
    peloSite.push(op);
    if (op === "/token") return r.fulfill(token);
    if (op === "/get-session") return r.fulfill({ json: { session: { id: "s1", userId: "u1" }, user: usuario } });
    return r.fulfill({ json: { token: "sessao", user: usuario } });
  });
  await page.addInitScript(() => localStorage.setItem("atlas.boasVindas", "1"));
  await page.goto("/#/conta", { waitUntil: "networkidle" });
  await page.getByLabel("E-mail").fill("aluna@exemplo.com");
  await page.getByLabel("Senha", { exact: true }).fill("senha-certa-123");
  await page.locator("form").getByRole("button", { name: "Entrar", exact: true }).last().click();
  return { diretos, peloSite };
}

test("cookie da Neon bloqueado: entra pelo endereço do site, continua depois de recarregar e sai", async ({ page }) => {
  const { diretos, peloSite } = await cookieDaNeonBloqueado(page, { status: 200, json: { token: TOKEN } });
  await expect(page).toHaveURL(/#\/trilhas/);
  await expect(page.getByRole("link", { name: "Minha conta" })).toBeVisible();
  expect(diretos).toEqual(expect.arrayContaining(["/sign-in/email", "/token"]));
  expect(peloSite).toEqual(expect.arrayContaining(["/sign-in/email", "/token"]));

  const antes = diretos.length;
  await page.goto("/#/conta");
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("aluna@exemplo.com")).toBeVisible();
  expect(diretos.length).toBe(antes); // a sessão é lida do site, não da Neon
  await page.getByRole("button", { name: /Sair/ }).click();
  await expect(page.getByLabel("Senha", { exact: true })).toBeVisible();
  expect(peloSite).toContain("/sign-out");
  expect(await page.evaluate(() => localStorage.getItem("atlas.conta.peloSite"))).toBeNull();
});

test("nenhum cookie funciona: avisa em vez de fingir que entrou", async ({ page }) => {
  await cookieDaNeonBloqueado(page, { status: 401, json: { code: "UNAUTHORIZED", message: "Unauthorized" } });
  await expect(page.getByRole("alert")).toContainText("não deixou guardar a sua entrada");
  await expect(page.getByRole("link", { name: "Minha conta" })).toHaveCount(0);
});

test("depois de abrir Minha conta, a IA continua recebendo o token", async ({ page }) => {
  await page.route(/neonauth/, (r) =>
    r.request().url().endsWith("/token")
      ? r.fulfill({ json: { token: TOKEN } })
      : r.fulfill({ json: { session: { id: "s1", userId: "u1", token: "opaco", expiresAt: new Date(Date.now() + 9e8) }, user: { id: "u1", email: "aluna@exemplo.com" } } }),
  );
  await page.route("**/v1/caderno/ia", (r) => r.fulfill({ json: { leitura: false, dicaGerada: true, teste: true, foto: false, tutor: true } }));
  let autorizacao: string | null = null;
  await page.route("**/v1/aula/ia", (r) => {
    autorizacao = r.request().headers()["authorization"] ?? null;
    return r.fulfill({ json: { resposta: "O preço subiu.", diagrama: "mercado", acao: "oferta_diminui" } });
  });
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas.conta.logado", "1");
    localStorage.setItem(
      "atlas.perguntas.respostas",
      JSON.stringify({ entrada: { versao: 5, perfil: { ano: "2em" }, diagnostico: [] }, resultado: [], acertos: 0, total: 0, enviada: false }),
    );
  });
  await page.goto("/#/conta", { waitUntil: "networkidle" });
  await expect(page.getByText("aluna@exemplo.com")).toBeVisible(); // a sessão ficou no cache do cliente
  await page.evaluate(() => (window.location.hash = "#/trilhas/aula?id=eco-2-01&t=obecon"));
  await page.getByRole("button", { name: "O preço do ovo subiu muito este mês" }).click();
  await expect(page.locator(".rica-dia")).toContainText("O preço subiu.");
  expect(autorizacao).toBe(`Bearer ${TOKEN}`);
});

/** Escreve um traço na primeira linha da folha de caneta e sai dela, para a leitura disparar. */
async function escreverComCaneta(page: import("@playwright/test").Page) {
  const folha = page.locator(".folha-caneta__escrita, .folha-caneta canvas").first();
  await expect(folha).toBeVisible();
  const caixa = (await folha.boundingBox())!;
  await page.mouse.move(caixa.x + 90, caixa.y + 30);
  await page.mouse.down();
  await page.mouse.move(caixa.x + 140, caixa.y + 60, { steps: 6 });
  await page.mouse.up();
}

/** Aluno já logado com a caneta aberta. O servidor só lê a letra de quem manda o token certo. */
async function alunoLogadoNaCaneta(page: import("@playwright/test").Page, token: () => { status: number; json: object }) {
  const leituras: (string | null)[] = [];
  await page.route(/neonauth/, (r) =>
    r.request().url().endsWith("/token")
      ? r.fulfill(token())
      : r.fulfill({ json: { session: { id: "s1", userId: "u1", token: "opaco", expiresAt: new Date(Date.now() + 9e8) }, user: { id: "u1", email: "aluna@exemplo.com" } } }),
  );
  await page.route("**/v1/caderno/ia", (r) => r.fulfill({ json: { leitura: true, dicaGerada: true, teste: true, foto: true, tutor: true } }));
  await page.route("**/v1/caderno/leitura**", (r) => {
    const a = r.request().headers()["authorization"] ?? null;
    leituras.push(a);
    return a === `Bearer ${TOKEN}` ? r.fulfill({ json: { latex: "5x-2=3x+8", suspeita: false } }) : r.fulfill({ status: 401, json: { title: "É preciso entrar." } });
  });
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "caneta");
    localStorage.setItem("atlas.conta.logado", "1");
  });
  return leituras;
}

test("logado: depois de o caderno pedir para entrar, Minha conta e Continuar fazem a caneta ler", async ({ page }) => {
  const leituras = await alunoLogadoNaCaneta(page, () => ({ status: 200, json: { token: TOKEN } }));
  await page.goto("/#/conta", { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.setItem("atlas.leitura.pedeEntrar", "1")); // marca deixada por uma falha anterior
  await page.goto(`/#/conta?volta=${encodeURIComponent("#/caderno?problema=equacao-1")}`);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Continuar" }).or(page.getByRole("button", { name: "Continuar" })).first().click();
  await escreverComCaneta(page);
  await expect.poll(() => leituras.at(-1), { timeout: 15_000 }).toBe(`Bearer ${TOKEN}`);
  await expect(page.getByText(/entre na sua conta/)).toHaveCount(0);
});

test("logado: token recusado uma vez é renovado sozinho e a caneta lê", async ({ page }) => {
  let n = 0;
  const velho = TOKEN.replace(/assinatura$/, "velha");
  const leituras = await alunoLogadoNaCaneta(page, () => ({ status: 200, json: { token: n++ === 0 ? velho : TOKEN } }));
  await page.goto("/#/caderno?problema=equacao-1", { waitUntil: "networkidle" });
  await escreverComCaneta(page);
  await expect.poll(() => leituras, { timeout: 15_000 }).toEqual([`Bearer ${velho}`, `Bearer ${TOKEN}`]);
  await expect(page.getByText(/entre na sua conta/)).toHaveCount(0);
});

test("logado, mas o login está fora do ar: a caneta avisa falha, sem mandar entrar de novo", async ({ page }) => {
  const leituras = await alunoLogadoNaCaneta(page, () => ({ status: 502, json: {} }));
  await page.goto("/#/caderno?problema=equacao-1", { waitUntil: "networkidle" });
  await escreverComCaneta(page);
  await page.waitForTimeout(4000);
  expect(leituras).toEqual([]);
  await expect(page.getByText(/entre na sua conta/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Minha conta" })).toBeVisible();
});

test("a sessão venceu: o topo volta a mostrar Entrar e o caderno explica", async ({ page }) => {
  await alunoLogadoNaCaneta(page, () => ({ status: 401, json: { code: "UNAUTHORIZED" } }));
  await page.goto("/#/caderno?problema=equacao-1", { waitUntil: "networkidle" });
  await escreverComCaneta(page);
  await expect(page.getByText(/entre na sua conta/).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("link", { name: "Minha conta" })).toHaveCount(0);
});
