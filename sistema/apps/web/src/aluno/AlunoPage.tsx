import { useEffect, useState } from "react";
import Icone from "../caderno/Icone";
import { api, ErroServidor, limparAparelho, type AlunoEu } from "../escola/api";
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

  useEffect(() => {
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
        <p className="escola-erro" role="alert">
          {erro}
        </p>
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
        <p className="escola-sobretitulo surgir">{eu.escola}</p>
        <h1 className="surgir">Olá, {primeiroNome}</h1>
        {eu.turmas.length > 0 && (
          <ul className="aluno-turmas surgir" aria-label="Suas turmas">
            {eu.turmas.map((t) => (
              <li key={t.id}>{t.nome}</li>
            ))}
          </ul>
        )}

        <section className="escola-secao" aria-labelledby="praticar">
          <h2 id="praticar">Praticar no caderno</h2>
          <p className="escola-ajuda">
            Resolva passo a passo. Cada linha é conferida e, se houver erro, você recebe uma pergunta que ajuda a achar.
          </p>
          <ul className="aluno-problemas">
            {PROBLEMAS.map((p, i) => (
              <li key={p.id} className="surgir" style={{ ["--i" as string]: i }}>
                <a href={`#/caderno?problema=${encodeURIComponent(p.id)}`}>
                  <span className="tema">{p.tema}</span>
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
