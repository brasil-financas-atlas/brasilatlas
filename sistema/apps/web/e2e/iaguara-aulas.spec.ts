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
  await page.route("**/v1/caderno/ia", (r) => r.fulfill({ json: { leitura: false, dicaGerada: true, teste: false, foto, fotoQuestao: foto, tutor: true } }));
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

test("trecho do texto completo: a fórmula vai legível e a pergunta leva a aula", async ({ page }) => {
  await perfil(page, "2em");
  await iaLigada(page);
  const pedidos = await tutor(page);
  await page.goto("/#/trilhas/aula?id=mat-2-02", { waitUntil: "networkidle" });
  await expect(page.locator(".aula-texto .katex").first()).toBeVisible();
  // Um parágrafo inteiro com fórmula, como quem arrasta o dedo por ele.
  await page.evaluate(() => {
    const p = [...document.querySelectorAll(".aula-texto p")].find((el) => el.querySelector(".atlas-tex") && (el.textContent?.length ?? 0) > 60)!;
    p.scrollIntoView({ block: "center" });
    const s = window.getSelection()!;
    s.removeAllRanges();
    s.selectAllChildren(p);
  });
  await page.getByRole("toolbar", { name: "O que fazer com o trecho selecionado" }).getByRole("button", { name: "Perguntar ao IAguará" }).click();
  const painel = page.getByRole("dialog", { name: "IAguará" });
  await expect(painel.locator(".iaguara-trecho")).toContainText("Sobre o trecho:");
  await painel.getByLabel("Sua pergunta ao IAguará").fill("de onde veio esse número?");
  await painel.getByLabel("Sua pergunta ao IAguará").press("Enter");
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0]!.aula).toBe("mat-2-02");
  expect(pedidos[0]!.trecho!.length).toBeGreaterThan(20);
  expect(pedidos[0]!.trecho).not.toContain("\\");
});

test("sem o ano marcado: a pergunta sobre o trecho abre o painel, que pede o ano e guarda o trecho", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("atlas.boasVindas", "1"));
  await iaLigada(page);
  const pedidos = await tutor(page);
  await page.goto("/#/trilhas/aula?id=fin-1-04", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    const p = [...document.querySelectorAll(".aula-texto p")].find((el) => (el.textContent?.length ?? 0) > 60)!;
    p.scrollIntoView({ block: "center" });
    const s = window.getSelection()!;
    s.removeAllRanges();
    s.selectAllChildren(p);
  });
  await page.getByRole("toolbar", { name: "O que fazer com o trecho selecionado" }).getByRole("button", { name: "Perguntar ao IAguará" }).click();
  const painel = page.getByRole("dialog", { name: "IAguará" });
  await painel.getByLabel("Em que ano você está?").selectOption("2em");
  await painel.getByRole("button", { name: "Guardar" }).click();
  await painel.getByRole("button", { name: "Me dê um exemplo do dia a dia" }).click();
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0]!.trecho!.length).toBeGreaterThan(40);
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

test("quem só informou o ano no IAguará ainda faz o diagnóstico do começo", async ({ page }) => {
  await iaLigada(page);
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem(
      "atlas.perguntas.respostas",
      JSON.stringify({ entrada: { versao: 5, perfil: { ano: "2em" }, diagnostico: [] }, resultado: [{ id: "d1", habilidade: "porcentagem", resposta: "", confere: false }], acertos: 0, total: 1, enviada: false }),
    );
  });
  await page.goto("/#/comecar", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Sou aluno/i }).click();
  await expect(page.locator(".conv__historico")).toContainText("2ª série do médio");
  await page.getByRole("button", { name: /Ir para as continhas/i }).click();
  // O exemplo do campo não pode ser a resposta da conta.
  await expect(page.locator("#conv-d1")).not.toHaveAttribute("placeholder", /12/);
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

/* ---------- IA que puxa a conversa: pausas, depois do vídeo e o minuto do vídeo ---------- */

type PedidoTutor = { pergunta: string; trecho?: string; aula?: string };

