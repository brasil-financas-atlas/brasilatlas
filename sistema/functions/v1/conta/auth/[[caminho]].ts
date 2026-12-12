// Login pelo próprio site, para navegadores que bloqueiam o cookie da Neon. Explicação em apps/api/src/conta-pages.ts.
import { contaPages, type AmbienteConta } from "../../../../apps/api/src/conta-pages";

export const onRequest = ({ request, env }: { request: Request; env: AmbienteConta }) => contaPages(request, env);
