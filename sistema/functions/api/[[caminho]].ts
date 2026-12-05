// Repassa este caminho ao servidor do produto. Explicação em apps/api/src/repasse-pages.ts.
import { repassar, type AmbienteRepasse } from "../../apps/api/src/repasse-pages";

export const onRequest = (contexto: { request: Request; env: AmbienteRepasse }) =>
  repassar(contexto.request, contexto.env);
