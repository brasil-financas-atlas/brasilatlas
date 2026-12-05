import type { Logger } from "pino";
import type { RequestIdVariables } from "hono/request-id";
import type { Escopo, Papel } from "./banco.js";
import type { Conta } from "./sessao.js";

export interface Variaveis extends RequestIdVariables {
  registro: Logger;
  escopo: Escopo;
  papeis: Papel[];
  conta: Conta;
}

export interface AmbienteApp {
  Variables: Variaveis;
}
