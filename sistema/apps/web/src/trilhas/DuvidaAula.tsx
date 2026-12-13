import Icone from "../caderno/Icone";
import { abrirIAguara } from "../ia/contexto";
import { SUGESTOES_AULA } from "../../../api/src/ia/sugestoes-tutor";
import "../aluno/jornada.css";

/*
 * "Ficou com dúvida?" no fim da aula: atalhos para o IAguará do canto da tela (ia/PainelIAguara.tsx),
 * que já sabe qual aula está aberta. As regras (ensino médio, IA ligada, sem dado pessoal) ficam lá.
 */

// As mesmas perguntas do painel: a resposta de cada aula fica guardada e serve a todos.
export default function DuvidaAula() {
  const sugestoes = SUGESTOES_AULA;
  return (
    <section className="jornada-cartao aula-duvida" aria-labelledby="duvida-titulo">
      <h2 id="duvida-titulo">
        <Icone nome="lampada" tamanho={20} />
        Ficou com dúvida? Pergunte ao IAguará
      </h2>
      <p className="jornada-ajuda">O IAguará sabe o que esta aula ensina, explica com outro exemplo e não faz a conta por você.</p>
      <div className="jornada-sugestoes">
        {sugestoes.map((s) => (
          <button key={s} type="button" onClick={() => abrirIAguara(s)}>
            {s}
          </button>
        ))}
        <button type="button" onClick={() => abrirIAguara()}>
          Escrever a minha dúvida
        </button>
      </div>
    </section>
  );
}
