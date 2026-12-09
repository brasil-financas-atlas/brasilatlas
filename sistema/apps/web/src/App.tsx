import { lazy, Suspense, useEffect, type MouseEvent } from "react";
import { useRota } from "./rota";
import { jaViuBoasVindas, marcarBoasVindas } from "./aluno/perguntas";
import { emDemonstracao, encerrarDemonstracao, passoDoRoteiro } from "./escola/estadoDemonstracao";
import { COM_ESCOLAS, destinoEscola } from "./escola/acesso";

// Cada área carrega só quando aberta (o caderno traz o KaTeX e o verificador).
const InicioPage = lazy(() => import("./inicio/InicioPage"));
const CadernoPage = lazy(() => import("./caderno/CadernoPage"));
const EntrarPage = lazy(() => import("./escola/EntrarPage"));
const EscolaPage = lazy(() => import("./escola/EscolaPage"));
const DemonstracaoPage = lazy(() => import("./escola/DemonstracaoPage"));
const TurmaPage = lazy(() => import("./escola/TurmaPage"));
const ImportarPage = lazy(() => import("./escola/ImportarPage"));
const EntrarAlunoPage = lazy(() => import("./aluno/EntrarAlunoPage"));
const AlunoPage = lazy(() => import("./aluno/AlunoPage"));
const PerguntasPage = lazy(() => import("./aluno/PerguntasPage"));
const AtividadePage = lazy(() => import("./escola/AtividadePage"));
const PainelPage = lazy(() => import("./escola/PainelPage"));
const AtividadeAlunoPage = lazy(() => import("./aluno/AtividadeAlunoPage"));
const BancoPage = lazy(() => import("./banco/BancoPage"));
const ConceitosPage = lazy(() => import("./banco/ConceitosPage"));
const HabilidadesPage = lazy(() => import("./escola/HabilidadesPage"));
const RoteiroDemonstracao = lazy(() => import("./escola/RoteiroDemonstracao"));
const ProvasPage = lazy(() => import("./provas/ProvasPage"));

export default function App() {
  const { caminho, parametros } = useRota();
  const primeiraVisita = caminho === "/" && !jaViuBoasVindas() && !emDemonstracao();
  const emAtividade = caminho === "/caderno" && parametros.has("atividade");
  const areaDoAluno = caminho.startsWith("/aluno") || emAtividade;
  const comRoteiro = emDemonstracao() && passoDoRoteiro() !== null;

  useEffect(() => {
    if (primeiraVisita) window.location.hash = "#/comecar";
  }, [primeiraVisita]);

  const pularParaConteudo = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const principal = document.querySelector<HTMLElement>("main");
    if (!principal) return;
    if (!principal.hasAttribute("tabindex")) principal.setAttribute("tabindex", "-1");
    principal.focus();
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    principal.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
  };

  return (
    <>
      <a className="pular-conteudo" href="#conteudo-principal" onClick={pularParaConteudo}>
        Pular para o conteúdo
      </a>
      <header className="topo">
        <a href="#/" onClick={marcarBoasVindas}>
          <img src="/simbolo.svg" alt="" width="28" height="28" />
          Brasil Atlas
        </a>
        <nav className="topo-links" aria-label="Principal">
          <a href="#/comecar" aria-current={caminho === "/comecar" || primeiraVisita ? "page" : undefined}>
            Começar
          </a>
          <a href="#/problemas" aria-current={caminho === "/problemas" ? "page" : undefined}>
            Problemas
          </a>
          <a href="#/conceitos" aria-current={caminho === "/conceitos" ? "page" : undefined}>
            Conceitos
          </a>
          <a href="#/provas" aria-current={caminho === "/provas" ? "page" : undefined}>
            Provas
          </a>
        </nav>
        {!areaDoAluno && (
          <a
            className="topo-escola"
            href={destinoEscola()}
            aria-current={caminho.startsWith("/escola") || caminho === "/demonstracao" ? "page" : undefined}
          >
            Área da escola
            {!COM_ESCOLAS && <span className="topo-escola-demo"> (demonstração)</span>}
          </a>
        )}
      </header>
      {emDemonstracao() && caminho !== "/" && (caminho !== "/caderno" || emAtividade) && (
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
          <CadernoPage
            key={parametros.toString()}
            problemaId={parametros.get("problema")}
            atividadeId={parametros.get("atividade")}
            questaoId={parametros.get("questao")}
          />
        ) : caminho === "/entrar" ? (
          <EntrarPage />
        ) : caminho === "/escola" ? (
          <EscolaPage key={parametros.toString()} />
        ) : caminho === "/escola/turma" ? (
          <TurmaPage key={parametros.toString()} turmaId={parametros.get("id")} />
        ) : caminho === "/escola/atividade" ? (
          <AtividadePage
            key={parametros.toString()}
            id={parametros.get("id")}
            turmaId={parametros.get("turma")}
            problemas={parametros.get("problemas")}
          />
        ) : caminho === "/escola/painel" ? (
          <PainelPage id={parametros.get("id")} alunoId={parametros.get("aluno")} />
        ) : caminho === "/escola/habilidades" ? (
          <HabilidadesPage key={parametros.toString()} turma={parametros.get("turma")} />
        ) : caminho === "/escola/importar" ? (
          <ImportarPage key={parametros.toString()} />
        ) : caminho === "/aluno/entrar" ? (
          <EntrarAlunoPage key={parametros.toString()} />
        ) : caminho === "/aluno/atividade" ? (
          <AtividadeAlunoPage key={parametros.toString()} id={parametros.get("id")} />
        ) : caminho === "/aluno" ? (
          <AlunoPage />
        ) : caminho === "/comecar" || primeiraVisita ? (
          <PerguntasPage />
        ) : caminho === "/problemas" ? (
          <BancoPage />
        ) : caminho === "/conceitos" ? (
          <ConceitosPage />
        ) : caminho === "/provas" ? (
          <ProvasPage />
        ) : caminho === "/demonstracao" ? (
          <DemonstracaoPage />
        ) : (
          <InicioPage />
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
