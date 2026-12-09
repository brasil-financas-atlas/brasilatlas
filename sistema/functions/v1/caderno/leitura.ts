// Leitura de letra do caderno no site principal. Explicação em apps/api/src/ia/rotas-pages.ts.
import { lerLinhaPages, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => lerLinhaPages(request, env);
