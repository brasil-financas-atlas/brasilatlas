import { DICAS_PRONTAS, type TipoErro } from "./dicas-prontas.js";

/* Usado pelo aplicativo (sem IA) e pelo servidor: nada aqui chama modelo. */

export type IntencaoConversa = "porque" | "nao_entendi" | "discordo";

/** Respostas prontas para os botões, quando a IA está desligada, falhou ou foi barrada. */
export function respostaPronta(tipo: TipoErro | null, intencao: IntencaoConversa): string {
  if (intencao === "discordo") {
    return "Faça um teste: escolha um valor que deixe a linha de cima verdadeira e coloque o mesmo valor na linha marcada. Se ela deixar de ser verdadeira, o passo mudou a conta. O que acontece no seu caso?";
  }
  const nome = tipo ? DICAS_PRONTAS[tipo]?.nome : null;
  if (intencao === "porque") {
    return tipo
      ? `O verificador encontrou um erro do tipo "${nome}". ${DICAS_PRONTAS[tipo].explicacao} Compare a linha marcada com a de cima, termo por termo: o que mudou?`
      : "Compare a sua última linha com o que o enunciado pede. Ela responde exatamente a pergunta do problema?";
  }
  return "Vamos por partes: leia de novo a linha de cima e diga, com suas palavras, qual operação você fez para chegar na linha marcada. Essa operação vale para os dois lados?";
}
