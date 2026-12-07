import { DICAS_PRONTAS } from "../../../api/src/dicas-prontas";
import type { TipoErro } from "../caderno/cas/tipos";
import type { PainelAtividade } from "../escola/api";
import type { Registro } from "../aluno/historico";
import { erroPrincipal } from "./sala";

/*
 * Recado para a família em linguagem simples: o que o aluno praticou, o que já consegue
 * fazer, o que ainda está treinando e uma pergunta para conversarem em casa.
 * As perguntas falam de situações do dia a dia (preços, promoções, compras parceladas),
 * nunca pedem que a família conte quanto ganha ou quanto deve.
 */

export interface DadosRecado {
  nome: string;
  temas: string[];
  conferidas: number;
  tentadas: number;
  erro: TipoErro | null;
  pendentes?: number;
}

const CONVERSA: [RegExp, string][] = [
  [/cart|rotativo/i, "Conversem sobre o que acontece quando a fatura do cartão não é paga inteira: o valor que fica para o mês seguinte cresce rápido. Por que isso acontece?"],
  [/parcel|financ/i, "Na próxima vez que virem uma compra parcelada numa loja ou propaganda, somem juntos as parcelas e comparem com o preço à vista. Qual sai mais barato?"],
  [/infla/i, "Escolham um produto que vocês compram sempre e lembrem quanto ele custava há um ano. Quanto ficou mais caro, em reais e em porcentagem?"],
  [/porcent|desconto/i, "Quando virem uma promoção com dois descontos seguidos, perguntem: o desconto total é a soma dos dois? Façam a conta com um preço de R$ 100."],
  [/juros|taxa|logar/i, "Perguntem: se alguém guarda dinheiro rendendo 1% ao mês, quanto tempo leva para o valor dobrar? Vale estimar antes e conferir depois no caderno."],
  [/equa/i, "Peça para mostrar uma equação que resolveu e explicar como sabe que a resposta está certa (dá para testar a resposta no enunciado)."],
];
const CONVERSA_PADRAO = "Peça para mostrar um problema que resolveu nesta semana e explicar, com as próprias palavras, o passo mais difícil.";

const lista = (itens: string[]) => (itens.length <= 1 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`);

export function recadoFamilia(d: DadosRecado): { titulo: string; paragrafos: string[]; pergunta: string } {
  const nome = d.nome.split(" ")[0] ?? d.nome;
  const temas = [...new Set(d.temas.filter(Boolean))].slice(0, 4);
  const paragrafos: string[] = [];
  if (d.tentadas === 0) {
    paragrafos.push(`Nesta semana, ${nome} ainda não resolveu problemas no caderno da escola.`);
  } else {
    paragrafos.push(
      `Nesta semana, ${nome} praticou ${temas.length ? lista(temas.map((t) => t.toLowerCase())) : "matemática"} no caderno da escola, que confere cada linha da conta e aponta onde está o erro sem dar a resposta.`,
    );
    paragrafos.push(
      d.conferidas > 0
        ? `Chegou à resposta certa em ${d.conferidas} de ${d.tentadas} ${d.tentadas === 1 ? "problema" : "problemas"}.`
        : `Ainda está chegando à resposta certa: tentou ${d.tentadas} ${d.tentadas === 1 ? "problema" : "problemas"} e segue praticando.`,
    );
  }
  if (d.erro) {
    const dica = DICAS_PRONTAS[d.erro];
    paragrafos.push(`O ponto que ainda está treinando: ${dica?.nome.toLowerCase() ?? "um tipo de conta"}. Errar faz parte; o caderno mostra a linha e ${nome} corrige.`);
  }
  if (d.pendentes) paragrafos.push(`Ainda ${d.pendentes === 1 ? "falta 1 questão" : `faltam ${d.pendentes} questões`} para terminar a atividade da turma.`);
  const tema = temas.join(" ");
  const pergunta = CONVERSA.find(([re]) => re.test(tema))?.[1] ?? CONVERSA_PADRAO;
  return { titulo: `Recado sobre ${nome}`, paragrafos, pergunta };
}

/** Dados do recado a partir do histórico deste aparelho (últimos 7 dias). */
export function dadosDoHistorico(nome: string, registros: Registro[], agora = Date.now()): DadosRecado {
  const semana = registros.filter((r) => agora - r.em <= 7 * 24 * 60 * 60 * 1000);
  const porProblema = new Map<string, boolean>();
  for (const r of semana) {
    const chave = r.problemaId ?? `livre-${r.em}`;
    porProblema.set(chave, (porProblema.get(chave) ?? false) || r.confere);
  }
  const conta = new Map<TipoErro, number>();
  for (const r of semana) if (r.tipoErro) conta.set(r.tipoErro, (conta.get(r.tipoErro) ?? 0) + 1);
  const erro = [...conta].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return {
    nome,
    temas: [...new Set(semana.map((r) => r.tema ?? ""))].filter(Boolean),
    conferidas: [...porProblema.values()].filter(Boolean).length,
    tentadas: porProblema.size,
    erro,
  };
}

/** Dados do recado de cada aluno a partir do painel de uma atividade. */
export function dadosDoPainel(p: PainelAtividade): DadosRecado[] {
  return p.alunos.map((a) => {
    const tentadas = a.questoes.filter((q) => q.situacao !== "nao_comecou");
    const temas = a.questoes
      .filter((q) => q.situacao !== "nao_comecou")
      .map((q) => p.questoes.find((x) => x.id === q.questaoId)?.tema ?? "")
      .filter(Boolean);
    return {
      nome: a.nome,
      temas: temas.length ? temas : p.questoes.map((q) => q.tema ?? "").filter(Boolean),
      conferidas: a.questoes.filter((q) => q.situacao === "conferida").length,
      tentadas: tentadas.length,
      erro: erroPrincipal(a),
      pendentes: a.questoes.filter((q) => q.situacao !== "conferida").length,
    };
  });
}
