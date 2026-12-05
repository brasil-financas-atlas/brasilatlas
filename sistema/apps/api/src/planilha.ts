/*
 * Leitura da planilha de alunos que a secretaria exporta (CSV).
 *
 * Aceita o que o Excel em português gera (separador ";"), o Google Planilhas (","),
 * colunas separadas por tabulação, aspas, quebra de linha dentro de aspas e a marca
 * invisível que o Excel põe no começo do arquivo. Os nomes das colunas são procurados
 * sem acento e sem diferença entre maiúsculas e minúsculas.
 */

export const MAXIMO_LINHAS = 2000;

export interface LinhaPlanilha {
  /** Número da linha no arquivo, contando o cabeçalho como linha 1 (como no Excel). */
  linha: number;
  nome: string;
  turma: string;
  matricula: string | null;
}

export type Leitura =
  | { ok: true; linhas: LinhaPlanilha[] }
  | { ok: false; erro: string };

/** Minúsculas, sem acento e com um espaço só entre as palavras. Para comparar nomes. */
export function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Espaços repetidos viram um, e some o espaço das pontas. Para guardar nomes. */
export const limparEspacos = (texto: string) => texto.replace(/\s+/g, " ").trim();

const COLUNAS: Record<"nome" | "turma" | "matricula", string[]> = {
  nome: ["nome", "aluno", "aluna", "nome do aluno", "nome da aluna", "nome do estudante", "estudante", "nome completo"],
  turma: ["turma", "classe", "sala", "turma/sala"],
  matricula: ["matricula", "ra", "registro", "registro do aluno", "numero de matricula", "n de matricula", "codigo do aluno"],
};

function separarCampos(texto: string, separador: string): string[][] {
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let entreAspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i]!;
    if (entreAspas) {
      if (ch === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else entreAspas = false;
      } else campo += ch;
    } else if (ch === '"' && campo === "") entreAspas = true;
    else if (ch === separador) {
      linha.push(campo);
      campo = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += ch;
  }
  if (campo !== "" || linha.length > 0) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas;
}

export function lerPlanilha(conteudo: string): Leitura {
  const texto = conteudo.replace(/^﻿/, "");
  const primeira = texto.split(/\r?\n/, 1)[0] ?? "";
  const contar = (s: string) => primeira.split(s).length - 1;
  const separador = [";", ",", "\t"].sort((a, b) => contar(b) - contar(a))[0]!;

  const linhas = separarCampos(texto, separador);
  const cabecalho = (linhas[0] ?? []).map(semAcento);
  const achar = (nomes: string[]) => cabecalho.findIndex((c) => nomes.includes(c.replace(/[º°.]/g, "").trim()));
  const iNome = achar(COLUNAS.nome);
  const iTurma = achar(COLUNAS.turma);
  const iMatricula = achar(COLUNAS.matricula);
  if (iNome < 0 || iTurma < 0) {
    return { ok: false, erro: 'A primeira linha precisa ter as colunas "Nome" e "Turma" ("Matrícula" é opcional).' };
  }

  const dados: LinhaPlanilha[] = [];
  for (let i = 1; i < linhas.length; i++) {
    const campos = linhas[i]!;
    if (campos.every((c) => c.trim() === "")) continue; // linha em branco
    dados.push({
      linha: i + 1,
      nome: limparEspacos(campos[iNome] ?? ""),
      turma: limparEspacos(campos[iTurma] ?? ""),
      matricula: iMatricula >= 0 ? limparEspacos(campos[iMatricula] ?? "") || null : null,
    });
  }
  if (dados.length === 0) return { ok: false, erro: "A planilha não tem nenhum aluno." };
  if (dados.length > MAXIMO_LINHAS) {
    return { ok: false, erro: `A planilha tem mais de ${MAXIMO_LINHAS} alunos. Divida em arquivos menores.` };
  }
  return { ok: true, linhas: dados };
}
