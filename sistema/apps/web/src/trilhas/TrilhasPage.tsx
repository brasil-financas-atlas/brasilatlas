import { useMemo } from "react";
import Icone from "../caderno/Icone";
import IAguara from "../design/IAguara";
import { Faixa } from "../escola/Faixa";
import { useRevelar } from "../movimento";
import { lerMinhaTrilha } from "./minha";
import { lerEstudadas } from "./progresso";
import { aulasAbertas, modulosDaTrilha, rotaDaTrilha, TRILHA_BRHSIC_COMPLETA, TRILHA_OBECON } from "./trilhas";
import type { Trilha } from "./tipos";
import "../escola/escola.css";
import "./trilhas.css";

/* Aba "Trilhas": a trilha montada para o aluno, as competições e os vestibulares. */

function CartaoTrilha({ trilha, selo }: { trilha: Trilha; selo: string }) {
  const estudadas = useMemo(() => lerEstudadas(), []);
  const abertas = aulasAbertas(trilha);
  const total = modulosDaTrilha(trilha).reduce((n, m) => n + m.aulas.length, 0);
  const feitas = abertas.filter((a) => estudadas.has(a.id)).length;
  return (
    <li className={`trilhas-cartao trilhas-cartao--${trilha.id} revelar`}>
      <a href={rotaDaTrilha(trilha)} className="trilhas-cartao__corpo">
        <span className="trilhas-cartao__selo">{selo}</span>
        <span className="trilhas-cartao__titulo">{trilha.titulo}</span>
        <span className="trilhas-cartao__texto">{trilha.descricao}</span>
        <span className="trilhas-cartao__numeros">
          {abertas.length} aulas abertas de {total} · {feitas} estudadas neste aparelho
        </span>
        <span className="trilhas-cartao__seta" aria-hidden="true">
          <Icone nome="seta" tamanho={20} />
        </span>
      </a>
    </li>
  );
}

function CartaoVestibular({ titulo, descricao }: { titulo: string; descricao: string }) {
  return (
    <li className="trilhas-cartao trilhas-cartao--em-breve revelar">
      <div className="trilhas-cartao__corpo">
        <span className="trilhas-cartao__selo">Vestibular</span>
        <span className="trilhas-cartao__titulo">{titulo}</span>
        <span className="trilhas-cartao__texto">{descricao}</span>
        <span className="trilhas-cartao__marca-dagua">Em breve</span>
      </div>
    </li>
  );
}

export default function TrilhasPage() {
  const raiz = useRevelar<HTMLElement>();
  const minha = useMemo(() => lerMinhaTrilha(), []);

  return (
    <main className="escola-pagina trilhas" ref={raiz}>
      <Faixa
        sobretitulo="Trilhas"
        titulo="Escolha por onde estudar"
        detalhe={<span>Uma trilha montada para você a partir das suas respostas, ou as trilhas completas de cada competição.</span>}
      />

      <section className="trilhas-minha revelar" aria-labelledby="trilhas-minha-titulo">
        <IAguara expressao={minha ? "comemorando" : "atento"} tamanho={88} />
        <div>
          <h2 id="trilhas-minha-titulo">Minha trilha</h2>
          {minha ? (
            <>
              <p>{minha.fala}</p>
              <a className="escola-botao" href="#/trilhas/minha">
                Abrir minha trilha
              </a>
            </>
          ) : (
            <>
              <p>Responda umas perguntas rápidas e o IAguará monta uma trilha só sua, com aulas da BRHSIC e da OBECON na ordem certa para você.</p>
              <a className="escola-botao" href="#/comecar">
                Montar minha trilha
              </a>
            </>
          )}
        </div>
      </section>

      <h2 className="trilhas-subtitulo">Competições</h2>
      <ul className="trilhas-lista">
        <CartaoTrilha trilha={TRILHA_OBECON} selo="Olimpíada de Economia" />
        <CartaoTrilha trilha={TRILHA_BRHSIC_COMPLETA} selo="Competição de investimentos" />
      </ul>

      <h2 className="trilhas-subtitulo trilhas-subtitulo--depois">Vestibulares</h2>
      <ul className="trilhas-lista">
        <CartaoVestibular titulo="ENEM" descricao="Preparação para o Exame Nacional do Ensino Médio." />
        <CartaoVestibular titulo="FUVEST" descricao="Preparação para o vestibular da FUVEST." />
      </ul>
    </main>
  );
}
