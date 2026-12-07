import { DICAS_PRONTAS } from "../../../api/src/dicas-prontas";
import type { TipoErro } from "../caderno/cas/tipos";
import { PROBLEMAS, type Problema } from "../problemas";

/*
 * Histórico de conferências guardado só neste aparelho (localStorage): nada sai daqui.
 * Serve para o aluno ver em que tipo de erro mais tropeça e praticar justamente isso.
 */

const CHAVE = "atlas.historico.v1";
const LIMITE = 300;

export interface Registro {
  /** Quando conferiu (milissegundos desde 1970). */
  em: number;
  problemaId: string | null;
  tema: string | null;
  tipoErro: TipoErro | null;
  confere: boolean;
}

export function lerHistorico(): Registro[] {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    return Array.isArray(bruto) ? (bruto as Registro[]) : [];
  } catch {
    return [];
  }
}

export function registrar(r: Omit<Registro, "em">, agora = Date.now()): void {
  try {
    const lista = [...lerHistorico(), { ...r, em: agora }].slice(-LIMITE);
    localStorage.setItem(CHAVE, JSON.stringify(lista));
  } catch {
    // Sem espaço ou em navegação privada: o histórico é um extra, o caderno segue funcionando.
  }
}

export function apagarHistorico(): void {
  localStorage.removeItem(CHAVE);
}

/** Que problemas treinam cada tipo de erro (pelo tema). */
const TREINA: Record<TipoErro, RegExp> = {
  sinal: /equa/i,
  algebra: /equa/i,
  perdeu_solucoes: /equa/i,
  ganhou_solucoes: /equa/i,
  raiz_falsa: /equa/i,
  faltou_solucao: /2º grau/i,
  porcentagem: /porcent|infla|taxa|compra/i,
  virgula: /juros|financ|cart/i,
  arredondamento: /juros|financ|infla|taxa|logar/i,
  conta: /juros|porcent|compra|cart/i,
};

export const nomeDoErro = (t: TipoErro) => DICAS_PRONTAS[t]?.nome ?? t;

export interface Resumo {
  conferencias: number;
  certas: number;
  problemasDiferentes: number;
  erros: { tipo: TipoErro; vezes: number }[];
  praticar: { problema: Problema; motivo: string }[];
}

export function resumir(lista: Registro[] = lerHistorico()): Resumo {
  const contagem = new Map<TipoErro, number>();
  for (const r of lista) if (r.tipoErro) contagem.set(r.tipoErro, (contagem.get(r.tipoErro) ?? 0) + 1);
  const erros = [...contagem].map(([tipo, vezes]) => ({ tipo, vezes })).sort((a, b) => b.vezes - a.vezes);

  // Último resultado de cada problema: o que ainda não fechou certo vem primeiro.
  const ultimo = new Map<string, Registro>();
  for (const r of lista) if (r.problemaId) ultimo.set(r.problemaId, r);
  const certos = new Set([...ultimo].filter(([, r]) => r.confere).map(([id]) => id));

  const praticar: Resumo["praticar"] = [];
  const ja = new Set<string>();
  for (const [id, r] of ultimo) {
    const p = PROBLEMAS.find((x) => x.id === id);
    if (p && !r.confere && praticar.length < 4) {
      praticar.push({ problema: p, motivo: "Ainda não fechou certo: vale tentar de novo." });
      ja.add(id);
    }
  }
  for (const { tipo } of erros.slice(0, 3)) {
    const p = PROBLEMAS.find((x) => !ja.has(x.id) && !certos.has(x.id) && TREINA[tipo].test(x.tema));
    if (p && praticar.length < 4) {
      praticar.push({ problema: p, motivo: `Treina ${nomeDoErro(tipo).toLowerCase()}.` });
      ja.add(p.id);
    }
  }

  return {
    conferencias: lista.length,
    certas: lista.filter((r) => r.confere).length,
    problemasDiferentes: ultimo.size,
    erros,
    praticar,
  };
}
