/* Peças comuns das funções do teste da IA na Cloudflare Pages. Fica fora de functions/ para não virar rota. */
import { geradorProprio, type GeradorDica } from "../../api/src/ia/dica-gerada";
import { leitorDeLetra, modeloProprio, type LeitorDeLetra } from "../../api/src/ia/leitura";

export interface Env {
  /** Senha compartilhada do teste (segredo da Cloudflare). */
  SENHA: string;
  /** Chave da OpenRouter (segredo da Cloudflare). */
  OPENROUTER_KEY: string;
  /** Modelo gratuito com leitura de imagem; trocável sem mexer no código. */
  IA_MODELO?: string;
  IA_URL?: string;
  ASSETS: { fetch(pedido: Request): Promise<Response> };
}

export interface Contexto {
  request: Request;
  env: Env;
  next(): Promise<Response>;
}

const opcoes = (env: Env) => ({
  url: env.IA_URL || "https://openrouter.ai/api/v1/chat/completions",
  modelo: env.IA_MODELO || "meta/muse-ember-1.1:free",
  chave: env.OPENROUTER_KEY,
  // O modelo gratuito raciocina antes de responder: precisa de espaço.
  maxTokens: 4000,
});

export const leitor = (env: Env): LeitorDeLetra => leitorDeLetra(modeloProprio(opcoes(env)));
export const gerador = (env: Env): GeradorDica => geradorProprio(opcoes(env));

export const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
