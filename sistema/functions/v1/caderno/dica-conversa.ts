// Conversa sobre a dica no caderno do site principal. Explicação em apps/api/src/ia/dica-conversa.ts.
import { conversaDicaPages, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => conversaDicaPages(request, env);
