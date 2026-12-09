import { useState } from "react";
import Icone from "../caderno/Icone";
import { useRevelar } from "../movimento";
import { apagarHistorico, lerHistorico, nomeDoErro, resumir, type Registro } from "./historico";
import { Revisoes } from "./Revisoes";
import "../banco/banco.css";

/** "Onde você mais erra": tipos de erro mais comuns neste aparelho e problemas para treinar. */
export function MeuHistorico({
  lista: listaProp,
  aoApagar,
}: {
  lista?: Registro[];
  aoApagar?: () => void;
} = {}) {
  const [listaLocal, setListaLocal] = useState(lerHistorico);
  const lista = listaProp ?? listaLocal;
  const r = resumir(lista);
  const raiz = useRevelar<HTMLElement>([lista.length]);
  const maior = Math.max(1, ...r.erros.map((e) => e.vezes));

  return (
    <section className="escola-secao" aria-labelledby="historico" ref={raiz}>
      <h2 id="historico">Onde você mais erra</h2>
      {r.conferencias === 0 ? (
        <div className="escola-cartao">
          <Icone nome="lampada" tamanho={24} />
          <p>
            Resolva alguns problemas no caderno e confira. Aqui aparece o tipo de erro que mais se repete e o que treinar a
            seguir.
          </p>
          <a className="escola-botao" href="#/caderno?problema=juros-compostos-1">
            <Icone nome="caderno" />
            Começar pelo primeiro problema
          </a>
        </div>
      ) : (
        <>
          <p className="historico-numeros">
            <span>
              <b>{r.conferencias}</b> conferências
            </span>
            <span>
              <b>{r.certas}</b> com a resposta final certa
            </span>
            <span>
              <b>{r.problemasDiferentes}</b> problemas diferentes
            </span>
          </p>
          <div className="historico-grade">
            <div className="revelar">
              <h3 className="historico-sub">Erros que mais aparecem</h3>
              {r.erros.length === 0 ? (
                <p className="escola-ajuda">Nenhum erro encontrado até agora. Experimente um desafio.</p>
              ) : (
                <ul className="historico-barras">
                  {r.erros.slice(0, 5).map((e) => (
                    <li key={e.tipo}>
                      <b>{nomeDoErro(e.tipo)}</b>
                      <span className="historico-barra" aria-hidden="true">
                        <span style={{ width: `${(e.vezes / maior) * 100}%` }} />
                      </span>
                      <small>{e.vezes === 1 ? "1 vez" : `${e.vezes} vezes`}</small>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="revelar" style={{ ["--i" as string]: 1 }}>
              <h3 className="historico-sub">Para praticar agora</h3>
              {r.praticar.length === 0 ? (
                <p className="escola-ajuda">Tudo que você tentou fechou certo. Escolha um problema novo no banco.</p>
              ) : (
                <ul className="historico-praticar">
                  {r.praticar.map(({ problema, motivo }) => (
                    <li key={problema.id}>
                      <a href={`#/caderno?problema=${encodeURIComponent(problema.id)}`}>
                        <b>{problema.tema}</b>
                        <span>{motivo}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <Revisoes lista={lista} />
          <p className="assist-nota escola-ajuda" style={{ marginTop: "1rem" }}>
            Guardado só neste aparelho; nada é enviado.{" "}
            <button
              type="button"
              className="escola-botao--texto"
              onClick={() => {
                apagarHistorico();
                setListaLocal([]);
                aoApagar?.();
              }}
            >
              Apagar o histórico
            </button>
          </p>
        </>
      )}
    </section>
  );
}
