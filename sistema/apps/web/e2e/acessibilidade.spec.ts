import { expect, test, type Locator, type Page } from "@playwright/test";

async function tabAte(page: Page, alvo: Locator, maximo = 60, reverso = false) {
  const tecla = reverso ? "Shift+Tab" : "Tab";
  for (let i = 0; i < maximo; i++) {
    await page.keyboard.press(tecla);
    const bateu = await alvo.evaluate((el) => document.activeElement === el);
    if (bateu) return;
  }
  const atual = await page.evaluate(() => {
    const el = document.activeElement;
    return el ? `${el.tagName}.${el.className} (${el.textContent?.trim().slice(0, 40)})` : "nenhum";
  });
  throw new Error(`Não chegou ao elemento alvo após ${maximo} pressionamentos de ${tecla}. Foco atual: ${atual}`);
}

test("teclado sozinho (Tab/Enter): escolhe problema no banco, resolve e ouve resultado em aria-live", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/#/problemas", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // 1. Chega à busca só com Tab e filtra a equação do 1º grau.
  const busca = page.getByRole("searchbox", { name: "Buscar problema" });
  await tabAte(page, busca, 30);
  await page.keyboard.type("5x - 2 = 3x + 8");
  await expect(page.locator(".banco-total[role='status']")).toContainText("1 problema");

  // 2. Chega ao link "Resolver" com Tab e abre o caderno com Enter.
  const linkResolver = page.locator(".banco-cartao a.escola-botao").first();
  await expect(linkResolver).toContainText("Resolver");
  await tabAte(page, linkResolver, 30);
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/#\/caderno\?problema=equacao-1/);

  // Espera o verificador local carregar (anunciado na região role="status" aria-live="polite").
  const situacao = page.locator('.caderno-situacao[role="status"][aria-live="polite"]');
  await expect(situacao).not.toContainText("Preparando o verificador", { timeout: 120_000 });

  // 3. Foca a Linha 1 só com Tab e digita uma resolução com erro de sinal na linha 2.
  const linha1 = page.getByRole("textbox", { name: "Linha 1", exact: true });
  await tabAte(page, linha1, 30);
  await page.keyboard.type("5x - 2 = 3x + 8");
  await page.keyboard.press("Enter");

  const linha2 = page.getByRole("textbox", { name: "Linha 2", exact: true });
  await expect(linha2).toBeFocused();
  await page.keyboard.type("5x - 3x = 8 - 2");

  // 4. Vai até "Conferir resolução" só com Tab e aciona com Enter.
  const botaoConferir = page.getByRole("button", { name: "Conferir resolução" });
  await tabAte(page, botaoConferir, 20);
  await page.keyboard.press("Enter");

  // 5. O resultado é anunciado na região aria-live="polite" e a linha errada ganha aria-invalid="true".
  const regiaoResultado = page.locator('section.caderno-resultado[aria-live="polite"]');
  await expect(regiaoResultado).toContainText("Há um erro na linha 2.", { timeout: 30_000 });
  await expect(regiaoResultado).toContainText("Dica para a linha 2");
  await expect(linha2).toHaveAttribute("aria-invalid", "true");

  // 6. Volta com Shift+Tab até a Linha 2, corrige, completa com Enter e confere novamente só com teclado.
  await tabAte(page, linha2, 20, true);
  await page.keyboard.press("Control+A");
  await page.keyboard.type("5x - 3x = 8 + 2");
  await page.keyboard.press("Enter");

  const linha3 = page.getByRole("textbox", { name: "Linha 3", exact: true });
  await expect(linha3).toBeFocused();
  await page.keyboard.type("2x = 10");
  await page.keyboard.press("Enter");

  const linha4 = page.getByRole("textbox", { name: "Linha 4", exact: true });
  await expect(linha4).toBeFocused();
  await page.keyboard.type("x = 5");

  await tabAte(page, botaoConferir, 20);
  await page.keyboard.press("Enter");

  await expect(regiaoResultado).toContainText("confere", { timeout: 30_000 });
  await expect(linha2).not.toHaveAttribute("aria-invalid", "true");
  expect(pageErrors).toEqual([]);
});

