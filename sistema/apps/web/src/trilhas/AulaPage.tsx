import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { aulaObecon } from "../../../api/src/obecon/aulas";
import Icone from "../caderno/Icone";
import { Faixa } from "../escola/Faixa";
import { carregarKatex } from "../katex";
import { lerEstudadas, marcarEstudada } from "./progresso";
import DuvidaAula from "./DuvidaAula";
import { useFonteIA } from "../ia/contexto";
import BarraSelecao from "../ia/BarraSelecao";
import DuvidasGuardadas from "../ia/DuvidasGuardadas";
import { estadoIAAula, podeAbrirPergunta, type EstadoIAAula } from "./obecon/ia";
import { useAnoMudou } from "../ia/AvisoIA";
import TrilhaLateral from "./TrilhaLateral";
import { minhaComoTrilha } from "./minha";
import { aulaPorId, NOME_MATERIA, rotaAula, rotaDaTrilha, rotaTrilha, ROTA_TRILHAS, trilhaDaAula, vizinhas } from "./trilhas";
import type { AulaCatalogo, TextoAula } from "./tipos";
import VideoAula from "./VideoAula";
import PodcastAula from "./PodcastAula";
import DepoisDoVideoView from "./DepoisDoVideoView";
import { DEPOIS_DO_VIDEO } from "./depoisDoVideo";
import "../escola/escola.css";
import "./trilhas.css";
import "./aula-texto.css";

const AulaRica = lazy(() => import("./obecon/AulaRica"));

/*
 * Página de uma aula: a trilha inteira na lateral, vídeo (quando há), texto com fórmulas e tabelas,
 * a dúvida com o IAguará e o caminho para a próxima aula da mesma matéria.
 */

type EstadoTexto = { tipo: "carregando" } | { tipo: "pronto"; texto: TextoAula } | { tipo: "erro" };

/** O IAguará pode conversar nesta aula? (ensino médio em diante e IA ligada). Refaz a conta se o ano mudar. */
function useIaNaAula(): EstadoIAAula | null {
  const [estado, setEstado] = useState<EstadoIAAula | null>(null);
  const [vez, setVez] = useState(0);
  useAnoMudou(() => setVez((v) => v + 1));
  useEffect(() => {
    let ativo = true;
    void estadoIAAula().then((e) => ativo && setEstado(e));
    return () => {
      ativo = false;
    };
  }, [vez]);
  return estado;
}

/** Como usar a seleção de texto, dito conforme o que o aluno pode fazer com ela. */
function DicaSelecao({ estadoIA }: { estadoIA: EstadoIAAula | null }) {
  if (estadoIA === null) return null;
  return (
    <p className="aula-dica-selecao">
      <Icone nome="lampada" tamanho={18} />
      <span>
        {podeAbrirPergunta(estadoIA)
          ? "Não entendeu um pedaço? Selecione o trecho e pergunte ao IAguará só sobre ele."
          : "Não entendeu um pedaço? Selecione o trecho para ouvir ou para guardar a dúvida e mostrar ao professor."}
      </span>
    </p>
  );
}

