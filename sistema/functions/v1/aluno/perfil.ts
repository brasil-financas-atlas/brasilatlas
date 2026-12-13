// Perfil inicial do aluno avulso guardado na Neon. Explicação em apps/api/src/perfil-pages.ts.
import { perfilPages, type AmbientePerfil } from "../../../apps/api/src/perfil-pages";

export const onRequest = ({ request, env }: { request: Request; env: AmbientePerfil }) => perfilPages(request, env);
