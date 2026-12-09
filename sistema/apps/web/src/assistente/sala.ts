import type { PainelAtividade, TipoErroGuardado } from "../escola/api";
import { DICAS_PRONTAS } from "../../../api/src/dicas-prontas";
import { PROBLEMAS, type Problema } from "../problemas";
import { conceitoPorId, type Conceito } from "../conceitos/conceitos";
import { problemasQueTreinam } from "../aluno/historico";
import { CONCEITO_DO_ERRO, SUGESTAO_DO_ERRO } from "./assistente";

/*
 * Ferramentas do professor montadas a partir do painel de uma atividade: o plano da
 * próxima aula, os grupos pelo tipo de erro e os avisos de quem precisa de ajuda agora.
 * Tudo por regras, a partir do que o caderno registrou: nada é inventado nem enviado.
 */

type Aluno = PainelAtividade["alunos"][number];
const nomeErro = (t: TipoErroGuardado) => DICAS_PRONTAS[t]?.nome ?? t;
const primeiroNome = (nome: string) => nome.split(" ")[0] ?? nome;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Tipo de erro em que o aluno mais travou nesta atividade (empate: o da questão que vem antes). */
export function erroPrincipal(a: Aluno): TipoErroGuardado | null {
  const conta = new Map<TipoErroGuardado, number>();
  for (const q of a.questoes) if (q.situacao === "travou" && q.tipoErro) conta.set(q.tipoErro, (conta.get(q.tipoErro) ?? 0) + 1);
  let melhor: TipoErroGuardado | null = null;
  for (const [t, n] of conta) if (!melhor || n > conta.get(melhor)!) melhor = t;
  return melhor;
}

/** Problemas do banco que treinam o erro e que não estão nesta atividade. */
function paraTreinar(tipo: TipoErroGuardado, p: PainelAtividade, quantos = 2): Problema[] {
  const naAtividade = new Set(p.questoes.map((q) => q.enunciado.trim()));
  return problemasQueTreinam(tipo)
    .filter((x) => !naAtividade.has(x.enunciado.trim()))
    .sort((a, b) => Number(a.nivel === "desafio") - Number(b.nivel === "desafio"))
    .slice(0, quantos);
}

// ---------------------------------------------------------------------------
// Grupos pelo tipo de erro
// ---------------------------------------------------------------------------

export interface Grupo {
  chave: string;
  titulo: string;
  tarefa: string;
  alunos: string[];
  problemas: Problema[];
}

export function gruposPorErro(p: PainelAtividade): Grupo[] {
  const porErro = new Map<TipoErroGuardado, string[]>();
  const naoComecaram: string[] = [];
  const terminaram: string[] = [];
  const andamento: string[] = [];
  for (const a of p.alunos) {
    const e = erroPrincipal(a);
    if (e) porErro.set(e, [...(porErro.get(e) ?? []), a.nome]);
    else if (a.questoes.every((q) => q.situacao === "nao_comecou")) naoComecaram.push(a.nome);
    else if (a.questoes.every((q) => q.situacao === "conferida")) terminaram.push(a.nome);
    else andamento.push(a.nome);
  }
  const grupos: Grupo[] = [...porErro]
    .sort((x, y) => y[1].length - x[1].length)
    .map(([tipo, alunos]) => ({
      chave: tipo,
      titulo: nomeErro(tipo),
      tarefa: `Refazer a linha marcada e depois resolver um problema que treina esse ponto. ${DICAS_PRONTAS[tipo]?.dica ?? ""}`.trim(),
      alunos,
      problemas: paraTreinar(tipo, p),
    }));
  if (andamento.length)
    grupos.push({
      chave: "andamento",
      titulo: "Em andamento, sem travar",
      tarefa: "Terminar a atividade. Quem tem resposta que não confere relê o enunciado e confere a unidade (reais, porcentagem, meses).",
      alunos: andamento,
      problemas: [],
    });
  if (terminaram.length)
    grupos.push({
      chave: "terminaram",
      titulo: "Terminaram tudo",
      tarefa: "Seguir para um desafio e, depois, ajudar um colega explicando o raciocínio, sem dar a resposta.",
      alunos: terminaram,
      problemas: PROBLEMAS.filter((x) => x.nivel === "desafio").slice(0, 2),
    });
  if (naoComecaram.length)
    grupos.push({
      chave: "nao_comecaram",
      titulo: "Ainda não começaram",
      tarefa: "Começar pela questão 1 com o professor por perto. Primeiro, contar com as próprias palavras o que o problema pede.",
      alunos: naoComecaram,
      problemas: [],
    });
  return grupos;
}

