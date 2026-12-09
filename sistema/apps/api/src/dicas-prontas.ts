/*
 * Dicas prontas por tipo de erro: perguntas curtas que levam o aluno a achar o erro,
 * sem dar a resposta. A explicação é para o professor. São as mesmas no caderno livre
 * (o aplicativo web importa este arquivo) e nas atividades (a rota de dica do servidor).
 * O tipo vem do verificador simbólico, que só marca erro quando consegue provar.
 */

export const TIPOS_ERRO = [
  "sinal",
  "porcentagem",
  "virgula",
  "arredondamento",
  "conta",
  "algebra",
  "perdeu_solucoes",
  "ganhou_solucoes",
  "raiz_falsa",
  "faltou_solucao",
  "interpretacao",
] as const;

export type TipoErro = (typeof TIPOS_ERRO)[number];

export interface DicaPronta {
  dica: string;
  explicacao: string;
  /** Nome curto do erro, para o painel do professor. */
  nome: string;
}

export const DICAS_PRONTAS: Record<TipoErro, DicaPronta> = {
  sinal: {
    nome: "Sinal ao mudar de lado",
    dica: "Quando um termo passa para o outro lado do igual, o que acontece com o sinal dele?",
    explicacao: "Erro de sinal: o resultado tem o valor certo com o sinal trocado.",
  },
  porcentagem: {
    nome: "Porcentagem",
    dica: "Confira a porcentagem: 5% vale 5 ou 5/100?",
    explicacao:
      "O resultado está 100 vezes maior ou menor que o certo: a porcentagem foi usada sem dividir por 100, ou dividida duas vezes.",
  },
  virgula: {
    nome: "Vírgula fora do lugar",
    dica: "Olhe a posição da vírgula: o resultado tem o tamanho que você esperava?",
    explicacao: "O resultado difere do certo por um fator de 10, 100 ou 1000: vírgula decimal deslocada.",
  },
  arredondamento: {
    nome: "Arredondou cedo demais",
    dica: "Você arredondou algum número antes do fim da conta? Experimente manter mais casas até o último passo.",
    explicacao: "O resultado difere do certo em menos de 1%: arredondamento cedo demais num passo intermediário.",
  },
  conta: {
    nome: "Erro de conta",
    dica: "Refaça só a conta desta linha, com calma. O resultado dela é mesmo esse?",
    explicacao: "Erro de cálculo numérico nesta linha.",
  },
  algebra: {
    nome: "Passo que não vale",
    dica: "O que você fez dos dois lados para sair da linha de cima e chegar nesta? Faça a mesma operação nos dois lados e compare.",
    explicacao: "A linha não é equivalente à anterior (passo algébrico inválido).",
  },
  perdeu_solucoes: {
    nome: "Perdeu solução",
    dica: "Você dividiu os dois lados por algo que tem a incógnita? E se esse algo for zero?",
    explicacao:
      "O passo perdeu soluções: típico de dividir por uma expressão com a incógnita, ou de tirar a raiz quadrada sem considerar o sinal negativo.",
  },
  raiz_falsa: {
    nome: "Raiz falsa",
    dica: "Coloque cada resposta de volta na equação do começo. Todas funcionam?",
    explicacao:
      "A resposta final tem um valor que não satisfaz a equação original (raiz falsa, em geral criada ao elevar ao quadrado).",
  },
  faltou_solucao: {
    nome: "Faltou solução",
    dica: "Será que existe outro valor que também resolve a equação do começo?",
    explicacao: "A resposta final deixou de fora uma solução da equação original.",
  },
  ganhou_solucoes: {
    nome: "Ganhou solução",
    dica: "Elevar ao quadrado pode criar respostas que não servem. Lembre de conferir no final.",
    explicacao: "Passo legítimo que pode criar soluções a mais; vira erro só se elas ficarem na resposta.",
  },
  interpretacao: {
    nome: "Interpretação do enunciado",
    dica: "Releia o enunciado: cada número entrou na conta do jeito que ele pede?",
    explicacao: "Todas as contas estão certas, mas a resposta não é a que o enunciado pede.",
  },
};

/** Para quando o aluno pede ajuda sem ter errado nada ainda. */
export const DICA_SEM_ERRO =
  "Releia o enunciado: o que ele pede no final? Que conta leva do que você já tem até lá?";

export function dicaPronta(tipo: string | null): string {
  return tipo && tipo in DICAS_PRONTAS ? DICAS_PRONTAS[tipo as TipoErro].dica : DICA_SEM_ERRO;
}
