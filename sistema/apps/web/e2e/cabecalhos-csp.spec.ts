import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { iniciarServidorHeaders, type ServidorTeste } from "./servidorHeaders";

const RAIZ_WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PASTA_DIST = path.join(RAIZ_WEB, "dist");
const RAIZ_REPO = path.resolve(RAIZ_WEB, "..", "..", "..");

interface ViolacaoCsp {
  directive: string;
  effective: string;
  blockedURI: string;
  sourceFile: string;
  lineNumber: number;
  sample: string;
}

/** Gera um PDF 1.4 sintético mínimo válido (1 página com texto) em memória, sem arquivos binários no repositório. */
function criarPdfMinimo(texto: string): Buffer {
  const seguro = texto.replace(/[()\\]/g, "");
  const fluxo = `BT /F1 18 Tf 50 720 Td (${seguro}) Tj ET`;
  const objetos = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(fluxo, "ascii")} >>\nstream\n${fluxo}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  const partes: string[] = ["%PDF-1.4\n"];
  const offsets: number[] = [0];
  let posicao = Buffer.byteLength(partes[0]!, "ascii");

  for (const obj of objetos) {
    offsets.push(posicao);
    partes.push(obj);
    posicao += Buffer.byteLength(obj, "ascii");
  }

  const inicioXref = posicao;
  partes.push(`xref\n0 ${objetos.length + 1}\n`);
  partes.push("0000000000 65535 f \n");
  for (let i = 1; i <= objetos.length; i++) {
    partes.push(`${String(offsets[i]!).padStart(10, "0")} 00000 n \n`);
  }
  partes.push(`trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`);
  return Buffer.from(partes.join(""), "ascii");
}

