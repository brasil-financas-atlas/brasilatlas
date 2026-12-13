import { expect, test, type Page } from "@playwright/test";

/*
 * O IAguará nas aulas: aviso claro de quando a IA não pode responder (Resolução CNE/CP 1/2026) com
 * correção do ano, seleção de texto, dúvidas para o professor, "E se...?" nos desenhos, memória dos
 * erros, questão da aula no caderno e foto de qualquer questão. A IA é simulada nas rotas /v1.
 */

function perfil(page: Page, ano: string) {
  return page.addInitScript((a) => {
    localStorage.setItem("atlas.boasVindas", "1");
    if (!sessionStorage.getItem("perfil-posto")) {
      localStorage.setItem(
        "atlas.perguntas.respostas",
        JSON.stringify({ entrada: { versao: 3, perfil: { ano: a }, diagnostico: [] }, resultado: [], acertos: 0, total: 0, enviada: false }),
      );
      sessionStorage.setItem("perfil-posto", "1");
    }
  }, ano);
}

async function iaLigada(page: Page, foto = false) {
  await page.route("**/v1/caderno/ia", (r) => r.fulfill({ json: { leitura: false, dicaGerada: true, teste: false, foto, tutor: true } }));
}

/** Seleciona o texto de um parágrafo da aula, como o aluno faria arrastando o dedo. */
async function selecionar(page: Page, trecho: string) {
  await page.evaluate((t) => {
    const p = [...document.querySelectorAll(".rica p, .aula-texto p")].find((el) => el.textContent?.includes(t));
    if (!p) throw new Error(`sem parágrafo com ${t}`);
    p.scrollIntoView({ block: "center" });
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    let no: Node | null;
    while ((no = walker.nextNode())) {
      const i = no.textContent?.indexOf(t) ?? -1;
      if (i >= 0) {
        const r = document.createRange();
        r.setStart(no, i);
        r.setEnd(no, i + t.length);
        const s = window.getSelection()!;
        s.removeAllRanges();
        s.addRange(r);
        return;
      }
    }
    throw new Error("trecho partido entre marcações");
  }, trecho);
}

test("6º ao 9º ano: o aviso diz por que a IA não conversa, e corrigir o ano libera sem recarregar", async ({ page }) => {
  await perfil(page, "8ef");
  await iaLigada(page);
  let chamadas = 0;
  await page.route("**/v1/aula/ia", (r) => {
    chamadas++;
    return r.fulfill({ json: { resposta: null } });
  });
  await page.goto("/#/trilhas/aula?id=eco-2-01&t=obecon", { waitUntil: "networkidle" });
  const aviso = page.locator(".rica-dia .aviso-ia");
  await expect(aviso).toContainText("Por que o IAguará não conversa com você aqui");
  await expect(aviso).toContainText("Você marcou 8º ano");
  await expect(aviso).toContainText("Resolução CNE/CP 1/2026");
  await expect(page.locator(".rica-dia textarea")).toHaveCount(0);

  await aviso.getByLabel("Marcou o ano errado?").selectOption("2em");
  await aviso.getByRole("button", { name: "Corrigir" }).click();
  await expect(page.locator(".rica-dia textarea")).toBeVisible();
  await expect(page.locator(".rica-dia .aviso-ia")).toHaveCount(0);
  expect(chamadas).toBe(0);
});

test("seleção de texto: sem IA guarda a dúvida para o professor; com IA pergunta ao IAguará com o trecho", async ({ page }) => {
  await perfil(page, "9ef");
  await iaLigada(page);
  await page.goto("/#/trilhas/aula?id=eco-2-01&t=obecon", { waitUntil: "networkidle" });
  await selecionar(page, "sobra mercadoria na prateleira");
  const barra = page.getByRole("toolbar", { name: "O que fazer com o trecho selecionado" });
  await expect(barra).toBeVisible();
  await expect(barra.getByRole("button", { name: "Perguntar ao IAguará" })).toHaveCount(0);
  await barra.getByRole("button", { name: "Guardar dúvida" }).click();
  const duvidas = page.getByRole("region", { name: "Suas dúvidas para o professor" });
  await expect(duvidas).toContainText("sobra mercadoria na prateleira");

  // Agora no ensino médio, com a IA ligada.
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("atlas.perguntas.respostas")!);
    d.entrada.perfil.ano = "2em";
    localStorage.setItem("atlas.perguntas.respostas", JSON.stringify(d));
  });
  let corpo: { trecho?: string; pergunta?: string; aula?: string } = {};
  await page.route("**/v1/caderno/tutor", async (r) => {
    corpo = r.request().postDataJSON();
    return r.fulfill({ json: { resposta: "Pense no vendedor com estoque parado: o que ele faz com o preço?" } });
  });
  await page.reload({ waitUntil: "networkidle" });
  await selecionar(page, "sobra mercadoria na prateleira");
  await barra.getByRole("button", { name: "Perguntar ao IAguará" }).click();
  const painel = page.getByRole("dialog", { name: "IAguará" });
  await expect(painel).toContainText("Sobre o trecho:");
  await painel.getByRole("button", { name: "Explique este trecho de outro jeito" }).click();
  await expect(painel).toContainText("o que ele faz com o preço?");
  expect(corpo.trecho).toBe("sobra mercadoria na prateleira");
  expect(corpo.aula).toBe("eco-2-01");
  await expect(painel.locator(".iaguara-trecho")).toHaveCount(0);
});

