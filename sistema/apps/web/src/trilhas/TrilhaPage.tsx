import { useMemo } from "react";
import { aulaSugerida, montarResumo } from "../aluno/jornada";
import { lerRespostasLocais, respondeuPerguntas } from "../aluno/perguntas";
import Icone from "../caderno/Icone";
import { Faixa } from "../escola/Faixa";
import { useRevelar } from "../movimento";
import { lerEstudadas } from "./progresso";
import {
  aulasAbertas,
  materiaDaRota,
  materiasDaTrilha,
  modulosDaMateria,
  NOME_MATERIA,
  rotaAula,
  rotaTrilha,
  ROTULO_ESTADO,
  temPagina,
  ROTA_TRILHAS,
  TRILHA_BRHSIC_COMPLETA,
  trilhaPorId,
} from "./trilhas";
import type { AulaCatalogo } from "./tipos";
import "../escola/escola.css";
import "./trilhas.css";

/*
 * Uma trilha completa, com uma aba por matéria:
 * - BRHSIC: #/trilha-brhsic?materia=matematica|financas
 * - OBECON: #/trilhas/obecon?materia=economia|matematica|financas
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

/** Quem é a OBECON, só em texto: a trilha é preparação independente, sem a marca da olimpíada. */
function SobreObecon() {
  return (
    <section className="trilha-brhsic trilha-sobre--sem-logo revelar" aria-labelledby="obecon-titulo">
      <div>
        <h2 id="obecon-titulo">Quem é a OBECON</h2>
        <p>
          A OBECON (Olimpíada Brasileira de Economia) é uma olimpíada gratuita para alunos do 9º ano e do ensino médio.
          A primeira fase é uma prova online de múltipla escolha; a segunda mistura questões objetivas e dissertativas;
          a terceira, presencial, é um caso de negócios. Os destaques podem disputar a seletiva da equipe brasileira na olimpíada internacional (IEO).
        </p>
        <p>
          Esta trilha é uma preparação feita pela equipe do Brasil Atlas, sem ligação oficial com a olimpíada. Os temas
          seguem o syllabus da OBECON e o que mais caiu nas provas de 2024 a 2026; textos e exercícios são nossos.
        </p>
        <a className="trilha-brhsic__link" href="https://www.obecon.org.br" target="_blank" rel="noreferrer">
          Site da OBECON
          <span aria-hidden="true"> ↗</span>
          <span className="visualmente-oculto"> (abre em outra aba)</span>
        </a>
      </div>
    </section>
  );
}

/** Por onde começar: a aula que o IAguará sugere para o foco do aluno (mesma regra do plano da semana). */
function SugestaoIAguara({ sugerida }: { sugerida: ReturnType<typeof aulaSugerida> | null }) {
  if (!sugerida) {
    return (
      <p className="trilha-sugestao">
        <Icone nome="lampada" tamanho={18} />
        <span>
          Não sabe por onde começar? Responda às <a href="#/comecar">perguntas de começo</a> e o IAguará indica a aula
          certa para você.
        </span>
      </p>
    );
  }
  const { aula, modulo } = sugerida;
  return (
    <p className="trilha-sugestao trilha-sugestao--aula">
      <Icone nome="lampada" tamanho={18} />
      <span>
        Para o seu foco de agora, o IAguará sugere:{" "}
        <a href={rotaAula(aula.id)}>
          {aula.titulo} ({NOME_MATERIA[modulo.materia]}, módulo {modulo.numero})
        </a>
      </span>
    </p>
  );
}

function Selos({ aula, sugerida }: { aula: AulaCatalogo; sugerida?: boolean }) {
  return (
    <span className="trilha-selos">
      {sugerida && <span className="trilha-selo trilha-selo--iaguara">Sugerida pelo IAguará</span>}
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

export default function TrilhaPage({ materia: pedida, trilhaId }: { materia: string | null; trilhaId?: string }) {
  const raiz = useRevelar<HTMLElement>();
  const trilha = trilhaPorId(trilhaId) ?? TRILHA_BRHSIC_COMPLETA;
  const materias = materiasDaTrilha(trilha);
  const materia = materiaDaRota(pedida, trilha);
  const modulos = modulosDaMateria(trilha, materia);
  const abertas = aulasAbertas(trilha, materia);
  const estudadas = useMemo(() => lerEstudadas(), []);
  // Só com as perguntas de começo respondidas a sugestão diz algo sobre o aluno.
  const sugerida = useMemo(() => (respondeuPerguntas(lerRespostasLocais()) ? (aulaSugerida(montarResumo()) ?? null) : null), []);
  const feitas = abertas.filter((a) => estudadas.has(a.id)).length;
  const proxima = abertas.find((a) => !estudadas.has(a.id));
  const todasAbertas = aulasAbertas(trilha);
  const total = trilha.modulos.length;

  return (
    <main className={`escola-pagina trilha${trilha.id === "brhsic" ? " trilha--brhsic" : ""}`} ref={raiz}>
      <Faixa
        voltar={{ href: ROTA_TRILHAS, rotulo: "Trilhas" }}
        sobretitulo="Trilhas"
        titulo={
          trilha.id === "brhsic" ? (
            <>
              Trilha <span className="trilha-titulo__brhsic">BRHSIC</span> completa
            </>
          ) : (
            trilha.titulo
          )
        }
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
                  href: rotaAula(proxima.id, trilha),
                  destaque: true,
                },
              ]
            : []),
          { rotulo: "Minha trilha, montada pelo IAguará", icone: "mapa", href: "#/trilhas/minha" },
        ]}
      />

      {trilha.id === "obecon" ? <SobreObecon /> : trilha.id === "brhsic" ? <SobreBrhsic /> : null}
      {trilha.id === "brhsic" && <SugestaoIAguara sugerida={sugerida} />}

      <nav className="trilha-abas" aria-label="Matéria">
        {materias.map((m) => (
          <a key={m} href={rotaTrilha(m, trilha)} className="trilha-aba" aria-current={m === materia ? "page" : undefined}>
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
          const destaqueBrhsic =
            trilha.id === "brhsic" &&
            (modulo.materia === "financas" || ["mat-1", "mat-2", "mat-3", "mat-4"].includes(modulo.id));
          return (
            <li
              key={modulo.id}
              className={`trilha-modulo revelar${comPagina.length === 0 ? " trilha-modulo--fechado" : ""}${destaqueBrhsic ? " trilha-modulo--destaque" : ""}`}
            >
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
                        <Selos aula={aula} sugerida={aula.id === sugerida?.aula.id} />
                      </span>
                    </>
                  );
                  return (
                    <li key={aula.id} className={`trilha-aula trilha-aula--${aula.estado}${estudada ? " trilha-aula--estudada" : ""}`}>
                      {temPagina(aula) ? (
                        <a className="trilha-aula__link" href={rotaAula(aula.id, trilha)}>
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
