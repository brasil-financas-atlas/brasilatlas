import { useEffect, useState } from "react";
import Icone from "../caderno/Icone";
import { api, ErroServidor, type AtividadeAluno, type SituacaoQuestao } from "../escola/api";
import { prazo } from "../escola/atividades";
import { Faixa } from "../escola/Faixa";
import "../escola/escola.css";
import "./aluno.css";

/* Uma atividade vista pelo aluno: as questões e em que pé está cada uma. */

const PARA_O_ALUNO: Record<SituacaoQuestao, string> = {
  nao_comecou: "Começar",
  fazendo: "Continuar",
  travou: "Tem uma linha para rever",
  nao_confere: "Resposta final não confere",
  conferida: "Conferida",
};

export default function AtividadeAlunoPage({ id }: { id: string | null }) {
  const [atividade, setAtividade] = useState<AtividadeAluno | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!id) return;
    api
      .atividadeDoAluno(id)
      .then(setAtividade)
      .catch((falha: unknown) => {
        if (falha instanceof ErroServidor && falha.status === 401) window.location.hash = "#/aluno/entrar";
        else setErro(falha instanceof ErroServidor ? falha.message : "Algo deu errado. Tente de novo.");
      });
  }, [id]);

  const conferidas = atividade?.questoes.filter((q) => q.situacao === "conferida").length ?? 0;
  const vence = atividade?.aberta ? prazo(atividade.fechaEm) : null;
  const proxima = atividade?.aberta ? atividade.questoes.find((q) => q.situacao !== "conferida") : undefined;

  if (!id) {
    return (
      <main className="aluno-pagina aluno-pagina--larga">
        <a className="escola-voltar" href="#/aluno">
          <Icone nome="voltar" tamanho={16} />
          Início
        </a>
        <h1>Atividade</h1>
        <p className="escola-erro" role="alert">
          Atividade não informada.
        </p>
        <div className="escola-acoes">
          <a className="escola-botao" href="#/aluno">
            Voltar para a área do aluno
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="aluno-pagina aluno-pagina--larga">
      {!atividade && (
        <a className="escola-voltar" href="#/aluno">
          <Icone nome="voltar" tamanho={16} />
          Início
        </a>
      )}
      {erro && (
        <>
          {!atividade && <h1>Atividade</h1>}
          <p className="escola-erro" role="alert">
            {erro}
          </p>
          {!atividade && (
            <div className="escola-acoes">
              <a className="escola-botao" href="#/demonstracao">
                Ver demonstração
              </a>
              <a className="escola-botao escola-botao--secundario" href="#/">
                Voltar ao início
              </a>
            </div>
          )}
        </>
      )}
      {!atividade && !erro && (
        <div className="esqueleto" role="status" aria-label="Carregando">
          <span />
          <span />
          <span />
        </div>
      )}
      {atividade && (
        <>
          <Faixa
            voltar={{ href: "#/aluno", rotulo: "Início" }}
            sobretitulo={atividade.turma}
            titulo={atividade.titulo}
            atalhos={[
              ...(proxima
                ? [
                    {
                      rotulo: proxima.situacao === "nao_comecou" ? `Começar a questão ${proxima.ordem}` : `Continuar a questão ${proxima.ordem}`,
                      icone: "enviar" as const,
                      href: `#/caderno?atividade=${atividade.id}&questao=${proxima.id}`,
                      destaque: true,
                    },
                  ]
                : []),
              { rotulo: "Voltar ao início", icone: "voltar", href: "#/aluno" },
              { rotulo: "Caderno livre", icone: "caderno", href: "#/caderno" },
            ]}
          />
          <p className="aluno-atividade-meta surgir">
            <span>
              {conferidas} de {atividade.questoes.length} {atividade.questoes.length === 1 ? "questão conferida" : "questões conferidas"}
            </span>
            {vence && (
              <span className="prazo">
                <Icone nome="relogio" tamanho={14} />
                {vence}
              </span>
            )}
            {!atividade.aberta && (
              <span className="prazo">
                <Icone nome="cadeado" tamanho={14} />
                {atividade.situacao === "encerrada" ? "Encerrada: só para ver" : "Ainda não abriu"}
              </span>
            )}
          </p>
          <ol className="aluno-questoes">
            {atividade.questoes.map((q, i) => (
              <li key={q.id} className="surgir" style={{ ["--i" as string]: i }}>
                <a href={`#/caderno?atividade=${atividade.id}&questao=${q.id}`} className={`aluno-questao aluno-questao--${q.situacao}`}>
                  <span className="aluno-questao__numero" aria-hidden="true">
                    {q.situacao === "conferida" ? <Icone nome="conferir" tamanho={18} /> : q.ordem}
                  </span>
                  <span className="aluno-questao__texto">
                    {q.tema && <span className="tema">{q.tema}</span>}
                    <span>{q.enunciado}</span>
                  </span>
                  <span className="aluno-questao__situacao">
                    {atividade.aberta || q.situacao === "conferida" ? PARA_O_ALUNO[q.situacao] : "Ver"}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </>
      )}
    </main>
  );
}
