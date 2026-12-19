import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { PERFIL, valoresDe, type PerguntaPerfil } from "../../../api/src/perguntas-iniciais";
import type { Checkin, PlanoTutor } from "../../../api/src/jornada";
import { ESCOLA_VISIVEL } from "../escola/acesso";
import Icone from "../caderno/Icone";
import IAguara from "../design/IAguara";
import { Faixa } from "../escola/Faixa";
import { PROBLEMAS } from "../problemas";
import { lerHistorico } from "./historico";
import { aulasAbertas, NOME_MATERIA, rotaAula, rotaDaTrilha, TRILHA_BRHSIC_COMPLETA } from "../trilhas/trilhas";
import { minhaComoTrilha } from "../trilhas/minha";
import { lerEstudadas } from "../trilhas/progresso";
import { prefereOuvir } from "../trilhas/podcast";
import { jeitosEscolhidos } from "./formatos";
import Rotina from "./Rotina";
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
 * Jornada (#/jornada): responde "o que eu faço agora?". No alto, a próxima aula da trilha do aluno
 * (a dele, ou a BRHSIC) e a rotina (revisão, modo prova, resumo do dia em áudio, agenda). Depois o plano do tutor (IA no ensino médio com ela ligada; senão automático),
 * a semana (meta e check-in num cartão só), a conversa e, recolhido, o que o tutor sabe do aluno.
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

  const proximaAulaTitulo = useMemo(() => {
    const trilha = minhaComoTrilha() ?? TRILHA_BRHSIC_COMPLETA;
    const estudadas = lerEstudadas();
    return aulasAbertas(trilha).find((a) => !estudadas.has(a.id))?.titulo ?? null;
  }, []);

  const marcar = (c: Checkin) => {
    guardarCheckin(c);
    setCheckin(c);
  };

  return (
    <main className="escola-pagina jornada">
      <Faixa
        sobretitulo="Jornada"
        titulo="O que fazer agora"
        detalhe={
          <span>
            {respondeu
              ? "Seu próximo passo, o plano da semana e o tutor num lugar só. Tudo fica neste aparelho."
              : "Responda às perguntas de começo (uns 2 minutos) para o plano ficar do seu jeito."}
          </span>
        }
      />

      <Hoje respondeu={respondeu} formato={resumo.perfil.formato} />

      <Rotina proximaAula={proximaAulaTitulo} tempoSemana={resumo.perfil.tempo} />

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
                  Treinar no caderno: {proximo.tema}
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

      <section className="jornada-cartao jornada-semana" aria-labelledby="meta-titulo">
        <div>
          <h2 id="meta-titulo">Sua semana</h2>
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
        </div>
        <div>
          <h3 id="checkin-titulo">Como foi a última sessão?</h3>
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
          <p className="jornada-ajuda">O tutor ajusta o próximo passo pela sua resposta.</p>
        </div>
      </section>

      <Conversa resumo={resumo} ligado={ligado === true} permitido={permitido} />

      <details className="jornada-cartao jornada-sabe">
        <summary>
          <h2>O que o tutor sabe de você</h2>
        </summary>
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
      </details>
    </main>
  );
}

/** O primeiro passo da tela: a próxima aula da trilha do aluno, com o progresso e o jeito de estudar dele. */
function Hoje({ respondeu, formato }: { respondeu: boolean; formato: string | undefined }) {
  const trilha = useMemo(() => minhaComoTrilha() ?? TRILHA_BRHSIC_COMPLETA, []);
  const estudadas = useMemo(() => lerEstudadas(), []);
  const abertas = aulasAbertas(trilha);
  const feitas = abertas.filter((a) => estudadas.has(a.id)).length;
  const proxima = abertas.find((a) => !estudadas.has(a.id));
  const jeitos = jeitosEscolhidos(formato).filter((j) => j.valor !== "testar");
  const ouvir = prefereOuvir();

  if (!respondeu && feitas === 0) {
    return (
      <section className="jornada-hoje" aria-labelledby="hoje-titulo">
        <h2 id="hoje-titulo">Comece por aqui</h2>
        <p className="jornada-ajuda">
          Conte para que você quer aprender e de que jeito prefere estudar. O IAguará monta uma trilha só sua, na ordem certa.
        </p>
        <div className="jornada-hoje__acoes">
          <a className="jornada-proximo" href="#/comecar">
            Montar minha trilha
            <Icone nome="seta" />
          </a>
          <a className="escola-link" href="#/trilhas">
            Ver as trilhas primeiro
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className="jornada-hoje" aria-labelledby="hoje-titulo">
      <h2 id="hoje-titulo">{feitas ? "Continue de onde parou" : "Sua primeira aula"}</h2>
      <p className="jornada-ajuda">
        <a href={rotaDaTrilha(trilha)}>{trilha.titulo}</a> · {feitas} de {abertas.length} aulas estudadas
      </p>
      <div
        className="jornada-hoje__barra"
        role="progressbar"
        aria-label="Aulas estudadas"
        aria-valuemin={0}
        aria-valuemax={abertas.length}
        aria-valuenow={feitas}
      >
        <span style={{ width: `${abertas.length ? Math.round((feitas / abertas.length) * 100) : 0}%` }} />
      </div>
      {proxima ? (
        <div className="jornada-hoje__acoes">
          <a className="jornada-proximo" href={rotaAula(proxima.id, trilha)}>
            {proxima.titulo}
            <Icone nome="seta" />
          </a>
          {ouvir && <span className="jornada-ajuda">Na aula, toque em Ouvir como podcast.</span>}
        </div>
      ) : (
        <p className="jornada-ajuda">Você estudou todas as aulas abertas desta trilha. As próximas aparecem assim que a equipe terminar.</p>
      )}
      {jeitos.length > 0 && (
        <p className="jornada-hoje__jeito">
          Do seu jeito: {jeitos.map((j) => j.titulo.toLowerCase()).join(", ")}.{" "}
          <a className="escola-link" href="#/comecar">
            Mudar
          </a>
        </p>
      )}
    </section>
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
