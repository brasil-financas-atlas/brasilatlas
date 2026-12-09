/*
 * O que o servidor usa de inteligência artificial, montado a partir da configuração.
 * Tudo começa desligado (DICAS_IA e LEITURA_IA): sem isso, o caderno usa as dicas prontas
 * e o aluno digita o que escreveu com a caneta.
 */
import type { Config } from "../config.js";
import { geradorProprio, type GeradorDica } from "./dica-gerada.js";
import { geradorClaude } from "./dica-claude.js";
import { leitorDeLetra, modeloProprio, type LeitorDeLetra } from "./leitura.js";
import { modeloClaude } from "./leitura-claude.js";
import { MODELO_PADRAO } from "./claude.js";

export interface ServicosIA {
  /** Quem escreve a dica gerada; null = só dica pronta. */
  dica: GeradorDica | null;
  /** Quem lê a letra; null = leitura desligada. */
  leitor: LeitorDeLetra | null;
  /** Dicas geradas por aluno por hora (as prontas não contam). */
  dicasPorHora: number;
  /** Linhas lidas por pessoa por hora. */
  leiturasPorHora: number;
}

export const IA_DESLIGADA: ServicosIA = { dica: null, leitor: null, dicasPorHora: 10, leiturasPorHora: 600 };

type ConfigIA = Pick<
  Config,
  "DICAS_IA" | "DICAS_MODELO" | "DICAS_URL" | "DICAS_POR_HORA" | "LEITURA_IA" | "LEITURA_URL" | "LEITURA_MODELO" | "LEITURA_CHAVE" | "LEITURAS_POR_HORA"
>;

export function servicosIA(config: ConfigIA): ServicosIA {
  let leitor: LeitorDeLetra | null = null;
  if (config.LEITURA_IA === "proprio") {
    if (!config.LEITURA_URL) throw new Error("Configuração inválida: LEITURA_URL (obrigatória com LEITURA_IA=proprio)");
    leitor = leitorDeLetra(
      modeloProprio({
        url: config.LEITURA_URL,
        ...(config.LEITURA_MODELO ? { modelo: config.LEITURA_MODELO } : {}),
        ...(config.LEITURA_CHAVE ? { chave: config.LEITURA_CHAVE } : {}),
      }),
    );
  } else if (config.LEITURA_IA === "claude") {
    leitor = leitorDeLetra(modeloClaude(config.LEITURA_MODELO || MODELO_PADRAO));
  }
  let dica: GeradorDica | null = null;
  if (config.DICAS_IA === "ligado") dica = geradorClaude(config.DICAS_MODELO);
  else if (config.DICAS_IA === "proprio") {
    if (!config.DICAS_URL) throw new Error("Configuração inválida: DICAS_URL (obrigatória com DICAS_IA=proprio)");
    // DICAS_MODELO tem o Claude como padrão; para o modelo próprio, só vale se foi mudado.
    const modelo = config.DICAS_MODELO.startsWith("claude-") ? undefined : config.DICAS_MODELO;
    dica = geradorProprio({ url: config.DICAS_URL, ...(modelo ? { modelo } : {}), ...(config.LEITURA_CHAVE ? { chave: config.LEITURA_CHAVE } : {}) });
  }
  return {
    dica,
    leitor,
    dicasPorHora: config.DICAS_POR_HORA,
    leiturasPorHora: config.LEITURAS_POR_HORA,
  };
}

/** Limite simples por pessoa numa janela de uma hora, na memória do processo (o piloto roda numa máquina só). */
export function limitePorHora(maximo: number, agora: () => number = Date.now) {
  const usos = new Map<string, number[]>();
  return (chave: string): boolean => {
    const t = agora();
    const recentes = (usos.get(chave) ?? []).filter((x) => t - x < 3_600_000);
    if (recentes.length >= maximo) {
      usos.set(chave, recentes);
      return false;
    }
    recentes.push(t);
    usos.set(chave, recentes);
    return true;
  };
}
