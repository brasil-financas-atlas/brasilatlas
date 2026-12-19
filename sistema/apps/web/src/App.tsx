import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType, type MouseEvent } from "react";
import ErroRota from "./ErroRota";
import { useRota } from "./rota";
import { jaViuBoasVindas, marcarBoasVindas } from "./aluno/perguntas";
import { emDemonstracao, encerrarDemonstracao, passoDoRoteiro } from "./escola/estadoDemonstracao";
import { COM_ESCOLAS, destinoEscola, ESCOLA_VISIVEL } from "./escola/acesso";
import Icone, { type NomeIcone } from "./caderno/Icone";
import LinkConta from "./conta/LinkConta";
import { aoMudarConta } from "./conta/sessao";
import { sincronizarPerfil } from "./aluno/perfilConta";

/**
 * curto: nome na barra de baixo do celular, quando o nome inteiro não cabe.
 * Poucas abas de propósito (19/12/2026): Provas e Estudos saíram do menu; as páginas continuam nos endereços delas.
 */
const MENU: { href: string; rota: string; rotulo: string; curto?: string; icone: NomeIcone }[] = [
  { href: "#/comecar", rota: "/comecar", rotulo: "Começar", icone: "casa" },
  { href: "#/jornada", rota: "/jornada", rotulo: "Jornada", icone: "mapa" },
  { href: "#/trilhas", rota: "/trilhas", rotulo: "Trilhas", icone: "caderno" },
];

// Cada área carrega só quando aberta (o caderno traz o KaTeX e o verificador).
// Criados numa função para permitir tentar de novo se o carregamento falhar sem internet.
function criarPaginas() {
  return {
    InicioPage: lazy(() => import("./inicio/InicioPage")),
    SobrePage: lazy(() => import("./sobre/SobrePage")),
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
    SimuladoPage: lazy(() => import("./simulado/SimuladoPage")),
    TrilhaPage: lazy(() => import("./trilhas/TrilhaPage")),
    ContaPage: lazy(() => import("./conta/ContaPage")),
    TrilhasPage: lazy(() => import("./trilhas/TrilhasPage")),
    MinhaTrilhaPage: lazy(() => import("./trilhas/MinhaTrilhaPage")),
    AulaPage: lazy(() => import("./trilhas/AulaPage")),
  };
}

// O IAguará do canto da tela. Se o pedaço não carregar (rede caiu), a página segue sem ele.
const PainelIAguara = lazy<ComponentType>(() => import("./ia/PainelIAguara").catch(() => ({ default: () => null })));

