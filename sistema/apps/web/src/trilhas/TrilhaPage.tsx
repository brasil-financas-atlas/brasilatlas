import { useMemo } from "react";
import Icone from "../caderno/Icone";
import { Faixa } from "../escola/Faixa";
import { useRevelar } from "../movimento";
import { lerEstudadas } from "./progresso";
import {
  aulasAbertas,
  MATERIAS,
  materiaDaRota,
  modulosDaMateria,
  NOME_MATERIA,
  rotaAula,
  rotaTrilha,
  ROTULO_ESTADO,
  temPagina,
  TRILHA_BRHSIC_COMPLETA,
} from "./trilhas";
import type { AulaCatalogo } from "./tipos";
import "../escola/escola.css";
import "./trilhas.css";

/*
 * Aba "Trilha BRHSIC completa" (#/trilha-brhsic?materia=matematica|financas): as aulas de cada
 * matéria, módulo a módulo, para quem quer ir além da trilha sugerida pelo IAguará.
 */

/** Quem é a BRHSIC: logo e texto do site antigo (BRHSIC Academy Online), para o aluno saber para que é a trilha. */
function SobreBrhsic() {
  return (
    <section className="trilha-brhsic revelar" aria-labelledby="brhsic-titulo">
      <img className="trilha-brhsic__logo" src="/marcas/brhsic.png" alt="BRHSIC" width={445} height={120} />
      <div>
        <h2 id="brhsic-titulo">Quem é a BRHSIC</h2>
        <p>
          A BRHSIC (Brazilian High School Investment Competition) é uma organização de estudantes que faz a maior
          competição de investimentos do ensino médio da América Latina. Na competição, cada equipe analisa empresas, monta
          uma carteira e escreve um relatório de análise, como fazem os analistas do mercado.
        </p>
        <p>
          Para se preparar, existe a BRHSIC Academy, gratuita e conduzida pelos próprios alunos. As aulas desta trilha vêm
          da BRHSIC Academy Online, a plataforma de estudo que a equipe do Brasil Atlas fez para a Academy.
        </p>
        <a className="trilha-brhsic__link" href="https://brhsic.com" target="_blank" rel="noreferrer">
          Conheça a BRHSIC
          <span aria-hidden="true"> ↗</span>
          <span className="visualmente-oculto"> (abre em outra aba)</span>
        </a>
      </div>
    </section>
  );
}

function Selos({ aula }: { aula: AulaCatalogo }) {
  return (
    <span className="trilha-selos">
      {aula.estado === "pronta" && aula.minutosLeitura !== undefined && (
        <span className="trilha-selo">
          <Icone nome="caderno" tamanho={14} />
          {aula.minutosLeitura} min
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

export default function TrilhaPage({ materia: pedida }: { materia: string | null }) {
  const raiz = useRevelar<HTMLElement>();
  const trilha = TRILHA_BRHSIC_COMPLETA;
  const materia = materiaDaRota(pedida);
  const modulos = modulosDaMateria(trilha, materia);
  const abertas = aulasAbertas(trilha, materia);
  const estudadas = useMemo(() => lerEstudadas(), []);
  const feitas = abertas.filter((a) => estudadas.has(a.id)).length;
  const proxima = abertas.find((a) => !estudadas.has(a.id));
  const todasAbertas = aulasAbertas(trilha);
  const total = trilha.modulos.length;

  return (
    <main className="escola-pagina trilha" ref={raiz}>
      <Faixa
        sobretitulo="Trilhas"
        titulo={trilha.titulo}
        detalhe={
          <span>
            {trilha.descricao} Hoje são {todasAbertas.length} aulas abertas em {total} módulos; as outras aparecem aqui
            assim que a equipe terminar.
          </span>
        }
        atalhos={[
          ...(proxima
            ? [
                {
                  rotulo: feitas ? `Continuar ${NOME_MATERIA[materia]}` : `Começar ${NOME_MATERIA[materia]}`,
                  icone: "seta" as const,
                  href: rotaAula(proxima.id),
                  destaque: true,
                },
              ]
            : []),
          { rotulo: "Trilha sugerida pelo IAguará", icone: "mapa", href: "#/jornada" },
        ]}
      />

      <SobreBrhsic />

      <nav className="trilha-abas" aria-label="Matéria">
        {MATERIAS.map((m) => (
          <a key={m} href={rotaTrilha(m)} className="trilha-aba" aria-current={m === materia ? "page" : undefined}>
            {NOME_MATERIA[m]}
            <span className="trilha-aba__conta">{aulasAbertas(trilha, m).length} aulas abertas</span>
          </a>
        ))}
      </nav>

      <p className="trilha-progresso" aria-live="polite">
        <span className="trilha-progresso__barra" aria-hidden="true">
          <span style={{ width: `${abertas.length ? (feitas / abertas.length) * 100 : 0}%` }} />
        </span>
        {feitas === 0
          ? "Quando terminar uma aula, marque como estudada. Fica guardado só neste aparelho."
          : `${feitas} de ${abertas.length} aulas abertas de ${NOME_MATERIA[materia]} estudadas neste aparelho.`}
      </p>

      <ol className="trilha-modulos">
        {modulos.map((modulo) => {
          const comPagina = modulo.aulas.filter(temPagina);
          const feitasModulo = comPagina.filter((a) => estudadas.has(a.id)).length;
          return (
            <li key={modulo.id} className={`trilha-modulo revelar${comPagina.length === 0 ? " trilha-modulo--fechado" : ""}`}>
              <div className="trilha-modulo__topo">
                <div>
                  <p className="trilha-modulo__rotulo">
                    <span className="trilha-modulo__selo">Módulo {modulo.numero}</span>
                    {modulo.aulas.length} aulas
                  </p>
                  <h2>{modulo.titulo}</h2>
                </div>
                {comPagina.length > 0 && (
                  <p className="trilha-modulo__conta">
                    {feitasModulo}/{comPagina.length} estudadas
                  </p>
                )}
              </div>
              {modulo.descricao && <p className="trilha-modulo__descricao">{modulo.descricao}</p>}
              <ol className="trilha-aulas">
                {modulo.aulas.map((aula) => {
                  const estudada = estudadas.has(aula.id);
                  const conteudo = (
                    <>
                      <span className="trilha-aula__numero" aria-hidden="true">
                        {estudada ? <Icone nome="conferir" tamanho={16} /> : String(aula.numero).padStart(2, "0")}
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
                        <a className="trilha-aula__link" href={rotaAula(aula.id)}>
                          {conteudo}
                          <Icone nome="seta" tamanho={16} />
                        </a>
                      ) : (
                        <div className="trilha-aula__link">{conteudo}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
