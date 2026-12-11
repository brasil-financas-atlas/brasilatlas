/** Instrução do modo caneta no topo de #/caderno, dependendo de a leitura por IA estar ligada. */
export function instrucaoCaneta(leituraLigada: boolean, pedeEntrar = false): string {
  if (pedeEntrar) {
    return (
      "Escreva com a caneta, uma conta por linha da pauta. Para a caneta ler a sua letra, é preciso entrar com a " +
      "conta da escola, que chega em breve. Enquanto isso, toque na linha embaixo da folha e digite o que escreveu: " +
      "o caderno confere enquanto você digita."
    );
  }
  if (leituraLigada) {
    return (
      "Escreva com a caneta, uma conta por linha da pauta. Quando você passa para a próxima linha ou para de " +
      "escrever por um instante, a inteligência artificial lê a letra e o caderno confere a conta. Se algo sair " +
      "errado na leitura, toque na linha embaixo da folha para corrigir."
    );
  }
  return (
    "Escreva com a caneta, uma conta por linha da pauta. Cada linha é conferida quando você passa para a próxima " +
    "ou para de escrever por um instante. Toque na linha, embaixo da folha, para digitar o que escreveu: por " +
    "enquanto o caderno ainda não lê a letra."
  );
}
