/* Tipos do middleware de senha do projeto de teste. As rotas ficam em apps/api/src/ia/rotas-pages.ts. */
import type { AmbienteIA } from "../../api/src/ia/rotas-pages";

export interface Env extends AmbienteIA {
  /** Senha compartilhada do teste (segredo da Cloudflare). */
  SENHA: string;
}

export interface Contexto {
  request: Request;
  env: Env;
  next(): Promise<Response>;
}
