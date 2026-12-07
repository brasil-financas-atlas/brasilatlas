import { useState } from "react";
import Icone from "./Icone";
import { Ouvir } from "../voz";
import { dicaPara } from "./dicas";
import type { TipoErro } from "./cas/tipos";

/* Cartão com a dica do primeiro erro: uma pergunta, sem dar a resposta.
   A explicação técnica fica recolhida (é para o professor). */
export default function CartaoDica({
  linha,
  tipo,
  texto,
  titulo,
}: {
  linha: number;
  tipo: TipoErro | null;
  /** Texto vindo do servidor (atividades); sem ele, a dica pronta deste aparelho. */
  texto?: string;
  titulo?: string;
}) {
  const [explicar, setExplicar] = useState(false);
  const pronta = dicaPara(tipo);
  const dica = texto ?? pronta.dica;
  // A explicação técnica só faz sentido quando há um tipo de erro (a dica de "pedir ajuda" não tem).
  const explicacao = texto && !tipo ? null : pronta.explicacao;
  return (
    <aside className="caderno-dica" aria-label="Dica">
      <div className="caderno-dica__titulo">
        <Icone nome="lampada" /> {titulo ?? `Dica para a linha ${linha}`}
      </div>
      <p className="caderno-dica__texto">{dica}</p>
      <Ouvir texto={dica} rotulo="Ouvir a dica" />
      {explicacao && (
        <button type="button" className="caderno-link" aria-expanded={explicar} onClick={() => setExplicar((v) => !v)}>
          {explicar ? "Esconder explicação" : "Explicação para o professor"}
        </button>
      )}
      {explicar && explicacao && <p className="caderno-dica__explicacao">{explicacao}</p>}
    </aside>
  );
}
