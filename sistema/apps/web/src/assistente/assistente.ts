import type { PainelAtividade, ResolucaoProfessor, ResumoAtividadeAluno, TipoErroGuardado } from "../escola/api";
import { DICAS_PRONTAS } from "../../../api/src/dicas-prontas";
import { PROBLEMAS } from "../problemas";
import { conceitoPorId, type Conceito } from "../conceitos/conceitos";

/*
 * Assistente do aluno e do professor.
 *
 * Hoje ele funciona por regras, no próprio aparelho: lê prazos, questões que faltam e os
 * tipos de erro que o caderno já registra, e monta o cronograma e o retorno. Nada sai do
 * aparelho e nada é inventado: cada frase vem de um dado do painel.
 * Quando a chave do Claude (inteligência artificial da Anthropic) estiver configurada no
 * servidor, o texto do retorno poderá ser escrito por ele, a partir destes mesmos dados.
 */

// ---------------------------------------------------------------------------
// Cronograma de estudo do aluno
// ---------------------------------------------------------------------------

export interface ItemCronograma {
  tipo: "atividade" | "praticar" | "revisar";
  texto: string;
  detalhe?: string;
  href: string;
  minutos: number;
}
export interface DiaCronograma {
  data: Date;
  rotulo: string;
  itens: ItemCronograma[];
  ultimoDiaDe?: string[];
}

