/* Dicas prontas por tipo de erro. O texto mora no servidor (api/src/dicas-prontas.ts),
   para o caderno livre e as atividades usarem as mesmas perguntas. */

import { DICAS_PRONTAS } from "../../../api/src/dicas-prontas";
import type { Final, TipoErro } from "./cas/tipos";

export interface Dica {
  dica: string;
  explicacao: string;
}

const FINAL: Partial<Record<Final, string>> = {
  confere: 'A resposta final confere com o gabarito.',
  nao_confere: 'Todas as contas que deu para conferir estão certas, mas a resposta final não confere com o gabarito. Releia o enunciado: a montagem do problema está certa? (juros simples ou compostos, taxa ao mês ou ao ano, desconto somado ou sucessivo)',
  raiz_falsa: 'A resposta final tem um valor que não serve na equação do começo.',
  faltou_solucao: 'A resposta final deixou de fora uma solução.',
  indeciso: 'Não deu para comparar a resposta final com o gabarito. Escreva a resposta numa linha só, por exemplo "x = 4" ou "R$ 213,75".',
};

export function dicaPara(tipo: TipoErro | null): Dica {
  return (tipo && DICAS_PRONTAS[tipo]) || DICAS_PRONTAS.algebra;
}

export function mensagemFinal(final: Final): string | null {
  return FINAL[final] ?? null;
}
