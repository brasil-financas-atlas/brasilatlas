import { pino, type Logger } from "pino";

// Registros em JSON, sem dados pessoais: só identificadores.
// Estes campos são apagados mesmo que alguém os registre por engano.
const apagar = [
  "req.headers.authorization",
  "req.headers.cookie",
  "res.headers['set-cookie']",
  "*.email",
  "*.nome",
  "*.senha",
  "*.codigo",
  "*.texto",
  "*.token",
];

export function criarRegistro(nivel: string): Logger {
  return pino({
    level: nivel,
    base: { servico: "atlas-api" },
    redact: { paths: apagar, censor: "[apagado]" },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}
