// Foto da página no caderno do site principal. Explicação em apps/api/src/ia/rotas-pages.ts.
import { lerPaginaPages, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => lerPaginaPages(request, env);