function TextoDaAula({ aula, estadoIA }: { aula: AulaCatalogo; estadoIA: EstadoIAAula | null }) {
  const [estado, setEstado] = useState<EstadoTexto>({ tipo: "carregando" });
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ativo = true;
    setEstado({ tipo: "carregando" });
    fetch(`/aulas/${encodeURIComponent(aula.id)}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<TextoAula>) : Promise.reject(new Error(String(r.status)))))
      .then((texto) => ativo && setEstado({ tipo: "pronto", texto }))
      .catch(() => ativo && setEstado({ tipo: "erro" }));
    return () => {
      ativo = false;
    };
  }, [aula.id]);

  // As fórmulas vêm como TeX (<span class="atlas-tex">); o KaTeX só é baixado quando a aula tem alguma.
  useEffect(() => {
    if (estado.tipo !== "pronto" || !caixa.current) return;
    const formulas = [...caixa.current.querySelectorAll<HTMLElement>(".atlas-tex:not([data-pronto])")];
    if (formulas.length === 0) return;
    let ativo = true;
    void carregarKatex().then((katex) => {
      if (!ativo) return;
      for (const el of formulas) {
        const tex = el.textContent ?? "";
        katex.render(tex, el, { displayMode: el.dataset.display === "1", throwOnError: false, strict: "ignore", trust: false });
        el.setAttribute("data-pronto", "");
        el.setAttribute("aria-label", tex);
      }
    });
    return () => {
      ativo = false;
    };
  }, [estado]);

  if (estado.tipo === "carregando") return <p className="carregando">Abrindo o texto da aula...</p>;
  if (estado.tipo === "erro")
    return (
      <p className="aula-aviso" role="alert">
        Não deu para abrir o texto agora. Confira a internet e recarregue a página.
      </p>
    );
  // O HTML vem de public/aulas, gerado e limpo por scripts/aulas/gerar.mjs (sem script, estilo embutido ou eventos).
  // A aula abre inteira, sem botão de continuar.
  return (
    <>
      <BarraSelecao alvo={caixa} aula={{ id: aula.id, titulo: aula.titulo }} podePerguntar={podeAbrirPergunta(estadoIA)} />
      <DicaSelecao estadoIA={estadoIA} />
      <div ref={caixa} className="aula-texto" dangerouslySetInnerHTML={{ __html: estado.texto.blocos.join("\n") }} />
    </>
  );
}

/* Aula com as duas versões: o texto completo da equipe (abre primeiro) e a versão com desenhos e questões. */

type Versao = "texto" | "pratica";
const chaveVersao = (id: string) => `atlas.aula.versao.${id}`;

/** Lembra a versão nesta aba: quem vai ao caderno resolver uma questão volta para as questões. */
function lerVersao(id: string): Versao {
  try {
    return sessionStorage.getItem(chaveVersao(id)) === "pratica" ? "pratica" : "texto";
  } catch {
    return "texto";
  }
}

function EscolherVersao({ versao, questoes, aoTrocar }: { versao: Versao; questoes: number; aoTrocar: (v: Versao) => void }) {
  return (
    <div className="aula-versoes" role="group" aria-label="Como você quer estudar esta aula?">
      <button type="button" aria-pressed={versao === "texto"} onClick={() => aoTrocar("texto")}>
        Aula completa
      </button>
      <button type="button" aria-pressed={versao === "pratica"} onClick={() => aoTrocar("pratica")}>
        Desenhos e {questoes} questões
      </button>
    </div>
  );
}

export default function AulaPage({ id, trilhaId }: { id: string | null; trilhaId?: string | null }) {
  const achada = id ? aulaPorId(id) : undefined;
  const estadoIA = useIaNaAula();
  const iaLigada = estadoIA === "ligada";
  const minha = trilhaId === "minha" ? minhaComoTrilha() : undefined;
  const trilha = minha && achada && minha.modulos.includes(achada.modulo.id) ? minha : trilhaDaAula(id ?? "", trilhaId);
  // Aula no formato rico: sozinha nas trilhas OBECON; ao lado do texto completo da equipe nas da BRHSIC.
  const rica = achada ? aulaObecon(achada.aula.id) : undefined;
  const duasVersoes = Boolean(rica) && achada?.aula.estado === "pronta" && achada.aula.formato !== "rica";
  const [versao, setVersao] = useState<Versao>(() => lerVersao(id ?? ""));
  const mostraRica = rica && (!duasVersoes || versao === "pratica") ? rica : undefined;
  const topoConteudo = useRef<HTMLDivElement>(null);
  const trocarVersao = (v: Versao, subir = false) => {
    setVersao(v);
    try {
      sessionStorage.setItem(chaveVersao(id ?? ""), v);
    } catch {
      // Sem armazenamento: vale só nesta tela.
    }
    if (subir) topoConteudo.current?.scrollIntoView({ block: "start" });
  };
  const [estudadas, setEstudadas] = useState(() => lerEstudadas());
  // O IAguará do canto da tela sabe qual aula está aberta (o servidor manda o texto dela ao tutor).
  useFonteIA(achada ? { tipo: "aula", aula: achada.aula.id, titulo: achada.aula.titulo } : null, achada?.aula.id ?? "");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  if (!achada || (achada.aula.estado !== "pronta" && achada.aula.estado !== "so-video")) {
    return (
      <main className="escola-pagina">
        <Faixa voltar={{ href: ROTA_TRILHAS, rotulo: "Trilhas" }} titulo="Aula não encontrada" />
        <p>Esta aula ainda não está aberta. Volte para a trilha e escolha uma das aulas disponíveis.</p>
      </main>
    );
  }

  const { aula, modulo } = achada;
  const { anterior, proxima } = vizinhas(trilha, aula.id);
  const estudada = estudadas.has(aula.id);
  const detalhes = [
    aula.minutosLeitura !== undefined ? `${aula.minutosLeitura} min de leitura` : null,
    aula.video ? "com vídeo" : null,
  ].filter(Boolean);

  return (
    <main className="escola-pagina aula">
      <Faixa
        voltar={
          trilha.id === "minha"
            ? { href: rotaDaTrilha(trilha), rotulo: trilha.titulo }
            : { href: rotaTrilha(modulo.materia, trilha), rotulo: `${trilha.titulo} · ${NOME_MATERIA[modulo.materia]}` }
        }
        sobretitulo={`${NOME_MATERIA[modulo.materia]} · Módulo ${modulo.numero}: ${modulo.titulo} · Aula ${aula.numero}`}
        titulo={aula.titulo}
        detalhe={detalhes.length ? <span>{detalhes.join(" · ")}</span> : undefined}
      />

      <div className="aula-corpo">
        <TrilhaLateral trilha={trilha} aulaAtual={aula.id} materiaAtual={modulo.materia} moduloAtual={modulo.id} estudadas={estudadas} />
        <div className="aula-principal">
      {aula.video && <VideoAula key={aula.id} aulaId={aula.id} titulo={aula.titulo} video={aula.video} podePerguntar={podeAbrirPergunta(estadoIA)} />}
      {aula.video && DEPOIS_DO_VIDEO[aula.id] && (
        <DepoisDoVideoView key={`dv-${aula.id}`} conteudo={DEPOIS_DO_VIDEO[aula.id]!} titulo={aula.titulo} iaLigada={iaLigada} />
      )}

      <div ref={topoConteudo} className="aula-topo-conteudo">
        {duasVersoes && rica && <EscolherVersao versao={versao} questoes={rica.exercicios.length} aoTrocar={(v) => trocarVersao(v)} />}
      </div>
      {mostraRica ? (
        <Suspense fallback={<p className="carregando">Abrindo a aula...</p>}>
          <AulaRica aula={mostraRica} />
        </Suspense>
      ) : aula.estado === "pronta" ? (
        <>
          <PodcastAula
            aulaId={aula.id}
            titulo={aula.titulo}
            podeUsarIA={iaLigada}
            lerTexto={() => document.querySelector<HTMLElement>(".aula-texto")?.innerText ?? ""}
          />
          <TextoDaAula aula={aula} estadoIA={estadoIA} />
          {duasVersoes && rica && (
            <section className="aula-treino" aria-labelledby="aula-treino-titulo">
              <h2 id="aula-treino-titulo">Agora treine</h2>
              <p>A mesma aula com desenhos que mexem e {rica.exercicios.length} questões com resolução comentada. Ninguém vê o que você marcou.</p>
              <button type="button" className="bt" onClick={() => trocarVersao("pratica", true)}>
                Ver desenhos e questões
                <Icone nome="seta" tamanho={16} />
              </button>
            </section>
          )}
        </>
      ) : (
        <p className="aula-aviso">O texto desta aula ainda está sendo escrito pela equipe. Por enquanto, assista ao vídeo.</p>
      )}

      {/* A aula rica já traz a dúvida com o IAguará, presa ao conteúdo dela. */}
      {!mostraRica && <DuvidaAula />}
      {!mostraRica && <DuvidasGuardadas aula={aula.id} podePerguntar={iaLigada} />}

      <section className="aula-fim" aria-label="Terminou a aula?">
        <button
          type="button"
          className={`bt ${estudada ? "bt--secundario" : ""}`}
          aria-pressed={estudada}
          onClick={() => setEstudadas(marcarEstudada(aula.id, !estudada))}
        >
          <Icone nome="conferir" tamanho={18} />
          {estudada ? "Estudada (desmarcar)" : "Marcar como estudada"}
        </button>
        <nav className="aula-vizinhas" aria-label={`Outras aulas de ${NOME_MATERIA[modulo.materia]}`}>
          {anterior && (
            <a className="aula-vizinha" href={rotaAula(anterior.id, trilha)}>
              <Icone nome="voltar" tamanho={16} />
              <span>
                <span className="aula-vizinha__rotulo">Anterior</span>
                {anterior.titulo}
              </span>
            </a>
          )}
          {proxima && (
            <a className="aula-vizinha aula-vizinha--proxima" href={rotaAula(proxima.id, trilha)}>
              <span>
                <span className="aula-vizinha__rotulo">Próxima</span>
                {proxima.titulo}
              </span>
              <Icone nome="seta" tamanho={16} />
            </a>
          )}
        </nav>
      </section>
        </div>
      </div>
    </main>
  );
}
