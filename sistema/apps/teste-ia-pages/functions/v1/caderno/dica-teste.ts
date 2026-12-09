import { dicaPages, type AmbienteIA } from "../../../../api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => dicaPages(request, env);
