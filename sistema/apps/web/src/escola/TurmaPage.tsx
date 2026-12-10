import { useCallback, useEffect, useState } from "react";
import Icone from "../caderno/Icone";
import { Faixa } from "./Faixa";
import {
  api,
  ErroServidor,
  type AlunosDaTurma,
  type CodigoGerado,
  type PedidoEntrada,
  type ResumoAtividade,
  type SituacaoCodigo,
  type Turma,
} from "./api";
import { dataCurta, NOMES_SITUACAO_ATIVIDADE, prazo } from "./atividades";
import "./escola.css";
import "./atividades.css";

/*
 * Uma turma vista pela equipe: alunos e situação dos códigos, gerar e imprimir códigos,
 * código da turma (para quem não veio na planilha) e pedidos esperando aprovação.
 */

const mensagem = (falha: unknown) => (falha instanceof ErroServidor ? falha.message : "Algo deu errado. Tente de novo.");

const SITUACAO: Record<SituacaoCodigo, string> = {
  ativo: "Com código",
  sem_codigo: "Sem código",
  bloqueado: "Bloqueado",
};

/** Datas e horas sempre no horário de Brasília, onde a escola está (não no fuso do aparelho). */
const FUSO = { timeZone: "America/Sao_Paulo" } as const;

/** Endereço que vai impresso na folha: onde o aluno digita o código. */
export const enderecoEntradaAluno = () => `${window.location.origin}/#/aluno/entrar`;

