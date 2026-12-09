// Chamada ao modelo da pré-correção de provas (o pipeline roda no navegador do professor).
// Explicação em apps/api/src/ia/provas-pages.ts.
import { modeloProvas, type AmbienteProvas } from "../../../apps/api/src/ia/provas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteProvas }) => modeloProvas(request, env);
