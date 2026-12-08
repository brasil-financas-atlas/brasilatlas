/* Tinta da folha pautada: traços, linhas da pauta e desenho. Sem React, para testar sozinho.

   Cada ponto guarda x em pixels (a partir da borda esquerda da folha) e y em LINHAS da pauta
   (2,5 = metade da terceira linha). Assim, trocar a altura das linhas, apagar ou inserir uma
   linha no modo teclado não desalinha a tinta do texto. */

export interface Ponto {
  x: number;
  /** Posição vertical em linhas da pauta. */
  y: number;
  /** Pressão de 0 a 1 (0,5 quando o aparelho não informa). */
  p: number;
}

export interface Traco {
  pts: Ponto[];
}

export const ALTURA_NORMAL = 86;
export const ALTURA_GRANDE = 130;
export const MIN_LINHAS = 8;
export const RAIO_BORRACHA = 14;

/** Linha da pauta de um traço: pela altura média, para um símbolo alto que cruza a pauta ficar numa linha só. */
export function linhaDoTraco(t: Traco, total = Infinity): number {
  let min = Infinity;
  let max = -Infinity;
  for (const p of t.pts) {
    if (p.y < min) min = p.y;
    if (p.y > max) max = p.y;
  }
  const linha = Math.floor((min + max) / 2);
  return Math.max(0, Math.min(total - 1, linha));
}

/** Tira os traços que a borracha toca (o traço inteiro, como nos apps de anotação). */
export function apagarEm(tracos: Traco[], x: number, yPx: number, altura: number, raio = RAIO_BORRACHA): Traco[] {
  const r2 = raio * raio;
  return tracos.filter((t) => !t.pts.some((p) => (p.x - x) ** 2 + (p.y * altura - yPx) ** 2 < r2));
}

/** Quantas linhas a folha mostra: sempre duas livres depois da última escrita, e pelo menos MIN_LINHAS. */
export function linhasDaFolha(tracos: Traco[], textos: number, limite: number): number {
  let ultima = textos - 1;
  for (const t of tracos) ultima = Math.max(ultima, linhaDoTraco(t));
  return Math.min(limite, Math.max(MIN_LINHAS, ultima + 3));
}

export function tracosPorLinha(tracos: Traco[], total: number): Traco[][] {
  const porLinha: Traco[][] = Array.from({ length: total }, () => []);
  for (const t of tracos) porLinha[linhaDoTraco(t, total)]!.push(t);
  return porLinha;
}

/** Assinatura da tinta de uma linha: muda quando algo é escrito ou apagado nela. */
export function assinatura(tracos: Traco[]): string {
  return tracos.map((t) => `${t.pts.length}@${t.pts[0]!.x.toFixed(1)},${t.pts[0]!.y.toFixed(3)}`).join(";");
}

/** Apagar a linha i no modo teclado: a tinta dela some e a de baixo sobe uma linha. */
export function removerLinha(tracos: Traco[], i: number): Traco[] {
  return tracos
    .filter((t) => linhaDoTraco(t) !== i)
    .map((t) => (linhaDoTraco(t) > i ? { pts: t.pts.map((p) => ({ ...p, y: p.y - 1 })) } : t));
}

/** Nova linha depois da i no modo teclado: a tinta de baixo desce uma linha. */
export function inserirLinhaDepois(tracos: Traco[], i: number): Traco[] {
  return tracos.map((t) => (linhaDoTraco(t) > i ? { pts: t.pts.map((p) => ({ ...p, y: p.y + 1 })) } : t));
}

/** Largura do traço pela pressão. */
export const largura = (p: number) => 1.6 + 1.8 * p;

/** Desenha um traço inteiro com curvas pelos pontos médios (tinta lisa, sem quebras de reta). */
export function desenharTraco(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  t: Traco,
  altura: number,
  cor: string,
  escala = 1,
  origem = { x: 0, y: 0 },
  larguraFixa?: number,
) {
  const p = t.pts;
  const X = (q: Ponto) => (q.x - origem.x) * escala;
  const Y = (q: Ponto) => (q.y * altura - origem.y) * escala;
  const w = (q: Ponto) => (larguraFixa ?? largura(q.p)) * escala;
  ctx.strokeStyle = cor;
  ctx.fillStyle = cor;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const primeiro = p[0];
  if (!primeiro) return;
  if (p.length === 1) {
    ctx.beginPath();
    ctx.arc(X(primeiro), Y(primeiro), w(primeiro) / 2 + 0.4 * escala, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  let mx = X(primeiro);
  let my = Y(primeiro);
  for (let i = 1; i < p.length - 1; i++) {
    const b = p[i]!;
    const c = p[i + 1]!;
    const nx = (X(b) + X(c)) / 2;
    const ny = (Y(b) + Y(c)) / 2;
    ctx.lineWidth = w(b);
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.quadraticCurveTo(X(b), Y(b), nx, ny);
    ctx.stroke();
    mx = nx;
    my = ny;
  }
  const ultimo = p[p.length - 1]!;
  ctx.lineWidth = w(ultimo);
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.lineTo(X(ultimo), Y(ultimo));
  ctx.stroke();
}

/** Imagem de uma linha para a leitura de letra: tinta preta uniforme em fundo branco, recortada na tinta. */
export async function imagemDaLinha(tracos: Traco[], altura: number): Promise<Blob | null> {
  if (!tracos.length) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const t of tracos)
    for (const p of t.pts) {
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y * altura);
      y1 = Math.max(y1, p.y * altura);
    }
  const margem = 16;
  const w = x1 - x0 + 2 * margem;
  const h = y1 - y0 + 2 * margem;
  const escala = Math.min(2.5, 160 / h);
  const largura = Math.max(32, Math.round(w * escala));
  const alturaPx = Math.max(32, Math.round(h * escala));
  const origem = { x: x0 - margem, y: y0 - margem };
  if (typeof OffscreenCanvas !== "undefined") {
    const c = new OffscreenCanvas(largura, alturaPx);
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, largura, alturaPx);
    for (const t of tracos) desenharTraco(ctx, t, altura, "#000", escala, origem, 2.6);
    return c.convertToBlob({ type: "image/png" });
  }
  const c = document.createElement("canvas");
  c.width = largura;
  c.height = alturaPx;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, largura, alturaPx);
  for (const t of tracos) desenharTraco(ctx, t, altura, "#000", escala, origem, 2.6);
  return new Promise((ok) => c.toBlob((b) => ok(b), "image/png"));
}

/** Tinta guardada neste aparelho (nunca vai para o servidor). Números arredondados para caber no armazenamento. */
export function paraGuardarTinta(tracos: Traco[]): number[][] {
  return tracos.map((t) => t.pts.flatMap((p) => [Math.round(p.x * 10) / 10, Math.round(p.y * 1000) / 1000, Math.round(p.p * 100) / 100]));
}

export function lerTintaGuardada(dados: unknown): Traco[] {
  if (!Array.isArray(dados)) return [];
  const tracos: Traco[] = [];
  for (const d of dados) {
    if (!Array.isArray(d) || d.length < 3 || d.length % 3 !== 0) continue;
    const pts: Ponto[] = [];
    for (let i = 0; i < d.length; i += 3) {
      const [x, y, p] = [d[i], d[i + 1], d[i + 2]];
      if (typeof x !== "number" || typeof y !== "number" || typeof p !== "number") break;
      pts.push({ x, y, p });
    }
    if (pts.length) tracos.push({ pts });
  }
  return tracos;
}
