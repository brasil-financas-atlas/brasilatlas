import { useState, type FormEvent } from "react";
import { DIAGNOSTICO, PERFIL, perguntaSeAplica, type PerguntaPerfil } from "../../../api/src/perguntas-iniciais";
import Icone from "../caderno/Icone";
import { emDemonstracao } from "../escola/estadoDemonstracao";
import {
  enviarPerguntasPendentes,
  guardarRespostasLocais,
  lerRespostasLocais,
  marcarBoasVindas,
  sugerirProblemas,
  type RespostasLocais,
  type SituacaoEnvio,
} from "./perguntas";
import "../escola/escola.css";
import "./aluno.css";
import "./perguntas.css";

const COM_ESCOLAS = import.meta.env.DEV || import.meta.env.VITE_COM_ESCOLAS === "1";

type Etapa = "inicio" | "perfil" | "diagnostico" | "resultado";

/** Retorno qualitativo do diagnóstico, sem placar numérico (Resolução CNE/CP 1/2026). */
export function resumoQualitativo(resultado: readonly { confere: boolean }[]): { titulo: string; texto: string } {
  if (resultado.length > 0 && resultado.every((r) => r.confere)) {
    return {
      titulo: "Você já domina bem a base",
      texto: "Os temas básicos já estão firmes. Veja alguns problemas para ir além no caderno.",
    };
  }
  if (resultado.every((r) => !r.confere)) {
    return {
      titulo: "Veja por onde começar",
      texto: "Cada tema abaixo tem problemas passo a passo no caderno para você praticar no seu ritmo.",
    };
  }
  return {
    titulo: "Veja por onde começar",
    texto: "Você já tem uma boa base em alguns temas e outros valem treinar passo a passo no caderno.",
  };
}

