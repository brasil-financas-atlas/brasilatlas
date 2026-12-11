// Trilha personalizada: a IA ajusta a trilha montada por regra no aparelho. Explicação em apps/api/src/ia/obecon-ia.ts.
import { trilhaPersonalizarPages, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => trilhaPersonalizarPages(request, env);
