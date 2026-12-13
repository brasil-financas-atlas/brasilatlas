// Foto de uma questão qualquer: o IAguará lê, indica a aula e dá a primeira pista. Explicação em apps/api/src/ia/questao-foto.ts.
import { fotoQuestaoPages, type AmbienteIA } from "../../../apps/api/src/ia/rotas-pages";

export const onRequestPost = ({ request, env }: { request: Request; env: AmbienteIA }) => fotoQuestaoPages(request, env);
