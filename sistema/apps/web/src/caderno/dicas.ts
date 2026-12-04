/* Dicas prontas por tipo de erro. Perguntas curtas que levam o aluno a achar o erro,
   sem dar a resposta. A explicação é para o professor. Sem inteligência artificial:
   o tipo vem do verificador simbólico, que só marca erro quando consegue provar. */

import type { Final, TipoErro } from "./cas/tipos";

export interface Dica {
  dica: string;
  explicacao: string;
}

const DICAS: Record<TipoErro, Dica> = {
  sinal: {
    dica: 'Quando um termo passa para o outro lado do igual, o que acontece com o sinal dele?',
    explicacao: 'Erro de sinal: o resultado tem o valor certo com o sinal trocado.',
  },
  porcentagem: {
    dica: 'Confira a porcentagem: 5% vale 5 ou 5/100?',
    explicacao: 'O resultado está 100 vezes maior ou menor que o certo: a porcentagem foi usada sem dividir por 100, ou dividida duas vezes.',
  },
  virgula: {
    dica: 'Olhe a posição da vírgula: o resultado tem o tamanho que você esperava?',
    explicacao: 'O resultado difere do certo por um fator de 10, 100 ou 1000: vírgula decimal deslocada.',
  },
  arredondamento: {
    dica: 'Você arredondou algum número antes do fim da conta? Experimente manter mais casas até o último passo.',
    explicacao: 'O resultado difere do certo em menos de 1%: arredondamento cedo demais num passo intermediário.',
  },
  conta: {
    dica: 'Refaça só a conta desta linha, com calma. O resultado dela é mesmo esse?',
    explicacao: 'Erro de cálculo numérico nesta linha.',
  },
  algebra: {
    dica: 'O que você fez dos dois lados para sair da linha de cima e chegar nesta? Faça a mesma operação nos dois lados e compare.',
    explicacao: 'A linha não é equivalente à anterior (passo algébrico inválido).',
  },
  perdeu_solucoes: {
    dica: 'Você dividiu os dois lados por algo que tem a incógnita? E se esse algo for zero?',
    explicacao: 'O passo perdeu soluções: típico de dividir por uma expressão com a incógnita, ou de tirar a raiz quadrada sem considerar o sinal negativo.',
  },
  raiz_falsa: {
    dica: 'Coloque cada resposta de volta na equação do começo. Todas funcionam?',
    explicacao: 'A resposta final tem um valor que não satisfaz a equação original (raiz falsa, em geral criada ao elevar ao quadrado).',
  },
  faltou_solucao: {
    dica: 'Será que existe outro valor que também resolve a equação do começo?',
    explicacao: 'A resposta final deixou de fora uma solução da equação original.',
  },
  ganhou_solucoes: {
    dica: 'Elevar ao quadrado pode criar respostas que não servem. Lembre de conferir no final.',
    explicacao: 'Passo legítimo que pode criar soluções a mais; vira erro só se elas ficarem na resposta.',
  },
};

const FINAL: Partial<Record<Final, string>> = {
  confere: 'A resposta final confere com o gabarito.',
  nao_confere: 'Todas as contas que deu para conferir estão certas, mas a resposta final não confere com o gabarito. Releia o enunciado: a montagem do problema está certa? (juros simples ou compostos, taxa ao mês ou ao ano, desconto somado ou sucessivo)',
  raiz_falsa: 'A resposta final tem um valor que não serve na equação do começo.',
  faltou_solucao: 'A resposta final deixou de fora uma solução.',
};

export function dicaPara(tipo: TipoErro | null): Dica {
  return (tipo && DICAS[tipo]) || DICAS.algebra;
}

export function mensagemFinal(final: Final): string | null {
  return FINAL[final] ?? null;
}
