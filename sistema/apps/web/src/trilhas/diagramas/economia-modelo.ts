/*
 * Contas dos desenhos das aulas novas da OBECON (módulos 1, 2, 6, 7, 8 e 9). Funções puras: os desenhos só
 * desenham o que sai daqui, e os testes conferem que os números do texto das aulas batem com estes.
 */

/* ---------- Fronteira de possibilidades de produção ---------- */

/** Fronteira curva (um quarto de elipse): quanto de Y dá para fazer quando se faz x de X. */
export const fronteiraY = (x: number, xMax: number, yMax: number) => (x >= xMax ? 0 : yMax * Math.sqrt(1 - (x / xMax) ** 2));

/** Custo de oportunidade de mais uma unidade de X, em unidades de Y (inclinação da fronteira, em valor absoluto). */
export function custoMarginal(x: number, xMax: number, yMax: number): number {
  const y = fronteiraY(x, xMax, yMax);
  return y <= 0 ? Infinity : (yMax * yMax * x) / (xMax * xMax * y);
}

/** Vantagem comparativa: quem produz o quê num dia de trabalho. */
export interface Produtor {
  nome: string;
  /** Quanto faz de A se passar o dia todo em A. */
  a: number;
  /** Quanto faz de B se passar o dia todo em B. */
  b: number;
}

/** Custo de oportunidade de 1 unidade de B, medido em A. */
export const custoDeB = (p: Produtor) => p.a / p.b;

/** Sem troca, cada um divide o dia ao meio. Com troca, cada um faz só aquilo em que tem o menor custo. */
export function comparar(p1: Produtor, p2: Produtor) {
  const sem = { a: p1.a / 2 + p2.a / 2, b: p1.b / 2 + p2.b / 2 };
  // Quem tem o menor custo de oportunidade em B se especializa em B.
  const [emB, emA] = custoDeB(p1) <= custoDeB(p2) ? [p1, p2] : [p2, p1];
  const com = { a: emA.a, b: emB.b };
  return { sem, com, emA: emA.nome, emB: emB.nome };
}

/* ---------- Elasticidade ---------- */

/** Demanda das aulas: Q = 100 - 10P, com P de 0 a 10. */
export const quantidadeDemandada = (p: number) => Math.max(0, 100 - 10 * p);
export const receita = (p: number) => p * quantidadeDemandada(p);
/** Elasticidade-preço no ponto, em valor absoluto: (dQ/dP) * P / Q. */
export const elasticidadePonto = (p: number) => {
  const q = quantidadeDemandada(p);
  return q <= 0 ? Infinity : (10 * p) / q;
};
export const classificarElasticidade = (e: number) => (Math.abs(e - 1) < 0.02 ? "unitária" : e > 1 ? "elástica" : "inelástica");

/* ---------- Experimento: escolha própria contra sorteio ---------- */

/**
 * 200 alunos; metade é motivada. Nota = 60 + 10 se motivado + 5 se fez o reforço (o efeito verdadeiro do reforço é 5).
 * Na escolha própria, 80% dos motivados e 20% dos outros entram no reforço. No sorteio, metade de cada grupo entra.
 */
export const EFEITO_REAL = 5;
export function experimento(modo: "escolha_propria" | "sorteio") {
  const fracMotivadosNoReforco = modo === "sorteio" ? 0.5 : 0.8;
  const fracOutrosNoReforco = modo === "sorteio" ? 0.5 : 0.2;
  const motivados = 100;
  const outros = 100;
  const reforco = { motivados: motivados * fracMotivadosNoReforco, outros: outros * fracOutrosNoReforco };
  const controle = { motivados: motivados - reforco.motivados, outros: outros - reforco.outros };
  const media = (g: { motivados: number; outros: number }, fezReforco: boolean) =>
    60 + (10 * g.motivados) / (g.motivados + g.outros) + (fezReforco ? EFEITO_REAL : 0);
  const mReforco = media(reforco, true);
  const mControle = media(controle, false);
  return { reforco, controle, mReforco, mControle, diferenca: mReforco - mControle };
}

