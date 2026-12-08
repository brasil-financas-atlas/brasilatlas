/* Encaixe da leitura de letra no caderno com caneta. DESLIGADO.

   Contrato: a imagem de uma linha pautada (PNG, tinta preta em fundo branco, recortada na tinta)
   e o número de traços de caneta entram; o LaTeX da linha sai ("" quando não há nada escrito).
   Quem lê é o trabalhador de correção (sistema/trabalhadores/correcao/ia.py), chamado pelo nosso
   servidor; o aplicativo nunca fala com um provedor de fora.

   Enquanto nenhum leitor estiver registrado, nenhuma imagem é gerada nem enviada: o aluno escreve
   com a caneta e digita (ou corrige) o que escreveu em cada linha. Ligar exige decisão do dono
   (docs/backend/00-decisoes.md, item 8). */

export interface PedidoLeitura {
  /** Linha da pauta (0 = primeira). */
  linha: number;
  imagem: Blob;
  tracos: number;
}

export interface LeitorDeLetra {
  /** LaTeX da linha. Deve respeitar o sinal para cancelar leituras que ficaram velhas. */
  lerLinha(pedido: PedidoLeitura, sinal: AbortSignal): Promise<string>;
}

let leitor: LeitorDeLetra | null = null;

/** O leitor em uso, ou null (desligado, o padrão). */
export function leitorDeLetra(): LeitorDeLetra | null {
  return leitor;
}

/** Liga um leitor (para os testes e, no futuro, a rota do servidor). Passe null para desligar. */
export function registrarLeitor(novo: LeitorDeLetra | null) {
  leitor = novo;
}

/** Formato da revisão lógica que o trabalhador de correção devolve (o mesmo do protótipo Atlas Ink).
    O verificador manda na conta: o trabalhador já tirou acusações de conta em linhas que ele provou certas. */
export interface RevisaoLogica {
  first_error_line: number | null;
  kind: "algebrico" | "logico" | "montagem" | "nenhum";
  /** Pergunta curta para o aluno, sem a resposta. */
  hint: string;
  /** Para o professor. */
  explanation: string;
  steps: { line: number; ok: boolean; note: string }[];
}
