import { useCallback, useEffect, useRef, useState } from "react";
import { Faixa } from "./Faixa";
import { ComentarioAluno, RetornoTurma } from "../assistente/AssistenteTela";
import { AvisoCedo, GruposDaTurma, PlanoDaAula, RecadosFamilias } from "../assistente/SalaTela";
import Icone from "../caderno/Icone";
import { DICAS_PRONTAS } from "../../../api/src/dicas-prontas";
import {
  api,
  ErroServidor,
  type AtividadeProfessor,
  type PainelAtividade,
  type ResolucaoProfessor,
  type SituacaoQuestao,
  type TipoErroGuardado,
} from "./api";
import { dataCurta, horario, NOMES_SITUACAO_ATIVIDADE, NOMES_SITUACAO_QUESTAO, prazo } from "./atividades";
import "./escola.css";
import "./atividades.css";

/*
 * Painel do professor para uma atividade: quem não começou, quem está fazendo, quem
 * travou e em que erro, e os erros mais comuns da turma. É indicação para acompanhar,
 * não nota: o resultado de cada linha vem do aparelho do aluno (decisão 3 do documento 09).
 */

const mensagem = (falha: unknown) => (falha instanceof ErroServidor ? falha.message : "Algo deu errado. Tente de novo.");
const nomeErro = (t: TipoErroGuardado | null) => (t ? DICAS_PRONTAS[t].nome : "erro");

const CURTO: Record<SituacaoQuestao, string> = {
  nao_comecou: "—",
  fazendo: "Fazendo",
  travou: "Travou",
  nao_confere: "Não confere",
  conferida: "Conferida",
};

function Celula({ situacao, tipoErro, dicas }: { situacao: SituacaoQuestao; tipoErro: TipoErroGuardado | null; dicas: number }) {
  const detalhe = situacao === "travou" ? `: ${nomeErro(tipoErro)}` : "";
  const titulo = `${NOMES_SITUACAO_QUESTAO[situacao]}${detalhe}${dicas ? ` · ${dicas} ${dicas === 1 ? "dica" : "dicas"}` : ""}`;
  return (
    <span className={`painel-celula painel-celula--${situacao}`} title={titulo}>
      {situacao === "conferida" && <Icone nome="conferir" tamanho={14} />}
      {situacao === "travou" && <Icone nome="alerta" tamanho={14} />}
      <span aria-hidden="true">{CURTO[situacao]}</span>
      {situacao === "travou" && <small aria-hidden="true">{nomeErro(tipoErro)}</small>}
      <span className="visualmente-oculto">{titulo}</span>
    </span>
  );
}

