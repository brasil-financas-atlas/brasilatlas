import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { PERFIL, valoresDe, type PerguntaPerfil } from "../../../api/src/perguntas-iniciais";
import type { Checkin, PlanoTutor } from "../../../api/src/jornada";
import { ESCOLA_VISIVEL } from "../escola/acesso";
import Icone from "../caderno/Icone";
import IAguara from "../design/IAguara";
import { Faixa } from "../escola/Faixa";
import { PROBLEMAS } from "../problemas";
import { lerHistorico } from "./historico";
import { NOME_MATERIA, rotaAula } from "../trilhas/trilhas";
import {
  aulaSugerida,
  guardarCheckin,
  guardarConversa,
  lerCheckin,
  lerConversa,
  montarResumo,
  pedirPlano,
  perguntarTutor,
  podeTutorIA,
  tutorLigado,
  type Troca,
} from "./jornada";
import { lerRespostasLocais, respondeuPerguntas } from "./perguntas";
import "../escola/escola.css";
import "./jornada.css";

/*
 * Minha jornada (#/jornada): o tutor acompanha o aluno. Mostra o plano da semana (escrito pela IA
 * quando ela está ligada e o aluno é do ensino médio; senão, automático), a meta da semana, o
 * check-in da última sessão, o que o tutor sabe do aluno e a conversa com o tutor.
 * Nada aqui dá nota: só o próximo passo e o caminho que o aluno escolheu.
 */

const SUGESTOES = [
  "Qual a diferença entre juros simples e compostos?",
  "Por que dois descontos de 10% não dão 20%?",
  "Como eu sei se vale parcelar uma compra?",
];

const DIA = 86_400_000;

