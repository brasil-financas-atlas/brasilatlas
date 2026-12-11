/*
 * Captura das aulas (passo 2 do LEIA-ME.md). Cole no console do navegador com http://127.0.0.1:8765/ aberto
 * (o espelho.mjs rodando). Abre cada aula de Matemática e Finanças no próprio site antigo, espera o texto,
 * as fórmulas e os diagramas ficarem prontos e manda o HTML de cada bloco para o espelho gravar.
 * Leva uns 3 minutos para as 55 aulas. O progresso aparece no console.
 */
(async () => {
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const ROTA_AULA = /^#\/(matematica|financas)\/modulo-[^/]+\/aula-[^/?#]+$/;

  async function rotasDaTrilha(trilha) {
    location.hash = `#/${trilha}`;
    await esperar(1500);
    const hrefs = [...document.querySelectorAll('a[href*="/aula-"]')].map((a) => a.getAttribute("href"));
    return [...new Set(hrefs.filter((h) => ROTA_AULA.test(h)))].map((h) => h.slice(2));
  }

  async function capturar(rota) {
    location.hash = `#/${rota}`;
    let corpo = null;
    let ultimo = -1;
    let estavel = 0;
    for (let i = 0; i < 60; i++) {
      await esperar(250);
      corpo = document.querySelector(".bfa-markdown-body");
      if (!corpo || !document.querySelector("main h1")) continue;
      const diagramasPendentes = corpo.querySelectorAll(".mermaid-target:not(:has(svg))").length;
      const n = corpo.innerHTML.length;
      if (n === ultimo && diagramasPendentes === 0) {
        if (++estavel >= 4) break;
      } else estavel = 0;
      ultimo = n;
    }
    if (!corpo) throw new Error(`sem texto em ${rota}`);
    // Cada bloco editável do painel vira um item; o invólucro de edição fica de fora.
    const blocos = [...corpo.children].map((w) => {
      const c = w.querySelector(".bfa-editable-content > div");
      return c ? c.innerHTML : w.innerHTML;
    });
    const videos = [...document.querySelectorAll("main iframe, main video")].map((v) => v.src || v.currentSrc).filter(Boolean);
    const titulo = document.querySelector("main h1")?.textContent ?? "";
    const dados = { arquivo: rota.replace(/\//g, "--"), rota, titulo, videos, blocos, capturadoEm: new Date().toISOString() };
    const r = await fetch("/salvar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(dados) });
    if (!r.ok) throw new Error(`o espelho recusou ${rota}: ${r.status}`);
    return blocos.length;
  }

  const rotas = [...(await rotasDaTrilha("matematica")), ...(await rotasDaTrilha("financas"))];
  console.log(`Capturando ${rotas.length} aulas...`);
  const falhas = [];
  for (const [i, rota] of rotas.entries()) {
    try {
      const n = await capturar(rota);
      console.log(`${i + 1}/${rotas.length} ${rota}: ${n} blocos`);
    } catch (erro) {
      falhas.push(rota);
      console.error(String(erro));
    }
  }
  console.log(falhas.length ? `Terminou com ${falhas.length} falhas: ${falhas.join(", ")}` : "Terminou sem falhas. Agora rode gerar.mjs.");
})();