async function prepararColetaCsp(page: Page) {
  await page.addInitScript(() => {
    const lista: ViolacaoCsp[] = [];
    (window as unknown as { __violacoesCsp: ViolacaoCsp[] }).__violacoesCsp = lista;
    window.addEventListener("securitypolicyviolation", (e) => {
      lista.push({
        directive: e.violatedDirective,
        effective: e.effectiveDirective,
        blockedURI: e.blockedURI,
        sourceFile: e.sourceFile,
        lineNumber: e.lineNumber,
        sample: e.sample,
      });
    });
  });

  const consoleErrors: string[] = [];
  const cspConsole: string[] = [];
  const pageErrors: string[] = [];

  page.on("console", (msg) => {
    const texto = msg.text();
    if (/Content Security Policy|violates the following Content Security Policy/i.test(texto)) {
      cspConsole.push(texto);
    }
    if (msg.type() === "error") {
      consoleErrors.push(texto);
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  const lerViolacoesDom = async (): Promise<ViolacaoCsp[]> =>
    page.evaluate(() => (window as unknown as { __violacoesCsp?: ViolacaoCsp[] }).__violacoesCsp ?? []);

  return { consoleErrors, cspConsole, pageErrors, lerViolacoesDom };
}

test.describe("CSP e cabeçalhos de segurança (servindo dist/ com dist/_headers)", () => {
  let servidor: ServidorTeste;

  test.beforeAll(async () => {
    servidor = await iniciarServidorHeaders({ pastaRaiz: PASTA_DIST });
  });

  test.afterAll(async () => {
    await servidor?.fechar();
  });

  test("cabeçalhos HTTP de segurança estão presentes, estritos e sem COEP", async ({ request }) => {
    const resp = await request.get(`${servidor.url}/`);
    expect(resp.status()).toBe(200);
    const h = resp.headers();

    const csp = h["content-security-policy"] ?? "";
    expect(csp, "CSP deve ser aplicada (não apenas Report-Only)").toContain("default-src 'self'");
    expect(h["content-security-policy-report-only"]).toBeUndefined();
    expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toMatch(/script-src [^;]*'sha256-[A-Za-z0-9+/=]+'/);
    expect(csp).toMatch(/style-src-elem [^;]*'sha256-[A-Za-z0-9+/=]+'/);
    expect(csp).not.toMatch(/style-src-elem [^;]*'unsafe-inline'/);
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("img-src 'self' data: blob:");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("object-src 'none'");

    expect(h["strict-transport-security"]).toBe("max-age=31536000; includeSubDomains");
    expect(h["strict-transport-security"]).not.toContain("preload");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toContain("camera=(self)");
    expect(h["permissions-policy"]).toContain("microphone=()");
    expect(h["permissions-policy"]).toContain("geolocation=()");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["cross-origin-opener-policy"]).toBe("same-origin");
    expect(h["cross-origin-embedder-policy"]).toBeUndefined();

    const respSw = await request.get(`${servidor.url}/sw.js`);
    expect(respSw.status()).toBe(200);
    expect(respSw.headers()["cache-control"]).toBe("no-cache");

    const respPyo = await request.get(`${servidor.url}/pyodide/314.0.8/pyodide.mjs`);
    expect(respPyo.status()).toBe(200);
    expect(respPyo.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect(respPyo.headers()["content-security-policy"]).toContain("'wasm-unsafe-eval'");

    const respPdf = await request.get(`${servidor.url}/pdfjs/4.10.38/pdf.min.mjs`);
    expect(respPdf.status()).toBe(200);
    expect(respPdf.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
  });

  test("CSP bloqueia de fato eval (string em setTimeout), script inline e style inline não autorizados, mantendo WebAssembly ativo", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("atlas.boasVindas", "1");
    });
    const coleta = await prepararColetaCsp(page);

    await page.goto(`${servidor.url}/#/`, { waitUntil: "networkidle" });
    expect(await coleta.lerViolacoesDom()).toEqual([]);

    const resultado = await page.evaluate(async () => {
      // setTimeout com string roda no contexto da página (fora da isenção do DevTools/CDP) e exige 'unsafe-eval'.
      setTimeout("window.__evalTeste = true;", 0);

      // Módulo WASM mínimo válido (\0asm v1): deve compilar graças a 'wasm-unsafe-eval'.
      let wasmOk = false;
      try {
        await WebAssembly.compile(new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]));
        wasmOk = true;
      } catch {
        wasmOk = false;
      }

      // Injeta <script> e <style> não autorizados: ambos devem ser bloqueados pela CSP.
      const s = document.createElement("script");
      s.textContent = "window.__xssTeste = true;";
      document.head.appendChild(s);

      const st = document.createElement("style");
      st.textContent = "body { outline: 9px solid red; }";
      document.head.appendChild(st);

      await new Promise((r) => setTimeout(r, 50));

      return {
        wasmOk,
        evalExecutou: Boolean((window as unknown as { __evalTeste?: boolean }).__evalTeste),
        xssExecutou: Boolean((window as unknown as { __xssTeste?: boolean }).__xssTeste),
      };
    });

    expect(resultado.evalExecutou, "avaliação dinâmica por string deve ser bloqueada sem 'unsafe-eval'").toBe(false);
    expect(resultado.wasmOk, "WebAssembly.compile deve funcionar com 'wasm-unsafe-eval'").toBe(true);
    expect(resultado.xssExecutou, "script inline arbitrário não pode executar").toBe(false);

    const violacoes = await coleta.lerViolacoesDom();
    expect(violacoes.some((v) => v.effective === "script-src" && v.blockedURI === "eval")).toBe(true);
    expect(violacoes.some((v) => v.effective === "script-src-elem" && v.blockedURI === "inline")).toBe(true);
    expect(violacoes.some((v) => v.effective === "style-src-elem" && v.blockedURI === "inline")).toBe(true);
  });

  test("caderno confere com Pyodide sob CSP estrita (sem unsafe-eval)", async ({ page, context }) => {
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/)/i, (route) => route.abort());
    await page.addInitScript(() => {
      localStorage.setItem("atlas.boasVindas", "1");
      localStorage.setItem("atlas-caderno:modo", "teclado");
    });
    const coleta = await prepararColetaCsp(page);

    await page.goto(`${servidor.url}/#/caderno?problema=desconto-sucessivo`);
    await expect(page.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", {
      timeout: 120_000,
    });

    const linha1 = page.getByRole("textbox", { name: "Linha 1", exact: true });
    await linha1.fill("250 - 10% de 250 = 225");
    await linha1.press("Enter");
    const linha2 = page.getByRole("textbox", { name: "Linha 2", exact: true });
    await linha2.fill("225 - 5% de 225 = 213,75");
    await linha2.press("Enter");
    const linha3 = page.getByRole("textbox", { name: "Linha 3", exact: true });
    await linha3.fill("R$ 213,75");

    await page.getByRole("button", { name: "Conferir resolução" }).click();
    await expect(page.locator(".caderno-final--ok")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".caderno-final--ok")).toContainText("confere");

    expect(await coleta.lerViolacoesDom(), "violações CSP no DOM em #/caderno").toEqual([]);
    expect(coleta.cspConsole, "erros CSP no console em #/caderno").toEqual([]);
    expect(coleta.consoleErrors, "erros de console em #/caderno").toEqual([]);
    expect(coleta.pageErrors, "exceções não tratadas em #/caderno").toEqual([]);
  });

  test("modo avião (Service Worker offline) confere sob CSP estrita", async ({ page, context }) => {
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/)/i, (route) => route.abort());
    await context.addInitScript(() => {
      localStorage.setItem("atlas.boasVindas", "1");
      localStorage.setItem("atlas-caderno:modo", "teclado");
    });

    await page.goto(`${servidor.url}/#/caderno?problema=desconto-sucessivo`);
    await expect(page.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", {
      timeout: 120_000,
    });
    const swAtivo = await page.evaluate(() => !!navigator.serviceWorker?.controller);
    expect(swAtivo, "Service Worker deve estar ativo sob CSP").toBe(true);
    await page.close();

    await context.setOffline(true);
    const pageOffline = await context.newPage();
    const coleta = await prepararColetaCsp(pageOffline);

    try {
      await pageOffline.goto(`${servidor.url}/#/caderno?problema=desconto-sucessivo`);
      await expect(pageOffline.locator(".caderno-situacao")).not.toContainText("Preparando o verificador", {
        timeout: 60_000,
      });

      const linha1 = pageOffline.getByRole("textbox", { name: "Linha 1", exact: true });
      await linha1.fill("250 - 10% de 250 = 225");
      await linha1.press("Enter");
      const linha2 = pageOffline.getByRole("textbox", { name: "Linha 2", exact: true });
      await linha2.fill("225 - 5% de 225 = 213,75");
      await linha2.press("Enter");
      const linha3 = pageOffline.getByRole("textbox", { name: "Linha 3", exact: true });
      await linha3.fill("R$ 213,75");

      await pageOffline.getByRole("button", { name: "Conferir resolução" }).click();
      await expect(pageOffline.locator(".caderno-final--ok")).toBeVisible({ timeout: 30_000 });
      await expect(pageOffline.locator(".caderno-final--ok")).toContainText("confere");

      expect(await coleta.lerViolacoesDom(), "violações CSP no modo avião").toEqual([]);
      expect(coleta.cspConsole, "erros CSP no console no modo avião").toEqual([]);
      expect(coleta.pageErrors, "exceções no modo avião").toEqual([]);
    } finally {
      await context.setOffline(false);
      await pageOffline.close();
    }
  });

  test("KaTeX renderiza fórmulas em #/conceitos sem erros de CSP", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("atlas.boasVindas", "1");
    });
    const coleta = await prepararColetaCsp(page);

    await page.goto(`${servidor.url}/#/conceitos`, { waitUntil: "networkidle" });
    const cartao = page.locator("#conceito-juros-compostos");
    await expect(cartao.locator(".guia-formula .katex")).toBeVisible();
    await expect(cartao.locator(".guia-formula .katex-html")).toBeVisible();

    // Confere que todas as fórmulas da página foram estilizadas e nenhuma violação CSP ocorreu.
    const formulas = await page.locator(".katex").count();
    expect(formulas).toBeGreaterThan(3);

    expect(await coleta.lerViolacoesDom(), "violações CSP com KaTeX").toEqual([]);
    expect(coleta.cspConsole, "erros CSP no console com KaTeX").toEqual([]);
    expect(coleta.consoleErrors, "erros de console em #/conceitos").toEqual([]);
    expect(coleta.pageErrors, "exceções em #/conceitos").toEqual([]);
  });

  test("#/provas carrega pdf.js local com PDF real e Pyodide+ANTLR sem violações de CSP", async ({ page, context }) => {
    const pedidosExternos: string[] = [];
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/)/i, (route) => {
      pedidosExternos.push(route.request().url());
      return route.abort();
    });
    await page.addInitScript(() => {
      localStorage.setItem("atlas.boasVindas", "1");
    });
    const coleta = await prepararColetaCsp(page);

    const recursosPdfJs: string[] = [];
    page.on("response", (res) => {
      if (res.url().includes("/pdfjs/") && res.status() === 200) {
        recursosPdfJs.push(res.url());
      }
    });

    await page.goto(`${servidor.url}/#/provas`, { waitUntil: "networkidle" });
    await page.getByLabel("Senha da correção de provas").fill("teste-csp");

    const pdfGabarito = criarPdfMinimo("Questao 1: 250 - 10% = 225");
    const pdfAluno = criarPdfMinimo("Resolucao: 250 * 0.9 = 225");
    const arquivos = page.locator('input[type="file"]');
    await arquivos.nth(0).setInputFiles({ name: "gabarito.pdf", mimeType: "application/pdf", buffer: pdfGabarito });
    await arquivos.nth(1).setInputFiles({ name: "aluno.pdf", mimeType: "application/pdf", buffer: pdfAluno });

    await page.getByRole("button", { name: "Pré-corrigir" }).click();

    // Confere que pdf.js local preparou os PDFs (log de páginas) e provasWorker chegou ao servidor (503 tratado).
    await expect(page.locator(".provas-log")).toContainText("Gabarito: 1 página(s). Aluno: 1 página(s).", {
      timeout: 30_000,
    });
    const alerta = page.locator(".provas-falha[role='alert']");
    await expect(alerta).toBeVisible({ timeout: 150_000 });
    await expect(alerta).toContainText("A correção de provas não está disponível neste endereço agora.");

    expect(pedidosExternos, "#/provas não pode fazer pedidos externos").toEqual([]);
    expect(recursosPdfJs.some((u) => u.endsWith("/pdf.min.mjs")), "pdf.min.mjs local deve carregar").toBe(true);
    expect(recursosPdfJs.some((u) => u.endsWith("/pdf.worker.min.mjs")), "pdf.worker.min.mjs local deve carregar").toBe(
      true,
    );
    expect(await coleta.lerViolacoesDom(), "violações CSP em #/provas com PDF real").toEqual([]);
    expect(coleta.cspConsole, "erros CSP no console em #/provas com PDF real").toEqual([]);
    expect(coleta.pageErrors, "exceções em #/provas").toEqual([]);
  });

  test("câmera só é acionada ao clicar no botão Foto (nunca ao carregar o caderno)", async ({ browser }) => {
    const servidorComFoto = await iniciarServidorHeaders({
      pastaRaiz: PASTA_DIST,
      estadoIa: { leitura: true, dicaGerada: false, teste: false, foto: true },
    });

    const context = await browser.newContext();
    const page = await context.newPage();

    try {
      await page.addInitScript(() => {
        localStorage.setItem("atlas.boasVindas", "1");
        (window as unknown as { __chamadasCamera: number }).__chamadasCamera = 0;
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
          navigator.mediaDevices.getUserMedia = (...args) => {
            (window as unknown as { __chamadasCamera: number }).__chamadasCamera++;
            return original(...args);
          };
        }
      });
      const coleta = await prepararColetaCsp(page);

      let seletorAberto = 0;
      page.on("filechooser", () => {
        seletorAberto++;
      });

      await page.goto(`${servidorComFoto.url}/#/caderno?problema=desconto-sucessivo`, { waitUntil: "networkidle" });
      const botaoFoto = page.locator("label.caderno-foto");
      await expect(botaoFoto).toBeVisible();

      const inputFoto = botaoFoto.locator('input[type="file"]');
      await expect(inputFoto).toHaveAttribute("accept", "image/*");
      await expect(inputFoto).toHaveAttribute("capture", "environment");

      // Antes de clicar: nenhuma chamada à câmera nem abertura automática de seletor.
      const chamadasAntes = await page.evaluate(
        () => (window as unknown as { __chamadasCamera: number }).__chamadasCamera,
      );
      expect(chamadasAntes).toBe(0);
      expect(seletorAberto).toBe(0);

      // Somente ao clicar no botão Foto o navegador abre o seletor/câmera.
      const [fileChooser] = await Promise.all([page.waitForEvent("filechooser"), botaoFoto.click()]);
      expect(fileChooser).toBeTruthy();
      expect(seletorAberto).toBe(1);

      expect(await coleta.lerViolacoesDom(), "violações CSP no botão Foto").toEqual([]);
      expect(coleta.cspConsole, "erros CSP no botão Foto").toEqual([]);
      expect(coleta.consoleErrors, "erros de console no botão Foto").toEqual([]);
      expect(coleta.pageErrors, "exceções no botão Foto").toEqual([]);
    } finally {
      await context.close();
      await servidorComFoto.fechar();
    }
  });

  test("todas as rotas do modo demonstração carregam sem erros de CSP", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("atlas.boasVindas", "1");
    });
    const coleta = await prepararColetaCsp(page);

    // 1. Ativa o modo demonstração como direção e percorre o roteiro guiado.
    await page.goto(`${servidor.url}/#/demonstracao`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Entrar como direção/i }).click();
    await expect(page).toHaveURL(/#\/escola/);
    await expect(page.locator("main")).toBeVisible();

    const rotasDirecao = [
      "#/",
      "#/comecar",
      "#/problemas",
      "#/conceitos",
      "#/provas",
      "#/demonstracao",
      "#/entrar",
      "#/escola",
      "#/escola?passo=0",
      "#/escola/importar",
      "#/escola/turma?id=demo-t1",
      "#/escola/atividade?id=demo-at1",
      "#/escola/painel?id=demo-at1",
      "#/escola/habilidades",
      "#/escola/habilidades?turma=demo-t1",
    ];

    for (const rota of rotasDirecao) {
      await page.goto(`${servidor.url}/${rota}`, { waitUntil: "networkidle" });
      await expect(page.locator("main"), `main visível em ${rota}`).toBeVisible();
    }

    // 2. Entra como aluno na demonstração e percorre as rotas do aluno (incluindo caderno de atividade).
    await page.goto(`${servidor.url}/#/aluno/entrar`, { waitUntil: "networkidle" });
    await page.fill("#codigo-aluno", "K4P97RXH");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.locator(".aluno-atividades")).toBeVisible({ timeout: 15_000 });

    await page.goto(`${servidor.url}/#/aluno/atividade?id=demo-at1`, { waitUntil: "networkidle" });
    await expect(page.locator(".aluno-questoes")).toBeVisible({ timeout: 15_000 });

    await page.goto(`${servidor.url}/#/caderno?atividade=demo-at1&questao=demo-q1`, { waitUntil: "networkidle" });
    await expect(page.locator("main")).toBeVisible();

    expect(await coleta.lerViolacoesDom(), "violações CSP nas rotas da demonstração").toEqual([]);
    expect(coleta.cspConsole, "erros CSP no console nas rotas da demonstração").toEqual([]);
    expect(coleta.consoleErrors, "erros de console nas rotas da demonstração").toEqual([]);
    expect(coleta.pageErrors, "exceções nas rotas da demonstração").toEqual([]);
  });
});

