// Rotas de IA do caderno no site principal (vencem o repasse de functions/v1/[[caminho]].ts).
// Explicação em apps/api/src/ia/rotas-pages.ts.
import { estadoIA, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestGet = ({ env }: { env: AmbienteIA }) => estadoIA(env);
