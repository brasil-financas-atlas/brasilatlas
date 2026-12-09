import { useEffect, useState } from "react";
import { Cronograma } from "../assistente/AssistenteTela";
import Icone from "../caderno/Icone";
import { api, ErroServidor, limparAparelho, type AlunoEu, type ResumoAtividadeAluno } from "../escola/api";
import { prazo } from "../escola/atividades";
import { Faixa } from "../escola/Faixa";
import { MeuHistorico } from "./HistoricoTela";
import { lerHistorico } from "./historico";
import { RecadoParaCasa } from "./Revisoes";
import { enviarPendentes } from "../caderno/guardar";
import { enviarPerguntasPendentes } from "./perguntas";
import { PROBLEMAS } from "../problemas";
import "../escola/escola.css";
import "./aluno.css";

/*
 * Tela inicial do aluno. "Sair" fica sempre à vista e, ao sair, o caderno apaga os
 * rascunhos guardados no aparelho: o próximo aluno do mesmo computador começa do zero.
 */
export default function AlunoPage() {
  const [eu, setEu] = useState<AlunoEu | null>(null);
  const [erro, setErro] = useState("");
  const [atividades, setAtividades] = useState<ResumoAtividadeAluno[] | null>(null);
  const [historico, setHistorico] = useState(lerHistorico);

  useEffect(() => {
    void enviarPerguntasPendentes();
    api
      .paraFazer()
      .then((r) => setAtividades(r.atividades))
      .catch(() => setAtividades([]));
    api
      .alunoEu()
      .then(setEu)
      .catch((falha: unknown) => {
        if (falha instanceof ErroServidor && (falha.status === 401 || falha.status === 403)) {
          window.location.hash = "#/aluno/entrar";
        } else setErro(falha instanceof ErroServidor ? falha.message : "Algo deu errado. Tente de novo.");
      });
  }, []);

  const sair = async () => {
    // Antes de apagar o que está no aparelho, tenta enviar o que ainda não chegou ao servidor.
    const faltam = await enviarPendentes();
    if (faltam > 0 && !window.confirm("Há resolução que ainda não foi enviada (sem internet). Sair mesmo assim e perder essa parte?")) return;
    try {
      await api.sairAluno();
    } finally {
      limparAparelho();
      window.location.hash = "#/aluno/entrar";
    }
  };

  if (erro) {
    return (
      <main className="aluno-pagina">
        <h1>Área do aluno</h1>
        <p className="escola-erro" role="alert">
          {erro}
        </p>
        <div className="escola-acoes">
          <a className="escola-botao" href="#/demonstracao">
            Ver demonstração
          </a>
          <a className="escola-botao escola-botao--secundario" href="#/">
            Voltar ao início
          </a>
        </div>
      </main>
    );
  }
  if (!eu) {
    return (
      <main className="aluno-pagina aluno-pagina--larga">
        <div className="esqueleto" role="status" aria-label="Carregando">
          <span />
          <span />
          <span />
        </div>
      </main>
    );
  }

  const primeiroNome = eu.nome.split(" ")[0] ?? eu.nome;
  const vence = eu.sessaoVenceEm ? new Date(eu.sessaoVenceEm) : null;

  return (
    <>
      <div className="aluno-barra">
        <div className="aluno-quem">
          <span className="aluno-inicial" aria-hidden="true">
            {primeiroNome.charAt(0).toUpperCase()}
          </span>
          <span className="aluno-nome">{eu.nome}</span>
        </div>
        <button type="button" className="aluno-sair" onClick={sair}>
          <Icone nome="sair" />
          Sair
        </button>
      </div>
      <main className="aluno-pagina aluno-pagina--larga">
        <Faixa
          sobretitulo={eu.escola}
          titulo={`Olá, ${primeiroNome}`}
          detalhe={
            eu.turmas.length > 0 && (
              <ul className="aluno-turmas" aria-label="Suas turmas">
                {eu.turmas.map((t) => (
                  <li key={t.id}>{t.nome}</li>
                ))}
              </ul>
            )
          }
          atalhos={[
            { rotulo: "Para fazer", icone: "enviar", alvo: "para-fazer", destaque: true },
            { rotulo: "Cronograma", icone: "relogio", alvo: "cronograma" },
            { rotulo: "Onde eu mais erro", icone: "alerta", alvo: "historico" },
            { rotulo: "Recado para casa", icone: "casa", alvo: "recado-casa" },
            { rotulo: "Praticar", icone: "caderno", alvo: "praticar" },
            { rotulo: "Caderno livre", icone: "mais", href: "#/caderno" },
          ]}
        />

        <Andamento atividades={atividades} />
        <ParaFazer atividades={atividades} />
        <Cronograma atividades={atividades} />
        <MeuHistorico lista={historico} aoApagar={() => setHistorico([])} />
        <RecadoParaCasa nome={eu.nome} lista={historico} />

        <section className="escola-secao" aria-labelledby="praticar">
          <h2 id="praticar">Praticar por conta própria</h2>
          <p className="escola-ajuda">
            Resolva passo a passo. Cada linha é conferida e, se houver erro, você recebe uma pergunta que ajuda a achar.
          </p>
          <ul className="aluno-problemas">
            {PROBLEMAS.map((p, i) => (
              <li key={p.id} className="surgir" style={{ ["--i" as string]: i }}>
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

        {vence && (
          <p className="aluno-validade">
            <Icone nome="relogio" tamanho={16} />
            Sua sessão termina hoje às {vence.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}, ou
            quando você tocar em "Sair".
          </p>
        )}
      </main>
    </>
  );
}

/** Três números do aluno: o que já conferiu, o que está aberto e a próxima entrega. */
function Andamento({ atividades }: { atividades: ResumoAtividadeAluno[] | null }) {
  if (!atividades || atividades.length === 0) return null;
  const abertas = atividades.filter((a) => a.aberta);
  const total = abertas.reduce((n, a) => n + a.questoes, 0);
  const feitas = abertas.reduce((n, a) => n + a.conferidas, 0);
  const comPrazo = abertas
    .filter((a) => a.fechaEm && a.conferidas < a.questoes)
    .sort((a, b) => (a.fechaEm ?? "").localeCompare(b.fechaEm ?? ""));
  const proxima = comPrazo[0];
  return (
    <div className="escola-numeros surgir" aria-label="Seu andamento">
      <div className="escola-numero escola-numero--destaque">
        <strong>
          {feitas}
          <small>/{total}</small>
        </strong>
        <span>questões conferidas nas atividades abertas</span>
      </div>
      <div className="escola-numero">
        <strong>{abertas.filter((a) => a.conferidas < a.questoes).length}</strong>
        <span>atividades por terminar</span>
      </div>
      <div className="escola-numero">
        <strong style={{ fontSize: "1.05rem", paddingTop: ".35rem" }}>{proxima ? prazo(proxima.fechaEm) : "Nenhuma"}</strong>
        <span>{proxima ? `próxima entrega: ${proxima.titulo}` : "entrega com prazo"}</span>
      </div>
    </div>
  );
}

function ParaFazer({ atividades }: { atividades: ResumoAtividadeAluno[] | null }) {
  if (atividades === null) return null;
  const abertas = atividades.filter((a) => a.aberta);
  const fechadas = atividades.filter((a) => !a.aberta);
  return (
    <section className="escola-secao" aria-labelledby="para-fazer">
      <h2 id="para-fazer">Para fazer</h2>
      {abertas.length === 0 ? (
        <p className="escola-ajuda">Nenhuma atividade aberta agora. Quando o professor publicar, ela aparece aqui.</p>
      ) : (
        <ul className="aluno-atividades">
          {abertas.map((a, i) => {
            const feito = a.questoes > 0 && a.conferidas === a.questoes;
            const vence = prazo(a.fechaEm);
            return (
              <li key={a.id} className="surgir" style={{ ["--i" as string]: i }}>
                <a href={`#/aluno/atividade?id=${a.id}`} className={feito ? "feita" : undefined}>
                  <span className="aluno-atividade__topo">
                    <span className="tema">{a.turma}</span>
                    {feito && (
                      <span className="aluno-feita">
                        <Icone nome="conferir" tamanho={14} />
                        Tudo conferido
                      </span>
                    )}
                  </span>
                  <strong>{a.titulo}</strong>
                  <span className="aluno-progresso" aria-label={`${a.conferidas} de ${a.questoes} questões conferidas`}>
                    {Array.from({ length: a.questoes }, (_, k) => (
                      <span key={k} className={k < a.conferidas ? "ok" : k < a.comecadas ? "comecou" : undefined} />
                    ))}
                  </span>
                  <span className="aluno-atividade__rodape">
                    <span>
                      {a.conferidas} de {a.questoes} {a.questoes === 1 ? "questão conferida" : "questões conferidas"}
                    </span>
                    {vence && (
                      <span className="prazo">
                        <Icone nome="relogio" tamanho={14} />
                        {vence}
                      </span>
                    )}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {fechadas.length > 0 && (
        <details className="aluno-encerradas">
          <summary>Encerradas ({fechadas.length})</summary>
          <ul>
            {fechadas.map((a) => (
              <li key={a.id}>
                <a href={`#/aluno/atividade?id=${a.id}`}>{a.titulo}</a>
                <span className="escola-ajuda">
                  {" "}
                  · {a.conferidas} de {a.questoes} conferidas
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