test("WCAG 2.2 AA: semântica, abas por teclado, contraste de ícones, alvos >= 24 px, zoom 400% e movimento reduzido", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
    localStorage.setItem("atlas-caderno:modo", "teclado");
  });

  // 1. #/ : landmark <main>, abas de CadernoEmAcao com setas + tabpanel + sem aria-label em span genérico.
  await page.goto("/#/", { waitUntil: "networkidle" });
  await expect(page.locator("main")).toHaveCount(1);

  const abaEquacao = page.locator("#cena-aba-0");
  await abaEquacao.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#cena-aba-1")).toBeFocused();
  await expect(page.locator("#cena-aba-1")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#cena-aba-sua-vez")).toBeFocused();
  await expect(page.locator("#cena-painel-sua-vez[role='tabpanel']")).toBeVisible();

  const ariaInvalidoInicio = await page.evaluate(
    () =>
      [...document.querySelectorAll("span[aria-label], div[aria-label]")].filter((el) => !el.getAttribute("role"))
        .length,
  );
  expect(ariaInvalidoInicio).toBe(0);

  // 2. #/problemas : sem estouro horizontal em zoom 400% (320 px) e links de resolver diferenciados.
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto("/#/problemas", { waitUntil: "networkidle" });
  await expect(page.locator(".banco-grade")).toBeVisible();
  const estouroProblemas = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(estouroProblemas, "sem estouro horizontal em #/problemas a 320 px").toBeLessThanOrEqual(0);

  const nomesResolver = await page.evaluate(() =>
    [...document.querySelectorAll(".banco-cartao a.escola-botao")].map((a) => a.textContent?.replace(/\s+/g, " ").trim()),
  );
  expect(new Set(nomesResolver).size).toBe(nomesResolver.length);

  // 3. #/caderno : botão de apagar linha com contraste >= 3:1 (sem opacity 0.55) e sem estouro em 320 px.
  await page.goto("/#/caderno?problema=desconto-sucessivo", { waitUntil: "networkidle" });
  await expect(page.locator(".caderno-remover")).toBeVisible();
  const opacidadeRemover = await page.locator(".caderno-remover").evaluate((el) => parseFloat(getComputedStyle(el).opacity));
  expect(opacidadeRemover).toBeGreaterThanOrEqual(0.85);
  const estouroCaderno = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(estouroCaderno, "sem estouro horizontal em #/caderno a 320 px").toBeLessThanOrEqual(0);

  // 4. #/aluno e #/aluno/atividade (em modo demonstração): sem aria-label inválido, alvo >= 24 px, movimento reduzido.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#/demonstracao", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Professor/i }).first().click();
  await page.goto("/#/aluno/entrar", { waitUntil: "networkidle" });
  await page.fill("#codigo-aluno", "K4P97RXH");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator(".aluno-atividades")).toBeVisible({ timeout: 15_000 });

  const alunoChecagens = await page.evaluate(() => {
    const ariaInvalido = [...document.querySelectorAll("span[aria-label], div[aria-label]")].filter(
      (el) => !el.getAttribute("role"),
    ).length;
    const transicaoTransform = [...document.querySelectorAll(".aluno-atividades a, .aluno-problemas a")].filter(
      (el) => getComputedStyle(el).transitionDuration !== "0s",
    ).length;
    return { ariaInvalido, transicaoTransform };
  });
  expect(alunoChecagens.ariaInvalido).toBe(0);
  expect(alunoChecagens.transicaoTransform).toBe(0);

  await page.goto("/#/aluno/atividade?id=demo-at1", { waitUntil: "networkidle" });
  await expect(page.locator(".aluno-questoes")).toBeVisible({ timeout: 15_000 });
  const alturaVoltar = await page.locator(".aluno-pagina .escola-voltar").evaluate((el) => el.getBoundingClientRect().height);
  expect(alturaVoltar, "link Voltar deve ter alvo >= 24 px").toBeGreaterThanOrEqual(24);
  const transicaoQuestao = await page
    .locator(".aluno-questao")
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(transicaoQuestao).toBe("0s");
});

