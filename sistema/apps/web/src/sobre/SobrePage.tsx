import { Faixa } from "../escola/Faixa";
import "../escola/escola.css";
import "./sobre.css";
import { PARTICIPANTES } from "./participantes";

export default function SobrePage() {
  return (
    <main className="escola-pagina">
      <Faixa
        sobretitulo="Brasil Atlas"
        titulo="Quem somos nós?"
        detalhe={<span>Estudantes que já competem, ensinando quem vai competir.</span>}
      />

      <section className="escola-secao">
        <h2>Aprender para competir</h2>
        <p>
          O Brasil Atlas é uma plataforma gratuita para estudar matemática, finanças e economia. Reunimos trilhas de
          aprendizagem, questões e um caderno digital que confere cada linha.
        </p>
        <p>
          Criamos essas ferramentas para compartilhar o que aprendemos nas competições e ajudar outros estudantes a se
          prepararem no próprio ritmo.
        </p>
      </section>

      <section className="escola-secao">
        <h2>Aprender, não receber nota</h2>
        <p>
          O caderno mostra onde uma resolução saiu do caminho, sem dar nota ao aluno. A tecnologia ajuda no estudo; o
          professor continua acompanhando e avaliando a aprendizagem.
        </p>
      </section>

      <section className="escola-secao" aria-labelledby="sobre-equipe-titulo">
        <h2 id="sobre-equipe-titulo">Nossa equipe</h2>
        <ul className="sobre-equipe">
          {PARTICIPANTES.map(({ id, nome, cargo }) => (
            <li className="sobre-equipe__pessoa" key={id}>
              <div className="sobre-equipe__foto" role="img" aria-label="Espaço reservado para a foto do participante">
                <svg viewBox="0 0 88 88" aria-hidden="true">
                  <circle cx="44" cy="35" r="15" fill="currentColor" />
                  <path d="M16 78c4-16 15-24 28-24s24 8 28 24" fill="currentColor" />
                </svg>
              </div>
              <strong className="sobre-equipe__nome">{nome}</strong>
              <p className="sobre-equipe__cargo">{cargo}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