// ---------------------------------------------------------------------------
// Aviso cedo
// ---------------------------------------------------------------------------

export interface Aviso {
  pessoaId: string;
  nome: string;
  nivel: "agora" | "atencao";
  motivos: string[];
}

const DIA_MS = 24 * 60 * 60 * 1000;

/** Quem precisa de ajuda antes que fique para trás. "agora": conversar ainda nesta aula. */
export function avisosCedo(p: PainelAtividade, agora = Date.now()): Aviso[] {
  const fecha = p.atividade.fechaEm ? new Date(p.atividade.fechaEm).getTime() : null;
  const aberta = p.atividade.situacao === "publicada";
  const avisos: Aviso[] = [];
  for (const a of p.alunos) {
    const travadas = a.questoes.filter((q) => q.situacao === "travou");
    const dicas = travadas.reduce((s, q) => s + q.dicas, 0);
    const naoConfere = a.questoes.filter((q) => q.situacao === "nao_confere").length;
    const nada = a.questoes.every((q) => q.situacao === "nao_comecou");
    const agoraMotivos: string[] = [];
    const atencao: string[] = [];
    if (travadas.length >= 2) agoraMotivos.push(`travou em ${plural(travadas.length, "questão", "questões")}`);
    if (dicas >= 3) agoraMotivos.push(`viu ${dicas} dicas e continua travado`);
    if (nada && aberta && fecha !== null && fecha - agora <= 2 * DIA_MS)
      agoraMotivos.push(fecha < agora ? "não começou e o prazo já passou" : "não começou e o prazo termina em até 2 dias");
    else if (nada && aberta) atencao.push("ainda não começou");
    if (travadas.length === 1 && dicas < 3) {
      const t = travadas[0]!.tipoErro;
      atencao.push(`travou numa questão${t ? ` (${nomeErro(t).toLowerCase()})` : ""}`);
    }
    if (naoConfere) atencao.push(`a resposta final não confere em ${plural(naoConfere, "questão", "questões")}`);
    if (agoraMotivos.length) avisos.push({ pessoaId: a.pessoaId, nome: a.nome, nivel: "agora", motivos: [...agoraMotivos, ...atencao] });
    else if (atencao.length) avisos.push({ pessoaId: a.pessoaId, nome: a.nome, nivel: "atencao", motivos: atencao });
  }
  return avisos.sort((x, y) => (x.nivel === y.nivel ? x.nome.localeCompare(y.nome, "pt-BR") : x.nivel === "agora" ? -1 : 1));
}

// ---------------------------------------------------------------------------
// Plano da próxima aula
// ---------------------------------------------------------------------------

export interface EtapaAula {
  minutos: number;
  titulo: string;
  texto: string;
  conceito?: Conceito;
  problema?: Problema;
}
export interface PlanoAula {
  foco: string;
  etapas: EtapaAula[];
  perguntaDeSaida: string;
}

const PERGUNTA_DE_SAIDA: Record<TipoErroGuardado, string> = {
  sinal: "Em 7x + 3 = 2x − 12, o que acontece com o +3 quando ele passa para o outro lado? Por quê?",
  porcentagem: "Dois descontos seguidos de 10% dão 20% de desconto? Mostre com um preço de R$ 100.",
  virgula: "Sem fazer a conta, 1.500 × 1,1 dá perto de 150, de 1.650 ou de 16.500? Como você sabe?",
  arredondamento: "Por que arredondar só na última linha? Dê um exemplo em que os centavos mudam.",
  conta: "Refaça a conta da linha marcada e escreva o que estava diferente.",
  algebra: "Que operações podemos fazer dos dois lados de uma igualdade sem mudar a solução?",
  perdeu_solucoes: "Por que não podemos dividir os dois lados de x² = 3x por x? Que solução some?",
  raiz_falsa: "Como você testa se uma resposta serve mesmo para a equação do enunciado?",
  faltou_solucao: "Quantas soluções x² = 9 tem? Quais são?",
  ganhou_solucoes: "Como você testa se uma resposta serve mesmo para a equação do enunciado?",
  interpretacao: "Releia o enunciado: o segundo desconto vale sobre o preço original ou sobre o novo preço?",
};

