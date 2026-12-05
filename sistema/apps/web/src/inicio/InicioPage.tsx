import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import Icone from "../caderno/Icone";
import { PROBLEMAS } from "../problemas";
import CadernoEmAcao from "./CadernoEmAcao";
import "./inicio.css";

/*
 * Página de apresentação: o que o caderno faz (mostrado em movimento na abertura),
 * que erros ele percebe, como funciona, o que a escola e o professor ganham, como os
 * dados ficam guardados e, no fim, os problemas para praticar.
 * O que ainda não existe aparece marcado como "em construção".
 */

const ordem = (i: number) => ({ "--i": i }) as CSSProperties;

/** Faz os elementos com a classe "revelar" aparecerem ao entrar na tela, uma vez só. */
function useRevelar() {
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const alvos = raiz.current?.querySelectorAll<HTMLElement>(".revelar") ?? [];
    if (!("IntersectionObserver" in window)) {
      alvos.forEach((a) => a.classList.add("visto"));
      return;
    }
    const obs = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) {
            e.target.classList.add("visto");
            obs.unobserve(e.target);
          }
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" },
    );
    alvos.forEach((a) => obs.observe(a));
    return () => obs.disconnect();
  }, []);
  return raiz;
}

const Certo = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const Xis = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 7l10 10M17 7L7 17" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);
const EmBreve = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

const ERROS: { titulo: string; texto: string; conta: ReactNode }[] = [
  {
    titulo: "Sinal ao mudar de lado",
    texto: "O número passou para o outro lado da igualdade e o sinal ficou igual.",
    conta: (
      <>
        5x − 3x = 8 <s>− 2</s>
      </>
    ),
  },
  {
    titulo: "Porcentagem",
    texto: "Somou 10% e depois 5% como se fosse 15%, ou usou 10 no lugar de 0,10.",
    conta: (
      <>
        250 · <s>0,85</s>
      </>
    ),
  },
  {
    titulo: "Vírgula e centavos",
    texto: "A vírgula andou uma casa e o valor ficou dez vezes maior ou menor.",
    conta: (
      <>
        R$ <s>24.200</s>
      </>
    ),
  },
  {
    titulo: "Arredondou cedo demais",
    texto: "Cortou casas no meio da conta e a resposta final saiu alguns centavos fora.",
    conta: (
      <>
        1,01<sup>24</sup> ≈ <s>1,26</s>
      </>
    ),
  },
  {
    titulo: "Perdeu ou ganhou solução",
    texto: "Dividiu os dois lados por x e a solução x = 0 sumiu sem ninguém notar.",
    conta: (
      <>
        x² = 3x ⇒ <s>x = 3</s>
      </>
    ),
  },
  {
    titulo: "Raiz falsa",
    texto: "A resposta não satisfaz a equação do enunciado. O caderno testa antes de aceitar.",
    conta: (
      <>
        √(x + 2) = x ⇒ <s>x = −1</s>
      </>
    ),
  },
];

const SEGURANCA: { icone: ReactNode; titulo: string; texto: string }[] = [
  {
    icone: <Icone nome="chave" tamanho={24} />,
    titulo: "Aluno sem e-mail",
    texto: "Criança entra com um código pessoal impresso. Nenhum endereço de aluno é pedido.",
  },
  {
    icone: <Icone nome="escola" tamanho={24} />,
    titulo: "Cada escola separada",
    texto: "O próprio banco de dados impede que uma escola veja os dados de outra.",
  },
  {
    icone: <Icone nome="relogio" tamanho={24} />,
    titulo: "Sessão que termina",
    texto: "No computador da escola, a sessão do aluno acaba no fim do dia.",
  },
  {
    icone: <Icone nome="cadeado" tamanho={24} />,
    titulo: "Só entra quem foi convidado",
    texto: "Adultos entram por um link no e-mail, e só com convite da direção.",
  },
];

