import { DICAS_PRONTAS } from "../../../api/src/dicas-prontas";
import type { TipoErro } from "../caderno/cas/tipos";
import { lerHistorico, type Registro } from "./historico";

/*
 * Memória dos erros: o que o aluno errou nas aulas e no caderno, guardado só neste aparelho. Sem IA:
 * vale para qualquer ano. A aula abre lembrando a questão que ficou para trás e, quando o assunto
 * combina, o erro de conta que mais se repete no caderno, com a dica pronta.
 */

export interface ErroAula {
  em: number;
  aula: string;
  exercicio: string;
  numero: number;
  escolhida: string;
  acertou: boolean;
}

const CHAVE = "atlas.erros-aula.v1";
const LIMITE = 200;

export function lerErrosAula(): ErroAula[] {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE) ?? "[]") as ErroAula[];
    return Array.isArray(lista) ? lista.filter((e) => e && typeof e.exercicio === "string") : [];
  } catch {
    return [];
  }
}

/** Uma tentativa numa questão da aula (só a primeira de cada visita importa para lembrar). */
export function registrarTentativaAula(t: Omit<ErroAula, "em">, agora = Date.now()): void {
  try {
    const lista = [...lerErrosAula(), { ...t, em: agora }].slice(-LIMITE);
    localStorage.setItem(CHAVE, JSON.stringify(lista));
  } catch {
    // Sem armazenamento: a aula segue sem memória.
  }
}

/** Que erros do caderno combinam com o assunto da aula (pelo título e pelo id). */
const ASSUNTO: { erro: TipoErro; aula: RegExp }[] = [
  { erro: "porcentagem", aula: /porcent|infla|juro|desconto|financ|invest/i },
  { erro: "arredondamento", aula: /juro|infla|invest|financ/i },
  { erro: "virgula", aula: /juro|porcent|financ|invest/i },
  { erro: "conta", aula: /juro|porcent|financ|invest|equa/i },
  { erro: "sinal", aula: /equa|álgebra|algebra|função|funcao/i },
  { erro: "algebra", aula: /equa|álgebra|algebra|função|funcao/i },
];

export interface Lembrete {
  tipo: "questao" | "caderno";
  texto: string;
  /** Questão a refazer (id do exercício). */
  exercicio?: string;
}

const UM_MES = 30 * 24 * 3600 * 1000;

export function lembretesDaAula(
  aula: { id: string; titulo: string },
  errosAula: ErroAula[] = lerErrosAula(),
  historico: Registro[] = lerHistorico(),
  agora = Date.now(),
): Lembrete[] {
  const lembretes: Lembrete[] = [];
  // Questões desta aula cuja última tentativa foi errada.
  const ultima = new Map<string, ErroAula>();
  for (const e of errosAula) if (e.aula === aula.id) ultima.set(e.exercicio, e);
  const pendentes = [...ultima.values()].filter((e) => !e.acertou).sort((a, b) => a.numero - b.numero);
  if (pendentes.length === 1) {
    const p = pendentes[0]!;
    lembretes.push({ tipo: "questao", exercicio: p.exercicio, texto: `Da outra vez, a questão ${p.numero} ficou para trás (você marcou a ${p.escolhida}). Vale tentar de novo.` });
  } else if (pendentes.length > 1) {
    const nums = pendentes.map((p) => p.numero);
    lembretes.push({
      tipo: "questao",
      exercicio: pendentes[0]!.exercicio,
      texto: `Da outra vez, as questões ${nums.slice(0, -1).join(", ")} e ${nums.at(-1)} ficaram para trás. Vale tentar de novo.`,
    });
  }
  // Erro do caderno que mais se repete no último mês, quando combina com esta aula.
  const assunto = `${aula.id} ${aula.titulo}`;
  const contagem = new Map<TipoErro, number>();
  for (const r of historico) if (r.tipoErro && agora - r.em < UM_MES) contagem.set(r.tipoErro, (contagem.get(r.tipoErro) ?? 0) + 1);
  const combina = [...contagem]
    .filter(([t, n]) => n >= 2 && ASSUNTO.some((a) => a.erro === t && a.aula.test(assunto)))
    .sort((a, b) => b[1] - a[1])[0];
  if (combina) {
    const [t, n] = combina;
    const d = DICAS_PRONTAS[t];
    lembretes.push({ tipo: "caderno", texto: `No caderno, o erro que mais apareceu no último mês foi ${d.nome.toLowerCase()} (${n} vezes). Lembrete para esta aula: ${d.dica}` });
  }
  return lembretes;
}
