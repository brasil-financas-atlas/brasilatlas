// Dica do erro no caderno livre, no site principal. Explicação em apps/api/src/ia/rotas-pages.ts.
import { dicaPages, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => dicaPages(request, env);
