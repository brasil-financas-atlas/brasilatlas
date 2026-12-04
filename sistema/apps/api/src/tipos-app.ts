import type { Logger } from "pino";
import type { RequestIdVariables } from "hono/request-id";
import type { Escopo, Papel } from "./banco.js";

export interface Variaveis extends RequestIdVariables {
  registro: Logger;
  escopo: Escopo;
  papeis: Papel[];
}

export interface AmbienteApp {
  Variables: Variaveis;
}
