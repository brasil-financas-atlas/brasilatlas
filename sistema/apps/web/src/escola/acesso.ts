/*
 * O acesso das escolas e dos alunos por código precisa do servidor.
 * Sem ele (vitrine publicada só com o caderno), os links levam à demonstração com dados fictícios.
 */

export const COM_ESCOLAS = import.meta.env.DEV || import.meta.env.VITE_COM_ESCOLAS === "1";

/**
 * Por enquanto o site atende só alunos avulsos (conta própria em #/conta): a área da escola, a demonstração e
 * as chamadas para professores e direção ficam escondidas. O código e as rotas continuam; para voltar a mostrar,
 * troque para true (ou use VITE_ESCOLA_VISIVEL=1 na montagem).
 */
export const ESCOLA_VISIVEL = import.meta.env.VITE_ESCOLA_VISIVEL === "1";

export function destinoEscola(comEscolas = COM_ESCOLAS): string {
  return comEscolas ? "#/escola" : "#/demonstracao";
}

export function destinoAlunoEntrar(comEscolas = COM_ESCOLAS): string {
  return comEscolas ? "#/aluno/entrar" : "#/demonstracao";
}
