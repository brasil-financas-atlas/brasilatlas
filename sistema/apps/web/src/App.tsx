import { lazy, Suspense } from "react";
import { useRota } from "./rota";
import { PROBLEMAS } from "./problemas";
import { emDemonstracao, encerrarDemonstracao, passoDoRoteiro } from "./escola/demonstracao";

// Cada área carrega só quando aberta (o caderno traz o KaTeX e o verificador).
const CadernoPage = lazy(() => import("./caderno/CadernoPage"));
const EntrarPage = lazy(() => import("./escola/EntrarPage"));
const EscolaPage = lazy(() => import("./escola/EscolaPage"));
const DemonstracaoPage = lazy(() => import("./escola/DemonstracaoPage"));
const TurmaPage = lazy(() => import("./escola/TurmaPage"));
const ImportarPage = lazy(() => import("./escola/ImportarPage"));
const EntrarAlunoPage = lazy(() => import("./aluno/EntrarAlunoPage"));
const AlunoPage = lazy(() => import("./aluno/AlunoPage"));
const RoteiroDemonstracao = lazy(() => import("./escola/RoteiroDemonstracao"));

// O acesso das escolas precisa do servidor. Sem ele (a vitrine publicada só com o caderno),
// o link leva à demonstração com dados fictícios.
const COM_ESCOLAS = import.meta.env.DEV || import.meta.env.VITE_COM_ESCOLAS === "1";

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
  const areaDoAluno = caminho.startsWith("/aluno");
  const comRoteiro = emDemonstracao() && passoDoRoteiro() !== null;
  return (
    <>
      <header className="topo">
        <a href="#/">
          <img src="/simbolo.svg" alt="" width="28" height="28" />
          Brasil Atlas
        </a>
        {!areaDoAluno && (
          <a className="topo-escola" href={COM_ESCOLAS ? "#/escola" : "#/demonstracao"}>
            Área da escola
            {!COM_ESCOLAS && <span className="topo-escola-demo"> (demonstração)</span>}
          </a>
        )}
      </header>
      {emDemonstracao() && caminho !== "/" && caminho !== "/caderno" && (
        <div className="faixa-demonstracao" role="note">
          <span>Demonstração com dados fictícios. Nada é enviado nem gravado.</span>
          <button
            type="button"
            onClick={() => {
              encerrarDemonstracao();
              window.location.hash = "#/";
            }}
          >
            Encerrar demonstração
          </button>
        </div>
      )}
      <Suspense fallback={<p style={{ padding: "3rem 1.25rem", textAlign: "center" }}>Abrindo...</p>}>
        {caminho === "/caderno" ? (
          <CadernoPage problemaId={parametros.get("problema")} />
        ) : caminho === "/entrar" ? (
          <EntrarPage />
        ) : caminho === "/escola" ? (
          <EscolaPage key={parametros.toString()} />
        ) : caminho === "/escola/turma" ? (
          <TurmaPage key={parametros.toString()} turmaId={parametros.get("id")} />
        ) : caminho === "/escola/importar" ? (
          <ImportarPage key={parametros.toString()} />
        ) : caminho === "/aluno/entrar" ? (
          <EntrarAlunoPage key={parametros.toString()} />
        ) : caminho === "/aluno" ? (
          <AlunoPage />
        ) : caminho === "/demonstracao" ? (
          <DemonstracaoPage />
        ) : (
          <Inicio />
        )}
        {comRoteiro && (
          <>
            <div className="roteiro-espaco" aria-hidden="true" />
            <RoteiroDemonstracao />
          </>
        )}
      </Suspense>
    </>
  );
}
