// Aula em podcast (conversa entre Bia e Téo). Explicação em apps/api/src/ia/podcast.ts e apps/api/src/ia/rotas-pages.ts.
import { podcastPages, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => podcastPages(request, env);
