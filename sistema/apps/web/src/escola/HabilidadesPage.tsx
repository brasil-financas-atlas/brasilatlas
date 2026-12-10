import { useEffect, useMemo, useState } from "react";
import Icone from "../caderno/Icone";
import { Faixa } from "./Faixa";
import { api, ErroServidor, type PainelAtividade, type Turma } from "./api";
import { relatorioPorHabilidade } from "./habilidades";
import { imprimirSecao, Selo } from "../assistente/AssistenteTela";
import "./escola.css";
import "./atividades.css";
import "../assistente/assistente.css";
import "../assistente/sala.css";

/*
 * Relatório pela Base Nacional Comum Curricular: junta as atividades publicadas de cada
 * turma e mostra, por habilidade, quantas respostas já foram conferidas, onde a turma
 * trava e quais habilidades ainda não foram trabalhadas.
 */

type Dados = { turma: Turma; paineis: PainelAtividade[] }[];
const mensagem = (falha: unknown) => (falha instanceof ErroServidor ? falha.message : "Algo deu errado. Tente de novo.");

async function carregarTudo(): Promise<Dados> {
  const { turmas } = await api.turmas();
  // Uma chamada por atividade: serve para o tamanho de uma escola. Com muitas turmas, o
  // servidor deve ganhar uma rota que já devolva o relatório pronto.
  return Promise.all(
    turmas.map(async (turma) => {
      try {
        const { atividades } = await api.atividades(turma.id);
        const paineis = await Promise.all(
          atividades.filter((a) => a.situacao !== "rascunho").map((a) => api.painel(a.id).catch(() => null)),
        );
        return { turma, paineis: paineis.filter((p): p is PainelAtividade => p !== null) };
      } catch {
        return { turma, paineis: [] };
      }
    }),
  );
}

export default function HabilidadesPage({ turma }: { turma?: string | null }) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [turmaId, setTurmaId] = useState<string>(turma ?? "todas");

  useEffect(() => {
    carregarTudo()
      .then(setDados)
      .catch((falha) => {
        if (falha instanceof ErroServidor && falha.status === 401) window.location.hash = "#/escola";
        else setErro(mensagem(falha));
      });
  }, []);

  const escolhidas = useMemo(() => (dados ?? []).filter((d) => turmaId === "todas" || d.turma.id === turmaId), [dados, turmaId]);
  const linhas = useMemo(() => relatorioPorHabilidade(escolhidas.flatMap((d) => d.paineis)), [escolhidas]);
  const trabalhadas = linhas.filter((l) => l.questoes > 0);
  const atividades = escolhidas.reduce((s, d) => s + d.paineis.length, 0);
  const nomeTurma = turmaId === "todas" ? "Toda a escola" : (dados?.find((d) => d.turma.id === turmaId)?.turma.nome ?? "");

  return (
    <main className="escola-pagina escola-pagina--larga">
      <Faixa
        voltar={{ href: "#/escola", rotulo: "Escola" }}
        sobretitulo="Relatório para a coordenação"
        titulo="Habilidades da Base Nacional"
        detalhe={<span>Por habilidade da Base Nacional Comum Curricular, a partir das atividades publicadas.</span>}
        atalhos={[
          { rotulo: "Tabela", icone: "barras", alvo: "habilidades", destaque: true },
          { rotulo: "Banco de problemas", icone: "grade", href: "#/problemas" },
        ]}
      />

      {erro && (
        <p className="escola-erro" role="alert">
          {erro}
        </p>
      )}
      {!dados && !erro && (
        <div className="esqueleto" role="status" aria-label="Carregando">
          <span />
          <span />
          <span />
        </div>
      )}

      {dados && (
        <section className="escola-secao assist assist-papel" aria-labelledby="habilidades">
          <p className="assist-so-papel assist-papel__topo">
            <strong>{nomeTurma}</strong> · relatório por habilidade em {new Date().toLocaleDateString("pt-BR")}
          </p>
          <div className="assist-cabeca">
            <div>
              <Selo />
              <h2 id="habilidades">{nomeTurma}</h2>
              <p className="assist-resumo" aria-live="polite">
                {trabalhadas.length} de {linhas.length} habilidades já trabalhadas, em {atividades}{" "}
                {atividades === 1 ? "atividade publicada" : "atividades publicadas"}.
              </p>
            </div>
            <div className="assist-acoes">
              <button type="button" className="escola-botao" onClick={(e) => imprimirSecao(e.currentTarget)}>
                <Icone nome="imprimir" />
                Imprimir relatório
              </button>
            </div>
          </div>

          {dados.length > 1 && (
            <div className="painel-filtro hab-turmas" role="group" aria-label="Turma">
              {[{ id: "todas", nome: "Toda a escola" }, ...dados.map((d) => ({ id: d.turma.id, nome: d.turma.nome }))].map((t) => (
                <button key={t.id} type="button" className="painel-filtro__botao" aria-pressed={turmaId === t.id} onClick={() => setTurmaId(t.id)}>
                  {t.nome}
                </button>
              ))}
            </div>
          )}

          <div className="escola-tabela-rolagem">
            <table className="hab-tabela">
              <caption className="visualmente-oculto">Como os alunos foram em cada habilidade</caption>
              <thead>
                <tr>
                  <th scope="col">Habilidade</th>
                  <th scope="col">Questões</th>
                  <th scope="col">Respostas conferidas</th>
                  <th scope="col">Travadas</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => {
                  const pct = l.respostas ? Math.round((l.conferidas / l.respostas) * 100) : 0;
                  return (
                    <tr key={l.habilidade.codigo} className={l.questoes ? undefined : "hab-vazia"}>
                      <th scope="row">
                        <span className="hab-codigo">{l.habilidade.codigo}</span>
                        <span className="hab-ano">{l.habilidade.ano}</span>
                        <span className="hab-resumo">{l.habilidade.resumo}</span>
                      </th>
                      <td>{l.questoes || "—"}</td>
                      <td>
                        {l.questoes ? (
                          <span className="hab-barra">
                            <span className="hab-barra__trilho" aria-hidden="true">
                              <span style={{ width: `${pct}%` }} />
                            </span>
                            <span>
                              {pct}% <small>({l.conferidas} de {l.respostas})</small>
                            </span>
                          </span>
                        ) : (
                          <span className="hab-ainda">Ainda não trabalhada</span>
                        )}
                      </td>
                      <td>{l.questoes ? l.travadas : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="assist-nota">
            A ligação entre o tema de cada questão e a habilidade é uma sugestão para a coordenação conferir; os resumos são
            nossos. O texto oficial de cada código está no site da Base Nacional Comum Curricular, do Ministério da Educação.
          </p>
        </section>
      )}
    </main>
  );
}