async function tutor(page: Page) {
  const pedidos: PedidoTutor[] = [];
  await page.route("**/v1/caderno/tutor", (r) => {
    pedidos.push(r.request().postDataJSON() as PedidoTutor);
    return r.fulfill({ json: { resposta: "Boa pergunta. O que muda quando o preço do próprio produto sobe?" } });
  });
  // O vídeo do YouTube não carrega no teste.
  await page.route(/youtube/, (r) => r.abort());
  return pedidos;
}

test("pausa da aula: errou, tenta de novo e, no ensino médio, conversa com o IAguará sobre o que pensou", async ({ page }) => {
  await perfil(page, "2em");
  await iaLigada(page);
  const pedidos = await tutor(page);
  await page.goto("/#/trilhas/aula?id=eco-2-01&t=obecon", { waitUntil: "networkidle" });
  const pare = page.locator(".rica-pare").filter({ hasText: "O preço do sorvete sobe" });
  await pare.scrollIntoViewIfNeeded();
  const errada = pare.locator(".rica-pare__opcao").filter({ hasText: /^Sim/ }).first();
  await errada.click();
  await expect(pare).toContainText("Ainda não.");
  await pare.getByRole("textbox").fill("achei que preço mais alto tira gente da curva");
  await pare.getByRole("button", { name: "Conversar com o IAguará" }).click();
  await expect(page.getByRole("dialog", { name: "IAguará" })).toContainText("O que muda quando o preço");
  expect(pedidos).toHaveLength(1);
  expect(pedidos[0]!.trecho).toContain("O preço do sorvete sobe");
  expect(pedidos[0]!.trecho).toContain("Eu marquei");
  expect(pedidos[0]!.pergunta).toContain("achei que preço mais alto");
  await page.keyboard.press("Escape");
  await pare.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(pare.locator(".rica-pare__opcao--errada")).toHaveCount(0);
});

test("pausa no 8º ano: explicação pronta e tentar de novo, sem convite para a IA", async ({ page }) => {
  await perfil(page, "8ef");
  await iaLigada(page);
  const pedidos = await tutor(page);
  await page.goto("/#/trilhas/aula?id=eco-2-01&t=obecon", { waitUntil: "networkidle" });
  const pare = page.locator(".rica-pare").filter({ hasText: "O preço do sorvete sobe" });
  await pare.locator(".rica-pare__opcao").filter({ hasText: /^Sim/ }).first().click();
  await expect(pare.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await expect(pare.getByRole("textbox")).toHaveCount(0);
  expect(pedidos).toHaveLength(0);
});

test("depois do vídeo: o IAguará pergunta, a resposta aberta vai para ele no médio", async ({ page }) => {
  await perfil(page, "1em");
  await iaLigada(page);
  const pedidos = await tutor(page);
  await page.goto("/#/trilhas/aula?id=fin-1-04", { waitUntil: "networkidle" });
  const dv = page.locator(".dv");
  await expect(dv).toContainText("Depois do vídeo, o IAguará pergunta");
  const p2 = dv.locator(".dv-pergunta").nth(1);
  await p2.getByRole("button", { name: "Cerca de 20% ao ano" }).click();
  await expect(p2).toContainText("É 1,1 vez o CDI");
  await p2.getByRole("button", { name: "Cerca de 11% ao ano" }).click();
  await expect(p2).toContainText("Isso");
  await dv.locator("#dv-aberta").fill("o banco paga pouco e cobra muito");
  await dv.getByRole("button", { name: "Mostrar ao IAguará" }).click();
  await expect(page.getByRole("dialog", { name: "IAguará" })).toBeVisible();
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0]!.trecho).toContain("spread");
  expect(pedidos[0]!.pergunta).toContain("o banco paga pouco e cobra muito");
  expect(pedidos[0]!.aula).toBe("fin-1-04");
});