test("E se...? muda o desenho com a explicação pronta e volta ao da aula", async ({ page }) => {
  await perfil(page, "7ef");
  await page.goto("/#/trilhas/aula?id=eco-2-01&t=obecon", { waitUntil: "networkidle" });
  const fig = page.locator(".rica-diagrama").first();
  await fig.getByRole("button", { name: "E se uma seca derrubar a safra?" }).click();
  await expect(fig.locator(".diag__legenda")).toContainText("a oferta vai para a esquerda");
  await expect(fig.locator(".diag__leitura")).toContainText("a oferta diminuiu");
  await fig.getByRole("button", { name: "Voltar ao desenho da aula" }).click();
  await expect(fig.locator(".diag__legenda")).toContainText("As linhas tracejadas são as curvas de antes");
});

test("memória dos erros e questão da aula no caderno", async ({ page }) => {
  await perfil(page, "1em");
  await page.goto("/#/trilhas/aula?id=eco-2-01&t=obecon", { waitUntil: "networkidle" });
  await expect(page.getByRole("complementary", { name: "O IAguará lembra" })).toHaveCount(0);
  const q1 = page.locator(".rica-exercicio").first();
  await q1.getByRole("button", { name: /O preço e a quantidade sobem/ }).click();
  await page.reload({ waitUntil: "networkidle" });
  const memoria = page.getByRole("complementary", { name: "O IAguará lembra" });
  await expect(memoria).toContainText("a questão 1 ficou para trás (você marcou a A)");

  await page.locator(".rica-exercicio").first().getByRole("button", { name: "Resolver no caderno" }).click();
  await expect(page).toHaveURL(/#\/caderno\?problema=aula-eco-2-01-x1/);
  await expect(page.locator(".caderno-campo-enunciado textarea")).toHaveValue(/\(A\) O preço e a quantidade sobem/);
  await page.getByRole("link", { name: "Voltar para a aula" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Oferta e demanda" })).toBeVisible();
});

test("foto de qualquer questão: o IAguará lê, indica a aula e abre no caderno", async ({ page }) => {
  await perfil(page, "3em");
  await iaLigada(page, true);
  let ano = "";
  await page.route("**/v1/aula/foto-questao", (r) => {
    ano = r.request().headers()["x-atlas-ano"] ?? "";
    return r.fulfill({
      json: {
        enunciado: "Um capital de R$ 2.000 rende 10% ao ano, a juros compostos, por 2 anos. Qual o montante?",
        aula: "mat-2-02",
        pista: "A questão é de juros compostos. O segundo ano rende sobre qual valor?",
      },
    });
  });
  await page.goto("/#/trilhas", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Pergunte ao IAguará" }).click();
  const painel = page.getByRole("dialog", { name: "IAguará" });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
  await painel.locator('input[type="file"]').setInputFiles({ name: "questao.png", mimeType: "image/png", buffer: png });
  await expect(painel).toContainText("Li assim a sua questão");
  await expect(painel).toContainText("O segundo ano rende sobre qual valor?");
  expect(ano).toBe("3em");
  await expect(painel.getByRole("link", { name: /Abrir a aula: Juros simples e compostos/ })).toBeVisible();
  await painel.getByRole("link", { name: "Resolver no caderno" }).click();
  await expect(page.locator(".caderno-campo-enunciado textarea")).toHaveValue(/R\$ 2.000 rende 10% ao ano/);
});
