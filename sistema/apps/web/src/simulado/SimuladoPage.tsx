import { useEffect, useMemo, useRef, useState } from "react";
import type { Letra } from "../../../api/src/obecon/tipos";
import Icone from "../caderno/Icone";
import { Faixa } from "../escola/Faixa";
import { registrarTentativaAula } from "../aluno/memoria";
import { Rico } from "../trilhas/obecon/AulaRica";
import { rotaAula } from "../trilhas/trilhas";
import {
  AREAS,
  QUANTIDADES,
  SEGUNDOS_POR_QUESTAO,
  corrigir,
  formatarTempo,
  montarSimulado,
  revisoesDasAulas,
  type Area,
  type QuestaoSimulado,
} from "./simulado";
import "../escola/escola.css";
import "../aluno/jornada.css";
import "../trilhas/obecon/aula-rica.css";
import "./simulado.css";

/*
 * Modo prova (#/simulado): escolhe a área e o tamanho, o relógio corre e o resultado só aparece no fim.
 * #/simulado?revisao=1 abre direto as questões das aulas que vencem hoje na revisão no tempo certo.
 * As respostas entram na memória dos erros (a mesma das aulas), então a revisão anda junto.
 */

type Fase =
  | { tipo: "escolher" }
  | { tipo: "fazendo"; questoes: QuestaoSimulado[]; revisao: boolean; inicio: number; limite: number }
  | { tipo: "fim"; questoes: QuestaoSimulado[]; revisao: boolean; segundos: number; esgotou: boolean };

export default function SimuladoPage({ revisao = false }: { revisao?: boolean }) {
  const pendentes = useMemo(() => revisoesDasAulas().filter((r) => r.paraHoje), []);
  const [area, setArea] = useState<Area>("tudo");
  const [quantidade, setQuantidade] = useState<number>(10);
  const [respostas, setRespostas] = useState<Record<string, Letra>>({});
  const [fase, setFase] = useState<Fase>(() =>
    revisao && pendentes.length ? comecar(pendentes.map((r) => r.questao), true) : { tipo: "escolher" },
  );

  function comecar(questoes: QuestaoSimulado[], ehRevisao: boolean): Fase {
    return { tipo: "fazendo", questoes, revisao: ehRevisao, inicio: Date.now(), limite: questoes.length * SEGUNDOS_POR_QUESTAO };
  }

  const iniciar = (questoes: QuestaoSimulado[], ehRevisao: boolean) => {
    setRespostas({});
    setFase(comecar(questoes, ehRevisao));
    window.scrollTo({ top: 0 });
  };

  const entregar = (esgotou: boolean) => {
    if (fase.tipo !== "fazendo") return;
    for (const q of fase.questoes) {
      const r = respostas[q.ex.id];
      if (r) registrarTentativaAula({ aula: q.aula.id, exercicio: q.ex.id, numero: q.numero, escolhida: r, acertou: r === q.ex.correta });
    }
    setFase({
      tipo: "fim",
      questoes: fase.questoes,
      revisao: fase.revisao,
      segundos: Math.min(fase.limite, Math.round((Date.now() - fase.inicio) / 1000)),
      esgotou,
    });
    window.scrollTo({ top: 0 });
  };

  return (
    <main className="escola-pagina simulado">
      <Faixa
        sobretitulo="Modo prova"
        titulo={fase.tipo === "fazendo" && fase.revisao ? "Revisão de hoje" : "Simulado cronometrado"}
        detalhe={
          <span>
            Questões no estilo da OBECON e de vestibulares, com o relógio correndo. Você só vê o gabarito no fim, como na prova de verdade.
          </span>
        }
      />
      {fase.tipo === "escolher" && (
        <Escolher
          area={area}
          setArea={setArea}
          quantidade={quantidade}
          setQuantidade={setQuantidade}
          pendentes={pendentes.length}
          comecar={() => iniciar(montarSimulado(area, quantidade, Date.now()), false)}
          revisar={() => iniciar(pendentes.map((r) => r.questao), true)}
        />
      )}
      {fase.tipo === "fazendo" && (
        <Prova
          questoes={fase.questoes}
          inicio={fase.inicio}
          limite={fase.limite}
          respostas={respostas}
          responder={(id, l) => setRespostas((r) => ({ ...r, [id]: l }))}
          entregar={entregar}
        />
      )}
      {fase.tipo === "fim" && (
        <Resultado
          questoes={fase.questoes}
          respostas={respostas}
          segundos={fase.segundos}
          esgotou={fase.esgotou}
          revisao={fase.revisao}
          denovo={() => setFase({ tipo: "escolher" })}
        />
      )}
    </main>
  );
}

