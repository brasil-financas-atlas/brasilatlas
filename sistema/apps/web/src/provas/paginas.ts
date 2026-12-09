/* Prepara as páginas no próprio aparelho: PDF (pelo pdf.js) ou fotos viram imagens de até 1600 px no
   lado maior; num PDF digital, o texto de cada página vai junto (o pipeline usa para achar as questões). */
import type { Pagina } from "./tipos";

declare const __PDFJS_VERSAO__: string | undefined;

export const PDFJS_VERSAO = typeof __PDFJS_VERSAO__ === "string" ? __PDFJS_VERSAO__ : "4.10.38";
export const URL_PDFJS = `/pdfjs/${PDFJS_VERSAO}/`;
const LADO_MAIOR = 1600;
export const MAX_PAGINAS = 20;

interface PdfJs {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(fonte: { data: ArrayBuffer }): {
    promise: Promise<{
      numPages: number;
      getPage(n: number): Promise<{
        getViewport(o: { scale: number }): { width: number; height: number };
        render(o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }): { promise: Promise<void> };
        getTextContent(): Promise<{ items: { str?: string; hasEOL?: boolean }[] }>;
      }>;
    }>;
  };
}

let pdfjs: Promise<PdfJs> | null = null;

/** Carrega o pdf.js local uma vez sob demanda; se falhar, limpa o cache para permitir nova tentativa. */
export function carregarPdfJs(
  importar: () => Promise<PdfJs> = () => import(/* @vite-ignore */ `${URL_PDFJS}pdf.min.mjs`),
): Promise<PdfJs> {
  if (!pdfjs) {
    pdfjs = importar()
      .then((m) => {
        m.GlobalWorkerOptions.workerSrc = `${URL_PDFJS}pdf.worker.min.mjs`;
        return m;
      })
      .catch((erro: unknown) => {
        pdfjs = null;
        throw erro;
      });
  }
  return pdfjs;
}

/** Limpa o cache do pdf.js (usado em testes). */
export function limparCachePdfJs() {
  pdfjs = null;
}

function tela(largura: number, altura: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(largura));
  c.height = Math.max(1, Math.round(altura));
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Este aparelho não conseguiu preparar as páginas.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  return { c, ctx };
}

async function paginasDoPdf(arquivo: File): Promise<Pagina[]> {
  const lib = await carregarPdfJs();
  const doc = await lib.getDocument({ data: await arquivo.arrayBuffer() }).promise;
  if (doc.numPages > MAX_PAGINAS) throw new Error(`O PDF tem ${doc.numPages} páginas; o limite é ${MAX_PAGINAS}.`);
  const out: Pagina[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pagina = await doc.getPage(n);
    const base = pagina.getViewport({ scale: 1 });
    const escala = LADO_MAIOR / Math.max(base.width, base.height);
    const vista = pagina.getViewport({ scale: escala });
    const { c, ctx } = tela(vista.width, vista.height);
    await pagina.render({ canvasContext: ctx, viewport: vista }).promise;
    const conteudo = await pagina.getTextContent();
    const texto = conteudo.items.map((i) => (i.str ?? "") + (i.hasEOL ? "\n" : " ")).join("").trim();
    out.push({ imagem: c.toDataURL("image/png"), texto, largura: base.width, altura: base.height });
  }
  return out;
}

async function paginaDaFoto(arquivo: File): Promise<Pagina> {
  const bitmap = await createImageBitmap(arquivo);
  const k = Math.min(1, LADO_MAIOR / Math.max(bitmap.width, bitmap.height));
  const { c, ctx } = tela(bitmap.width * k, bitmap.height * k);
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return { imagem: c.toDataURL("image/jpeg", 0.85), texto: "", largura: c.width, altura: c.height };
}

/** Os arquivos escolhidos (um PDF, ou várias fotos na ordem escolhida) viram a lista de páginas. */
export async function prepararPaginas(arquivos: File[]): Promise<Pagina[]> {
  const paginas: Pagina[] = [];
  for (const a of arquivos) {
    if (a.type === "application/pdf" || a.name.toLowerCase().endsWith(".pdf")) paginas.push(...(await paginasDoPdf(a)));
    else if (a.type.startsWith("image/")) paginas.push(await paginaDaFoto(a));
    else throw new Error(`"${a.name}" não é PDF nem foto.`);
    if (paginas.length > MAX_PAGINAS) throw new Error(`São mais de ${MAX_PAGINAS} páginas; mande uma prova por vez.`);
  }
  return paginas;
}
