/*
 * Dica escrita pelo Claude (passo 2 de docs/backend/09-atividades-painel-e-dicas.md).
 *
 * Regras decididas pelo dono:
 * - a álgebra (o verificador) decide se a linha está certa; o Claude só escreve a pergunta;
 * - para o Claude vão só o enunciado, as linhas da conta e o tipo de erro (nunca nome, turma ou escola);
 * - filtro antes de mostrar (`motivoRecusa`); recusada, aparece a dica pronta;
 * - prazo de 6 segundos; qualquer falha (recusa, limite, queda, prazo) cai na dica pronta.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { DICAS_PRONTAS, type TipoErro } from "../dicas-prontas.js";
import { clienteClaude, MODELO_PADRAO } from "./claude.js";

export const LIMITE_DICA = 280;
export const PRAZO_DICA_MS = 6000;

export interface PedidoDica {
  enunciado: string;
  /** Texto das linhas do aluno, na ordem (linha 1 primeiro). */
  linhas: string[];
  /** Linha da dica (1 = primeira). */
  linha: number;
  /** Tipo do erro provado pelo verificador; null quando o aluno pediu ajuda sem erro marcado. */
  tipoErro: TipoErro | null;
}

export interface DicaGerada {
  pergunta: string;
  modelo: string;
  tokensEntrada: number;
  tokensSaida: number;
}

/** Quem escreve a dica. Devolve null quando não deu (recusa, resposta vazia); erros de rede podem ser lançados. */
export interface GeradorDica {
  gerar(pedido: PedidoDica, sinal: AbortSignal): Promise<DicaGerada | null>;
}

// ---------------------------------------------------------------- pedido

/* Instruções fixas: sempre iguais, no começo do pedido (aproveitam o cache da Anthropic quando
   passarem do tamanho mínimo). Nada do aluno entra aqui. */
export const INSTRUCOES_DICA = `Você escreve dicas para alunos brasileiros do ensino fundamental e médio que resolvem contas num caderno digital (álgebra, porcentagem, juros, funções, equações).

Um verificador de álgebra já conferiu a resolução e diz qual linha está errada e o tipo do erro. Ele é confiável: não discuta se a linha está certa ou errada. Seu trabalho é só escrever UMA pergunta curta que leve o aluno a perceber o erro sozinho, falando do que ele escreveu.

O que a pergunta deve fazer:
- apontar para o passo onde o erro aconteceu (por exemplo, o termo que mudou de lado ou a operação feita só de um lado);
- usar as palavras do aluno e os números que já estão no enunciado ou nas linhas dele;
- ter no máximo 2 frases e terminar com ponto de interrogação;
- ser gentil e direta, sem elogio vazio e sem "ótima pergunta".

O que a pergunta nunca pode ter:
- a resposta, o valor final ou a linha corrigida;
- sinal de igual ou uma conta montada (como "2x = 8");
- número que não esteja no enunciado nem nas linhas do aluno;
- nota, conceito ou julgamento do aluno.

Exemplos (tipo de erro -> pergunta):
- sinal: "Quando o 3 passou para o outro lado, o que aconteceu com o sinal dele?"
- porcentagem: "Nessa linha, o 5% entrou na conta como 5 ou como cinco centésimos?"
- algebra: "Você dividiu só o lado esquerdo por 2. O que precisa acontecer com o lado direito?"
- perdeu_solucoes: "Você dividiu os dois lados por x. E se x for zero?"
- conta: "Refaça só a multiplicação desta linha: ela dá mesmo esse resultado?"
- sem erro marcado (o aluno pediu ajuda): pergunte qual é o próximo passo que aproxima a conta do que o enunciado pede, sem dizer qual é.

Escreva em português do Brasil. Matemática curta pode ir entre $...$.`;

const Saida = z.object({ pergunta: z.string() });

