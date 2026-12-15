/*
 * Contas dos desenhos de matemática financeira (juros, inflação, porcentagem, balança, investimentos).
 * Taxas em fração (0,1 = 10%). Ficam fora dos componentes para o teste conferir os números das aulas.
 */

export const montanteSimples = (c: number, i: number, n: number) => c * (1 + i * n);
export const montanteComposto = (c: number, i: number, n: number) => c * (1 + i) ** n;

/** Períodos para dobrar a juros compostos (exato) e pela regra de 72. */
export const tempoDobrar = (i: number) => Math.log(2) / Math.log(1 + i);
export const regra72 = (i: number) => 72 / (i * 100);

/** Equação de Fisher: (1 + nominal) = (1 + real)(1 + inflação). */
export const jurosReal = (nominal: number, inflacao: number) => (1 + nominal) / (1 + inflacao) - 1;

/** Taxa acumulada de n períodos iguais (multiplica, não soma). */
export const acumulada = (taxa: number, n: number) => (1 + taxa) ** n - 1;

/** Variações sucessivas: 100 com +20% e depois -20% termina em 96. */
export const aplicarVariacoes = (valor: number, variacoes: number[]) => variacoes.reduce((v, t) => v * (1 + t), valor);

/** Imposto de renda da renda fixa (tabela regressiva), pelo prazo em dias. */
export function aliquotaIR(dias: number): number {
  if (dias <= 180) return 0.225;
  if (dias <= 360) return 0.2;
  if (dias <= 720) return 0.175;
  return 0.15;
}

/** Rendimento bruto de uma taxa anual por um prazo em dias (ano de 365 dias). */
export const rendimentoAnual = (taxaAno: number, dias: number) => (1 + taxaAno) ** (dias / 365) - 1;

/**
 * Poupança pela regra de hoje, sem a TR: 0,5% ao mês se a Selic passa de 8,5% ao ano; senão 70% da
 * Selic. Rende só nos aniversários: meses inteiros.
 */
export function rendimentoPoupanca(selicAno: number, dias: number): number {
  const meses = Math.floor(dias / 30);
  const mensal = selicAno > 0.085 ? 0.005 : (1 + 0.7 * selicAno) ** (1 / 12) - 1;
  return (1 + mensal) ** meses - 1;
}

export interface Aplicacao {
  nome: string;
  bruto: number;
  imposto: number;
  liquido: number;
}

/** R$ 1 aplicado em cada opção, com CDI igual à Selic (simplificação dita na legenda). */
export function compararAplicacoes(cdiAno: number, dias: number): Aplicacao[] {
  const poupanca = rendimentoPoupanca(cdiAno, dias);
  const cdbBruto = rendimentoAnual(cdiAno, dias);
  const cdbImposto = cdbBruto * aliquotaIR(dias);
  const lci = rendimentoAnual(0.9 * cdiAno, dias);
  return [
    { nome: "Poupança", bruto: poupanca, imposto: 0, liquido: poupanca },
    { nome: "CDB 100% do CDI", bruto: cdbBruto, imposto: cdbImposto, liquido: cdbBruto - cdbImposto },
    { nome: "LCI 90% do CDI", bruto: lci, imposto: 0, liquido: lci },
  ];
}

/** Equações da balança: a·x + b = c, todas com solução inteira positiva. */
export const EQUACOES_BALANCA = [
  { a: 2, b: 3, c: 11 },
  { a: 3, b: 5, c: 20 },
  { a: 4, b: 1, c: 13 },
  { a: 5, b: 2, c: 22 },
] as const;