const DIA_MS = 24 * 60 * 60 * 1000;
const MINUTOS_POR_QUESTAO = 15;
const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const rotuloDia = (d: Date, hoje: Date) => {
  const dif = Math.round((inicioDoDia(d).getTime() - inicioDoDia(hoje).getTime()) / DIA_MS);
  if (dif === 0) return "Hoje";
  if (dif === 1) return "Amanhã";
  const s = d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * Distribui as questões que faltam até o prazo de cada atividade, começando pela que vence
 * primeiro, respeitando o tempo que o aluno disse ter por dia. Dias que sobram recebem um
 * problema de desafio para praticar.
 */
export function montarCronograma(atividades: ResumoAtividadeAluno[], minutosPorDia: number, hoje = new Date(), dias = 7): DiaCronograma[] {
  const porDia = Math.max(1, Math.floor(minutosPorDia / MINUTOS_POR_QUESTAO));
  const agenda: DiaCronograma[] = Array.from({ length: dias }, (_, i) => {
    const data = new Date(inicioDoDia(hoje).getTime() + i * DIA_MS);
    return { data, rotulo: rotuloDia(data, hoje), itens: [] };
  });
  const usado = agenda.map(() => 0);

  const pendentes = atividades
    .filter((a) => a.aberta && a.conferidas < a.questoes)
    .map((a) => ({ a, vence: a.fechaEm ? new Date(a.fechaEm) : null }))
    .sort((x, y) => (x.vence?.getTime() ?? Infinity) - (y.vence?.getTime() ?? Infinity));

  for (const { a, vence } of pendentes) {
    let faltam = a.questoes - a.conferidas;
    // Último dia útil: o dia do prazo (se cair na semana) ou o fim da semana.
    let ultimo = dias - 1;
    if (vence) {
      const k = Math.floor((inicioDoDia(vence).getTime() - inicioDoDia(hoje).getTime()) / DIA_MS);
      ultimo = Math.max(0, Math.min(dias - 1, k));
      if (k >= 0 && k < dias) (agenda[k]!.ultimoDiaDe ??= []).push(a.titulo);
    }
    // Espalha: prefere terminar um dia antes do prazo, para sobrar folga.
    const alvo = Math.max(0, ultimo - (vence ? 1 : 0));
    const diasUteis = alvo + 1;
    const ritmo = Math.max(1, Math.ceil(faltam / diasUteis));
    let numero = a.conferidas + 1;
    for (let d = 0; d <= ultimo && faltam > 0; d++) {
      const cabe = Math.min(ritmo, porDia - usado[d]!, faltam);
      if (cabe <= 0) continue;
      const ate = numero + cabe - 1;
      agenda[d]!.itens.push({
        tipo: "atividade",
        texto: a.titulo,
        detalhe: cabe === 1 ? `Questão ${numero}` : `Questões ${numero} a ${ate}`,
        href: `#/aluno/atividade?id=${a.id}`,
        minutos: cabe * MINUTOS_POR_QUESTAO,
      });
      usado[d]! += cabe;
      faltam -= cabe;
      numero = ate + 1;
    }
    if (faltam > 0) {
      // Não coube no tempo escolhido: tudo o que sobrou vai para o primeiro dia, com aviso.
      agenda[0]!.itens.push({
        tipo: "atividade",
        texto: a.titulo,
        detalhe: `Mais ${faltam} ${faltam === 1 ? "questão" : "questões"}: o tempo por dia não está dando`,
        href: `#/aluno/atividade?id=${a.id}`,
        minutos: faltam * MINUTOS_POR_QUESTAO,
      });
    }
  }

  // Dias livres: um desafio diferente por dia, para não esquecer o que aprendeu.
  const desafios = PROBLEMAS.filter((p) => p.nivel === "desafio");
  let k = 0;
  agenda.forEach((dia, i) => {
    if (dia.itens.length === 0 && desafios.length > 0) {
      const p = desafios[(k++ + i) % desafios.length]!;
      dia.itens.push({ tipo: "praticar", texto: `Desafio: ${p.tema}`, detalhe: p.enunciado, href: `#/caderno?problema=${p.id}`, minutos: MINUTOS_POR_QUESTAO });
    }
  });
  return agenda;
}

// ---------------------------------------------------------------------------
// Retorno para o professor
// ---------------------------------------------------------------------------

/** Que conceito revisar para cada tipo de erro (quando houver um). */
export const CONCEITO_DO_ERRO: Partial<Record<TipoErroGuardado, string>> = {
  porcentagem: "porcentagem",
  raiz_falsa: "raiz-falsa",
  ganhou_solucoes: "raiz-falsa",
  faltou_solucao: "segundo-grau",
  perdeu_solucoes: "segundo-grau",
};

export const SUGESTAO_DO_ERRO: Partial<Record<TipoErroGuardado, string>> = {
  sinal: "Retome na lousa uma equação com termos dos dois lados e peça para a turma dizer, em voz alta, o que acontece com o sinal ao mudar de lado.",
  porcentagem: "Faça três contas rápidas de porcentagem como decimal (10%, 5%, 12,5%) e uma de descontos em sequência, comparando com a soma das taxas.",
  virgula: "Peça para estimarem o resultado antes de fazer a conta (\"dá perto de quanto?\"). Quem estima percebe a vírgula fora do lugar.",
  arredondamento: "Combine com a turma: arredondar só na última linha. Mostre a diferença de centavos que um arredondamento no meio provoca.",
  conta: "Os erros foram de conta, não de raciocínio. Vale pedir que refaçam só a linha marcada, sem recomeçar o problema.",
  algebra: "Revise a regra do passo válido: a mesma operação dos dois lados. Um exemplo com balança ajuda.",
  perdeu_solucoes: "Mostre por que não se divide por x sem antes perguntar se x pode ser zero.",
  raiz_falsa: "Reforce o hábito de testar a resposta no enunciado, principalmente depois de elevar ao quadrado.",
  faltou_solucao: "Lembre que equação do 2º grau pode ter duas soluções e peça para escreverem as duas.",
  ganhou_solucoes: "Reforce o teste da resposta no enunciado, principalmente depois de elevar ao quadrado.",
};

export interface RetornoTurma {
  resumo: string;
  pontos: { titulo: string; texto: string; conceito?: Conceito }[];
  chamar: { nome: string; motivo: string }[];
  mensagemTurma: string;
}

const nomeErro = (t: TipoErroGuardado) => DICAS_PRONTAS[t]?.nome ?? t;
const lista = (nomes: string[]) => (nomes.length <= 1 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`);

export function retornoDaTurma(p: PainelAtividade): RetornoTurma {
  const total = p.alunos.length;
  const celulas = p.alunos.flatMap((a) => a.questoes);
  const conferidas = celulas.filter((c) => c.situacao === "conferida").length;
  const terminaram = p.alunos.filter((a) => a.questoes.every((q) => q.situacao === "conferida")).length;
  const naoComecaram = p.alunos.filter((a) => a.questoes.every((q) => q.situacao === "nao_comecou"));
  const pct = celulas.length ? Math.round((conferidas / celulas.length) * 100) : 0;

  const pontos: RetornoTurma["pontos"] = [];
  const maisComum = [...p.errosComuns].sort((a, b) => b.alunos - a.alunos)[0];
  if (maisComum) {
    const cid = CONCEITO_DO_ERRO[maisComum.tipoErro];
    pontos.push({
      titulo: `Revisar: ${nomeErro(maisComum.tipoErro).toLowerCase()} (questão ${maisComum.ordem})`,
      texto: `${maisComum.alunos} ${maisComum.alunos === 1 ? "aluno travou" : "alunos travaram"} nesse erro. ${SUGESTAO_DO_ERRO[maisComum.tipoErro] ?? ""}`.trim(),
      conceito: cid ? conceitoPorId(cid) : undefined,
    });
  }
  // A questão em que menos gente chegou ao fim.
  const porQuestao = p.questoes.map((q) => {
    const daQuestao = p.alunos.map((a) => a.questoes.find((x) => x.questaoId === q.id));
    return { q, ok: daQuestao.filter((c) => c?.situacao === "conferida").length, travou: daQuestao.filter((c) => c?.situacao === "travou").length };
  });
  const dificil = [...porQuestao].sort((a, b) => a.ok - b.ok || b.travou - a.travou)[0];
  if (dificil && total > 0 && dificil.ok < total) {
    pontos.push({
      titulo: `Questão ${dificil.q.ordem} foi a mais difícil`,
      texto: `${dificil.ok} de ${total} conferiram${dificil.travou ? ` e ${dificil.travou} travaram` : ""}. Vale resolver uma parecida junto com a turma antes de seguir.`,
    });
  }
  const acertaram = porQuestao.filter((x) => total > 0 && x.ok === total).map((x) => `questão ${x.q.ordem}`);
  if (acertaram.length) {
    pontos.push({ titulo: "O que a turma já domina", texto: `Todos conferiram a ${lista(acertaram)}. Dá para avançar nesse conteúdo.` });
  }

  const chamar: RetornoTurma["chamar"] = [];
  for (const a of p.alunos) {
    const travadas = a.questoes.filter((q) => q.situacao === "travou");
    if (travadas.length >= 1) {
      const tipos = [...new Set(travadas.map((t) => t.tipoErro).filter(Boolean) as TipoErroGuardado[])].map((t) => nomeErro(t).toLowerCase());
      const dicas = a.questoes.reduce((s, q) => s + q.dicas, 0);
      chamar.push({ nome: a.nome, motivo: `travou em ${travadas.length} ${travadas.length === 1 ? "questão" : "questões"}${tipos.length ? ` (${lista(tipos)})` : ""}${dicas ? `, viu ${dicas} ${dicas === 1 ? "dica" : "dicas"}` : ""}` });
    }
  }
  for (const a of naoComecaram) chamar.push({ nome: a.nome, motivo: "ainda não começou" });

  const resumo =
    total === 0
      ? "Ainda não há alunos nesta turma."
      : `${terminaram} de ${total} ${total === 1 ? "aluno terminou" : "alunos terminaram"} e ${pct}% das questões já foram conferidas.${naoComecaram.length ? ` ${naoComecaram.length} ainda não ${naoComecaram.length === 1 ? "começou" : "começaram"}.` : ""}`;

  const mensagemTurma = [
    `Turma, olhei o "${p.atividade.titulo}".`,
    terminaram > 0 ? `${terminaram} ${terminaram === 1 ? "pessoa já terminou" : "pessoas já terminaram"}, parabéns.` : "",
    maisComum ? `O erro que mais apareceu foi ${nomeErro(maisComum.tipoErro).toLowerCase()} na questão ${maisComum.ordem}: ${DICAS_PRONTAS[maisComum.tipoErro]?.dica ?? ""}` : "",
    "Quem travou, abra a questão de novo e confira a linha marcada antes de pedir a resposta.",
  ]
    .filter(Boolean)
    .join(" ");

  return { resumo, pontos, chamar, mensagemTurma };
}

/** Comentário sugerido para um aluno, a partir da resolução dele. O professor edita antes de usar. */
export function comentarioParaAluno(r: ResolucaoProfessor): string {
  const primeiro = r.aluno.nome.split(" ")[0];
  const feitas = r.questoes.filter((q) => q.situacao === "conferida").map((q) => q.ordem);
  const travadas = r.questoes.filter((q) => q.situacao === "travou" || q.situacao === "nao_confere");
  const partes = [`${primeiro},`];
  if (feitas.length) partes.push(`você conferiu ${feitas.length === 1 ? "a questão" : "as questões"} ${lista(feitas.map(String))}, muito bem.`);
  for (const q of travadas) {
    if (q.tipoErro && q.primeiraErrada) {
      partes.push(`Na questão ${q.ordem}, olhe de novo a linha ${q.primeiraErrada}: o caderno apontou ${nomeErro(q.tipoErro).toLowerCase()}. ${DICAS_PRONTAS[q.tipoErro]?.dica ?? ""}`);
    } else {
      partes.push(`Na questão ${q.ordem}, a resposta final ainda não confere. Releia o enunciado e confira cada linha.`);
    }
  }
  const semComecar = r.questoes.filter((q) => q.situacao === "nao_comecou").map((q) => q.ordem);
  if (semComecar.length) partes.push(`Falta começar ${semComecar.length === 1 ? "a questão" : "as questões"} ${lista(semComecar.map(String))}.`);
  if (!travadas.length && !semComecar.length) partes.push("Tudo conferido. Se quiser ir além, tente um dos desafios do caderno.");
  return partes.join(" ");
}
