import { useState } from "react";
import Icone from "./Icone";
import { dicaPara } from "./dicas";
import type { TipoErro } from "./cas/tipos";

/* Cartão com a dica do primeiro erro: uma pergunta, sem dar a resposta.
   A explicação técnica fica recolhida (é para o professor). */
export default function CartaoDica({ linha, tipo }: { linha: number; tipo: TipoErro | null }) {
  const [explicar, setExplicar] = useState(false);
  const { dica, explicacao } = dicaPara(tipo);
  return (
    <aside className="caderno-dica" aria-label="Dica">
      <div className="caderno-dica__titulo">
        <Icone nome="lampada" /> Dica para a linha {linha}
      </div>
      <p className="caderno-dica__texto">{dica}</p>
      <button type="button" className="caderno-link" aria-expanded={explicar} onClick={() => setExplicar((v) => !v)}>
        {explicar ? "Esconder explicação" : "Explicação para o professor"}
      </button>
      {explicar && <p className="caderno-dica__explicacao">{explicacao}</p>}
    </aside>
  );
}
