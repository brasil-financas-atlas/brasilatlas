import { useMemo, useState } from "react";
import Icone from "../caderno/Icone";
import IAguara from "../design/IAguara";
import { Faixa } from "../escola/Faixa";
import { useRevelar } from "../movimento";
import { apagarMinhaTrilha, aulasDaMinha, lerMinhaTrilha, type Motivo } from "./minha";
import { lerEstudadas } from "./progresso";
import { NOME_MATERIA, rotaAula, ROTA_TRILHAS, trilhaPorId } from "./trilhas";
import "../escola/escola.css";
import "./trilhas.css";

/* A trilha montada para o aluno: módulos na ordem, com o motivo de cada um. */

const MOTIVO: Record<Motivo, string> = {
  diagnostico: "Você tropeçou nisso no diagnóstico",
  enfase: "Você pediu para ver antes",
  comeco: "Por aqui você começa",
  competicao: "Faz parte da prova",
  revisao: "Você já domina: revisão rápida",
};

export default function MinhaTrilhaPage() {
  const raiz = useRevelar<HTMLElement>();
  const [trilha, setTrilha] = useState(() => lerMinhaTrilha());
  const estudadas = useMemo(() => lerEstudadas(), []);

  if (!trilha) {
    return (
      <main className="escola-pagina" ref={raiz}>
        <Faixa voltar={{ href: ROTA_TRILHAS, rotulo: "Trilhas" }} sobretitulo="Trilhas" titulo="Minha trilha" />
        <section className="trilhas-minha">
          <IAguara expressao="atento" tamanho={88} />
          <div>
            <p>Ainda não montei a sua trilha. Responda as perguntas de Começar (uns três minutos) e eu monto na hora.</p>
            <a className="escola-botao" href="#/comecar">
              Responder as perguntas
            </a>
          </div>
        </section>
      </main>
    );
  }

  const blocos = aulasDaMinha(trilha);
  const abertas = blocos.flatMap((b) => b.aulas.map((a) => ({ aula: a, revisar: b.info.modo === "revisar" })));
  const proxima = abertas.find((x) => !x.revisar && !estudadas.has(x.aula.id)) ?? abertas.find((x) => !estudadas.has(x.aula.id));
  const feitas = abertas.filter((x) => estudadas.has(x.aula.id)).length;

  return (
    <main className="escola-pagina trilha" ref={raiz}>
      <Faixa
        voltar={{ href: ROTA_TRILHAS, rotulo: "Trilhas" }}
        sobretitulo={`Trilhas · ${trilha.trilhas.map((t) => trilhaPorId(t)?.titulo.replace(/^Trilha /, "") ?? t).join(" + ")}`}
        titulo="Minha trilha"
        atalhos={
          proxima
            ? [{ rotulo: feitas ? "Continuar de onde parei" : "Começar", icone: "seta" as const, href: rotaAula(proxima.aula.id, "minha"), destaque: true }]
            : []
        }
      />

      <section className="trilhas-minha revelar" aria-label="Fala do IAguará">
        <IAguara expressao="comemorando" tamanho={88} />
        <div>
          <p className="trilhas-minha__fala">{trilha.fala}</p>
          <p className="trilhas-minha__nota">
            {trilha.origem === "ia"
              ? "O IAguará usou inteligência artificial para ajustar a ordem a partir das suas respostas. A IA pode errar; você pode estudar em qualquer ordem."
              : "Trilha montada pelas suas respostas. Você pode estudar em qualquer ordem."}
          </p>
        </div>
      </section>

      <p className="trilha-progresso" aria-live="polite">
        <span className="trilha-progresso__barra" aria-hidden="true">
          <span style={{ width: `${abertas.length ? (feitas / abertas.length) * 100 : 0}%` }} />
        </span>
        {feitas} de {abertas.length} aulas abertas estudadas neste aparelho.
      </p>

      <ol className="trilha-modulos">
        {blocos.map(({ modulo, info, aulas }, i) => (
          <li key={modulo.id} className={`trilha-modulo revelar${aulas.length === 0 ? " trilha-modulo--fechado" : ""}${info.modo === "revisar" ? " trilha-modulo--revisar" : ""}`}>
            <p className="trilha-modulo__rotulo">
              Parte {i + 1} · {NOME_MATERIA[modulo.materia]}
            </p>
            <h2>{modulo.titulo}</h2>
            <p className={`trilha-motivo trilha-motivo--${info.motivo}`}>{MOTIVO[info.motivo]}</p>
            {aulas.length === 0 ? (
              <p className="trilha-modulo__descricao">As aulas deste módulo ainda estão em produção. Elas aparecem aqui quando ficarem prontas.</p>
            ) : (
              <ol className="trilha-aulas">
                {aulas.map((aula) => {
                  const estudada = estudadas.has(aula.id);
                  return (
                    <li key={aula.id} className={`trilha-aula${estudada ? " trilha-aula--estudada" : ""}`}>
                      <a className="trilha-aula__link" href={rotaAula(aula.id, "minha")}>
                        <span className="trilha-aula__numero" aria-hidden="true">
                          {estudada ? <Icone nome="conferir" tamanho={18} /> : aula.numero}
                        </span>
                        <span className="trilha-aula__texto">
                          <span className="trilha-aula__titulo">
                            {aula.titulo}
                            {estudada && <span className="visualmente-oculto"> (estudada)</span>}
                          </span>
                        </span>
                        <Icone nome="seta" tamanho={18} />
                      </a>
                    </li>
                  );
                })}
              </ol>
            )}
          </li>
        ))}
      </ol>

      <p className="trilhas-refazer">
        <a className="escola-link" href="#/comecar">
          Mudar as respostas
        </a>{" "}
        ou{" "}
        <button
          type="button"
          className="bt bt--quieto"
          onClick={() => {
            apagarMinhaTrilha();
            setTrilha(null);
          }}
        >
          apagar esta trilha
        </button>
      </p>
    </main>
  );
}
