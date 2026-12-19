import { useEffect, useState } from "react";
import { conversarSobre } from "./contexto";
import { apagarDuvida, duvidasEmTexto, lerDuvidas, type DuvidaGuardada } from "./duvidas";

/** Pergunta que vai ao IAguará com o trecho guardado. */
export const PERGUNTA_DUVIDA = "Não entendi este trecho. Pode me explicar de outro jeito?";

/**
 * As dúvidas que o aluno guardou nesta aula. Com a IA permitida (ensino médio e ligada), cada uma pode ser
 * tirada com o IAguará, que abre com o trecho e a pergunta; quando entender, o aluno marca e ela sai da lista.
 * Sem IA, continuam sendo para levar ao professor. Some quando não há nenhuma.
 */
export default function DuvidasGuardadas({ aula, podePerguntar = false }: { aula: string; podePerguntar?: boolean }) {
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
      <h2 id={`duvidas-${aula}`}>{podePerguntar ? "Suas dúvidas" : "Suas dúvidas para o professor"}</h2>
      <p>
        {podePerguntar
          ? "Tire cada uma com o IAguará. Quando entender, marque e ela sai da lista. Ficam só neste aparelho."
          : "Ficam só neste aparelho. Mostre ao professor ou copie para levar."}
      </p>
      <ul>
        {lista.map((d) => (
          <li key={d.em}>
            <q>{d.trecho}</q>
            <span className="duvidas-guardadas__acoes">
              {podePerguntar && (
                <button type="button" className="bt bt--pequeno" onClick={() => conversarSobre(d.trecho, PERGUNTA_DUVIDA)}>
                  Tirar com o IAguará
                </button>
              )}
              <button type="button" className="bt bt--quieto bt--pequeno" onClick={() => apagarDuvida(d.em)}>
                {podePerguntar ? "Já entendi" : "Apagar"}
              </button>
            </span>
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