test("depois do vídeo no 7º ano: compara com a resposta da equipe e guarda a dúvida do vídeo", async ({ page }) => {
  await perfil(page, "7ef");
  await iaLigada(page);
  const pedidos = await tutor(page);
  await page.goto("/#/trilhas/aula?id=fin-1-04", { waitUntil: "networkidle" });
  const dv = page.locator(".dv");
  await expect(dv.getByRole("button", { name: "Mostrar ao IAguará" })).toHaveCount(0);
  await dv.locator("#dv-aberta").fill("o banco ganha na diferença dos juros");
  await dv.getByRole("button", { name: "Comparar com a resposta da equipe" }).click();
  await expect(dv).toContainText("Uma resposta possível");
  await page.getByRole("button", { name: "Guardar dúvida deste momento" }).click();
  await expect(page.locator(".aula-video__nota")).toContainText("Guardei a dúvida");
  await expect(page.locator(".duvidas-guardadas")).toContainText("Vídeo da aula");
  expect(pedidos).toHaveLength(0);
});

test("minuto do vídeo: no médio, a pergunta abre o IAguará com o momento do vídeo", async ({ page }) => {
  await perfil(page, "3em");
  await iaLigada(page);
  const pedidos = await tutor(page);
  await page.goto("/#/trilhas/aula?id=fin-1-05", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Perguntar sobre este momento/ }).click();
  const painel = page.getByRole("dialog", { name: "IAguará" });
  await expect(painel.locator(".iaguara-trecho")).toContainText("Vídeo da aula");
  await painel.getByRole("textbox").last().fill("o que é IPO?");
  await painel.getByRole("textbox").last().press("Enter");
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0]!.trecho).toContain("Ações e a bolsa de valores");
});

test("transcrição do vídeo: abre as falas, e o trecho vira pergunta sem o minuto", async ({ page }) => {
  await perfil(page, "3em");
  await iaLigada(page);
  const pedidos = await tutor(page);
  await page.goto("/#/trilhas/aula?id=fin-1-05", { waitUntil: "networkidle" });
  await page.getByText("O que foi dito no vídeo").click();
  const falas = page.locator(".transcricao__fala");
  await expect(falas.first()).toBeVisible();
  expect(await falas.count()).toBeGreaterThan(20);
  const dito = await falas.nth(3).locator("span").last().innerText();
  await page.evaluate(() => {
    const p = document.querySelectorAll(".transcricao__fala")[3]!;
    const s = window.getSelection()!;
    s.removeAllRanges();
    s.selectAllChildren(p);
  });
  await page.getByRole("toolbar", { name: "O que fazer com o trecho selecionado" }).getByRole("button", { name: "Perguntar ao IAguará" }).click();
  await page.getByRole("dialog", { name: "IAguará" }).getByRole("button", { name: "Explique este trecho de outro jeito" }).click();
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0]!.trecho).toBe(dito.trim());
});

test("dúvida guardada: no médio, tira com o IAguará e marca que entendeu", async ({ page }) => {
  await perfil(page, "2em");
  await iaLigada(page);
  await page.addInitScript(() =>
    localStorage.setItem("atlas.duvidas.v1", JSON.stringify([{ em: 1, aula: "eco-2-01", titulo: "Aula", trecho: "sobra mercadoria na prateleira" }])),
  );
  let corpo: { trecho?: string; pergunta?: string } = {};
  await page.route("**/v1/caderno/tutor", async (r) => {
    corpo = r.request().postDataJSON();
    return r.fulfill({ json: { resposta: "Pense no vendedor com estoque parado: o que ele faz com o preço?" } });
  });
  await page.goto("/#/trilhas/aula?id=eco-2-01&t=obecon", { waitUntil: "networkidle" });
  const duvidas = page.getByRole("region", { name: "Suas dúvidas" });
  await duvidas.getByRole("button", { name: "Tirar com o IAguará" }).click();
  const painel = page.getByRole("dialog", { name: "IAguará" });
  await expect(painel).toContainText("o que ele faz com o preço?");
  expect(corpo.trecho).toBe("sobra mercadoria na prateleira");
  expect(corpo.pergunta).toContain("Não entendi este trecho");
  await page.keyboard.press("Escape");
  await duvidas.getByRole("button", { name: "Já entendi" }).click();
  await expect(duvidas).toHaveCount(0);
});
