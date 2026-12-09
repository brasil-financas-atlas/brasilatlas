/*
 * O acesso das escolas e dos alunos por código precisa do servidor.
 * Sem ele (vitrine publicada só com o caderno), os links levam à demonstração com dados fictícios.
 */

export const COM_ESCOLAS = import.meta.env.DEV || import.meta.env.VITE_COM_ESCOLAS === "1";

export function destinoEscola(comEscolas = COM_ESCOLAS): string {
  return comEscolas ? "#/escola" : "#/demonstracao";
}

export function destinoAlunoEntrar(comEscolas = COM_ESCOLAS): string {
  return comEscolas ? "#/aluno/entrar" : "#/demonstracao";
}