export function planoDeAula(p: PainelAtividade): PlanoAula {
  const grupos = gruposPorErro(p);
  const contagem = new Map<TipoErroGuardado, number>();
  for (const e of p.errosComuns) contagem.set(e.tipoErro, (contagem.get(e.tipoErro) ?? 0) + e.alunos);
  for (const a of p.alunos) {
    const e = erroPrincipal(a);
    if (e && !p.errosComuns.length) contagem.set(e, (contagem.get(e) ?? 0) + 1);
  }
  const foco = [...contagem].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const resumoGrupos = grupos.map((g) => `${g.titulo.toLowerCase()} (${g.alunos.length})`).join("; ");

  if (!foco) {
    const desafio = PROBLEMAS.find((x) => x.nivel === "desafio" && !p.questoes.some((q) => q.enunciado.trim() === x.enunciado.trim()));
    return {
      foco: "A turma não travou em nenhum erro: dá para avançar.",
      etapas: [
        { minutos: 5, titulo: "Aquecimento", texto: "Peça para dois alunos contarem, em voz alta, como resolveram a questão mais longa da atividade." },
        { minutos: 15, titulo: "Conteúdo novo", texto: "Apresente o próximo assunto partindo do que a turma já domina nesta atividade." },
        { minutos: 25, titulo: "Desafio em duplas", texto: "Duplas resolvem um desafio no caderno e comparam o caminho, linha por linha.", problema: desafio },
        { minutos: 5, titulo: "Fechamento", texto: "Cada dupla escreve em uma frase o que aprendeu com o desafio." },
      ],
      perguntaDeSaida: "Qual passo do desafio foi o mais difícil, e como vocês perceberam que estava certo?",
    };
  }

  const cid = CONCEITO_DO_ERRO[foco];
  const exemplo = paraTreinar(foco, p, 1)[0];
  const questao = p.errosComuns.filter((e) => e.tipoErro === foco).sort((a, b) => b.alunos - a.alunos)[0];
  const alunosNoFoco = grupos.find((g) => g.chave === foco)?.alunos.length ?? contagem.get(foco) ?? 0;
  return {
    foco: `${nomeErro(foco)}: ${plural(alunosNoFoco, "aluno travou", "alunos travaram")} nisso${questao ? `, principalmente na questão ${questao.ordem}` : ""}.`,
    etapas: [
      {
        minutos: 5,
        titulo: "Aquecimento",
        texto: `Escreva no quadro uma conta curta parecida com a ${questao ? `questão ${questao.ordem}` : "da atividade"} e peça a resposta em um minuto, sem calculadora. Ouça duas respostas diferentes antes de corrigir.`,
      },
      {
        minutos: 10,
        titulo: "Retomar o conceito",
        texto: `${SUGESTAO_DO_ERRO[foco] ?? DICAS_PRONTAS[foco]?.explicacao ?? ""}`.trim(),
        conceito: cid ? conceitoPorId(cid) : undefined,
      },
      {
        minutos: 10,
        titulo: "Exemplo resolvido no quadro",
        texto: "Resolva junto com a turma, uma linha por vez. A cada linha, pergunte o que mudou em relação à anterior e se ainda vale a igualdade.",
        problema: exemplo,
      },
      {
        minutos: 20,
        titulo: "Prática em grupos",
        texto: `Separe a turma pelos grupos sugeridos nesta tela: ${resumoGrupos}. Cada grupo tem a sua tarefa e os seus problemas.`,
      },
      {
        minutos: 5,
        titulo: "Fechamento",
        texto: "Cada aluno responde a pergunta de saída num papel e entrega. Use as respostas para decidir se o assunto precisa de mais uma aula.",
      },
    ],
    perguntaDeSaida: PERGUNTA_DE_SAIDA[foco],
  };
}
