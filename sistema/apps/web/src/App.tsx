import { lazy, Suspense, useEffect, useMemo, useState, type MouseEvent } from "react";
import ErroRota from "./ErroRota";
import { useRota } from "./rota";
import { jaViuBoasVindas, marcarBoasVindas } from "./aluno/perguntas";
import { emDemonstracao, encerrarDemonstracao, passoDoRoteiro } from "./escola/estadoDemonstracao";
import { COM_ESCOLAS, destinoEscola } from "./escola/acesso";

// Cada área carrega só quando aberta (o caderno traz o KaTeX e o verificador).
// Criados numa função para permitir tentar de novo se o carregamento falhar sem internet.
function criarPaginas() {
  return {
    InicioPage: lazy(() => import("./inicio/InicioPage")),
    CadernoPage: lazy(() => import("./caderno/CadernoPage")),
    EntrarPage: lazy(() => import("./escola/EntrarPage")),
    EscolaPage: lazy(() => import("./escola/EscolaPage")),
    DemonstracaoPage: lazy(() => import("./escola/DemonstracaoPage")),
    TurmaPage: lazy(() => import("./escola/TurmaPage")),
    ImportarPage: lazy(() => import("./escola/ImportarPage")),
    EntrarAlunoPage: lazy(() => import("./aluno/EntrarAlunoPage")),
    AlunoPage: lazy(() => import("./aluno/AlunoPage")),
    PerguntasPage: lazy(() => import("./aluno/PerguntasPage")),
    AtividadePage: lazy(() => import("./escola/AtividadePage")),
    PainelPage: lazy(() => import("./escola/PainelPage")),
    AtividadeAlunoPage: lazy(() => import("./aluno/AtividadeAlunoPage")),
    BancoPage: lazy(() => import("./banco/BancoPage")),
    ConceitosPage: lazy(() => import("./banco/ConceitosPage")),
    HabilidadesPage: lazy(() => import("./escola/HabilidadesPage")),
    RoteiroDemonstracao: lazy(() => import("./escola/RoteiroDemonstracao")),
    ProvasPage: lazy(() => import("./provas/ProvasPage")),
    EstudosPage: lazy(() => import("./estudos/EstudosPage")),
    JornadaPage: lazy(() => import("./aluno/JornadaPage")),
  };
}

export default function App() {
  const { caminho, parametros } = useRota();
  const [tentativa, setTentativa] = useState(0);
  const {
    InicioPage,
    CadernoPage,
    EntrarPage,
    EscolaPage,
    DemonstracaoPage,
    TurmaPage,
    ImportarPage,
    EntrarAlunoPage,
    AlunoPage,
    PerguntasPage,
    AtividadePage,
    PainelPage,
    AtividadeAlunoPage,
    BancoPage,
    ConceitosPage,
    HabilidadesPage,
    RoteiroDemonstracao,
    ProvasPage,
    EstudosPage,
    JornadaPage,
  } = useMemo(() => criarPaginas(), [tentativa]);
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
          <a href="#/jornada" aria-current={caminho === "/jornada" ? "page" : undefined}>
            Jornada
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
          <a href="#/estudos" aria-current={caminho === "/estudos" ? "page" : undefined}>
            Estudos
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
      <ErroRota chave={`${caminho}?${parametros.toString()}`} aoTentarDeNovo={() => setTentativa((n) => n + 1)}>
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
          ) : caminho === "/estudos" ? (
            <EstudosPage />
          ) : caminho === "/jornada" ? (
            <JornadaPage />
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
      </ErroRota>
    </>
  );
}
