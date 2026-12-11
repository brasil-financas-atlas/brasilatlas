// Ajuda do IAguará nas aulas OBECON (economia no seu dia, explicar o erro, dúvida). Explicação em apps/api/src/ia/obecon-ia.ts.
import { aulaIaPages, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => aulaIaPages(request, env);
