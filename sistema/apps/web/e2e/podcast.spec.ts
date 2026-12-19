import { expect, test, type Page } from "@playwright/test";

/*
 * Estudar ouvindo: a aula vira podcast (Bia e Téo) para quem pode usar IA, e é lida em voz alta para os outros.
 * A voz do navegador é trocada por uma falsa que só anota o que falaria.
 */

function perfil(page: Page, ano: string, formato = "ouvir") {
  return page.addInitScript(
    ([a, f]) => {
      localStorage.setItem("atlas.boasVindas", "1");
      localStorage.setItem(
        "atlas.perguntas.respostas",
        JSON.stringify({ entrada: { versao: 6, perfil: { ano: a, formato: f }, diagnostico: [] }, resultado: [], acertos: 0, total: 0, enviada: false }),
      );
      const falado: string[] = [];
      (window as unknown as { falado: string[] }).falado = falado;
      const voz = {
        speak: (u: SpeechSynthesisUtterance) => {
          falado.push(u.text);
          setTimeout(() => u.onend?.(new Event("end") as SpeechSynthesisEvent), 30);
        },
        cancel: () => {},
        getVoices: () => [],
      };
      Object.defineProperty(window, "speechSynthesis", { value: voz, configurable: true });
    },
    [ano, formato],
  );
}

const roteiro = {
  titulo: "Frações sem mistério",
  falas: Array.from({ length: 8 }, (_, i) => ({ quem: i % 2 ? "Téo" : "Bia", texto: `Fala ${i + 1}: um quarto é vinte e cinco por cento.` })),
};

test("ensino médio: a aula vira podcast com o roteiro na tela", async ({ page }) => {
  await perfil(page, "2em");
  await page.route("**/v1/caderno/ia", (r) => r.fulfill({ json: { leitura: false, dicaGerada: true, teste: false, foto: false, fotoQuestao: false, tutor: true } }));
  let pedido: unknown = null;
  await page.route("**/v1/aula/podcast", (r) => {
    pedido = r.request().postDataJSON();
    return r.fulfill({ json: { roteiro } });
  });
  await page.goto("/#/trilha-brhsic/aula?id=mat-1-02", { waitUntil: "networkidle" });
  const ouvir = page.getByRole("region", { name: "Estudar ouvindo" });
  await expect(ouvir).toContainText("Você disse que prefere ouvir.");
  await ouvir.getByRole("button", { name: "Ouvir como podcast" }).click();
  await expect(page.getByRole("heading", { name: "Frações sem mistério" })).toBeVisible();
  expect(pedido).toMatchObject({ aula: "mat-1-02", ano: "2em" });
  await expect(page.getByText("Roteiro do episódio")).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { falado: string[] }).falado.length)).toBeGreaterThan(3);
});

test("6º ao 9º ano: sem IA, a aula é lida como está", async ({ page }) => {
  await perfil(page, "8ef", "aulas");
  let chamouPodcast = false;
  await page.route("**/v1/aula/podcast", (r) => {
    chamouPodcast = true;
    return r.fulfill({ json: { roteiro: null } });
  });
  await page.goto("/#/trilha-brhsic/aula?id=mat-1-02", { waitUntil: "networkidle" });
  const ouvir = page.getByRole("region", { name: "Estudar ouvindo" });
  await expect(ouvir.getByRole("button", { name: "Ouvir como podcast" })).toHaveCount(0);
  await page.locator(".aula-texto").waitFor();
  await ouvir.getByRole("button", { name: "Ouvir a aula" }).click();
  await expect(page.getByText("Trechos da aula")).toBeVisible();
  expect(chamouPodcast).toBe(false);
});
