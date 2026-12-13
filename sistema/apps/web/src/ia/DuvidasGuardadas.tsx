import { useEffect, useState } from "react";
import { apagarDuvida, duvidasEmTexto, lerDuvidas, type DuvidaGuardada } from "./duvidas";

/** As dúvidas que o aluno guardou nesta aula, para levar ao professor. Some quando não há nenhuma. */
export default function DuvidasGuardadas({ aula }: { aula: string }) {
  const [lista, setLista] = useState<DuvidaGuardada[]>(() => lerDuvidas(aula));
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    const ler = () => setLista(lerDuvidas(aula));
    ler();
    window.addEventListener("atlas:duvidas", ler);
    return () => window.removeEventListener("atlas:duvidas", ler);
  }, [aula]);
  if (lista.length === 0) return null;
  return (
    <section className="rica-secao duvidas-guardadas" aria-labelledby={`duvidas-${aula}`}>
      <h2 id={`duvidas-${aula}`}>Suas dúvidas para o professor</h2>
      <p>Ficam só neste aparelho. Mostre ao professor ou copie para levar.</p>
      <ul>
        {lista.map((d) => (
          <li key={d.em}>
            <q>{d.trecho}</q>
            <button type="button" className="bt bt--quieto bt--pequeno" onClick={() => apagarDuvida(d.em)}>
              Apagar
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="bt bt--secundario"
        onClick={() => {
          void navigator.clipboard?.writeText(duvidasEmTexto(lista)).then(() => setCopiado(true));
        }}
      >
        {copiado ? "Copiado" : "Copiar as dúvidas"}
      </button>
    </section>
  );
}