export default function PerguntasPage() {
  const anterior = lerRespostasLocais();
  const [etapa, setEtapa] = useState<Etapa>(anterior ? "resultado" : "inicio");
  const [perfil, setPerfil] = useState<Record<string, string>>(() => ({ ...(anterior?.entrada.perfil ?? {}) }));
  const [respostas, setRespostas] = useState<Record<string, string>>(() => {
    const mapa: Record<string, string> = {};
    for (const r of anterior?.entrada.diagnostico ?? []) mapa[r.id] = r.resposta;
    return mapa;
  });
  const [salvo, setSalvo] = useState<RespostasLocais | null>(anterior);
  const [envio, setEnvio] = useState<SituacaoEnvio>(anterior?.enviada ? "enviado" : "sem_sessao");
  const [enviando, setEnviando] = useState(false);

  const irParaInicioDoSite = () => {
    marcarBoasVindas();
    window.location.hash = "#/";
  };

  const concluirDiagnostico = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    const lista = DIAGNOSTICO.map((q) => ({ id: q.id, resposta: respostas[q.id] ?? "" }));
    const local = guardarRespostasLocais(perfil, lista, false);
    const situacao = await enviarPerguntasPendentes();
    setSalvo(lerRespostasLocais() ?? local);
    setEnvio(situacao);
    setEnviando(false);
    setEtapa("resultado");
  };

  const refazer = () => {
    setEtapa("perfil");
  };

  if (etapa === "inicio") {
    return (
      <main className="perg-entrada">
        <section className="perg-entrada__faixa">
          <div className="perg-entrada__grade">
            <div className="perg-entrada__texto">
              <p className="perg-entrada__sobretitulo">Brasil Atlas</p>
              <h1>Você é aluno?</h1>
              <p className="perg-entrada__lead">
                Se você veio estudar, responda algumas perguntas rápidas e 5 continhas. O tutor monta um plano para você. Leva uns 3 minutos.
              </p>
              <div className="perg-escolhas">
                <button
                  type="button"
                  className="perg-escolha perg-escolha--destaque"
                  onClick={() => setEtapa("perfil")}
                >
                  <span className="perg-escolha__icone" aria-hidden="true">
                    <Icone nome="caneta" tamanho={22} />
                  </span>
                  <span className="perg-escolha__texto">
                    <strong>Sou aluno</strong>
                    <span>Responder às perguntas e ver por onde começar</span>
                  </span>
                  <span className="perg-escolha__seta" aria-hidden="true">
                    <Icone nome="seta" />
                  </span>
                </button>
                <button type="button" className="perg-escolha" onClick={irParaInicioDoSite}>
                  <span className="perg-escolha__icone" aria-hidden="true">
                    <Icone nome="escola" tamanho={22} />
                  </span>
                  <span className="perg-escolha__texto">
                    <strong>Sou professor ou escola</strong>
                    <span>Ir direto para a página inicial do Brasil Atlas</span>
                  </span>
                  <span className="perg-escolha__seta" aria-hidden="true">
                    <Icone nome="seta" />
                  </span>
                </button>
              </div>
              <p className="perg-pular">
                <button type="button" className="perg-entrada__pular" onClick={irParaInicioDoSite}>
                  Pular e ver o site
                </button>
              </p>
            </div>
            <figure className="perg-folha" aria-hidden="true">
              <div className="perg-folha__topo">
                <span>Caderno</span>
                <span>Juros compostos</span>
              </div>
              <ol>
                <li>
                  <span className="perg-folha__conta">M = 1000 · 1,02³</span>
                  <span className="perg-folha__selo perg-folha__selo--ok">confere</span>
                </li>
                <li>
                  <span className="perg-folha__conta">M = 1000 · 1,0612</span>
                  <span className="perg-folha__selo perg-folha__selo--ok">confere</span>
                </li>
                <li>
                  <span className="perg-folha__conta">M = 1016,12</span>
                  <span className="perg-folha__selo perg-folha__selo--erro">revise</span>
                </li>
              </ol>
              <p className="perg-folha__dica">Dica: confira a multiplicação da linha 3.</p>
            </figure>
          </div>
        </section>
        <section className="perg-entrada__passos" aria-label="Como funciona">
          <div>
            <span className="perg-entrada__num">1</span>
            <strong>Perguntas sobre você</strong>
            <span>Objetivo, onde você trava e como aprende. Sem nome e sem idade.</span>
          </div>
          <div>
            <span className="perg-entrada__num">2</span>
            <strong>Cinco continhas</strong>
            <span>Sem nota. Pode deixar em branco o que não souber.</span>
          </div>
          <div>
            <span className="perg-entrada__num">3</span>
            <strong>Seu plano com o tutor</strong>
            <span>O tutor acompanha o que você resolve e ajusta o próximo passo.</span>
          </div>
        </section>
      </main>
    );
  }

  if (etapa === "perfil") {
    return (
      <main className="perg-pagina">
        <div className="perg-passos">
          <span className="perg-passo-texto">Parte 1 de 2 · Perfil</span>
          <span className="perg-barra" aria-hidden="true">
            <span className="ativo" />
            <span />
          </span>
        </div>
        <h1>Um pouco sobre você</h1>
        <p className="perg-lead">
          Não pedimos nome nem idade. Com estas respostas, o tutor monta um plano do seu jeito. Pule o que não quiser responder.
        </p>
        <form
          className="aluno-cartao perg-bloco"
          onSubmit={(e) => {
            e.preventDefault();
            setEtapa("diagnostico");
          }}
        >
          {(PERFIL as readonly PerguntaPerfil[])
            .filter((p) => perguntaSeAplica(p, perfil))
            .map((p) => (
            <fieldset key={p.id} className={`perg-grupo${p.quando ? " perg-grupo--seguimento" : ""}`}>
              <legend>{p.texto}</legend>
              {p.ajuda && <p className="perg-ajuda">{p.ajuda}</p>}
              <div className="perg-opcoes">
                {p.opcoes.map((o) => {
                  const selecionado = perfil[p.id] === o.valor;
                  return (
                    <button
                      key={o.valor}
                      type="button"
                      className="perg-opcao"
                      aria-pressed={selecionado}
                      onClick={() => setPerfil((atual) => ({ ...atual, [p.id]: o.valor }))}
                    >
                      {o.rotulo}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <div className="perg-rodape">
            <button type="button" className="escola-link" onClick={irParaInicioDoSite}>
              Pular
            </button>
            <button type="submit" className="aluno-botao">
              Ir para as continhas
              <Icone nome="seta" />
            </button>
          </div>
        </form>
      </main>
    );
  }

  if (etapa === "diagnostico") {
    return (
      <main className="perg-pagina">
        <div className="perg-passos">
          <span className="perg-passo-texto">Parte 2 de 2 · Diagnóstico</span>
          <span className="perg-barra" aria-hidden="true">
            <span className="ativo" />
            <span className="ativo" />
          </span>
        </div>
        <h1>Cinco contas rápidas</h1>
        <p className="perg-lead">Não vale nota. Se não souber alguma, pode deixar em branco.</p>
        <form className="perg-bloco" onSubmit={concluirDiagnostico}>
          {DIAGNOSTICO.map((q, i) => (
            <div key={q.id} className="perg-questao">
              <div className="perg-questao__topo">
                <span className="perg-questao__tema">{q.nome}</span>
                <span className="perg-questao__num">
                  {i + 1} de {DIAGNOSTICO.length}
                </span>
              </div>
              {q.tipo === "numero" ? (
                <>
                  <label htmlFor={`perg-${q.id}`}>{q.enunciado}</label>
                  <input
                    id={`perg-${q.id}`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Ex.: 12 ou R$ 12,00"
                    value={respostas[q.id] ?? ""}
                    onChange={(e) => setRespostas((atual) => ({ ...atual, [q.id]: e.target.value }))}
                  />
                </>
              ) : (
                <fieldset className="perg-grupo">
                  <legend>{q.enunciado}</legend>
                  <div className="perg-opcoes">
                    {q.opcoes.map((o) => {
                      const selecionado = respostas[q.id] === o.valor;
                      return (
                        <button
                          key={o.valor}
                          type="button"
                          className="perg-opcao"
                          aria-pressed={selecionado}
                          onClick={() => setRespostas((atual) => ({ ...atual, [q.id]: o.valor }))}
                        >
                          {o.rotulo}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </div>
          ))}
          <div className="perg-rodape">
            <button type="button" className="escola-link" onClick={() => setEtapa("perfil")}>
              Voltar ao perfil
            </button>
            <button type="submit" className="aluno-botao" disabled={enviando}>
              {enviando ? "Conferindo..." : "Ver resultado"}
              {!enviando && <Icone nome="seta" />}
            </button>
          </div>
        </form>
      </main>
    );
  }

  // Etapa "resultado"
  const atual = salvo!;
  const porId = new Map(DIAGNOSTICO.map((q) => [q.id, q]));
  const sugeridos = sugerirProblemas(atual.resultado, atual.entrada.perfil);
  const podeEntrar = COM_ESCOLAS || emDemonstracao();
  const sintese = resumoQualitativo(atual.resultado);

  return (
    <main className="perg-pagina">
      <p className="escola-sobretitulo">Seu ponto de partida</p>
      <h1>{sintese.titulo}</h1>
      <p className="perg-lead">{sintese.texto}</p>

      <a className="perg-jornada" href="#/jornada">
        <span className="perg-jornada__icone" aria-hidden="true">
          <Icone nome="mapa" tamanho={22} />
        </span>
        <span className="perg-jornada__texto">
          <strong>Seu plano com o tutor está pronto</strong>
          <span>Foco da semana, próximo problema e um tutor para tirar dúvidas.</span>
        </span>
        <Icone nome="seta" />
      </a>

      <ul className="perg-resumo" aria-label="Resultado por habilidade">
        {atual.resultado.map((r) => {
          const q = porId.get(r.id);
          return (
            <li key={r.id}>
              <div>
                <div className="perg-resumo__nome">{q?.nome ?? r.habilidade}</div>
                <div className="perg-resumo__resp">
                  {r.resposta ? `Sua resposta: ${rotuloResposta(q, r.resposta)}` : "Pulada"}
                </div>
              </div>
              <span className={`perg-selo ${r.confere ? "perg-selo--ok" : "perg-selo--treinar"}`}>
                {r.confere ? "Foi bem" : "Vale treinar"}
              </span>
            </li>
          );
        })}
      </ul>

      {envio === "enviado" ? (
        <div className="perg-aviso perg-aviso--ok" role="status">
          <p>Suas respostas foram guardadas na sua conta.</p>
          <div className="perg-aviso__acoes">
            <a className="escola-botao" href="#/aluno">
              Ir para minha área
            </a>
          </div>
        </div>
      ) : (
        <div className="perg-aviso" role="note">
          <p>
            {envio === "erro"
              ? "Não deu para enviar agora. Suas respostas ficaram guardadas neste aparelho e serão enviadas na próxima entrada."
              : "Suas respostas ficaram guardadas neste aparelho. Quando você entrar com o código do professor, elas vão para a sua conta."}
          </p>
          <div className="perg-aviso__acoes">
            {podeEntrar && (
              <a className="escola-botao" href="#/aluno/entrar">
                Entrar com código do professor
              </a>
            )}
            <a className="escola-botao escola-botao--secundario" href="#/">
              Ver o site
            </a>
          </div>
        </div>
      )}

      <section className="escola-secao" aria-labelledby="sugeridos">
        <h2 id="sugeridos">Por onde começar no caderno</h2>
        <p className="escola-ajuda">
          Resolva passo a passo. Se errar uma linha, o caderno faz uma pergunta para ajudar.
        </p>
        <ul className="aluno-problemas">
          {sugeridos.map((p) => (
            <li key={p.id}>
              <a href={`#/caderno?problema=${encodeURIComponent(p.id)}`}>
                <span className="tema">
                  {p.tema}
                  {p.nivel === "desafio" && <span className="caderno-desafio">Desafio</span>}
                </span>
                <span>{p.enunciado}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <div className="perg-rodape">
        <button type="button" className="escola-link" onClick={refazer}>
          Responder de novo
        </button>
        <a className="escola-link" href="#/problemas">
          Ver todos os problemas
        </a>
      </div>
    </main>
  );
}

function rotuloResposta(q: (typeof DIAGNOSTICO)[number] | undefined, valor: string): string {
  if (q?.tipo === "escolha") {
    return q.opcoes.find((o) => o.valor === valor)?.rotulo ?? valor;
  }
  return valor;
}
