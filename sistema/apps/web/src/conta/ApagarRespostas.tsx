import { useState } from "react";
import { apagarPerfil } from "../aluno/perfilConta";

/*
 * O aluno apaga as respostas das perguntas iniciais guardadas na conta e neste aparelho.
 * Confirmação na própria página (sem janela do navegador), e o texto diz o que some.
 */
export default function ApagarRespostas() {
  const [fase, setFase] = useState<"fechado" | "confirmar" | "apagando" | "apagado" | "falhou">("fechado");

  if (fase === "apagado") return <p className="conta-explica" role="status">Pronto: as suas respostas foram apagadas da conta e deste aparelho.</p>;

  if (fase === "fechado") {
    return (
      <button type="button" className="escola-link" onClick={() => setFase("confirmar")}>
        Apagar as minhas respostas guardadas
      </button>
    );
  }

  return (
    <div className="conta-apagar" role="group" aria-labelledby="conta-apagar-texto">
      <p id="conta-apagar-texto" className="conta-explica">
        Isso apaga as suas respostas das perguntas do começo (ano, objetivo, jeito de estudar e o teste rápido), da conta e deste aparelho. A trilha
        volta ao padrão até você responder de novo. Não dá para desfazer.
      </p>
      {fase === "falhou" && (
        <p className="conta-explica" role="alert">
          Não deu para apagar agora. Confira a internet e tente de novo.
        </p>
      )}
      <button
        type="button"
        className="aluno-botao"
        disabled={fase === "apagando"}
        onClick={async () => {
          setFase("apagando");
          setFase((await apagarPerfil()) ? "apagado" : "falhou");
        }}
      >
        {fase === "apagando" ? "Apagando..." : "Apagar"}
      </button>
      <button type="button" className="escola-link" onClick={() => setFase("fechado")}>
        Cancelar
      </button>
    </div>
  );
}
