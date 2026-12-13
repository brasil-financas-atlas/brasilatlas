import { useMemo } from "react";
import Icone from "../caderno/Icone";
import IAguara from "../design/IAguara";
import { Faixa } from "../escola/Faixa";
import { useRevelar } from "../movimento";
import { lerMinhaTrilha } from "./minha";
import { lerEstudadas } from "./progresso";
import { aulasAbertas, modulosDaTrilha, rotaDaTrilha, TRILHA_BRHSIC_COMPLETA, TRILHA_OBECON, TRILHAS_OBJETIVO } from "./trilhas";
import type { Trilha } from "./tipos";
import "../escola/escola.css";
import "./trilhas.css";

/* Aba "Trilhas": a trilha montada para o aluno, as trilhas de competição e as trilhas por objetivo. */

const SELO_OBJETIVO: Record<string, string> = {
  mercado: "Carreira",
  investir: "Investimentos",
  politica: "Notícias e governo",
  empreender: "Negócio próprio",
  dinheiro: "Finanças pessoais",
  base: "Escola e vestibular",
};

function CartaoTrilha({ trilha, selo }: { trilha: Trilha; selo: string }) {
  const estudadas = useMemo(() => lerEstudadas(), []);
  const abertas = aulasAbertas(trilha);
  const total = modulosDaTrilha(trilha).reduce((n, m) => n + m.aulas.length, 0);
  const feitas = abertas.filter((a) => estudadas.has(a.id)).length;
  return (
    <li className={`trilhas-cartao trilhas-cartao--${trilha.id} revelar`}>
      <a href={rotaDaTrilha(trilha)} className="trilhas-cartao__link">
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

      <h2 className="trilhas-subtitulo trilhas-subtitulo--depois">Por objetivo</h2>
      <ul className="trilhas-lista">
        {TRILHAS_OBJETIVO.map((t) => (
          <CartaoTrilha key={t.id} trilha={t} selo={SELO_OBJETIVO[t.id] ?? "Objetivo"} />
        ))}
      </ul>
    </main>
  );
}
