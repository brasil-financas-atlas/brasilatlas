import { estadoIA, type AmbienteIA } from "../../../../api/src/ia/rotas-pages";

export const onRequestGet = ({ env }: { env: AmbienteIA }) => estadoIA(env);
