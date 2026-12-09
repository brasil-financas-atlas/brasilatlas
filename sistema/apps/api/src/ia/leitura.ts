/*
 * Leitura de letra do caderno com caneta: a imagem de UMA linha pautada vira o LaTeX da linha.
 * O mesmo comportamento do protótipo Atlas Ink (C:\codigos\atlas-ink\llm.py, ocr_line).
 *
 * Dois leitores, escolhidos por LEITURA_IA no servidor (o padrão é desligado):
 * - "proprio": o modelo da equipe, servido com a interface de chat do llama-server ou do vLLM
 *   (LEITURA_URL, LEITURA_MODELO, LEITURA_CHAVE). É o caminho da decisão 8 de
 *   docs/backend/00-decisoes.md: a foto do aluno não sai para empresa no exterior.
 * - "claude": o Claude lê a imagem. A imagem sai do Brasil, então só com a decisão do dono e o
 *   parecer do advogado (transferência internacional na lei de proteção de dados).
 */
import type Anthropic from "@anthropic-ai/sdk";
import { clienteClaude, MODELO_PADRAO, pensamentoRapido, textoDaResposta } from "./claude.js";

export const PRAZO_LEITURA_MS = 20_000;
/** Imagem de uma linha: o caderno manda PNGs de poucos KB; isto barra abuso. */
export const MAX_IMAGEM_BYTES = 400_000;

export const INSTRUCOES_LEITURA =
  "A imagem mostra UMA linha de uma resolução de matemática escrita à mão por um aluno. " +
  "Transcreva exatamente o que está escrito, sem corrigir erros do aluno. " +
  "Responda só com LaTeX (sem $ e sem comentários). Use vírgula decimal como o aluno escreveu " +
  "(ex.: 1{,}02). Se a linha começar com '=', mantenha o '='. " +
  "Palavras em português vão dentro de \\text{...}. Se a imagem estiver vazia responda EMPTY. " +
  "A letra pode ser irregular e escrita com caneta de tablet: entre símbolos parecidos (1 e 7, x e \\times, " +
  "z e 2, 5 e s, 0 e o, t e +, - e =, ^2 escrito pequeno e alto) decida pela notação da própria linha " +
  "(quais letras são variáveis, onde há operação), mas nunca corrija a conta do aluno.";

const AVISO_POUCOS_TRACOS = (tracos: number) =>
  ` Atenção: a linha foi escrita com só ${tracos} traço(s) de caneta; transcreva apenas os ` +
  "símbolos que estão de fato na imagem, sem completar nada.";

/** Quem lê uma imagem com um texto de instrução e devolve o texto cru da resposta. */
export interface ModeloDeLeitura {
  readonly nome: string;
  ler(png: Uint8Array, instrucao: string, sinal: AbortSignal): Promise<string>;
}

export interface LeitorDeLetra {
  readonly nome: string;
  /** LaTeX da linha, ou "" quando não há nada escrito. */
  lerLinha(png: Uint8Array, tracos: number, sinal: AbortSignal): Promise<string>;
}

// ---------------------------------------------------------------- regras comuns

/** Tira cercas de código, $ e \[ \] em volta, e junta algarismos separados por espaço ("1 1" -> "11"). */
export function limparLatex(bruto: string): string {
  let s = bruto.trim().replace(/^```(?:latex)?|```$/gm, "").trim();
  s = s.replace(/^\$+|\$+$/g, "").trim();
  s = s.replace(/^\\\[|\\\]$|^\\\(|\\\)$/g, "").trim();
  s = s.replace(/(?<=\d)\s+(?=\d)/g, "");
  return s.toUpperCase() === "EMPTY" ? "" : s;
}

