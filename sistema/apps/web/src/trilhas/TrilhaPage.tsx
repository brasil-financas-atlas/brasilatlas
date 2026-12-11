import { useMemo } from "react";
import Icone from "../caderno/Icone";
import { Faixa } from "../escola/Faixa";
import { useRevelar } from "../movimento";
import { lerEstudadas } from "./progresso";
import { aulasAbertas, modulosDaTrilha, NOME_MATERIA, rotaAula, ROTA_TRILHAS, ROTULO_ESTADO, temPagina, TRILHA_BRHSIC_COMPLETA, trilhaPorId } from "./trilhas";
import type { AulaCatalogo } from "./tipos";
import "../escola/escola.css";
import "./trilhas.css";

/* Uma trilha inteira (BRHSIC ou OBECON): todas as aulas, módulo a módulo. */

function Selos({ aula }: { aula: AulaCatalogo }) {
  return (
    <span className="trilha-selos">
      {aula.estado === "pronta" && aula.minutosLeitura !== undefined && (
        <span className="trilha-selo">
          <Icone nome="caderno" tamanho={14} />
          Texto · {aula.minutosLeitura} min
        </span>
      )}
      {aula.video && (
        <span className="trilha-selo trilha-selo--video">
          <Icone nome="camera" tamanho={14} />
          Vídeo
        </span>
      )}
      {aula.estado !== "pronta" && <span className="trilha-selo trilha-selo--estado">{ROTULO_ESTADO[aula.estado]}</span>}
    </span>
  );
}

export default function TrilhaPage({ trilhaId }: { trilhaId?: string }) {
  const raiz = useRevelar<HTMLElement>();
  const trilha = trilhaPorId(trilhaId) ?? TRILHA_BRHSIC_COMPLETA;
  const modulos = modulosDaTrilha(trilha);
  const abertas = aulasAbertas(trilha);
  const estudadas = useMemo(() => lerEstudadas(), []);
  const feitas = abertas.filter((a) => estudadas.has(a.id)).length;
  const proxima = abertas.find((a) => !estudadas.has(a.id));
  const total = modulos.reduce((n, m) => n + m.aulas.length, 0);
  const comVideo = abertas.filter((a) => a.video).length;

  return (
    <main className="escola-pagina trilha" ref={raiz}>
      <Faixa
        voltar={{ href: ROTA_TRILHAS, rotulo: "Trilhas" }}
        sobretitulo="Trilhas"
        titulo={trilha.titulo}
        detalhe={
          <span>
            {trilha.descricao} Hoje são {abertas.length} aulas abertas{comVideo ? ` (${comVideo} com vídeo)` : ""} de {total} planejadas. As
            outras aparecem aqui assim que a equipe terminar.
          </span>
        }
        atalhos={[
          ...(proxima
            ? [{ rotulo: feitas ? "Continuar de onde parei" : "Começar pela primeira aula", icone: "seta" as const, href: rotaAula(proxima.id, trilha), destaque: true }]
            : []),
          { rotulo: "Minha trilha, montada pelo IAguará", icone: "mapa", href: "#/trilhas/minha" },
        ]}
      />

      <p className="trilha-progresso" aria-live="polite">
        <span className="trilha-progresso__barra" aria-hidden="true">
          <span style={{ width: `${abertas.length ? (feitas / abertas.length) * 100 : 0}%` }} />
        </span>
        {feitas === 0
          ? "Quando terminar uma aula, marque como estudada. Fica guardado só neste aparelho."
          : `${feitas} de ${abertas.length} aulas abertas estudadas neste aparelho.`}
      </p>

      <ol className="trilha-modulos">
        {modulos.map((modulo, i) => {
          const comPagina = modulo.aulas.filter(temPagina).length;
          return (
            <li key={modulo.id} className={`trilha-modulo revelar${comPagina === 0 ? " trilha-modulo--fechado" : ""}`}>
              <p className="trilha-modulo__rotulo">
                Parte {i + 1} · {NOME_MATERIA[modulo.materia]}, módulo {modulo.numero}
              </p>
              <h2>{modulo.titulo}</h2>
              {modulo.descricao && <p className="trilha-modulo__descricao">{modulo.descricao}</p>}
              {comPagina === 0 ? (
                <details className="trilha-embreve">
                  <summary>
                    {modulo.aulas.length} aulas em produção. Ver os temas
                  </summary>
                  <ol>
                    {modulo.aulas.map((a) => (
                      <li key={a.id}>{a.titulo}</li>
                    ))}
                  </ol>
                </details>
              ) : (
                <ol className="trilha-aulas">
                  {modulo.aulas.map((aula) => {
                    const estudada = estudadas.has(aula.id);
                    const conteudo = (
                      <>
                        <span className="trilha-aula__numero" aria-hidden="true">
                          {estudada ? <Icone nome="conferir" tamanho={18} /> : aula.numero}
                        </span>
                        <span className="trilha-aula__texto">
                          <span className="trilha-aula__titulo">
                            <span className="visualmente-oculto">Aula {aula.numero}: </span>
                            {aula.titulo}
                            {estudada && <span className="visualmente-oculto"> (estudada)</span>}
                          </span>
                          <Selos aula={aula} />
                        </span>
                      </>
                    );
                    return (
                      <li key={aula.id} className={`trilha-aula trilha-aula--${aula.estado}${estudada ? " trilha-aula--estudada" : ""}`}>
                        {temPagina(aula) ? (
                          <a className="trilha-aula__link" href={rotaAula(aula.id, trilha)}>
                            {conteudo}
                            <Icone nome="seta" tamanho={18} />
                          </a>
                        ) : (
                          <div className="trilha-aula__link">{conteudo}</div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
    </main>
  );
}
