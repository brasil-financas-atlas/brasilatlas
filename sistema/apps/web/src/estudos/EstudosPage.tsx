import { useMemo } from "react";
import { lerHistorico } from "../aluno/historico";
import Icone from "../caderno/Icone";
import { conceitoPorId } from "../conceitos/conceitos";
import { Faixa } from "../escola/Faixa";
import { useRevelar } from "../movimento";
import { PROBLEMAS } from "../problemas";
import { PORTAL_BRHSIC, resolvidosNaTrilha, TRILHA_BRHSIC } from "./trilha";
import "../escola/escola.css";
import "./estudos.css";

/* Aba de estudos: a trilha de preparação para a BRHSIC, em etapas, com os problemas do caderno. */

const problemaPorId = (id: string) => PROBLEMAS.find((p) => p.id === id);

export default function EstudosPage() {
  const raiz = useRevelar<HTMLElement>();
  const feitos = useMemo(() => resolvidosNaTrilha(lerHistorico()), []);
  const total = TRILHA_BRHSIC.reduce((n, e) => n + e.problemas.length, 0);
  const proximo = TRILHA_BRHSIC.flatMap((e) => e.problemas).find((id) => !feitos.has(id));

  return (
    <main className="escola-pagina estudos" ref={raiz}>
      <Faixa
        sobretitulo="Estudos"
        titulo="Trilha de preparação BRHSIC"
        detalhe={
          <span>
            A matemática financeira que a BRHSIC (Brazilian High School Investment Competition) usa, em{" "}
            {TRILHA_BRHSIC.length} etapas. Cada etapa tem os conceitos e os problemas para resolver no caderno, com cada
            linha conferida.
          </span>
        }
        atalhos={[
          ...(proximo
            ? [{ rotulo: feitos.size ? "Continuar a trilha" : "Começar a trilha", icone: "caderno" as const, href: `#/caderno?problema=${proximo}`, destaque: true }]
            : []),
          { rotulo: "Guia de conceitos", icone: "lampada", href: "#/conceitos" },
          { rotulo: "Banco de problemas", icone: "grade", href: "#/problemas" },
        ]}
      />

      <p className="estudos-progresso" aria-live="polite">
        <span className="estudos-progresso__barra" aria-hidden="true">
          <span style={{ width: `${(feitos.size / total) * 100}%` }} />
        </span>
        {feitos.size === 0
          ? `${total} problemas na trilha. O que você resolver aparece aqui, guardado só neste aparelho.`
          : feitos.size === total
            ? `Você resolveu os ${total} problemas da trilha neste aparelho.`
            : `${feitos.size} de ${total} problemas resolvidos neste aparelho.`}
      </p>

      <ol className="estudos-etapas">
        {TRILHA_BRHSIC.map((etapa, i) => {
          const completa = etapa.problemas.every((id) => feitos.has(id));
          return (
            <li key={etapa.id} className={`estudos-etapa revelar${completa ? " estudos-etapa--completa" : ""}`}>
              <span className="estudos-etapa__numero" aria-hidden="true">
                {completa ? <Icone nome="conferir" tamanho={20} /> : i + 1}
              </span>
              <div className="estudos-etapa__corpo">
                <p className="estudos-etapa__rotulo">
                  Etapa {i + 1}
                  {completa && <span className="estudos-selo">Concluída</span>}
                </p>
                <h2>{etapa.titulo}</h2>
                <p className="estudos-etapa__porque">{etapa.porque}</p>
                {etapa.conceitos.length > 0 && (
                  <p className="estudos-conceitos">
                    <span>Conceitos:</span>
                    {etapa.conceitos.map((id) => (
                      <a key={id} href="#/conceitos">
                        {conceitoPorId(id)?.titulo ?? id}
                      </a>
                    ))}
                  </p>
                )}
                <ul className="estudos-problemas">
                  {etapa.problemas.map((id) => {
                    const p = problemaPorId(id);
                    if (!p) return null;
                    const feito = feitos.has(id);
                    return (
                      <li key={id} className={feito ? "estudos-problema estudos-problema--feito" : "estudos-problema"}>
                        <div>
                          <p className="estudos-problema__tema">
                            {p.tema}
                            {p.nivel === "desafio" && <span className="estudos-desafio">Desafio</span>}
                          </p>
                          <p className="estudos-problema__enunciado">{p.enunciado}</p>
                        </div>
                        <a className="estudos-resolver" href={`#/caderno?problema=${encodeURIComponent(id)}`}>
                          {feito ? (
                            <>
                              <Icone nome="conferir" tamanho={16} />
                              Resolvido
                              <span className="visualmente-oculto">: abrir de novo</span>
                            </>
                          ) : (
                            <>
                              <Icone nome="caderno" tamanho={16} />
                              Resolver
                            </>
                          )}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>

      <section className="estudos-depois revelar" aria-labelledby="estudos-depois">
        <h2 id="estudos-depois">Depois da base</h2>
        <p>
          A competição também pede análise de empresas, relatório de investimento e apresentação para a banca. Esse
          conteúdo fica no portal da BRHSIC.
        </p>
        <a className="estudos-externo" href={PORTAL_BRHSIC} target="_blank" rel="noopener noreferrer">
          Abrir o portal da BRHSIC
          <Icone nome="seta" tamanho={16} />
          <span className="visualmente-oculto"> (abre em outra aba)</span>
        </a>
      </section>
    </main>
  );
}