test("teclado sozinho (Tab/Enter): professor entra na demonstração e cria atividade em rascunho", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/#/demonstracao", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1, name: "Área da escola" })).toBeVisible();

  // 1. Primeiro Tab ativa o link "Pular para o conteúdo"; Enter leva foco para <main> sem quebrar a rota hash.
  await page.keyboard.press("Tab");
  const pular = page.locator("a.pular-conteudo");
  await expect(pular).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/demonstracao$/);
  const focouMain = await page.evaluate(() => document.activeElement?.tagName === "MAIN");
  expect(focouMain).toBe(true);

  // 2. Vai só com Tab até "Entrar como professor" e entra com Enter.
  const botaoProfessor = page.getByRole("button", { name: /Entrar como professor/i });
  await tabAte(page, botaoProfessor, 20);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/escola$/);
  await expect(page.locator(".escola-turma-link").first()).toBeVisible();

  // 3. Vai só com Tab até o link da turma "9º B" e abre com Enter.
  const linkTurma = page.locator(".escola-turma-link", { hasText: "9º B" });
  await tabAte(page, linkTurma, 30);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/escola\/turma\?id=demo-t2/);
  await expect(page.locator("table.escola-tabela")).toBeVisible();

  // 4. Vai só com Tab até "Nova atividade" e abre o editor com Enter.
  const linkNovaAtividade = page.locator("main a.escola-botao", { hasText: "Nova atividade" }).first();
  await tabAte(page, linkNovaAtividade, 30);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/escola\/atividade\?turma=demo-t2/);
  await expect(page.locator("#atividade-titulo")).toBeVisible();

  // 5. Tenta guardar rascunho sem título só com teclado: erro fica ligado ao campo #atividade-titulo e devolve foco.
  const botaoRascunho = page.getByRole("button", { name: "Guardar rascunho" });
  await tabAte(page, botaoRascunho, 60);
  await page.keyboard.press("Enter");

  const erroAtividade = page.locator("#atividade-erro[role='alert']");
  await expect(erroAtividade).toContainText("Dê um título à atividade.");
  const campoTitulo = page.locator("#atividade-titulo");
  await expect(campoTitulo).toBeFocused();
  await expect(campoTitulo).toHaveAttribute("aria-invalid", "true");
  await expect(campoTitulo).toHaveAttribute("aria-describedby", "atividade-erro");

  // 6. Digita o título, escolhe um problema pronto só com teclado e guarda o rascunho.
  await page.keyboard.type("Revisão criada só com teclado");
  const primeiroProblema = page.locator(".atividade-pronto").first();
  await tabAte(page, primeiroProblema, 40);
  await page.keyboard.press("Enter");
  await expect(primeiroProblema).toHaveAttribute("aria-pressed", "true");

  await tabAte(page, botaoRascunho, 80);
  await page.keyboard.press("Enter");

  // 7. Volta à turma e mostra a atividade criada com selo de rascunho.
  await expect(page).toHaveURL(/#\/escola\/turma\?id=demo-t2/);
  const itemCriado = page.locator(".atividade-item", { hasText: "Revisão criada só com teclado" });
  await expect(itemCriado).toBeVisible();
  await expect(itemCriado).toContainText("Rascunho");
  expect(pageErrors).toEqual([]);
});