export default function InicioPage() {
  const raiz = useRevelar();
  const problemas = PROBLEMAS;

  return (
    <div className="ap" ref={raiz}>
      {/* Abertura */}
      <section className="ap-abertura" aria-labelledby="ap-titulo">
        <div className="ap-faixa">
          <div>
            <span className="ap-selo ap-entra" style={ordem(0)}>
              <i aria-hidden="true" />
              Caderno digital de matemática e educação financeira
            </span>
            <h1 id="ap-titulo" className="ap-entra" style={ordem(1)}>
              O caderno que acha o erro{" "}
              <em>
                sem dar a resposta
                <svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M2 8 C 50 2, 120 2, 198 7" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
                </svg>
              </em>
            </h1>
            <p className="ap-lead ap-entra" style={ordem(2)}>
              O aluno resolve linha por linha. O caderno confere cada passo, aponta a primeira linha errada e faz uma
              pergunta que ajuda a pensar. Quem acha o erro é o aluno.
            </p>
            <div className="ap-acoes ap-entra" style={ordem(3)}>
              <a className="ap-botao ap-botao--ambar" href="#/caderno?problema=equacao-1">
                Experimentar o caderno
                <Icone nome="seta" />
              </a>
              <a className="ap-botao ap-botao--contorno" href="#/demonstracao">
                Ver a área da escola
              </a>
            </div>
            <ul className="ap-garantias ap-entra" style={ordem(4)}>
              <li>
                <Certo />
                Grátis para experimentar
              </li>
              <li>
                <Certo />
                Sem cadastro
              </li>
              <li>
                <Certo />
                Funciona no celular
              </li>
            </ul>
          </div>
          <div className="ap-entra" style={ordem(3)}>
            <CadernoEmAcao />
          </div>
        </div>
      </section>

      {/* Números */}
      <div className="ap-faixa">
        <div className="ap-numeros">
          {[
            ["10", "tipos de erro reconhecidos"],
            ["1ª", "linha errada apontada, não só a resposta"],
            ["0", "e-mails de aluno pedidos"],
            ["2.000", "alunos por planilha importada"],
          ].map(([n, t], i) => (
            <div key={t} className="revelar" style={ordem(i)}>
              <strong>{n}</strong>
              <span>{t}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Erros */}
      <section className="ap-secao" aria-labelledby="ap-erros">
        <div className="ap-faixa">
          <div className="ap-cabeca revelar">
            <div>
              <span className="ap-sobre">O que o caderno percebe</span>
              <h2 id="ap-erros">Não diz só "errado". Diz onde e de que tipo.</h2>
              <p className="ap-lead">
                A conferência é feita com álgebra de verdade, passo a passo. Por isso o caderno sabe que tipo de erro
                aconteceu e escolhe a pergunta certa para aquele erro.
              </p>
            </div>
          </div>
          <ul className="ap-erros">
            {ERROS.map((e, i) => (
              <li key={e.titulo} className="ap-erro revelar" style={ordem(i % 3)}>
                <div className="ap-erro-conta">
                  <span>{e.conta}</span>
                  <Xis />
                </div>
                <h3>{e.titulo}</h3>
                <p>{e.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Como funciona */}
      <section className="ap-secao ap-secao--clara" aria-labelledby="ap-como">
        <div className="ap-faixa">
          <div className="revelar">
            <span className="ap-sobre">Como funciona</span>
            <h2 id="ap-como">Três passos, do enunciado à resposta conferida</h2>
          </div>
          <ol className="ap-passos">
            {[
              ["O aluno escreve", "Uma linha por passo, como no caderno de papel. Pode usar vírgula, R$ e porcentagem."],
              ["O caderno confere", "Cada linha é comparada com a anterior. A primeira que não segue recebe a marca."],
              ["Uma pergunta, não a resposta", "A dica aponta o caminho. O aluno corrige e a linha fica verde."],
            ].map(([t, p], i) => (
              <li key={t} className="revelar" style={ordem(i)}>
                <span className="ap-passo-num" aria-hidden="true">
                  {i + 1}
                </span>
                <h3>{t}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Escola e professor */}
      <section className="ap-secao" aria-labelledby="ap-escola">
        <div className="ap-faixa">
          <div className="revelar">
            <span className="ap-sobre">Para a escola</span>
            <h2 id="ap-escola">Pronto para a sala de aula, sem trabalho extra</h2>
            <p className="ap-lead">A secretaria importa a planilha que já tem. O professor imprime uma folha. A turma começa no mesmo dia.</p>
          </div>
          <div className="ap-duas">
            <article className="ap-cartao revelar" style={ordem(0)}>
              <span className="ap-icone">
                <Icone nome="escola" tamanho={24} />
              </span>
              <h3>Direção e secretaria</h3>
              <ul className="ap-lista">
                <li>
                  <Certo />
                  <span>Importa a planilha da secretaria (CSV do Excel ou do Google Planilhas), com prévia antes de gravar.</span>
                </li>
                <li>
                  <Certo />
                  <span>Convida os professores por e-mail e cria as turmas.</span>
                </li>
                <li>
                  <Certo />
                  <span>Importar o mesmo arquivo de novo não duplica ninguém.</span>
                </li>
              </ul>
              <a className="ap-link-seta" href="#/demonstracao">
                Ver na demonstração
                <Icone nome="seta" tamanho={16} />
              </a>
            </article>
            <article className="ap-cartao revelar" style={ordem(1)}>
              <span className="ap-icone">
                <Icone nome="turma" tamanho={24} />
              </span>
              <h3>Professor</h3>
              <div className="ap-folhinha" aria-hidden="true">
                {[
                  ["Ana Souza", "K4P9-7RXH"],
                  ["Bruno Lima", "T3WC-9MFA"],
                  ["Carla Dias", "QH7E-4DNU"],
                ].map(([n, c]) => (
                  <div key={c}>
                    {n}
                    <b>{c}</b>
                  </div>
                ))}
              </div>
              <ul className="ap-lista">
                <li>
                  <Certo />
                  <span>Gera e imprime a folha de códigos da turma, um recorte por aluno.</span>
                </li>
                <li>
                  <Certo />
                  <span>Liga o código da turma no quadro e aprova quem pediu para entrar.</span>
                </li>
                <li className="ap-em-breve">
                  <EmBreve />
                  <span>
                    Painel com a primeira linha errada de cada aluno
                    <span className="ap-etiqueta">em construção</span>
                  </span>
                </li>
              </ul>
              <a className="ap-link-seta" href="#/demonstracao">
                Ver a turma de exemplo
                <Icone nome="seta" tamanho={16} />
              </a>
            </article>
          </div>
        </div>
      </section>

      {/* Segurança */}
      <section className="ap-secao ap-seguranca" aria-labelledby="ap-seguranca">
        <div className="ap-faixa">
          <div className="revelar">
            <span className="ap-sobre">Dados de criança, tratados com cuidado</span>
            <h2 id="ap-seguranca">Feito para a escola pública brasileira desde o primeiro dia</h2>
            <p className="ap-lead">
              A conferência das contas roda no próprio aparelho. O que vai para o servidor é o mínimo para a escola
              funcionar.
            </p>
          </div>
          <ul className="ap-seguranca-grade">
            {SEGURANCA.map((s, i) => (
              <li key={s.titulo} className="revelar" style={ordem(i)}>
                {s.icone}
                <h3>{s.titulo}</h3>
                <p>{s.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Integrações */}
      <section className="ap-secao ap-secao--clara" aria-labelledby="ap-integracoes">
        <div className="ap-faixa">
          <div className="revelar">
            <span className="ap-sobre">Integrações</span>
            <h2 id="ap-integracoes">Conversa com o que a escola já usa</h2>
          </div>
          <div className="ap-integracoes">
            {[
              { icone: <Icone nome="planilha" tamanho={22} />, nome: "Planilha da secretaria", situacao: "Disponível" },
              { icone: <Icone nome="turma" tamanho={22} />, nome: "Google Sala de Aula", situacao: "Em construção" },
              { icone: <Icone nome="mapa" tamanho={22} />, nome: "Moodle", situacao: "Em construção" },
            ].map((x, i) => (
              <div key={x.nome} className="ap-integracao revelar" style={ordem(i)}>
                <span className="ap-icone">{x.icone}</span>
                <div>
                  <strong>{x.nome}</strong>
                  <span>{x.situacao}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Praticar */}
      <section className="ap-secao" aria-labelledby="ap-praticar">
        <div className="ap-faixa">
          <div className="revelar">
            <span className="ap-sobre">Experimente agora</span>
            <h2 id="ap-praticar">Escolha um problema e tente errar de propósito</h2>
            <p className="ap-lead">Não precisa de conta. Abra um problema, resolva no caderno e veja a pergunta que aparece.</p>
          </div>
          <ul className="ap-problemas">
            {problemas.map((p, i) => (
              <li key={p.id} className="revelar" style={ordem(i % 3)}>
                <a href={`#/caderno?problema=${encodeURIComponent(p.id)}`}>
                  <span className="tema">{p.tema}</span>
                  <span>{p.enunciado}</span>
                  <span className="abrir">
                    Resolver
                    <Icone nome="seta" tamanho={16} />
                  </span>
                </a>
              </li>
            ))}
            <li className="livre revelar" style={ordem(problemas.length % 3)}>
              <a href="#/caderno">
                <span className="tema">Livre</span>
                <span>Escreva o seu próprio problema e resolva do seu jeito.</span>
                <span className="abrir">
                  Abrir o caderno
                  <Icone nome="seta" tamanho={16} />
                </span>
              </a>
            </li>
          </ul>
        </div>
      </section>

      {/* Chamada final */}
      <section className="ap-secao ap-chamada" aria-labelledby="ap-chamada">
        <div className="ap-faixa revelar">
          <h2 id="ap-chamada">Quer levar o caderno para a sua escola?</h2>
          <p className="ap-lead">Veja em poucos minutos como a direção, o professor e o aluno usam, com dados de exemplo.</p>
          <div className="ap-acoes">
            <a className="ap-botao ap-botao--ambar" href="#/demonstracao">
              Começar a demonstração guiada
              <Icone nome="seta" />
            </a>
            <a className="ap-botao ap-botao--contorno" href="#/aluno/entrar">
              Sou aluno
            </a>
          </div>
        </div>
      </section>

      <footer className="ap-rodape">
        <div className="ap-faixa">
          <span className="ap-rodape-marca">
            <img src="/simbolo.svg" alt="" width="22" height="22" />
            Brasil Atlas
          </span>
          <span>Matemática e educação financeira para a escola pública.</span>
        </div>
      </footer>
    </div>
  );
}
