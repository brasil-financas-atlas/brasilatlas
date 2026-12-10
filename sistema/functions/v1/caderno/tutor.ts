// Tutor da jornada no site principal. Explicação em apps/api/src/ia/rotas-pages.ts e apps/api/src/ia/tutor.ts.
import { tutorPages, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => tutorPages(request, env);