test("WCAG 2.2 AA: cabeçalho .topo, tabelas com scope, gráficos, gaveta modal, erros ligados, zoom 200%/400% e provas", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas.boasVindas", "1");
  });
  await page.emulateMedia({ reducedMotion: "reduce" });

  // 1. Cabeçalho .topo em 375 px (alvo >= 24 px) e zoom de texto 200% em 1280 px (sem estouro).
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/#/demonstracao", { waitUntil: "networkidle" });
  const alturasTopo = await page.evaluate(() =>
    // Só os visíveis: em tela estreita, "Quem somos nós?" sai do topo e fica no rodapé.
    [...document.querySelectorAll(".topo a")].filter((el) => el.getClientRects().length > 0).map((el) => el.getBoundingClientRect().height),
  );
  expect(alturasTopo.length).toBeGreaterThanOrEqual(3);
  for (const h of alturasTopo) {
    expect(h, "links do cabeçalho .topo devem ter >= 24 px em 375 px").toBeGreaterThanOrEqual(24);
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const estouroTopo200 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(estouroTopo200, "cabeçalho .topo não deve estourar em texto 200%").toBeLessThanOrEqual(0);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
  });

  // 2. Entra como direção para checar #/escola/importar (prévia) e #/escola/habilidades.
  await page.getByRole("button", { name: /Entrar como direção/i }).click();
  await expect(page).toHaveURL(/#\/escola$/);

  await page.goto("/#/escola/importar", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Usar a planilha de exemplo/i }).click();
  await expect(page.locator("table.escola-tabela")).toBeVisible();
  const tabelaImportar = await page.evaluate(() => ({
    caption: !!document.querySelector("table.escola-tabela caption"),
    semScope: [...document.querySelectorAll("table.escola-tabela th")].filter((th) => !th.getAttribute("scope")).length,
    rowHeaders: document.querySelectorAll('table.escola-tabela tbody th[scope="row"]').length,
  }));
  expect(tabelaImportar.caption).toBe(true);
  expect(tabelaImportar.semScope).toBe(0);
  expect(tabelaImportar.rowHeaders).toBeGreaterThan(0);

  await page.goto("/#/escola/habilidades", { waitUntil: "networkidle" });
  await expect(page.locator("table.hab-tabela")).toBeVisible();
  const tabelaHab = await page.evaluate(() => ({
    caption: !!document.querySelector("table.hab-tabela caption"),
    semScope: [...document.querySelectorAll("table.hab-tabela th")].filter((th) => !th.getAttribute("scope")).length,
    rowHeaders: document.querySelectorAll('table.hab-tabela tbody th[scope="row"]').length,
  }));
  expect(tabelaHab.caption).toBe(true);
  expect(tabelaHab.semScope).toBe(0);
  expect(tabelaHab.rowHeaders).toBeGreaterThan(0);

  // 3. Entra como professor para checar turma + folha de códigos e painel (tabela, gráfico, gaveta modal, zoom 200%/400%).
  await page.goto("/#/demonstracao", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Entrar como professor/i }).click();
  await expect(page).toHaveURL(/#\/escola$/);

  await page.goto("/#/escola/turma?id=demo-t2", { waitUntil: "networkidle" });
  await expect(page.locator("table.escola-tabela")).toBeVisible();
  const nomesNovoCodigo = await page.evaluate(() =>
    [...document.querySelectorAll("table.escola-tabela button.escola-link")].map((b) => b.textContent?.replace(/\s+/g, " ").trim()),
  );
  expect(new Set(nomesNovoCodigo).size).toBe(nomesNovoCodigo.length);

  await page.locator("table.escola-tabela button.escola-link").first().click();
  await expect(page.locator("#folha-titulo")).toBeFocused();
  await expect(page.locator(".folha-cartao")).toHaveCount(1);

  await page.goto("/#/escola/painel?id=demo-at1", { waitUntil: "networkidle" });
  await expect(page.locator("table.painel-tabela")).toBeVisible();
  const painelChecagens = await page.evaluate(() => ({
    caption: !!document.querySelector("table.painel-tabela caption"),
    semScope: [...document.querySelectorAll("table.painel-tabela th")].filter((th) => !th.getAttribute("scope")).length,
    rowHeaders: document.querySelectorAll('table.painel-tabela tbody th[scope="row"]').length,
    graficoTexto: document.querySelector(".painel-erros")?.textContent?.includes("% da turma") ?? false,
    alvosPequenos: [...document.querySelectorAll("main a, main button")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1 && (r.width < 24 || r.height < 24);
      })
      .length,
  }));
  expect(painelChecagens.caption).toBe(true);
  expect(painelChecagens.semScope).toBe(0);
  expect(painelChecagens.rowHeaders).toBeGreaterThan(0);
  expect(painelChecagens.graficoTexto).toBe(true);
  expect(painelChecagens.alvosPequenos).toBe(0);

  // Gaveta modal: abre por teclado, sem aria-label inválido em span, fecha com Esc restaurando o foco.
  const primeiroAluno = page.locator(".painel-aluno").first();
  await primeiroAluno.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".gaveta[role='dialog']")).toBeVisible();
  await expect(page.locator(".gaveta button[aria-label='Fechar']")).toBeFocused();
  const ariaInvalidoGaveta = await page.evaluate(
    () => [...document.querySelectorAll("span[aria-label], div[aria-label]")].filter((el) => !el.getAttribute("role")).length,
  );
  expect(ariaInvalidoGaveta).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".gaveta")).toHaveCount(0);
  await expect(primeiroAluno).toBeFocused();

  // Zoom 200% (1280 px) e zoom 400% (320x256) no painel sem estouro horizontal.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const estouroPainel200 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(estouroPainel200, "painel sem estouro em texto 200%").toBeLessThanOrEqual(0);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
  });

  await page.setViewportSize({ width: 320, height: 256 });
  const estouroPainel400 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(estouroPainel400, "painel sem estouro em zoom 400% (320x256)").toBeLessThanOrEqual(0);

  // 4. #/provas: erro ligado ao campo #provas-senha e sem estouro em 320x256.
  await page.goto("/#/provas", { waitUntil: "networkidle" });
  const estouroProvas400 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(estouroProvas400, "#/provas sem estouro em zoom 400%").toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Pré-corrigir" }).click();
  await expect(page.locator("#provas-erro[role='alert']")).toBeVisible();
  await expect(page.locator("#provas-senha")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#provas-senha")).toHaveAttribute("aria-describedby", "provas-erro");
  await expect(page.locator("#provas-senha")).toBeFocused();
});
