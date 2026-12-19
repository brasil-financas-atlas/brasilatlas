import { valoresDe } from "../../../api/src/perguntas-iniciais";

/*
 * O jeito de estudar escolhido na primeira visita (pergunta "formato"): para cada um, onde ele está no site.
 * O aluno não fica preso a vídeo e texto. "aulas" é o jeito padrão e não precisa de explicação.
 */

export interface JeitoDeEstudar {
  valor: string;
  titulo: string;
  texto: string;
  href: string;
  acao: string;
}

export const JEITOS: readonly JeitoDeEstudar[] = [
  {
    valor: "ouvir",
    titulo: "Ouvindo",
    texto: "Toda aula com texto tem o botão Ouvir como podcast: a Bia explica e o Téo pergunta. Dá para estudar no ônibus.",
    href: "#/trilhas/minha",
    acao: "Abrir minha trilha",
  },
  {
    valor: "papel",
    titulo: "No papel",
    texto: "Leia no livro, na apostila ou na aula impressa. Na hora das contas, passe para o caderno inteligente, que confere linha por linha.",
    href: "#/caderno",
    acao: "Abrir o caderno",
  },
  {
    valor: "meu_material",
    titulo: "Com o seu material",
    texto: "Tem lista da escola ou exercício de outro livro? Digite no caderno livre e resolva lá: cada linha é conferida e a dica vem como pergunta.",
    href: "#/caderno",
    acao: "Abrir o caderno livre",
  },
  {
    valor: "conversa",
    titulo: "Conversando",
    texto: "Em qualquer aula, selecione um trecho ou abra o IAguará no canto da tela e pergunte. Ele ajuda você a pensar, sem entregar a resposta.",
    href: "#/jornada",
    acao: "Falar com o tutor",
  },
];

/** Os jeitos escolhidos, na ordem que o aluno marcou. "Ainda não sei" mostra todos, para testar. */
export function jeitosEscolhidos(formato: string | undefined): readonly JeitoDeEstudar[] {
  const escolhidos = valoresDe(formato);
  if (escolhidos.includes("testar")) return JEITOS;
  return escolhidos.map((v) => JEITOS.find((j) => j.valor === v)).filter((j): j is JeitoDeEstudar => !!j);
}
