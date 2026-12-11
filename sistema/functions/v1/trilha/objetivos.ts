// Objetivos escritos pelo aluno viram objetivos da lista fechada. Explicação em apps/api/src/ia/obecon-ia.ts.
import { trilhaObjetivosPages, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => trilhaObjetivosPages(request, env);
