import type { PainelAtividade } from "./api";

/*
 * Habilidades da Base Nacional Comum Curricular (BNCC, o documento oficial do Ministério da
 * Educação que diz o que cada ano deve aprender) ligadas aos temas dos problemas do caderno.
 * Os resumos são nossos, para caber na tela: o texto oficial de cada código está no site da
 * Base (basenacionalcomum.mec.gov.br). A ligação tema → habilidade é uma sugestão para a
 * coordenação conferir, não um parecer oficial.
 */

export interface Habilidade {
  codigo: string;
  ano: string;
  resumo: string;
  temas: RegExp;
}

export const HABILIDADES: Habilidade[] = [
  { codigo: "EF07MA02", ano: "7º ano", resumo: "Porcentagens com acréscimos e descontos, no contexto da educação financeira.", temas: /porcent|desconto|compra/i },
  { codigo: "EF07MA18", ano: "7º ano", resumo: "Problemas com equações do 1º grau, usando as propriedades da igualdade.", temas: /^equa(ç|c)(õ|o)es$/i },
  { codigo: "EF09MA05", ano: "9º ano", resumo: "Percentuais sucessivos e taxas percentuais, no contexto da educação financeira.", temas: /porcent|juros compostos|infla|taxa/i },
  { codigo: "EF09MA09", ano: "9º ano", resumo: "Problemas que levam a equações do 2º grau.", temas: /2º grau|segundo grau/i },
  { codigo: "EM13MAT104", ano: "Ensino médio", resumo: "Interpretar taxas e índices socioeconômicos, como a inflação.", temas: /infla/i },
  { codigo: "EM13MAT203", ano: "Ensino médio", resumo: "Matemática para decidir: orçamento, simulação de juros, compras e financiamentos.", temas: /financ|parcel|cart|rotativo/i },
  { codigo: "EM13MAT303", ano: "Ensino médio", resumo: "Comparar juros simples e juros compostos (crescimento linear e exponencial).", temas: /simples/i },
  { codigo: "EM13MAT304", ano: "Ensino médio", resumo: "Funções exponenciais na matemática financeira.", temas: /juros compostos|taxa equivalente|financ|infla(ç|c)(ã|a)o acumulada/i },
  { codigo: "EM13MAT305", ano: "Ensino médio", resumo: "Funções logarítmicas, inclusive em problemas de matemática financeira.", temas: /logar/i },
];

export const habilidadesDoTema = (tema: string | null | undefined) => (tema ? HABILIDADES.filter((h) => h.temas.test(tema)) : []);

export interface LinhaRelatorio {
  habilidade: Habilidade;
  questoes: number;
  respostas: number;
  conferidas: number;
  travadas: number;
  semComecar: number;
}

/** Junta os painéis das atividades e conta, por habilidade, como os alunos foram. */
export function relatorioPorHabilidade(paineis: PainelAtividade[]): LinhaRelatorio[] {
  const linhas = new Map(HABILIDADES.map((h) => [h.codigo, { habilidade: h, questoes: 0, respostas: 0, conferidas: 0, travadas: 0, semComecar: 0 }]));
  for (const p of paineis) {
    for (const q of p.questoes) {
      for (const h of habilidadesDoTema(q.tema)) {
        const l = linhas.get(h.codigo)!;
        l.questoes++;
        for (const a of p.alunos) {
          const c = a.questoes.find((x) => x.questaoId === q.id);
          l.respostas++;
          if (c?.situacao === "conferida") l.conferidas++;
          else if (c?.situacao === "travou") l.travadas++;
          else if (!c || c.situacao === "nao_comecou") l.semComecar++;
        }
      }
    }
  }
  return [...linhas.values()];
}
