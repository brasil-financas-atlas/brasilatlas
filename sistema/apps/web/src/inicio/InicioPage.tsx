import type { ReactNode } from "react";
import Icone, { type NomeIcone } from "../caderno/Icone";
import { PROBLEMAS } from "../problemas";
import { FaixaVitrine, PalcoVitrine, useVitrine } from "./Vitrine";
import { useRevelar } from "../movimento";
import { destinoAlunoEntrar, destinoEscola, ESCOLA_VISIVEL } from "../escola/acesso";
import "./inicio.css";

/*
 * Página de apresentação (identidade "Cerrado do IAguará", docs/0008).
 * A abertura é o produto funcionando: a vitrine mostra cada recurso (o caderno ao vivo, os outros com
 * a tela de verdade) e a faixa de baixo passa por todos.
 * O resto é quieto: texto grande, pouco enfeite, uma faixa verde-escura para segurança.
 */

const ERROS: { titulo: string; conta: ReactNode; texto: string }[] = [
  { titulo: "O sinal não trocou", conta: <>5x − 3x = 8 <s>− 2</s></>, texto: "O −2 passou para o outro lado e continuou −2." },
  { titulo: "10% e depois 5% não é 15%", conta: <>250 · <s>0,85</s></>, texto: "O segundo desconto é sobre o preço novo." },
  { titulo: "A vírgula andou uma casa", conta: <>R$ <s>24.200,00</s></>, texto: "O valor ficou dez vezes maior." },
  { titulo: "Arredondou cedo demais", conta: <>1,01<sup>24</sup> ≈ <s>1,26</s></>, texto: "Cortar casas no meio muda os centavos do fim." },
  { titulo: "E o x = 0?", conta: <>x² = 3x, logo <s>x = 3</s></>, texto: "Dividir por x fez uma solução sumir." },
  { titulo: "Não volta na equação", conta: <>√(x + 2) = x, logo <s>x = −1</s></>, texto: "A resposta é testada no enunciado antes de valer." },
];

const PUBLICO: { icone: NomeIcone; titulo: string; texto: string; acao: [string, string]; extra: [string, string] }[] = [
  {
    icone: "caderno",
    titulo: "Para o aluno",
    texto: "Resolve no caderno e descobre sozinho onde errou. Revisão marcada para 1, 3 e 7 dias depois do erro, e tudo pode ser lido em voz alta.",
    acao: ["#/comecar", "Começar agora"],
    extra: [destinoAlunoEntrar(), "Entrar com meu código"],
  },
  {
    icone: "turma",
    titulo: "Para o professor",
    texto: "Vê quem travou, em que linha e com qual erro. Recebe grupos pelo tipo de erro e um plano para a próxima aula.",
    acao: ["#/demonstracao", "Ver o painel de exemplo"],
    extra: [destinoEscola(), "Entrar na área da escola"],
  },
  {
    icone: "escola",
    titulo: "Para a direção",
    texto: "Coloca a escola inteira no mesmo dia: importa a planilha da secretaria e imprime um código por aluno, sem e-mail.",
    acao: ["#/demonstracao", "Fazer a demonstração guiada"],
    extra: ["#ap-seguranca", "Como os dados são protegidos"],
  },
];

const SEGURANCA: { icone: NomeIcone; titulo: string; texto: string }[] = [
  { icone: "chave", titulo: "Aluno sem e-mail", texto: "Entra com um código pessoal impresso. Nenhum endereço de aluno é pedido." },
  { icone: "escola", titulo: "Cada escola separada", texto: "O banco de dados impede que uma escola veja os dados de outra." },
  { icone: "relogio", titulo: "Sessão que termina", texto: "No computador da escola, a sessão do aluno acaba no fim do dia." },
  { icone: "cadeado", titulo: "Sem nota, nunca", texto: "O Brasil Atlas aponta o erro e faz pergunta. Quem avalia é o professor." },
];

const PERGUNTAS: [string, string][] = [
  ["Precisa instalar alguma coisa?", "Não. Funciona no navegador do celular, do computador ou do Chromebook da escola. A conferência roda no próprio aparelho, então segue rápida com internet fraca."],
  ["O caderno dá a resposta?", "Nunca. Ele mostra a primeira linha errada e faz uma pergunta sobre aquele tipo de erro. A resposta do professor não vai para o aparelho do aluno."],
  ["A correção é feita por inteligência artificial?", "Não. A conferência é álgebra, a mesma matemática de uma calculadora científica, por isso ela prova o erro em vez de adivinhar. A IA entra só na conversa com o IAguará, sempre avisada na tela."],
  ["Quem é o IAguará?", "Um lobo-guará do cerrado que acompanha a jornada do aluno: faz as perguntas do começo, explica a dica e comemora quando a questão fecha."],
  ["Quanto custa?", ESCOLA_VISIVEL
    ? "O caderno para praticar é grátis e não pede cadastro. Para usar com turmas, a escola é cadastrada pela equipe."
    : "Nada. Digitar no caderno e ver as aulas não pede cadastro. Com uma conta grátis, a caneta lê a sua letra e o IAguará conversa com você."],
];

