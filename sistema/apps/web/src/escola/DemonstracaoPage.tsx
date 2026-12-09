import Icone from "../caderno/Icone";
import { comecarDemonstracao, comecarRoteiro } from "./demonstracao";
import { PASSOS } from "./RoteiroDemonstracao";
import "./escola.css";

/* Começo da demonstração da área da escola: escolher como entrar. Dados fictícios, só nesta aba. */
export default function DemonstracaoPage() {
  const comecar = (papel: "direcao" | "professor") => {
    comecarDemonstracao(papel);
    window.location.hash = "#/escola";
  };
  return (
    <main className="escola-pagina escola-pagina--estreita">
      <p className="escola-sobretitulo">Demonstração</p>
      <h1>Área da escola</h1>
      <p className="escola-ajuda">
        Veja como a direção, os professores e os alunos usam o sistema: importar a planilha da secretaria, imprimir os
        códigos, o aluno entrando sem e-mail, convidar a equipe e organizar as turmas. Tudo aqui é fictício e fica só nesta aba do navegador; nada é enviado nem gravado.
      </p>
      <ul className="escola-lista">
        <li>
          <button
            type="button"
            className="escola-item escola-item--botao escola-item--principal"
            onClick={() => {
              comecarRoteiro();
              window.location.hash = "#/escola?passo=0";
            }}
          >
            <Icone nome="mapa" />
            <span>
              <strong>Seguir o roteiro guiado</strong>
              <span className="escola-ajuda"> · {PASSOS.length} passos: da planilha da secretaria ao aluno entrando (recomendado)</span>
            </span>
          </button>
        </li>
        <li>
          <button type="button" className="escola-item escola-item--botao" onClick={() => comecar("direcao")}>
            <Icone nome="escola" />
            <span>
              <strong>Entrar como direção</strong>
              <span className="escola-ajuda"> · vê todas as turmas e convida professores</span>
            </span>
          </button>
        </li>
        <li>
          <button type="button" className="escola-item escola-item--botao" onClick={() => comecar("professor")}>
            <Icone nome="turma" />
            <span>
              <strong>Entrar como professor</strong>
              <span className="escola-ajuda"> · vê só as próprias turmas e cria novas</span>
            </span>
          </button>
        </li>
      </ul>
    </main>
  );
}
