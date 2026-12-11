/*
 * Modelo linear de um mercado, sem React, para o desenho de oferta e demanda.
 *
 * Demanda: P = A - bd (Q - sd)        Oferta (custo marginal privado): P = C + bo (Q - so)
 * sd e so deslocam as curvas para a direita (aumento) ou esquerda (queda), em unidades de quantidade.
 * Imposto t por unidade, pago pelo vendedor (t < 0 é subsídio). Externalidade e por unidade produzida.
 */

export const A = 9;
export const C = 1;

export interface EstadoMercado {
  sd: number;
  so: number;
  bd: number;
  bo: number;
  t: number;
  teto: number | null;
  piso: number | null;
  ext: number;
  /** Imposto de Pigou igual ao custo externo. */
  pigou: boolean;
  mono: boolean;
}

export const NEUTRO: EstadoMercado = { sd: 0, so: 0, bd: 0.8, bo: 0.8, t: 0, teto: null, piso: null, ext: 0, pigou: false, mono: false };

export const demanda = (e: Pick<EstadoMercado, "sd" | "bd">, q: number) => A - e.bd * (q - e.sd);
export const oferta = (e: Pick<EstadoMercado, "so" | "bo">, q: number) => C + e.bo * (q - e.so);
/** Quantidade demandada a um preço. */
export const qDemandada = (e: Pick<EstadoMercado, "sd" | "bd">, p: number) => e.sd + (A - p) / e.bd;
/** Quantidade ofertada a um preço recebido pelo vendedor. */
export const qOfertada = (e: Pick<EstadoMercado, "so" | "bo">, p: number) => e.so + (p - C) / e.bo;

export interface Resultado {
  /** Equilíbrio sem imposto, controle nem poder de mercado. */
  qLivre: number;
  pLivre: number;
  /** O que de fato é negociado. */
  q: number;
  /** Preço pago pelo comprador e recebido pelo vendedor. */
  pComprador: number;
  pVendedor: number;
  /** Falta (preço máximo) ou sobra (preço mínimo), em quantidade. */
  falta: number;
  sobra: number;
  excedenteConsumidor: number;
  excedenteProdutor: number;
  /** Arrecadação (positiva) ou gasto com subsídio (negativo). */
  arrecadacao: number;
  /** Custo externo total, pago por quem não está no mercado. */
  custoExterno: number;
  /** Perda de bem-estar total em relação ao ótimo social. */
  pesoMorto: number;
  /** Quantidade que maximiza o bem-estar de toda a sociedade (com o custo externo). */
  qOtima: number;
}

const max0 = (x: number) => Math.max(0, x);

export function resolver(e: EstadoMercado): Resultado {
  const den = e.bd + e.bo;
  const base = A - C + e.bd * e.sd + e.bo * e.so;
  const qLivre = max0(base / den);
  const pLivre = demanda(e, qLivre);
  const imposto = e.t + (e.pigou ? e.ext : 0);
  const qOtima = max0((base - e.ext) / den);

  let q: number;
  let pComprador: number;
  let pVendedor: number;
  let falta = 0;
  let sobra = 0;

  if (e.mono) {
    // Receita marginal: (A + bd sd) - 2 bd Q. Iguala ao custo marginal (a oferta).
    q = max0(base / (2 * e.bd + e.bo));
    pComprador = demanda(e, q);
    pVendedor = pComprador;
  } else if (e.teto !== null && e.teto < pLivre) {
    pComprador = e.teto;
    pVendedor = e.teto;
    const qs = max0(qOfertada(e, e.teto));
    const qd = max0(qDemandada(e, e.teto));
    q = Math.min(qs, qd);
    falta = max0(qd - qs);
  } else if (e.piso !== null && e.piso > pLivre) {
    pComprador = e.piso;
    pVendedor = e.piso;
    const qs = max0(qOfertada(e, e.piso));
    const qd = max0(qDemandada(e, e.piso));
    q = Math.min(qs, qd);
    sobra = max0(qs - qd);
  } else {
    q = max0((base - imposto) / den);
    pComprador = demanda(e, q);
    pVendedor = pComprador - imposto;
  }

  // Excedentes como integrais das retas entre 0 e q (áreas de trapézio).
  const dMedia = (demanda(e, 0) + demanda(e, q)) / 2;
  const sMedia = (oferta(e, 0) + oferta(e, q)) / 2;
  const excedenteConsumidor = (dMedia - pComprador) * q;
  const excedenteProdutor = (pVendedor - sMedia) * q;
  const arrecadacao = (pComprador - pVendedor) * q;
  const custoExterno = e.ext * q;

  // Bem-estar total = valor para quem compra - custo privado - custo externo, de 0 a q.
  const bemEstar = (qq: number) => {
    const d = ((demanda(e, 0) + demanda(e, qq)) / 2) * qq;
    const s = ((oferta(e, 0) + oferta(e, qq)) / 2) * qq;
    return d - s - e.ext * qq;
  };
  const pesoMorto = max0(bemEstar(qOtima) - bemEstar(q));

  return { qLivre, pLivre, q, pComprador, pVendedor, falta, sobra, excedenteConsumidor, excedenteProdutor, arrecadacao, custoExterno, pesoMorto, qOtima };
}

export type FamiliaMercado = "deslocar" | "imposto" | "controle" | "externalidade" | "monopolio";

/** Estado inicial e grupo de controles de cada ação da lista fechada. */
export function presetMercado(acao: string): { estado: EstadoMercado; familia: FamiliaMercado } {
  const e = { ...NEUTRO };
  switch (acao) {
    case "demanda_aumenta":
      return { estado: { ...e, sd: 2 }, familia: "deslocar" };
    case "demanda_diminui":
      return { estado: { ...e, sd: -2 }, familia: "deslocar" };
    case "oferta_aumenta":
      return { estado: { ...e, so: 2 }, familia: "deslocar" };
    case "oferta_diminui":
      return { estado: { ...e, so: -2 }, familia: "deslocar" };
    case "imposto":
      return { estado: { ...e, t: 2 }, familia: "imposto" };
    case "subsidio":
      return { estado: { ...e, t: -1.5 }, familia: "imposto" };
    case "preco_maximo":
      return { estado: { ...e, teto: 3.5 }, familia: "controle" };
    case "preco_minimo":
      return { estado: { ...e, piso: 6.5 }, familia: "controle" };
    case "externalidade_negativa":
      return { estado: { ...e, ext: 2 }, familia: "externalidade" };
    case "monopolio":
      return { estado: { ...e, mono: true }, familia: "monopolio" };
    default:
      return { estado: e, familia: "deslocar" };
  }
}