/** Quantos símbolos escritos a leitura afirma (palavras em \text{} e nomes de comandos não contam). */
export function simbolosDaTinta(latex: string): number {
  let s = latex.replace(/\\text\{[^}]*\}/g, "");
  s = s.replace(/\\d?frac/g, "/");
  s = s.replace(/\\[A-Za-z]+/g, "#");
  return (s.match(/[0-9A-Za-z#+\-*/=<>^().,]/g) ?? []).length;
}

/** Uma linha com poucos traços não pode virar uma conta longa (um "8" lido como "1/1024"). */
export function leituraSuspeita(latex: string, tracos: number): boolean {
  return tracos > 0 && simbolosDaTinta(latex) > 2 * tracos + 2;
}

/** Lê a linha; se a leitura afirma muito mais símbolos do que a tinta comporta, lê de novo e fica com a mais curta. */
export function leitorDeLetra(modelo: ModeloDeLeitura): LeitorDeLetra {
  return {
    nome: modelo.nome,
    async lerLinha(png, tracos, sinal) {
      const primeira = limparLatex(await modelo.ler(png, INSTRUCOES_LEITURA, sinal));
      if (!leituraSuspeita(primeira, tracos)) return primeira;
      const segunda = limparLatex(await modelo.ler(png, INSTRUCOES_LEITURA + AVISO_POUCOS_TRACOS(tracos), sinal));
      return segunda && simbolosDaTinta(segunda) < simbolosDaTinta(primeira) ? segunda : primeira;
    },
  };
}

// ---------------------------------------------------------------- modelos

const base64 = (png: Uint8Array) => Buffer.from(png).toString("base64");

/** Corpo do pedido ao Claude (exportado para o teste). */
export function pedidoLeituraClaude(png: Uint8Array, instrucao: string, modelo: string) {
  return {
    model: modelo,
    max_tokens: 400,
    ...pensamentoRapido(modelo),
    messages: [
      {
        role: "user" as const,
        content: [
          { type: "image" as const, source: { type: "base64" as const, media_type: "image/png" as const, data: base64(png) } },
          { type: "text" as const, text: instrucao },
        ],
      },
    ],
  };
}

export function modeloClaude(modelo: string = MODELO_PADRAO, cliente: () => Anthropic = clienteClaude): ModeloDeLeitura {
  return {
    nome: modelo,
    async ler(png, instrucao, sinal) {
      const r = await cliente().messages.create(pedidoLeituraClaude(png, instrucao, modelo), { signal: sinal, timeout: PRAZO_LEITURA_MS });
      const texto = textoDaResposta(r);
      if (texto === null) throw new Error(`leitura sem resposta (${r.stop_reason})`);
      return texto;
    },
  };
}

/**
 * O leitor da equipe: um servidor com a interface de chat do llama-server ou do vLLM
 * (POST {url} com messages e a imagem como data URL), o mesmo do protótipo Atlas Ink.
 */
export function modeloProprio(opcoes: { url: string; modelo?: string; chave?: string; maxTokens?: number }, buscar: typeof fetch = fetch): ModeloDeLeitura {
  return {
    nome: opcoes.modelo || "proprio",
    async ler(png, instrucao, sinal) {
      const resposta = await buscar(opcoes.url, {
        method: "POST",
        signal: AbortSignal.any([sinal, AbortSignal.timeout(PRAZO_LEITURA_MS)]),
        headers: { "content-type": "application/json", ...(opcoes.chave ? { authorization: `Bearer ${opcoes.chave}` } : {}) },
        body: JSON.stringify({
          ...(opcoes.modelo ? { model: opcoes.modelo } : {}),
          // Modelos que raciocinam antes (como os gratuitos da OpenRouter) precisam de mais espaço.
          max_tokens: opcoes.maxTokens ?? 256,
          temperature: 0,
          // Qwen e parecidos: leitura não precisa de raciocínio.
          chat_template_kwargs: { enable_thinking: false },
          messages: [
            {
              role: "user",
              content: [
                { type: "image_url", image_url: { url: `data:image/png;base64,${base64(png)}` } },
                { type: "text", text: instrucao },
              ],
            },
          ],
        }),
      });
      if (!resposta.ok) throw new Error(`leitor próprio respondeu ${resposta.status}`);
      const dados = (await resposta.json()) as { choices?: { message?: { content?: string } }[] };
      return dados.choices?.[0]?.message?.content ?? "";
    },
  };
}
