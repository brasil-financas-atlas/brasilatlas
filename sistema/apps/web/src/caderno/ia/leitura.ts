/* Encaixe da leitura de letra no caderno com caneta. Desligado até o servidor ligar (LEITURA_IA).

   Contrato: a imagem de uma linha pautada (PNG, tinta preta em fundo branco, recortada na tinta)
   e o número de traços de caneta entram; o LaTeX da linha sai ("" quando não há nada escrito).
   Quem lê é o trabalhador de correção (sistema/trabalhadores/correcao/ia.py), chamado pelo nosso
   servidor; o aplicativo nunca fala com um provedor de fora.

   Enquanto nenhum leitor estiver registrado, nenhuma imagem é gerada nem enviada: o aluno escreve
   com a caneta e digita (ou corrige) o que escreveu em cada linha. `ligarLeituraDoServidor` pergunta
   ao servidor (GET /v1/caderno/ia) e, se a leitura estiver ligada lá, registra o leitor que chama
   POST /v1/caderno/leitura. Ligar no servidor exige decisão do dono (docs/backend/00-decisoes.md, item 8). */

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
let teste = false;

/** O servidor é o de teste da IA (apps/api/src/servidor-teste-ia.ts, só em desenvolvimento). */
export function iaDeTeste(): boolean {
  return teste;
}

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

/** Leitor que manda a imagem da linha ao nosso servidor. Precisa de sessão (aluno ou adulto da escola). */
export function leitorDoServidor(buscar: typeof fetch = fetch): LeitorDeLetra {
  return {
    async lerLinha({ imagem, tracos }, sinal) {
      const r = await buscar(`/v1/caderno/leitura?tracos=${tracos}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "image/png" },
        body: imagem,
        signal: sinal,
      });
      // Sem sessão ou leitura desligada no servidor: para de ler neste aparelho (o aluno digita).
      if (r.status === 401 || r.status === 503) registrarLeitor(null);
      if (!r.ok) throw new Error(`leitura: ${r.status}`);
      const { latex } = (await r.json()) as { latex: string };
      return latex;
    },
  };
}

/** Liga o leitor do servidor se ele disser que a leitura está ligada. Sem servidor, fica desligado. */
export async function ligarLeituraDoServidor(buscar: typeof fetch = fetch): Promise<boolean> {
  try {
    const r = await buscar("/v1/caderno/ia", { credentials: "same-origin" });
    if (!r.ok) return false;
    const estado = (await r.json()) as { leitura?: boolean; teste?: boolean };
    teste = estado.teste === true;
    if (estado.leitura !== true) return false;
    registrarLeitor(leitorDoServidor(buscar));
    return true;
  } catch {
    return false;
  }
}