export default function PainelPage({ id, alunoId }: { id: string | null; alunoId: string | null }) {
  const [painel, setPainel] = useState<PainelAtividade | null>(null);
  const [atividade, setAtividade] = useState<AtividadeProfessor | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [atualizadoEm, setAtualizadoEm] = useState<Date | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const carregar = useCallback(async () => {
    if (!id) return;
    try {
      const [p, a] = await Promise.all([api.painel(id), api.atividade(id)]);
      setPainel(p);
      setAtividade(a);
      setAtualizadoEm(new Date());
      setErro("");
    } catch (falha) {
      if (falha instanceof ErroServidor && falha.status === 401) window.location.hash = "#/escola";
      else setErro(mensagem(falha));
    }
  }, [id]);

  // Atualiza sozinho a cada 30 segundos enquanto a aba está à vista (aula em andamento).
  useEffect(() => {
    void carregar();
    const relogio = window.setInterval(() => {
      if (document.visibilityState === "visible") void carregar();
    }, 30_000);
    return () => window.clearInterval(relogio);
  }, [carregar]);

  const mudarSituacao = async (situacao: "publicada" | "encerrada") => {
    if (!id) return;
    if (situacao === "encerrada" && !window.confirm("Encerrar a atividade? Os alunos não conseguem mais mexer nas respostas.")) return;
    setOcupado(true);
    try {
      await api.mudarSituacao(id, situacao);
      await carregar();
    } catch (falha) {
      setErro(mensagem(falha));
    } finally {
      setOcupado(false);
    }
  };

  if (!id) {
    return (
      <main className="escola-pagina">
        <a className="escola-voltar" href="#/escola">
          <Icone nome="voltar" tamanho={16} />
          Turmas
        </a>
        <h1>Painel da atividade</h1>
        <p className="escola-erro" role="alert">
          Atividade não informada.
        </p>
        <div className="escola-acoes">
          <a className="escola-botao" href="#/escola">
            Voltar para a área da escola
          </a>
        </div>
      </main>
    );
  }

  const alunos = painel?.alunos ?? [];
  const total = alunos.length * (painel?.questoes.length ?? 0);
  const contar = (s: SituacaoQuestao) => alunos.reduce((n, a) => n + a.questoes.filter((q) => q.situacao === s).length, 0);
  const travados = alunos.filter((a) => a.questoes.some((q) => q.situacao === "travou")).length;
  const semComecar = alunos.filter((a) => a.questoes.every((q) => q.situacao === "nao_comecou")).length;
  const maiorErro = Math.max(1, ...(painel?.errosComuns.map((e) => e.alunos) ?? [1]));
  const vence = prazo(painel?.atividade.fechaEm ?? null);
  const visiveis = alunos.filter(FILTROS[filtro].passa);

  return (
    <main className="escola-pagina escola-pagina--larga">
      <Faixa
        voltar={atividade ? { href: `#/escola/turma?id=${atividade.turmaId}`, rotulo: "Turma" } : undefined}
        sobretitulo="Painel da atividade"
        titulo={painel?.atividade.titulo ?? "Atividade"}
        detalhe={
          painel && (
            <>
              <span className={`escola-selo atividade-selo--${painel.atividade.situacao}`}>{NOMES_SITUACAO_ATIVIDADE[painel.atividade.situacao]}</span>
              {vence && painel.atividade.situacao === "publicada" && (
                <span>
                  <Icone nome="relogio" tamanho={14} /> {vence}
                </span>
              )}
              {atualizadoEm && <span>Atualizado às {horario(atualizadoEm.toISOString())}</span>}
            </>
          )
        }
        atalhos={
          painel
            ? [
                { rotulo: "Retorno da turma", icone: "lampada", alvo: "retorno", destaque: true },
                { rotulo: "Plano da aula", icone: "calendario", alvo: "plano-aula" },
                { rotulo: "Grupos", icone: "turma", alvo: "grupos" },
                { rotulo: "Recados para as famílias", icone: "casa", alvo: "recados" },
                ...(painel.errosComuns.length > 0 ? [{ rotulo: "Erros mais comuns", icone: "alerta" as const, alvo: "erros-comuns" }] : []),
                { rotulo: "Alunos por questão", icone: "grade", alvo: "grade" },
                { rotulo: "Abrir o caderno", icone: "caderno", href: "#/caderno" },
              ]
            : undefined
        }
        acoes={
          atividade && (
            <>
            <a className="escola-botao escola-botao--secundario" href={`#/escola/atividade?id=${atividade.id}`}>
              {atividade.situacao === "rascunho" ? "Editar" : "Ver questões"}
            </a>
            {atividade.situacao === "publicada" && (
              <button type="button" className="escola-botao escola-botao--secundario" disabled={ocupado} onClick={() => mudarSituacao("encerrada")}>
                <Icone nome="cadeado" />
                Encerrar
              </button>
            )}
            {atividade.situacao !== "publicada" && (
              <button type="button" className="escola-botao" disabled={ocupado} onClick={() => mudarSituacao("publicada")}>
                <Icone nome="enviar" />
                {atividade.situacao === "rascunho" ? "Publicar" : "Reabrir"}
              </button>
            )}
            </>
          )
        }
      />

      {erro && (
        <p className="escola-erro" role="alert">
          {erro}
        </p>
      )}

      {!painel && !erro && (
        <div className="esqueleto" role="status" aria-label="Carregando">
          <span />
          <span />
          <span />
        </div>
      )}

      {painel && (
        <>
          <div className="escola-numeros surgir">
            <div className="escola-numero escola-numero--destaque">
              <strong>
                {contar("conferida")}
                <small>/{total}</small>
              </strong>
              <span>respostas conferidas</span>
            </div>
            <div className={`escola-numero${travados ? " escola-numero--alerta" : ""}`}>
              <strong>{travados}</strong>
              <span>{travados === 1 ? "aluno travado num erro" : "alunos travados num erro"}</span>
            </div>
            <div className="escola-numero">
              <strong>{contar("fazendo") + contar("nao_confere")}</strong>
              <span>questões em andamento</span>
            </div>
            <div className="escola-numero">
              <strong>{semComecar}</strong>
              <span>{semComecar === 1 ? "aluno não começou" : "alunos não começaram"}</span>
            </div>
          </div>

          <AvisoCedo painel={painel} hrefAluno={(pessoa) => `#/escola/painel?id=${id}&aluno=${pessoa}`} />

          <RetornoTurma key={painel.atividade.id} painel={painel} />

          <PlanoDaAula painel={painel} />

          <GruposDaTurma painel={painel} turmaId={atividade?.turmaId ?? null} />

          {painel.errosComuns.length > 0 && (
            <section className="escola-secao" aria-labelledby="erros-comuns">
              <h2 id="erros-comuns">Erros mais comuns</h2>
              <p className="escola-ajuda">Contados pelas dicas que os alunos receberam: cada aluno conta uma vez por erro.</p>
              <ul className="painel-erros" aria-label="Gráfico dos erros mais comuns da turma">
                {painel.errosComuns.map((e, i) => {
                  const pctTurma = Math.round((e.alunos / Math.max(1, alunos.length)) * 100);
                  return (
                    <li key={`${e.questaoId}-${e.tipoErro}`} className="surgir" style={{ ["--i" as string]: i }}>
                      <div className="painel-erros__texto">
                        <strong>{e.nome}</strong>
                        <span>questão {e.ordem}</span>
                      </div>
                      <div className="painel-erros__barra" aria-hidden="true">
                        <span style={{ width: `${(e.alunos / maiorErro) * 100}%` }} />
                      </div>
                      <span className="painel-erros__numero">
                        {e.alunos} {e.alunos === 1 ? "aluno" : "alunos"}
                        <span className="visualmente-oculto"> ({pctTurma}% da turma)</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="escola-secao" aria-labelledby="grade">
            <div className="escola-barra">
              <h2 id="grade">Alunos por questão</h2>
              <ul className="painel-legenda" aria-label="Legenda">
                {(["conferida", "fazendo", "travou", "nao_confere", "nao_comecou"] as const).map((s) => (
                  <li key={s}>
                    <span className={`painel-ponto painel-celula--${s}`} aria-hidden="true" />
                    {NOMES_SITUACAO_QUESTAO[s]}
                  </li>
                ))}
              </ul>
            </div>
            {alunos.length > 0 && (
              <>
                <div className="painel-filtro" role="group" aria-label="Mostrar na tabela">
                  {(Object.keys(FILTROS) as Filtro[]).map((f) => {
                    const quantos = alunos.filter(FILTROS[f].passa).length;
                    return (
                      <button
                        key={f}
                        type="button"
                        aria-pressed={filtro === f}
                        className={`painel-filtro__botao painel-filtro__botao--${f}`}
                        onClick={() => setFiltro(f)}
                      >
                        {FILTROS[f].rotulo}
                        <span className="painel-filtro__numero">{quantos}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="visualmente-oculto" role="status" aria-live="polite">
                  Mostrando {visiveis.length} {visiveis.length === 1 ? "aluno" : "alunos"} ({FILTROS[filtro].rotulo.toLowerCase()}).
                </p>
              </>
            )}
            {alunos.length === 0 ? (
              <div className="escola-cartao">
                <Icone nome="turma" tamanho={24} />
                <p>Nenhum aluno nesta turma ainda.</p>
              </div>
            ) : (
              <div className="escola-tabela-moldura painel-moldura surgir">
                <table className="escola-tabela painel-tabela">
                  <caption className="visualmente-oculto">Situação dos alunos em cada questão</caption>
                  <thead>
                    <tr>
                      <th scope="col">Aluno</th>
                      {painel.questoes.map((q) => (
                        <th key={q.id} scope="col" title={q.enunciado}>
                          <span className="painel-q">Questão {q.ordem}</span>
                          {q.tema && <span className="painel-tema">{q.tema}</span>}
                        </th>
                      ))}
                      <th scope="col" className="acao">
                        <span className="visualmente-oculto">Abrir</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiveis.length === 0 && (
                      <tr>
                        <td colSpan={painel.questoes.length + 2} className="painel-vazio">
                          Nenhum aluno neste filtro.{" "}
                          <button type="button" className="escola-link" onClick={() => setFiltro("todos")}>
                            Mostrar todos
                          </button>
                        </td>
                      </tr>
                    )}
                    {visiveis.map((a) => {
                      const dicas = a.questoes.reduce((n, q) => n + q.dicas, 0);
                      return (
                        <tr key={a.pessoaId} className={a.pessoaId === alunoId ? "painel-linha--aberta" : undefined}>
                          <th scope="row">
                            <a className="painel-aluno" href={`#/escola/painel?id=${id}&aluno=${a.pessoaId}`}>
                              {a.nome}
                            </a>
                            {dicas > 0 && (
                              <span className="painel-dicas">
                                <Icone nome="lampada" tamanho={13} />
                                {dicas}
                                <span className="visualmente-oculto">{dicas === 1 ? " dica vista" : " dicas vistas"}</span>
                              </span>
                            )}
                          </th>
                          {a.questoes.map((q) => (
                            <td key={q.questaoId}>
                              <Celula situacao={q.situacao} tipoErro={q.tipoErro} dicas={q.dicas} />
                            </td>
                          ))}
                          <td className="acao">
                            <a className="escola-link" href={`#/escola/painel?id=${id}&aluno=${a.pessoaId}`} aria-label={`Ver a resolução de ${a.nome}`}>
                              Ver resolução
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="escola-ajuda painel-nota">
              <Icone nome="alerta" tamanho={14} />
              Indicação para acompanhar a turma, não nota. Cada linha é conferida no aparelho do aluno; a resposta final,
              no servidor.
            </p>
          </section>

          <RecadosFamilias painel={painel} />
        </>
      )}

      {alunoId && <Resolucao atividadeId={id} alunoId={alunoId} />}
    </main>
  );
}

type Filtro = "todos" | "travou" | "nao_comecou" | "andamento" | "terminou";
type LinhaPainel = PainelAtividade["alunos"][number];

/** Filtros rápidos da tabela: cada um diz quem entra. */
const FILTROS: Record<Filtro, { rotulo: string; passa: (a: LinhaPainel) => boolean }> = {
  todos: { rotulo: "Todos", passa: () => true },
  travou: { rotulo: "Travaram num erro", passa: (a) => a.questoes.some((q) => q.situacao === "travou") },
  nao_comecou: { rotulo: "Não começaram", passa: (a) => a.questoes.every((q) => q.situacao === "nao_comecou") },
  andamento: {
    rotulo: "Em andamento",
    passa: (a) =>
      a.questoes.some((q) => q.situacao !== "nao_comecou") && a.questoes.some((q) => q.situacao !== "conferida"),
  },
  terminou: { rotulo: "Terminaram", passa: (a) => a.questoes.length > 0 && a.questoes.every((q) => q.situacao === "conferida") },
};

/** Gaveta lateral com a resolução de um aluno: as linhas, o primeiro erro e as dicas que ele viu. */
function Resolucao({ atividadeId, alunoId }: { atividadeId: string; alunoId: string }) {
  const [dados, setDados] = useState<ResolucaoProfessor | null>(null);
  const [erro, setErro] = useState("");
  const gavetaRef = useRef<HTMLElement>(null);
  const botaoFecharRef = useRef<HTMLButtonElement>(null);
  const focoAnterior = useRef<HTMLElement | null>(null);

  const fechar = useCallback(() => {
    window.location.hash = `#/escola/painel?id=${atividadeId}`;
  }, [atividadeId]);

  useEffect(() => {
    const ativo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    focoAnterior.current = ativo && !gavetaRef.current?.contains(ativo) ? ativo : null;
    botaoFecharRef.current?.focus();
    return () => {
      const alvo =
        focoAnterior.current && document.contains(focoAnterior.current)
          ? focoAnterior.current
          : document.querySelector<HTMLElement>(`a.painel-aluno[href="#/escola/painel?id=${atividadeId}&aluno=${alunoId}"]`);
      if (alvo) requestAnimationFrame(() => alvo.focus());
    };
  }, [atividadeId, alunoId]);

  useEffect(() => {
    let vivo = true;
    setDados(null);
    api
      .resolucaoDoAluno(atividadeId, alunoId)
      .then((d) => vivo && setDados(d))
      .catch((falha: unknown) => vivo && setErro(mensagem(falha)));
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        fechar();
        return;
      }
      if (e.key === "Tab" && gavetaRef.current) {
        const focaveis = [...gavetaRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )];
        if (focaveis.length === 0) return;
        const primeiro = focaveis[0]!;
        const ultimo = focaveis[focaveis.length - 1]!;
        if (e.shiftKey && document.activeElement === primeiro) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primeiro.focus();
        }
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => {
      vivo = false;
      window.removeEventListener("keydown", aoTeclar);
    };
  }, [atividadeId, alunoId, fechar]);

  return (
    <div className="gaveta-fundo" onClick={fechar}>
      <aside
        ref={gavetaRef}
        className="gaveta"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gaveta-titulo"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="gaveta-topo">
          <div>
            <p className="escola-sobretitulo">Resolução</p>
            <h2 id="gaveta-titulo">{dados?.aluno.nome ?? "Carregando..."}</h2>
          </div>
          <button ref={botaoFecharRef} type="button" className="roteiro-icone" onClick={fechar} aria-label="Fechar">
            <Icone nome="fechar" />
          </button>
        </div>
        {erro && (
          <p className="escola-erro" role="alert">
            {erro}
          </p>
        )}
        {!dados && !erro && (
          <div className="esqueleto" role="status" aria-label="Carregando">
            <span />
            <span />
          </div>
        )}
        {dados?.questoes.map((q) => (
          <section key={q.questaoId} className="gaveta-questao">
            <div className="gaveta-questao__topo">
              <strong>Questão {q.ordem}</strong>
              <Celula situacao={q.situacao} tipoErro={q.tipoErro} dicas={q.dicas.length} />
            </div>
            <p className="gaveta-enunciado">{q.enunciado}</p>
            {q.linhas.length === 0 ? (
              <p className="escola-ajuda">Ainda não escreveu nada.</p>
            ) : (
              <ol className="gaveta-linhas">
                {q.linhas.map((l, i) => {
                  const errada = q.primeiraErrada === i + 1;
                  return (
                    <li key={i} className={errada ? "errada" : l.estado === "erro" ? "depois" : undefined}>
                      <span className="n" aria-hidden="true">
                        {i + 1}
                      </span>
                      <code>{l.texto || " "}</code>
                      {errada && <span className="tipo">{nomeErro(q.tipoErro)}</span>}
                      {!errada && l.estado === "ok" && (
                        <span className="certa">
                          <Icone nome="conferir" tamanho={14} />
                          <span className="visualmente-oculto">Linha certa</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
            {q.dicas.length > 0 && (
              <div className="gaveta-dicas">
                <p className="gaveta-dicas__titulo">
                  <Icone nome="lampada" tamanho={14} /> Dicas que viu
                </p>
                <ol>
                  {q.dicas.map((d, i) => (
                    <li key={i}>
                      <span className="quando">
                        {horario(d.mostradaEm)} · linha {d.linha} ·{" "}
                        {d.origem === "pronta"
                          ? "dica pronta"
                          : d.recusada
                            ? "escrita por inteligência artificial e recusada pelo filtro (o aluno viu a dica pronta)"
                            : "escrita por inteligência artificial"}
                      </span>
                      <span>{d.texto}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {q.atualizadaEm && <p className="escola-ajuda gaveta-quando">Última mudança: {dataCurta(q.atualizadaEm)}</p>}
          </section>
        ))}
        {dados && <ComentarioAluno key={dados.aluno.pessoaId} dados={dados} />}
        {dados && (
          <p className="escola-ajuda gaveta-registro">
            <Icone nome="cadeado" tamanho={14} /> Abrir esta resolução fica registrado no histórico da escola.
          </p>
        )}
      </aside>
    </div>
  );
}