export default function InicioPage() {
  const raiz = useRevelar<HTMLDivElement>([]);
  const vitrine = useVitrine();
  const amostra = PROBLEMAS.slice(0, 6);

  // Links para seções desta página ("#ap-...") rolam até a seção sem mudar a rota do aplicativo.
  const irParaSecao = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = (e.target as HTMLElement).closest("a");
    const href = a?.getAttribute("href") ?? "";
    if (!href.startsWith("#ap-")) return;
    e.preventDefault();
    const alvo = document.getElementById(href.slice(1));
    if (!alvo) return;
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    alvo.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
    alvo.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  };

  return (
    <div className="ap" onClick={irParaSecao} ref={raiz}>
      <main>
        <section className="ap-abertura" aria-labelledby="ap-titulo">
          <div className="ap-abertura__texto">
            <p className="ap-abertura__sobre">Matemática, finanças e economia{ESCOLA_VISIVEL && " para a escola pública"}</p>
            <h1 id="ap-titulo">
              Estude do <em>seu jeito</em>.
            </h1>
            <p className="ap-abertura__apoio">
              Ouça a aula como podcast, resolva no caderno que confere cada linha, tire dúvidas com o IAguará e treine no modo prova. A
              resposta, quem acha é você.
            </p>
            <div className="ap-abertura__acoes">
              <a className="bt" href="#/comecar">
                Começar agora
              </a>
              <a className="bt bt--secundario" href="#/trilhas">
                Ver as trilhas
              </a>
            </div>
            <p className="ap-abertura__nota">Grátis, sem cadastro, funciona no celular.</p>
          </div>
          <PalcoVitrine v={vitrine} />
          <FaixaVitrine v={vitrine} />
        </section>

        <section className="ap-secao" id="ap-erros" aria-labelledby="ap-erros-titulo">
          <div className="ap-secao__cabeca">
            <h2 id="ap-erros-titulo" tabIndex={-1}>
              {ESCOLA_VISIVEL ? "Os erros que travam a turma" : "Os erros que mais travam"}, pegos na linha em que aconteceram
            </h2>
            <p>Seis dos tipos de erro que o caderno reconhece. Cada um tem a sua pergunta.</p>
          </div>
          <ul className="ap-erros">
            {ERROS.map((e) => (
              <li key={e.titulo} className="revelar">
                <span className="ap-erros__conta">{e.conta}</span>
                <strong>{e.titulo}</strong>
                <span>{e.texto}</span>
              </li>
            ))}
          </ul>
        </section>

        {ESCOLA_VISIVEL && (
        <section className="ap-secao" id="ap-publico" aria-labelledby="ap-publico-titulo">
          <div className="ap-secao__cabeca">
            <h2 id="ap-publico-titulo" tabIndex={-1}>
              Um caderno, três jeitos de usar
            </h2>
          </div>
          <div className="ap-publico">
            {PUBLICO.map((p) => (
              <article key={p.titulo} className="ap-publico__item revelar">
                <span className="ap-publico__icone">
                  <Icone nome={p.icone} tamanho={26} />
                </span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
                <a className="bt bt--secundario bt--pequeno" href={p.acao[0]}>
                  {p.acao[1]}
                </a>
                <a className="ap-publico__extra" href={p.extra[0]}>
                  {p.extra[1]}
                </a>
              </article>
            ))}
          </div>
        </section>
        )}

        {ESCOLA_VISIVEL && (
        <section className="ap-seguranca" id="ap-seguranca" aria-labelledby="ap-seguranca-titulo">
          <div className="ap-seguranca__dentro">
            <h2 id="ap-seguranca-titulo" tabIndex={-1}>
              Feito para a escola pública, com a lei do lado
            </h2>
            <ul>
              {SEGURANCA.map((s) => (
                <li key={s.titulo}>
                  <Icone nome={s.icone} tamanho={24} />
                  <strong>{s.titulo}</strong>
                  <span>{s.texto}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        )}

        <section className="ap-secao" id="ap-praticar" aria-labelledby="ap-praticar-titulo">
          <div className="ap-secao__cabeca ap-secao__cabeca--linha">
            <h2 id="ap-praticar-titulo" tabIndex={-1}>
              Escolha um problema e comece
            </h2>
            <a className="ap-mais" href="#/problemas">
              Todos os {PROBLEMAS.length} problemas
            </a>
          </div>
          <ol className="ap-problemas">
            {amostra.map((p) => (
              <li key={p.id}>
                <a href={`#/caderno?problema=${p.id}`}>
                  <span className="ap-problemas__tema">
                    {p.tema}
                    {p.nivel === "desafio" && <span className="selo selo--guara">desafio</span>}
                  </span>
                  <span className="ap-problemas__texto">{p.enunciado}</span>
                  <span className="ap-problemas__ir">
                    Resolver
                    <Icone nome="seta" tamanho={18} />
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </section>

        <section className="ap-secao ap-perguntas" id="ap-perguntas" aria-labelledby="ap-perguntas-titulo">
          <div className="ap-secao__cabeca">
            <h2 id="ap-perguntas-titulo" tabIndex={-1}>
              Perguntas de quem está chegando
            </h2>
          </div>
          <div className="ap-perguntas__lista">
            {PERGUNTAS.map(([p, r]) => (
              <details key={p}>
                <summary>{p}</summary>
                <p>{r}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
