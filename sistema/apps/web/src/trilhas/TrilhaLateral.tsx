import { useState } from "react";
import Icone from "../caderno/Icone";
import { materiasDaTrilha, modulosDaMateria, NOME_MATERIA, rotaAula, rotaDaTrilha, rotaTrilha, temPagina } from "./trilhas";
import type { Materia, Trilha } from "./tipos";

/*
 * Barra lateral da aula: a trilha inteira, clicável. No computador fica fixa ao lado do texto; no
 * celular vira um botão "Aulas da trilha" que abre a lista. As abas trocam a matéria mostrada sem sair
 * da aula; o módulo da aula aberta já vem expandido.
 */
export default function TrilhaLateral({
  trilha,
  aulaAtual,
  materiaAtual,
  moduloAtual,
  estudadas,
}: {
  trilha: Trilha;
  aulaAtual: string;
  materiaAtual: Materia;
  moduloAtual: string;
  estudadas: Set<string>;
}) {
  const [materia, setMateria] = useState<Materia>(materiaAtual);
  const [aberta, setAberta] = useState(false);
  const materias = materiasDaTrilha(trilha);
  const modulos = modulosDaMateria(trilha, materia);
  const nome = trilha.id === "minha" ? "minha trilha" : trilha.id === "obecon" ? "trilha OBECON" : "trilha BRHSIC";

  return (
    <aside className="trilha-lateral" data-aberta={aberta}>
      <button
        type="button"
        className="trilha-lateral__botao"
        aria-expanded={aberta}
        aria-controls="trilha-lateral-lista"
        onClick={() => setAberta((a) => !a)}
      >
        <Icone nome="caderno" tamanho={18} />
        Aulas da {nome}
        <span className="trilha-lateral__seta" aria-hidden="true">
          {aberta ? "▲" : "▼"}
        </span>
      </button>

      <nav id="trilha-lateral-lista" className="trilha-lateral__conteudo" aria-label={`Aulas da ${nome}`}>
        <a className="trilha-lateral__voltar" href={trilha.id === "minha" ? rotaDaTrilha(trilha) : rotaTrilha(materia, trilha)}>
          <Icone nome="mapa" tamanho={16} />
          Ver a trilha completa
        </a>
        <div className="trilha-lateral__abas" role="group" aria-label="Matéria">
          {materias.map((m) => (
            <button key={m} type="button" aria-pressed={m === materia} onClick={() => setMateria(m)}>
              {NOME_MATERIA[m]}
            </button>
          ))}
        </div>

        {modulos.map((modulo) => {
          const abertas = modulo.aulas.filter(temPagina);
          const feitas = abertas.filter((a) => estudadas.has(a.id)).length;
          return (
            <details key={modulo.id} className="trilha-lateral__modulo" open={modulo.id === moduloAtual || undefined}>
              <summary>
                <span className="trilha-lateral__modulo-numero">Módulo {modulo.numero}</span>
                <span className="trilha-lateral__modulo-titulo">{modulo.titulo}</span>
                <span className="trilha-lateral__modulo-conta">
                  {abertas.length === 0 ? "em produção" : `${feitas}/${abertas.length}`}
                </span>
              </summary>
              <ol>
                {modulo.aulas.map((aula) => {
                  const atual = aula.id === aulaAtual;
                  const estudada = estudadas.has(aula.id);
                  const marcador = (
                    <span className="trilha-lateral__numero" aria-hidden="true">
                      {estudada ? <Icone nome="conferir" tamanho={13} /> : aula.numero}
                    </span>
                  );
                  return (
                    <li key={aula.id}>
                      {temPagina(aula) ? (
                        <a
                          href={rotaAula(aula.id, trilha)}
                          className={`trilha-lateral__aula${atual ? " trilha-lateral__aula--atual" : ""}${estudada ? " trilha-lateral__aula--estudada" : ""}`}
                          aria-current={atual ? "page" : undefined}
                        >
                          {marcador}
                          <span>
                            {aula.titulo}
                            {estudada && <span className="visualmente-oculto"> (estudada)</span>}
                          </span>
                        </a>
                      ) : (
                        <span className="trilha-lateral__aula trilha-lateral__aula--fechada">
                          {marcador}
                          <span>
                            {aula.titulo}
                            <span className="visualmente-oculto"> (em breve)</span>
                          </span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </details>
          );
        })}
      </nav>
    </aside>
  );
}
