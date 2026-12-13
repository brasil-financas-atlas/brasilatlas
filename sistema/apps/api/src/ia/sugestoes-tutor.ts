/*
 * Perguntas prontas do IAguará. O aplicativo mostra estes botões e o servidor reconhece estes
 * textos: quando a pergunta é uma delas, sem conversa antes, a resposta não depende do aluno
 * e fica guardada para todos (ver cache-respostas.ts). Mudar um texto aqui muda nos dois lados.
 */
export const SUGESTOES_AULA = ["Explica esta aula de outro jeito", "Onde eu uso isso na vida real?", "Qual é o erro mais comum nesse assunto?"];
export const SUGESTOES_CADERNO_COM_ERRO = ["Onde eu errei?", "Me dá uma pista sem a resposta", "Que conceito eu preciso revisar?"];
export const SUGESTOES_CADERNO = ["Por onde eu começo?", "Qual fórmula serve aqui?", "Estou no caminho certo?"];
export const SUGESTOES_GERAIS = ["O que eu mais erro?", "O que estudar hoje?", "Me explica juros compostos"];

/** As que valem igual para qualquer aluno com a mesma tela. "O que eu mais erro?" depende do aluno. */
export const PERGUNTAS_COMPARTILHADAS: ReadonlySet<string> = new Set([
  ...SUGESTOES_AULA,
  ...SUGESTOES_CADERNO_COM_ERRO,
  ...SUGESTOES_CADERNO,
  "Me explica juros compostos",
]);