export default function App() {
  const { caminho, parametros } = useRota();
  const [tentativa, setTentativa] = useState(0);
  const {
    InicioPage,
    SobrePage,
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
    SimuladoPage,
    TrilhaPage,
    ContaPage,
    TrilhasPage,
    MinhaTrilhaPage,
    AulaPage,
  } = useMemo(() => criarPaginas(), [tentativa]);
  const primeiraVisita = caminho === "/" && !jaViuBoasVindas() && !emDemonstracao();
  const emAtividade = caminho === "/caderno" && parametros.has("atividade");
  const areaDoAluno = caminho.startsWith("/aluno") || emAtividade;
  const comRoteiro = emDemonstracao() && passoDoRoteiro() !== null;

  // Telas que levam ao caderno: liga o verificador antes, para a primeira conferência não esperar.
  const levaAoCaderno = /^\/(trilhas|trilha-|problemas|jornada|provas)/.test(caminho);
  useEffect(() => {
    if (levaAoCaderno) void import("./caderno/cas/casCliente").then((m) => m.aquecerVerificador());
  }, [levaAoCaderno]);

  // Páginas de estudo do aluno. Fora: a jornada (já tem a conversa), a atividade do professor e a demonstração.
  const comIAguara = !emAtividade && !emDemonstracao() && /^\/(trilhas|trilha-|caderno|problemas|conceitos|estudos)/.test(caminho);

  useEffect(() => {
    if (primeiraVisita) window.location.hash = "#/comecar";
  }, [primeiraVisita]);

  // Respostas da primeira visita na conta: sobe o que só está no aparelho (inclusive de quem já
  // estava logado antes) e traz de volta num aparelho novo. Sem login, não sai nada.
  useEffect(() => {
    void sincronizarPerfil();
    return aoMudarConta(() => void sincronizarPerfil());
  }, []);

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
        <a className="topo-marca" href="#/" onClick={marcarBoasVindas}>
          <img className="topo-marca__simbolo" src="/simbolo.svg" alt="" width={36} height={36} />
          Brasil Atlas
        </a>
        <nav className="topo-links" aria-label="Principal">
          {MENU.map((m) => (
            <a
              key={m.rota}
              href={m.href}
              aria-current={
                caminho === m.rota || caminho.startsWith(`${m.rota}/`) || (m.rota === "/comecar" && primeiraVisita) || (m.rota === "/trilhas" && caminho.startsWith("/trilha-brhsic")) ? "page" : undefined
              }
            >
              <Icone nome={m.icone} tamanho={20} />
              {m.curto ? (
                <>
                  <span className="topo-links__longo">{m.rotulo}</span>
                  <span className="topo-links__curto">{m.curto}</span>
                </>
              ) : (
                m.rotulo
              )}
            </a>
          ))}
        </nav>
        <LinkConta ativo={caminho === "/conta"} />
        {!areaDoAluno && ESCOLA_VISIVEL && (
          <a
            className="topo-escola"
            href={destinoEscola()}
            aria-current={caminho.startsWith("/escola") || caminho === "/demonstracao" ? "page" : undefined}
          >
            Área da escola
            {!COM_ESCOLAS && <span className="topo-escola-demo"> (demonstração)</span>}
          </a>
        )}
        <a className="topo-quem-somos" href="#/sobre" aria-current={caminho === "/sobre" ? "page" : undefined}>
          <span className="topo-quem-somos__longo">Quem somos nós?</span>
          <span className="topo-quem-somos__curto">Sobre nós</span>
        </a>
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
      {/* Âncora do "Pular para o conteúdo" (o clique leva o foco ao <main> da tela). */}
      <span id="conteudo-principal" hidden />
      <ErroRota chave={`${caminho}?${parametros.toString()}`} aoTentarDeNovo={() => setTentativa((n) => n + 1)}>
        <Suspense fallback={<p className="carregando">Abrindo...</p>}>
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
          ) : caminho === "/simulado" ? (
            <SimuladoPage key={parametros.get("revisao") ?? ""} revisao={parametros.get("revisao") === "1"} />
          ) : caminho === "/sobre" ? (
            <SobrePage />
          ) : caminho === "/conta" ? (
            <ContaPage volta={parametros.get("volta")} />
          ) : caminho === "/trilhas" ? (
            <TrilhasPage />
          ) : caminho === "/trilhas/minha" ? (
            <MinhaTrilhaPage />
          ) : caminho === "/trilha-brhsic/aula" || caminho === "/trilhas/aula" ? (
            <AulaPage key={`${parametros.get("id")}-${parametros.get("t")}`} id={parametros.get("id")} trilhaId={parametros.get("t")} />
          ) : caminho === "/trilha-brhsic" || caminho.startsWith("/trilhas/") ? (
            <TrilhaPage
              key={`${caminho}-${parametros.get("materia") ?? ""}`}
              trilhaId={caminho === "/trilha-brhsic" ? "brhsic" : caminho.slice("/trilhas/".length)}
              materia={parametros.get("materia")}
            />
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
      {comIAguara && (
        <Suspense fallback={null}>
          <PainelIAguara />
        </Suspense>
      )}
      {!emAtividade && (
        <footer className="rodape">
          <div className="rodape__dentro">
            <span className="rodape__marca">
              <img className="rodape__marca-logo" src="/logo-brasil-atlas.webp" alt="Brasil Atlas" width={72} height={72} loading="lazy" decoding="async" />
            </span>
            <p>
              Matemática, finanças e economia, com um caderno que confere cada linha. Gratuito{ESCOLA_VISIVEL && " para escolas públicas"}.
              Nada aqui dá nota ao aluno. <a href="#/sobre">Quem somos nós?</a>
            </p>
          </div>
        </footer>
      )}
    </>
  );
}