export default function TurmaPage({ turmaId }: { turmaId: string | null }) {
  const [turma, setTurma] = useState<Turma | null>(null);
  const [escola, setEscola] = useState("");
  const [ehProfessor, setEhProfessor] = useState(false);
  const [dados, setDados] = useState<AlunosDaTurma | null>(null);
  const [erro, setErro] = useState("");
  const [folha, setFolha] = useState<CodigoGerado[] | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    if (!turmaId) return;
    try {
      const [eu, { turmas }, alunos] = await Promise.all([api.eu(), api.turmas(), api.alunos(turmaId)]);
      const escolaAtual = eu.escolas.find((e) => e.id === eu.escolaAtual);
      setEscola(escolaAtual?.nome ?? "");
      setEhProfessor(escolaAtual?.papeis.includes("professor") ?? false);
      setTurma(turmas.find((t) => t.id === turmaId) ?? null);
      setDados(alunos);
      setErro("");
    } catch (falha) {
      if (falha instanceof ErroServidor && falha.status === 401) window.location.hash = "#/escola";
      else setErro(mensagem(falha));
    }
  }, [turmaId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const gerar = async (pessoaIds?: string[]) => {
    if (!turmaId) return;
    setOcupado(true);
    try {
      const { codigos } = await api.gerarCodigos(turmaId, pessoaIds);
      setFolha(codigos);
      await carregar();
      requestAnimationFrame(() => {
        const folhaEl = document.getElementById("folha");
        const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        folhaEl?.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
        const tituloFolha = document.getElementById("folha-titulo");
        if (tituloFolha instanceof HTMLElement) tituloFolha.focus({ preventScroll: true });
      });
    } catch (falha) {
      setErro(mensagem(falha));
    } finally {
      setOcupado(false);
    }
  };

  if (!turmaId) {
    return (
      <main className="escola-pagina">
        <a className="escola-voltar" href="#/escola">
          <Icone nome="voltar" tamanho={16} />
          Turmas
        </a>
        <h1>Turma</h1>
        <p className="escola-erro" role="alert">
          Turma não informada.
        </p>
        <div className="escola-acoes">
          <a className="escola-botao" href="#/escola">
            Voltar para a área da escola
          </a>
        </div>
      </main>
    );
  }

  const semCodigo = dados?.alunos.filter((a) => a.codigo !== "ativo").length ?? 0;
  const podeCriarAtividade = turma ? (turma.leciona ?? ehProfessor) : false;

  return (
    <main className="escola-pagina">
      <Faixa
        voltar={{ href: "#/escola", rotulo: "Turmas" }}
        sobretitulo={escola || "Turma"}
        titulo={turma ? turma.nome : "Turma"}
        detalhe={turma && <span>{turma.serie} · ano letivo {turma.anoLetivo}</span>}
        acoes={
          podeCriarAtividade ? (
            <a className="escola-botao" href={`#/escola/atividade?turma=${encodeURIComponent(turmaId)}`}>
              <Icone nome="mais" />
              Nova atividade
            </a>
          ) : undefined
        }
        atalhos={[
          { rotulo: "Atividades", icone: "grade", alvo: "atividades" },
          { rotulo: "Alunos e códigos", icone: "chave", alvo: "alunos" },
          { rotulo: "Código da turma", icone: "cadeado", alvo: "codigo-turma" },
          { rotulo: "Pedidos de entrada", icone: "envelope", alvo: "pedidos" },
          { rotulo: "Habilidades da turma", icone: "barras", href: `#/escola/habilidades?turma=${encodeURIComponent(turmaId ?? "")}` },
          { rotulo: "Abrir o caderno", icone: "caderno", href: "#/caderno" },
        ]}
      />
      {erro && (
        <p className="escola-erro" role="alert">
          {erro}
        </p>
      )}

      {!dados && !erro && (
        <div className="esqueleto" aria-label="Carregando" role="status">
          <span />
          <span />
          <span />
        </div>
      )}

      {dados && (
        <>
          <div className="escola-numeros surgir">
            <div className="escola-numero escola-numero--destaque">
              <strong>{dados.alunos.length}</strong>
              <span>alunos</span>
            </div>
            <div className={`escola-numero${semCodigo > 0 ? " escola-numero--alerta" : ""}`}>
              <strong>{semCodigo}</strong>
              <span>sem código ou bloqueados</span>
            </div>
            <div className="escola-numero">
              <strong>{dados.pendentes}</strong>
              <span>pedidos esperando</span>
            </div>
          </div>

          <AtividadesDaTurma turmaId={turmaId} podeCriar={podeCriarAtividade} />

          <section className="escola-secao" aria-labelledby="alunos">
            <div className="escola-barra">
              <h2 id="alunos">Alunos</h2>
              <div className="escola-acoes">
                <button
                  type="button"
                  className="escola-botao"
                  disabled={ocupado || semCodigo === 0}
                  onClick={() => gerar()}
                  title={semCodigo === 0 ? "Todos já têm código" : undefined}
                >
                  <Icone nome="chave" />
                  {semCodigo > 0 ? `Gerar códigos (${semCodigo})` : "Todos têm código"}
                </button>
              </div>
            </div>
            {dados.alunos.length === 0 ? (
              <div className="escola-cartao surgir">
                <Icone nome="planilha" tamanho={24} />
                <p>
                  <strong>Nenhum aluno nesta turma ainda.</strong>
                  <br />
                  A direção importa a planilha da secretaria, ou ligue o código da turma abaixo para os alunos pedirem
                  entrada.
                </p>
              </div>
            ) : (
              <div className="escola-tabela-moldura surgir">
                <table className="escola-tabela">
                  <caption className="visualmente-oculto">Alunos da turma e situação dos códigos</caption>
                  <thead>
                    <tr>
                      <th scope="col">Nome</th>
                      <th scope="col">Matrícula</th>
                      <th scope="col">Código</th>
                      <th scope="col" className="acao">
                        <span className="visualmente-oculto">Ações</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.alunos.map((a) => (
                      <tr key={a.pessoaId}>
                        <th scope="row">
                          <strong>{a.nome}</strong>
                        </th>
                        <td className="num">{a.matricula ?? "—"}</td>
                        <td>
                          <span className={`escola-selo escola-selo--${a.codigo}`}>{SITUACAO[a.codigo]}</span>
                        </td>
                        <td className="acao">
                          {a.codigo !== "sem_codigo" && (
                            <button type="button" className="escola-link" disabled={ocupado} onClick={() => gerar([a.pessoaId])}>
                              Novo código
                              <span className="visualmente-oculto"> para {a.nome}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="escola-ajuda" style={{ marginTop: ".6rem" }}>
              O código só aparece no momento em que é gerado; o sistema guarda apenas uma versão embaralhada. Se um aluno
              perder o código, gere um novo: o anterior deixa de valer.
            </p>
          </section>

          {folha && <FolhaDeCodigos codigos={folha} escola={escola} turma={turma?.nome ?? ""} aoFechar={() => setFolha(null)} />}

          <CodigoDaTurma turmaId={turmaId} dados={dados} aoMudar={carregar} />
          <Pedidos turmaId={turmaId} aoMudar={carregar} quantos={dados.pendentes} />
        </>
      )}
    </main>
  );
}

function FolhaDeCodigos({
  codigos,
  escola,
  turma,
  aoFechar,
}: {
  codigos: CodigoGerado[];
  escola: string;
  turma: string;
  aoFechar: () => void;
}) {
  const endereco = enderecoEntradaAluno().replace(/^https?:\/\//, "");
  useEffect(() => () => document.body.classList.remove("imprimir-folha"), []);

  const imprimirFolha = () => {
    document.body.classList.add("imprimir-folha");
    const limpar = () => {
      document.body.classList.remove("imprimir-folha");
      window.removeEventListener("afterprint", limpar);
    };
    window.addEventListener("afterprint", limpar);
    window.print();
  };

  return (
    <section id="folha" className="escola-secao folha surgir" aria-labelledby="folha-titulo">
      <div className="folha-cabecalho nao-imprimir">
        <div>
          <h2 id="folha-titulo" tabIndex={-1}>
            Folha de códigos
          </h2>
          <p className="escola-ajuda">
            {codigos.length === 0
              ? "Nenhum código novo."
              : `${codigos.length} ${codigos.length === 1 ? "código novo" : "códigos novos"}. Recorte nas linhas tracejadas e entregue a cada aluno.`}
          </p>
        </div>
        <div className="escola-acoes">
          {codigos.length > 0 && (
            <button type="button" className="escola-botao" onClick={imprimirFolha}>
              <Icone nome="imprimir" />
              Imprimir
            </button>
          )}
          <button type="button" className="escola-botao escola-botao--secundario" onClick={aoFechar}>
            Fechar
          </button>
        </div>
      </div>
      {codigos.length > 0 && (
        <>
          <div className="escola-aviso nao-imprimir" role="note">
            <Icone nome="alerta" />
            <p>Estes códigos aparecem só agora. Imprima ou anote antes de sair desta tela.</p>
          </div>
          <ul className="folha-grade" style={{ marginTop: ".75rem", listStyle: "none", padding: 0 }}>
            {codigos.map((c) => (
              <li key={c.pessoaId} className="folha-cartao">
                <span className="folha-escola">
                  {escola}
                  {turma && ` · ${turma}`}
                </span>
                <span className="folha-nome">{c.nome}</span>
                <span className="folha-codigo">{c.codigo}</span>
                <span className="folha-instrucao">
                  Entre em <strong>{endereco}</strong> e digite este código. Ele é só seu: não mostre a ninguém.
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function CodigoDaTurma({ turmaId, dados, aoMudar }: { turmaId: string; dados: AlunosDaTurma; aoMudar: () => Promise<void> }) {
  const [erro, setErro] = useState("");
  // O interruptor muda na hora; se o servidor recusar, volta e mostra o motivo.
  const [pedido, setPedido] = useState<boolean | null>(null);
  const codigo = dados.codigoTurma;
  const ligado = pedido ?? !!codigo?.ativo;

  const mudar = async (ativo: boolean, trocar = false) => {
    setErro("");
    setPedido(ativo);
    try {
      await api.codigoTurma(turmaId, ativo, trocar);
      await aoMudar();
    } catch (falha) {
      setErro(mensagem(falha));
    } finally {
      setPedido(null);
    }
  };

  return (
    <section className="escola-secao" aria-labelledby="codigo-turma">
      <h2 id="codigo-turma">Código da turma</h2>
      <div className={`escola-painel${ligado ? " escola-painel--destaque" : ""}`}>
        <label className="interruptor">
          <input
            type="checkbox"
            checked={ligado}
            onChange={(e) => mudar(e.target.checked)}
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro ? "codigo-turma-erro" : undefined}
          />
          {ligado ? "Ligado: alunos podem pedir entrada" : "Desligado"}
        </label>
        <p className="escola-ajuda">
          Para o aluno que não veio na planilha. Ele digita este código e o próprio nome; o pedido fica esperando a sua
          aprovação e só então ele recebe o código pessoal. Vence no fim do ano letivo.
        </p>
        {ligado && codigo?.ativo && (
          <div className="surgir">
            <span className="codigo-grande">
              <span aria-hidden="true">{codigo.codigo}</span>
              <span className="visualmente-oculto">Código da turma: {codigo.codigo.split("").join(" ")}</span>
            </span>
            <div className="escola-acoes" style={{ marginTop: ".5rem" }}>
              <button type="button" className="escola-link" onClick={() => mudar(true, true)}>
                Trocar o código
              </button>
              <span className="escola-ajuda">Vale até {new Date(codigo.expiraEm).toLocaleDateString("pt-BR", FUSO)}</span>
            </div>
          </div>
        )}
        {erro && (
          <p id="codigo-turma-erro" className="escola-erro" role="alert">
            {erro}
          </p>
        )}
      </div>
    </section>
  );
}

function Pedidos({ turmaId, quantos, aoMudar }: { turmaId: string; quantos: number; aoMudar: () => Promise<void> }) {
  const [pedidos, setPedidos] = useState<PedidoEntrada[]>([]);
  const [aprovado, setAprovado] = useState<CodigoGerado | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    try {
      setPedidos((await api.pedidos(turmaId)).pedidos);
    } catch (falha) {
      setErro(mensagem(falha));
    }
  }, [turmaId]);

  useEffect(() => {
    void carregar();
  }, [carregar, quantos]);

  const responder = async (pedido: PedidoEntrada, aprovar: boolean) => {
    setErro("");
    try {
      if (aprovar) setAprovado(await api.aprovar(turmaId, pedido.id));
      else await api.recusar(turmaId, pedido.id);
      setPedidos((lista) => lista.filter((p) => p.id !== pedido.id));
      await aoMudar();
    } catch (falha) {
      setErro(mensagem(falha));
    }
  };

  return (
    <section className="escola-secao" aria-labelledby="pedidos">
      <h2 id="pedidos">Pedidos de entrada</h2>
      {aprovado && (
        <div className="escola-painel escola-painel--destaque surgir" role="status">
          <p style={{ margin: 0 }}>
            <strong>{aprovado.nome}</strong> entrou na turma. Entregue este código a ele(a):
          </p>
          <span className="codigo-grande">{aprovado.codigo}</span>
          <p className="escola-ajuda">O código aparece só agora. Anote ou entregue antes de sair desta tela.</p>
          <button type="button" className="escola-link" style={{ justifySelf: "start" }} onClick={() => setAprovado(null)}>
            Já entreguei
          </button>
        </div>
      )}
      {pedidos.length === 0 ? (
        <p className="escola-ajuda">Nenhum pedido esperando.</p>
      ) : (
        <ul className="escola-lista">
          {pedidos.map((p, i) => (
            <li key={p.id} className="escola-item surgir" style={{ ["--i" as string]: i }}>
              <Icone nome="relogio" />
              <div>
                <strong>{p.nome}</strong>
                <span className="escola-ajuda">
                  {" "}
                  · pediu em {new Date(p.criadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", ...FUSO })}
                </span>
              </div>
              <div className="escola-acoes">
                <button type="button" className="escola-botao" onClick={() => responder(p, true)}>
                  Aprovar
                  <span className="visualmente-oculto"> entrada de {p.nome}</span>
                </button>
                <button type="button" className="escola-botao escola-botao--secundario" onClick={() => responder(p, false)}>
                  Recusar
                  <span className="visualmente-oculto"> entrada de {p.nome}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {erro && (
        <p className="escola-erro" role="alert">
          {erro}
        </p>
      )}
    </section>
  );
}

function AtividadesDaTurma({ turmaId, podeCriar }: { turmaId: string; podeCriar: boolean }) {
  const [atividades, setAtividades] = useState<ResumoAtividade[] | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    api
      .atividades(turmaId)
      .then((r) => setAtividades(r.atividades))
      .catch((falha: unknown) => setErro(mensagem(falha)));
  }, [turmaId]);

  return (
    <section className="escola-secao" aria-labelledby="atividades">
      <div className="escola-barra">
        <h2 id="atividades">Atividades</h2>
        {podeCriar && (
          <a className="escola-botao" href={`#/escola/atividade?turma=${encodeURIComponent(turmaId)}`}>
            <Icone nome="mais" />
            Nova atividade
          </a>
        )}
      </div>
      {erro && (
        <p className="escola-erro" role="alert">
          {erro}
        </p>
      )}
      {atividades && atividades.length === 0 && (
        <div className="escola-cartao surgir">
          <Icone nome="caderno" tamanho={24} />
          <p>
            <strong>Nenhuma atividade ainda.</strong>
            <br />
            {podeCriar
              ? "Crie uma com problemas prontos ou escritos por você. Os alunos resolvem no caderno e você acompanha pelo painel."
              : "Quando o professor criar uma atividade para esta turma, ela aparece aqui."}
          </p>
        </div>
      )}
      {atividades && atividades.length > 0 && (
        <ul className="escola-lista">
          {atividades.map((a, i) => {
            const rascunho = a.situacao === "rascunho";
            const total = a.questoes * a.alunos;
            const vence = a.situacao === "publicada" ? prazo(a.fechaEm) : null;
            return (
              <li key={a.id} className="surgir" style={{ ["--i" as string]: i }}>
                <a
                  className="escola-item escola-item--link atividade-item"
                  href={rascunho ? `#/escola/atividade?id=${a.id}` : `#/escola/painel?id=${a.id}`}
                >
                  <Icone nome={rascunho ? "caderno" : "grade"} />
                  <div>
                    <strong>{a.titulo}</strong>
                    <span className="escola-ajuda atividade-item__meta">
                      <span className={`escola-selo atividade-selo--${a.situacao}`}>{NOMES_SITUACAO_ATIVIDADE[a.situacao]}</span>
                      {a.questoes} {a.questoes === 1 ? "questão" : "questões"}
                      {vence ? ` · ${vence}` : rascunho ? ` · criada em ${dataCurta(a.criadaEm)}` : ""}
                    </span>
                  </div>
                  {!rascunho && total > 0 && (
                    <span className="atividade-progresso" title={`${a.conferidas} de ${total} respostas conferidas`}>
                      <span className="atividade-progresso__barra" aria-hidden="true">
                        <span style={{ width: `${Math.round((a.conferidas / total) * 100)}%` }} />
                      </span>
                      <span className="atividade-progresso__texto" aria-hidden="true">
                        {a.conferidas}/{total}
                      </span>
                      <span className="visualmente-oculto">
                        {a.conferidas} de {total} respostas conferidas ({Math.round((a.conferidas / total) * 100)}%)
                      </span>
                    </span>
                  )}
                  <span className="escola-seta">
                    <Icone nome="seta" />
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