/* ---------- Mercado de trabalho ---------- */

export interface Trabalho {
  /** Milhões de pessoas em idade de trabalhar (14 anos ou mais). */
  idade: number;
  ocupados: number;
  desocupados: number;
}
export const forcaDeTrabalho = (t: Trabalho) => t.ocupados + t.desocupados;
export const taxaDesocupacao = (t: Trabalho) => t.desocupados / forcaDeTrabalho(t);
export const taxaParticipacao = (t: Trabalho) => forcaDeTrabalho(t) / t.idade;
/** Números redondos, na ordem de grandeza do Brasil (PNAD Contínua). */
export const TRABALHO_BASE: Trabalho = { idade: 175, ocupados: 100, desocupados: 8 };
/** 2 milhões de desocupados desistem de procurar: viram desalentados (fora da força de trabalho). */
export const TRABALHO_DESALENTO: Trabalho = { idade: 175, ocupados: 100, desocupados: 6 };

/* ---------- Bancos e multiplicador ---------- */

/** Quanto cada rodada de depósito vale: o banco guarda a fração r e empresta o resto, que volta como depósito. */
export const rodadasDeposito = (inicial: number, r: number, n: number) => Array.from({ length: n }, (_, i) => inicial * (1 - r) ** i);
/** Soma de todas as rodadas: o depósito inicial vezes o multiplicador 1/r. */
export const depositosTotais = (inicial: number, r: number) => inicial / r;

/* ---------- Dívida pública ---------- */

/** Dívida/PIB do ano seguinte: d(1 + r)/(1 + g) - s, com r juro real, g crescimento real e s superávit primário (tudo em fração). */
export const proximaDivida = (d: number, r: number, g: number, s: number) => (d * (1 + r)) / (1 + g) - s;
export const trajetoriaDivida = (d0: number, r: number, g: number, s: number, anos: number) => {
  const t = [d0];
  for (let i = 0; i < anos; i++) t.push(proximaDivida(t[i]!, r, g, s));
  return t;
};
/** Superávit primário que deixa a dívida/PIB parada: d(r - g)/(1 + g). */
export const superavitEstabiliza = (d: number, r: number, g: number) => (d * (r - g)) / (1 + g);

/* ---------- Oferta e demanda agregadas ---------- */

/** DA: P = da - Y. OA de curto prazo: P = oa + Y. Neutro: da = 10, oa = 0, Y = 5 (PIB potencial), P = 5. */
export const AGREGADA = {
  equilibrio: { da: 10, oa: 0 },
  demanda_sobe: { da: 12, oa: 0 },
  demanda_cai: { da: 8, oa: 0 },
  choque_oferta: { da: 10, oa: 2 },
} as const;
export const POTENCIAL = 5;
export const equilibrioAgregado = (da: number, oa: number) => ({ y: (da - oa) / 2, p: (da + oa) / 2 });

/* ---------- Pirâmide e Ponzi ---------- */

/** Quantas pessoas novas o nível n precisa (o fundador é o nível 0): k elevado a n. */
export const pessoasNoNivel = (k: number, n: number) => k ** n;
/** Primeiro nível em que o total de pessoas passa do limite (por exemplo, a população do Brasil). */
export function nivelQueEsgota(k: number, limite: number): number {
  let total = 1;
  let n = 0;
  while (total < limite) {
    n++;
    total += pessoasNoNivel(k, n);
  }
  return n;
}
/** Ponzi: para pagar a taxa prometida só com dinheiro novo, a entrada precisa crescer na mesma taxa. Meses até o fluxo novo
 * precisar ser 'vezes' maior que o do primeiro mês. */
export const mesesAteMultiplicar = (taxa: number, vezes: number) => Math.log(vezes) / Math.log(1 + taxa);

export const POPULACAO_BRASIL = 213_000_000;