function Escolher(p: {
  area: Area;
  setArea: (a: Area) => void;
  quantidade: number;
  setQuantidade: (n: number) => void;
  pendentes: number;
  comecar: () => void;
  revisar: () => void;
}) {
  return (
    <>
      {p.pendentes > 0 && (
        <section className="simulado-revisao" aria-labelledby="revisao-titulo">
          <div>
            <h2 id="revisao-titulo">Revisão no tempo certo</h2>
            <p>
              {p.pendentes === 1 ? "1 questão que você errou volta hoje" : `${p.pendentes} questões que você errou voltam hoje`}. Quem revisa 1, 3 e 7 dias depois de
              errar lembra por muito mais tempo.
            </p>
          </div>
          <button type="button" className="jornada-proximo" onClick={p.revisar}>
            Revisar agora
            <Icone nome="seta" />
          </button>
        </section>
      )}
      <section className="simulado-escolha" aria-labelledby="montar-titulo">
        <h2 id="montar-titulo">Monte o seu simulado</h2>
        <fieldset>
          <legend>Assunto</legend>
          <div className="simulado-opcoes">
            {(Object.keys(AREAS) as Area[]).map((a) => (
              <button key={a} type="button" aria-pressed={p.area === a} onClick={() => p.setArea(a)}>
                {AREAS[a]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Quantas questões</legend>
          <div className="simulado-opcoes">
            {QUANTIDADES.map((n) => (
              <button key={n} type="button" aria-pressed={p.quantidade === n} onClick={() => p.setQuantidade(n)}>
                {n} questões · {Math.round((n * SEGUNDOS_POR_QUESTAO) / 60)} min
              </button>
            ))}
          </div>
        </fieldset>
        <button type="button" className="jornada-proximo simulado-comecar" onClick={p.comecar}>
          <Icone nome="relogio" tamanho={18} />
          Começar a prova
        </button>
      </section>
    </>
  );
}

function Prova(p: {
  questoes: QuestaoSimulado[];
  inicio: number;
  limite: number;
  respostas: Record<string, Letra>;
  responder: (id: string, l: Letra) => void;
  entregar: (esgotou: boolean) => void;
}) {
  const [atual, setAtual] = useState(0);
  const [agora, setAgora] = useState(() => Date.now());
  const entregou = useRef(false);
  const restam = p.limite - (agora - p.inicio) / 1000;

  useEffect(() => {
    const t = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (restam <= 0 && !entregou.current) {
      entregou.current = true;
      p.entregar(true);
    }
  }, [restam, p]);

  const q = p.questoes[atual]!;
  const feitas = p.questoes.filter((x) => p.respostas[x.ex.id]).length;
  const pouco = restam <= 60;

  return (
    <section className="simulado-prova" aria-label="Prova em andamento">
      <div className="simulado-barra">
        <span className={`simulado-relogio${pouco ? " simulado-relogio--pouco" : ""}`} role="timer" aria-label={`Faltam ${formatarTempo(restam)}`}>
          <Icone nome="relogio" tamanho={18} />
          {formatarTempo(restam)}
        </span>
        <ol className="simulado-mapa" aria-label="Questões">
          {p.questoes.map((x, i) => (
            <li key={x.ex.id}>
              <button
                type="button"
                aria-current={i === atual ? "step" : undefined}
                className={p.respostas[x.ex.id] ? "respondida" : undefined}
                aria-label={`Questão ${i + 1}${p.respostas[x.ex.id] ? ", respondida" : ""}`}
                onClick={() => setAtual(i)}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
        <span className="simulado-feitas">
          {feitas} de {p.questoes.length} respondidas
        </span>
      </div>

      <article className="simulado-questao" aria-labelledby="questao-titulo">
        <p className="simulado-questao__de" id="questao-titulo">
          Questão {atual + 1} de {p.questoes.length} · {q.aula.titulo}
        </p>
        {q.ex.enunciado.map((linha, i) => (
          <p key={i} className="simulado-enunciado">
            <Rico texto={linha} />
          </p>
        ))}
        <div className="rica-alternativas" role="radiogroup" aria-labelledby="questao-titulo">
          {q.ex.alternativas.map((a) => (
            <button
              key={a.letra}
              type="button"
              role="radio"
              aria-checked={p.respostas[q.ex.id] === a.letra}
              className={`rica-alternativa${p.respostas[q.ex.id] === a.letra ? " simulado-marcada" : ""}`}
              onClick={() => p.responder(q.ex.id, a.letra)}
            >
              <span className="rica-alternativa__letra">{a.letra}</span>
              <span>
                <Rico texto={a.texto} />
              </span>
            </button>
          ))}
        </div>
      </article>

      <div className="simulado-acoes">
        <button type="button" className="escola-botao escola-botao--secundario" disabled={atual === 0} onClick={() => setAtual((n) => n - 1)}>
          Anterior
        </button>
        {atual < p.questoes.length - 1 ? (
          <button type="button" className="escola-botao" onClick={() => setAtual((n) => n + 1)}>
            Próxima
            <Icone nome="seta" />
          </button>
        ) : null}
        <button
          type="button"
          className="jornada-proximo"
          onClick={() => {
            const falta = p.questoes.length - feitas;
            if (falta > 0 && !window.confirm(`Ainda ${falta === 1 ? "falta 1 questão" : `faltam ${falta} questões`}. Entregar assim mesmo?`)) return;
            entregou.current = true;
            p.entregar(false);
          }}
        >
          Entregar prova
        </button>
      </div>
    </section>
  );
}

function Resultado(p: {
  questoes: QuestaoSimulado[];
  respostas: Record<string, Letra>;
  segundos: number;
  esgotou: boolean;
  revisao: boolean;
  denovo: () => void;
}) {
  const c = useMemo(() => corrigir(p.questoes, p.respostas), [p.questoes, p.respostas]);
  const fracas = c.porAula.filter((a) => a.acertos < a.total);
  const recado =
    c.acertos === c.total
      ? "Gabaritou. Essas questões só voltam na próxima data de revisão."
      : c.acertos / c.total >= 0.6
        ? "Bom resultado. As que você errou voltam amanhã para revisar."
        : "Errar aqui é bom: agora você sabe o que estudar. As que você errou voltam amanhã.";

  return (
    <>
      <section className="simulado-placar" aria-labelledby="placar-titulo">
        <h2 id="placar-titulo">
          {c.acertos} de {c.total}
        </h2>
        <p>
          {p.esgotou ? "O tempo acabou. " : ""}Tempo usado: {formatarTempo(p.segundos)}
          {c.emBranco ? ` · ${c.emBranco} em branco` : ""}
        </p>
        <p>{recado}</p>
        <div className="simulado-acoes">
          <button type="button" className="jornada-proximo" onClick={p.denovo}>
            {p.revisao ? "Fazer um simulado" : "Fazer outro simulado"}
          </button>
          <a className="escola-link" href="#/jornada">
            Voltar para a Jornada
          </a>
        </div>
      </section>

      {fracas.length > 0 && (
        <section className="jornada-cartao" aria-labelledby="estudar-titulo">
          <h2 id="estudar-titulo">O que estudar agora</h2>
          <ul className="simulado-fracas">
            {fracas.map((a) => (
              <li key={a.aula.id}>
                <a href={rotaAula(a.aula.id)}>
                  <b>{a.aula.titulo}</b>
                  <span>
                    {a.acertos} de {a.total}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="gabarito-titulo">
        <h2 id="gabarito-titulo" className="simulado-sub">
          Gabarito comentado
        </h2>
        <ol className="simulado-gabarito">
          {p.questoes.map((q, i) => {
            const r = p.respostas[q.ex.id];
            const certa = r === q.ex.correta;
            const escolhida = q.ex.alternativas.find((a) => a.letra === r);
            const correta = q.ex.alternativas.find((a) => a.letra === q.ex.correta)!;
            return (
              <li key={q.ex.id} className={certa ? "certa" : "errada"}>
                <p className="simulado-gabarito__cabeca">
                  <b>Questão {i + 1}</b> · {certa ? "Acertou" : r ? `Você marcou ${r}, a certa é ${q.ex.correta}` : `Em branco, a certa é ${q.ex.correta}`}
                </p>
                <p className="simulado-enunciado">
                  <Rico texto={q.ex.enunciado.join(" ")} />
                </p>
                {escolhida && !certa && (
                  <p>
                    <b>Por que não a {escolhida.letra}:</b> <Rico texto={escolhida.porQue} />
                  </p>
                )}
                <p>
                  <b>{correta.letra}:</b> <Rico texto={correta.porQue} />
                </p>
                <details>
                  <summary>Resolução completa</summary>
                  {q.ex.resolucao.map((linha, j) => (
                    <p key={j}>
                      <Rico texto={linha} />
                    </p>
                  ))}
                </details>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