test.describe("Site institucional (raiz do repositório com _headers da raiz)", () => {
  let servidorSite: ServidorTeste;

  test.beforeAll(async () => {
    servidorSite = await iniciarServidorHeaders({ pastaRaiz: RAIZ_REPO });
  });

  test.afterAll(async () => {
    await servidorSite?.fechar();
  });

  test("index.html e obrigado.html carregam sob CSP estrita sem erros", async ({ page, request }) => {
    const resp = await request.get(`${servidorSite.url}/`);
    expect(resp.status()).toBe(200);
    const h = resp.headers();
    expect(h["content-security-policy"]).toContain("default-src 'self'");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["strict-transport-security"]).toBe("max-age=31536000; includeSubDomains");
    expect(h["permissions-policy"]).toContain("camera=()");
    expect(h["cross-origin-opener-policy"]).toBe("same-origin");
    expect(h["cross-origin-embedder-policy"]).toBeUndefined();

    const coleta = await prepararColetaCsp(page);
    await page.goto(`${servidorSite.url}/`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.goto(`${servidorSite.url}/obrigado.html`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    expect(await coleta.lerViolacoesDom(), "violações CSP no site institucional").toEqual([]);
    expect(coleta.cspConsole, "erros CSP no site institucional").toEqual([]);
    expect(coleta.consoleErrors, "erros de console no site institucional").toEqual([]);
    expect(coleta.pageErrors, "exceções no site institucional").toEqual([]);
  });
});
