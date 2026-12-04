import { lazy, Suspense } from "react";
import { useRota } from "./rota";
import { PROBLEMAS } from "./problemas";

// O caderno carrega só quando aberto (traz o KaTeX e o verificador).
const CadernoPage = lazy(() => import("./caderno/CadernoPage"));

function Inicio() {
  return (
    <main className="inicio">
      <h1>Escolha um problema</h1>
      <p>Resolva passo a passo no caderno. Cada linha é conferida e, se houver erro, você recebe uma pergunta que ajuda a achar.</p>
      <ul>
        {PROBLEMAS.map((p) => (
          <li key={p.id}>
            <a href={`#/caderno?problema=${encodeURIComponent(p.id)}`}>
              <span className="tema">{p.tema}</span>
              <br />
              {p.enunciado}
            </a>
          </li>
        ))}
        <li>
          <a href="#/caderno">
            <span className="tema">Livre</span>
            <br />
            Resolver outro problema
          </a>
        </li>
      </ul>
    </main>
  );
}

export default function App() {
  const { caminho, parametros } = useRota();
  return (
    <>
      <header className="topo">
        <a href="#/">
          <img src="/simbolo.svg" alt="" width="28" height="28" />
          Brasil Atlas
        </a>
      </header>
      {caminho === "/caderno" ? (
        <Suspense fallback={<p style={{ padding: "3rem 1.25rem", textAlign: "center" }}>Abrindo o caderno...</p>}>
          <CadernoPage problemaId={parametros.get("problema")} />
        </Suspense>
      ) : (
        <Inicio />
      )}
    </>
  );
}