/** Texto da mensagem do usuário: só enunciado, linhas e tipo de erro. */
export function montarMensagem(p: PedidoDica): string {
  const linhas = p.linhas.map((t, i) => `${i + 1}. ${t}`).join("\n");
  const erro = p.tipoErro
    ? `O verificador provou um erro na linha ${p.linha}. Tipo: ${p.tipoErro} (${DICAS_PRONTAS[p.tipoErro].explicacao})`
    : `O verificador não marcou erro. O aluno pediu ajuda na linha ${p.linha}.`;
  return `Enunciado:\n${p.enunciado}\n\nResolução do aluno:\n${linhas}\n\n${erro}\n\nEscreva a pergunta.`;
}

/** Corpo do pedido ao Claude (exportado para o teste conferir o que sai do servidor). */
export function montarPedido(p: PedidoDica, modelo: string) {
  return {
    model: modelo,
    max_tokens: 2000,
    system: INSTRUCOES_DICA,
    // Pensamento ligado no nível mais baixo: é uma pergunta curta (doc 09, "Como a chamada é feita").
    thinking: { type: "adaptive" as const },
    output_config: { effort: "low" as const, format: zodOutputFormat(Saida) },
    messages: [{ role: "user" as const, content: montarMensagem(p) }],
  };
}

export function geradorClaude(modelo: string = MODELO_PADRAO, cliente: () => Anthropic = clienteClaude): GeradorDica {
  return {
    async gerar(pedido, sinal) {
      const r = await cliente().messages.parse(montarPedido(pedido, modelo), { signal: sinal, timeout: PRAZO_DICA_MS });
      // Recusa do filtro de segurança da Anthropic ou resposta cortada: fica a dica pronta.
      if (r.stop_reason === "refusal" || r.stop_reason === "max_tokens" || !r.parsed_output) return null;
      return {
        pergunta: r.parsed_output.pergunta.trim(),
        modelo: r.model,
        tokensEntrada: r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0) + (r.usage.cache_creation_input_tokens ?? 0),
        tokensSaida: r.usage.output_tokens,
      };
    },
  };
}

// ---------------------------------------------------------------- filtro

/** Valores numéricos de um texto ("1{,}5", "1,5" e "1.5" valem 1,5; "2.420" vale 2420). */
export function valoresDe(texto: string): number[] {
  const limpo = texto.replace(/\{,\}/g, ",").replace(/(\d)\s*\\?,\s*(\d)/g, "$1,$2");
  const out: number[] = [];
  for (const m of limpo.matchAll(/\d+(?:[.,]\d+)*/g)) {
    let s = m[0];
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "");
    s = s.replace(",", ".");
    const v = Number(s);
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}

const igual = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a));

/**
 * Por que a dica gerada não pode ser mostrada, ou null quando pode.
 * A ordem é a do doc 09: gabarito, conta montada, número de fora, forma.
 */
export function motivoRecusa(
  pergunta: string,
  contexto: { enunciado: string; linhas: string[]; gabarito: string | null },
): "vazia" | "gabarito" | "conta_montada" | "numero_de_fora" | "nao_pergunta" | "longa" | null {
  const t = pergunta.trim();
  if (!t) return "vazia";
  const daDica = valoresDe(t);
  const permitidos = valoresDe([contexto.enunciado, ...contexto.linhas].join("\n"));
  if (contexto.gabarito) {
    // Um valor do gabarito na dica só passa se o aluno já o escreveu ou o enunciado o traz.
    const doGabarito = valoresDe(contexto.gabarito).filter((g) => !permitidos.some((p) => igual(p, g)));
    if (daDica.some((v) => doGabarito.some((g) => igual(v, g)))) return "gabarito";
  }
  if (/=|\\neq|\\approx|≈|≠/.test(t)) return "conta_montada";
  if (daDica.some((v) => !permitidos.some((p) => igual(p, v)))) return "numero_de_fora";
  if (!t.endsWith("?")) return "nao_pergunta";
  if (t.length > LIMITE_DICA) return "longa";
  return null;
}