export default function JornadaPage() {
  const local = useMemo(() => lerRespostasLocais(), []);
  const respondeu = respondeuPerguntas(local);
  const [checkin, setCheckin] = useState<Checkin | null>(() => lerCheckin());
  const resumo = useMemo(() => montarResumo(lerHistorico(), local, checkin), [local, checkin]);
  const [ligado, setLigado] = useState<boolean | null>(null);
  const [plano, setPlano] = useState<PlanoTutor | null>(null);

  useEffect(() => {
    let vivo = true;
    void tutorLigado().then((l) => vivo && setLigado(l));
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (ligado === null) return;
    let vivo = true;
    setPlano(null);
    void pedirPlano(resumo, ligado).then((p) => vivo && setPlano(p));
    return () => {
      vivo = false;
    };
  }, [resumo, ligado]);

  const semana = useMemo(() => {
    const agora = Date.now();
    return new Set(lerHistorico().filter((r) => r.confere && r.problemaId && agora - r.em <= 7 * DIA).map((r) => r.problemaId)).size;
  }, []);

  const proximo = plano?.proximoProblema ? PROBLEMAS.find((p) => p.id === plano.proximoProblema) : undefined;
  const aula = aulaSugerida(resumo);
  const permitido = podeTutorIA(resumo);
  const respostasPerfil = (PERFIL as readonly PerguntaPerfil[])
    .map((p) => ({
      p,
      rotulo:
        valoresDe(resumo.perfil[p.id])
          .map((v) => p.opcoes.find((o) => o.valor === v)?.rotulo)
          .filter(Boolean)
          .join("; ") || undefined,
    }))
    .filter((x): x is { p: PerguntaPerfil; rotulo: string } => Boolean(x.rotulo));

  const marcar = (c: Checkin) => {
    guardarCheckin(c);
    setCheckin(c);
  };

  return (
    <main className="escola-pagina jornada">
      <Faixa
        sobretitulo="Minha jornada"
        titulo="Seu plano com o tutor"
        detalhe={
          <span>
            {respondeu
              ? "O tutor acompanha o que você resolve no caderno e ajusta o próximo passo. Tudo fica neste aparelho."
              : "Responda às perguntas de começo para o plano ficar do seu jeito. Enquanto isso, o tutor usa o que você já resolveu."}
          </span>
        }
        atalhos={[
          ...(respondeu ? [] : [{ rotulo: "Responder às perguntas", icone: "caneta" as const, href: "#/comecar", destaque: true }]),
          { rotulo: "Caderno", icone: "caderno" as const, href: "#/caderno" },
          { rotulo: "Guia de conceitos", icone: "lampada" as const, href: "#/conceitos" },
          { rotulo: "Conversar com o tutor", icone: "enviar" as const, alvo: "conversa" },
        ]}
      />

      <section className="jornada-tutor" aria-labelledby="plano-titulo" aria-busy={plano === null}>
        <div className="jornada-tutor__cabeca">
          <IAguara expressao="atento" tamanho={64} className="jornada-tutor__avatar" />
          <div>
            <h2 id="plano-titulo">Plano da semana</h2>
            {plano && (
              <span className={`jornada-origem${plano.origem === "ia" ? " jornada-origem--ia" : ""}`}>
                {plano.origem === "ia" ? "Escrito pelo tutor com IA" : "Plano automático"}
              </span>
            )}
          </div>
        </div>
        {plano ? (
          <>
            <p className="jornada-tutor__mensagem">{plano.mensagem}</p>
            <div className="jornada-tutor__rodape">
              <span className="jornada-foco">
                <Icone nome="lampada" tamanho={16} />
                Foco: {plano.foco}
              </span>
              {aula && (
                <a className="jornada-aula" href={rotaAula(aula.aula.id)}>
                  <Icone nome="caderno" tamanho={16} />
                  <span>
                    <span className="jornada-aula__rotulo">
                      Aula da trilha BRHSIC · {NOME_MATERIA[aula.modulo.materia]}
                    </span>
                    {aula.aula.titulo}
                  </span>
                </a>
              )}
              {proximo && (
                <a className="jornada-proximo" href={`#/caderno?problema=${encodeURIComponent(proximo.id)}`}>
                  Próximo passo: {proximo.tema}
                  {proximo.nivel === "desafio" ? " (desafio)" : ""}
                  <Icone nome="seta" />
                </a>
              )}
            </div>
          </>
        ) : (
          <div className="esqueleto" role="status" aria-label="O tutor está montando o plano">
            <span />
            <span />
          </div>
        )}
      </section>

      <div className="jornada-grade">
        <section className="jornada-cartao" aria-labelledby="meta-titulo">
          <h2 id="meta-titulo">Meta da semana</h2>
          <p className="jornada-ajuda">
            {plano ? `${plano.metaSemana} ${plano.metaSemana === 1 ? "problema" : "problemas"}, pelo tempo que você escolheu.` : " "}
          </p>
          {plano && (
            <ol className="jornada-meta" aria-label={`${Math.min(semana, plano.metaSemana)} de ${plano.metaSemana} feitos nos últimos 7 dias`}>
              {Array.from({ length: plano.metaSemana }, (_, i) => (
                <li key={i} className={i < semana ? "feito" : undefined} aria-hidden="true" />
              ))}
            </ol>
          )}
          <p className="jornada-ajuda">
            {resumo.diasAtivos7 === 0
              ? "Nenhum dia de estudo nos últimos 7. Um problema hoje já conta."
              : `Você estudou em ${resumo.diasAtivos7} ${resumo.diasAtivos7 === 1 ? "dia" : "dias"} nos últimos 7.`}
          </p>
        </section>

        <section className="jornada-cartao" aria-labelledby="checkin-titulo">
          <h2 id="checkin-titulo">Como foi a última sessão?</h2>
          <p className="jornada-ajuda">O tutor ajusta o próximo passo pela sua resposta.</p>
          <div className="jornada-checkin" role="group" aria-labelledby="checkin-titulo">
            {(
              [
                ["facil", "Fácil"],
                ["ok", "Normal"],
                ["dificil", "Difícil"],
              ] as const
            ).map(([valor, rotulo]) => (
              <button key={valor} type="button" aria-pressed={checkin === valor} onClick={() => marcar(valor)}>
                {rotulo}
              </button>
            ))}
          </div>
        </section>
      </div>

      <Conversa resumo={resumo} ligado={ligado === true} permitido={permitido} />

      <section className="jornada-cartao jornada-sabe" aria-labelledby="sabe-titulo">
        <h2 id="sabe-titulo">O que o tutor sabe de você</h2>
        {respostasPerfil.length ? (
          <dl>
            {respostasPerfil.map(({ p, rotulo }) => (
              <div key={p.id}>
                <dt>{p.texto}</dt>
                <dd>{rotulo}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="jornada-ajuda">Você ainda não respondeu às perguntas de começo.</p>
        )}
        <p className="jornada-ajuda">
          Além disso, ele vê quantos problemas você resolveu e que tipo de erro o caderno encontrou. Para a IA vão só essas
          escolhas e contagens, nunca seu nome ou o que você escreveu no caderno.
        </p>
        <a className="escola-link" href="#/comecar">
          {respondeu ? "Ver ou refazer as respostas" : "Responder às perguntas"}
        </a>
      </section>
    </main>
  );
}

function Conversa({ resumo, ligado, permitido }: { resumo: ReturnType<typeof montarResumo>; ligado: boolean; permitido: boolean }) {
  const [trocas, setTrocas] = useState<Troca[]>(() => lerConversa());
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    guardarConversa(trocas);
    fim.current?.scrollIntoView({ block: "nearest" });
  }, [trocas]);

  const enviar = async (pergunta: string) => {
    const limpa = pergunta.trim().slice(0, 300);
    if (!limpa || pensando) return;
    const antes = trocas;
    const comPergunta: Troca[] = [...antes, { de: "aluno", texto: limpa }];
    setTrocas(comPergunta);
    setTexto("");
    setPensando(true);
    const resposta = await perguntarTutor(resumo, limpa, antes);
    setTrocas([
      ...comPergunta,
      {
        de: "tutor",
        texto:
          resposta ??
          "Não consegui responder agora. Tente de novo daqui a pouco, ou procure o assunto no guia de conceitos.",
      },
    ]);
    setPensando(false);
  };

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    void enviar(texto);
  };

  return (
    <section className="jornada-cartao jornada-conversa" id="conversa" aria-labelledby="conversa-titulo">
      <h2 id="conversa-titulo">Conversar com o tutor</h2>
      {!permitido ? (
        <p className="jornada-ajuda">
          A conversa com o tutor com IA é para quem está no ensino médio ou já terminou. Do 6º ao 9º ano,{" "}
          {ESCOLA_VISIVEL ? "a IA ajuda só nas atividades que o professor abrir" : "ela fica desligada"}. O plano acima é montado neste aparelho, sem IA.
        </p>
      ) : !ligado ? (
        <p className="jornada-ajuda">
          O tutor com IA ainda não está ligado neste endereço. Enquanto isso, o plano acima é automático e o guia de conceitos
          explica cada assunto.
        </p>
      ) : (
        <>
          <p className="jornada-ajuda">
            Pergunte sobre um conceito ou sobre como estudar. O tutor explica com outro exemplo e não resolve o problema por
            você. Esta conversa some quando você fecha a aba.
          </p>
          <div className="jornada-trocas" aria-live="polite">
            {trocas.map((t, i) => (
              <p key={i} className={`jornada-troca jornada-troca--${t.de}`}>
                <span className="visualmente-oculto">{t.de === "aluno" ? "Você:" : "Tutor:"}</span>
                {t.texto}
              </p>
            ))}
            {pensando && (
              <p className="jornada-troca jornada-troca--tutor jornada-troca--pensando" role="status">
                O tutor está pensando...
              </p>
            )}
            <div ref={fim} />
          </div>
          {trocas.length === 0 && (
            <div className="jornada-sugestoes">
              {SUGESTOES.map((s) => (
                <button key={s} type="button" onClick={() => void enviar(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <form className="jornada-form" onSubmit={aoEnviar}>
            <label className="visualmente-oculto" htmlFor="pergunta-tutor">
              Sua pergunta ao tutor
            </label>
            <textarea
              id="pergunta-tutor"
              rows={2}
              maxLength={300}
              value={texto}
              placeholder="Escreva sua dúvida (sem nome nem dados pessoais)"
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void enviar(texto);
                }
              }}
            />
            <button type="submit" className="escola-botao" disabled={pensando || !texto.trim()}>
              <Icone nome="enviar" tamanho={16} />
              Enviar
            </button>
          </form>
        </>
      )}
    </section>
  );
}
