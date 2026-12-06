import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import Icone from "../caderno/Icone";
import { PROBLEMAS } from "../problemas";
import CadernoEmAcao from "./CadernoEmAcao";
import "./inicio.css";

/*
 * Página de apresentação. A ideia visual: a página inteira é uma folha de caderno
 * corrigida. Pauta azul, margem vermelha, as contas em tinta e a correção em caneta
 * vermelha, com letra de mão. O único movimento que acontece sozinho, além do caderno
 * da abertura, é a correção da folha de erros quando ela aparece na tela.
 * O que ainda não existe fica marcado como "em construção".
 */

const ordem = (i: number) => ({ "--i": i }) as CSSProperties;

/** Liga a classe "corrigida" na folha quando ela entra na tela, uma vez só. */
function useCorrigirAoVer() {
  const folha = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = folha.current;
    if (!el) return;
    if (
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      el.classList.add("corrigida");
      return;
    }
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          el.classList.add("corrigida");
          obs.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return folha;
}

const Certo = ({ tamanho = 18 }: { tamanho?: number }) => (
  <svg
    width={tamanho}
    height={tamanho}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/** Xis de caneta, com um círculo à mão em volta. */
const XisCaneta = () => (
  <svg
    className="fc-xis"
    width="40"
    height="40"
    viewBox="0 0 40 40"
    aria-hidden="true"
  >
    <path
      className="fc-circulo"
      pathLength={1}
      d="M20 4.5c9 0 15.5 6.4 15.5 15.2 0 8.9-7 15.6-15.8 15.6C11 35.3 4.5 28.6 4.6 20 4.7 11.6 10.8 5.2 19.5 4.3"
    />
    <path className="fc-traco" pathLength={1} d="M14 14l12 12M26 14L14 26" />
  </svg>
);

const ERROS: { titulo: string; texto: string; conta: ReactNode }[] = [
  {
    titulo: "o sinal não trocou",
    texto: "O −2 passou para o outro lado e continuou −2.",
    conta: (
      <>
        5x − 3x = 8 <s>− 2</s>
      </>
    ),
  },
  {
    titulo: "10% e depois 5% não é 15%",
    texto: "O segundo desconto é sobre o preço novo.",
    conta: (
      <>
        250 · <s>0,85</s>
      </>
    ),
  },
  {
    titulo: "a vírgula andou uma casa",
    texto: "O valor ficou dez vezes maior.",
    conta: (
      <>
        R$ <s>24.200,00</s>
      </>
    ),
  },
  {
    titulo: "arredondou cedo demais",
    texto: "Cortar casas no meio da conta muda os centavos do fim.",
    conta: (
      <>
        1,01<sup>24</sup> ≈ <s>1,26</s>
      </>
    ),
  },
  {
    titulo: "e o x = 0?",
    texto: "Dividir os dois lados por x fez uma solução sumir.",
    conta: (
      <>
        x² = 3x, logo <s>x = 3</s>
      </>
    ),
  },
  {
    titulo: "não volta na equação",
    texto: "O caderno testa a resposta no enunciado antes de aceitar.",
    conta: (
      <>
        √(x + 2) = x, logo <s>x = −1</s>
      </>
    ),
  },
];

const PASSOS: [string, string][] = [
  [
    "O aluno escreve uma conta por linha",
    "Como no caderno de papel. Vale vírgula, R$, porcentagem e fração.",
  ],
  [
    "O caderno confere cada passo",
    "Cada linha é comparada com a anterior, com álgebra de verdade. A primeira que não segue recebe a marca.",
  ],
  [
    "Volta uma pergunta, não a resposta",
    "A dica aponta onde olhar. O aluno corrige, e a linha fica verde.",
  ],
];

const SEGURANCA: { icone: ReactNode; titulo: string; texto: string }[] = [
  {
    icone: <Icone nome="chave" tamanho={22} />,
    titulo: "Aluno sem e-mail",
    texto:
      "Criança entra com um código pessoal impresso. Nenhum endereço de aluno é pedido.",
  },
  {
    icone: <Icone nome="escola" tamanho={22} />,
    titulo: "Cada escola separada",
    texto:
      "O próprio banco de dados impede que uma escola veja os dados de outra.",
  },
  {
    icone: <Icone nome="relogio" tamanho={22} />,
    titulo: "Sessão que termina",
    texto: "No computador da escola, a sessão do aluno acaba no fim do dia.",
  },
  {
    icone: <Icone nome="cadeado" tamanho={22} />,
    titulo: "Só entra quem foi convidado",
    texto: "Adultos entram por um link no e-mail, e só com convite da direção.",
  },
];

/* Painel em miniatura: alunos fictícios, as mesmas cores do painel de verdade. */
type Celula = "conferida" | "travou" | "fazendo" | "nao_comecou";
const PAINEL: { nome: string; q: [Celula, string?][] }[] = [
  { nome: "Ana", q: [["conferida"], ["conferida"], ["fazendo"]] },
  { nome: "Bruno", q: [["conferida"], ["travou", "sinal"], ["nao_comecou"]] },
  { nome: "Carla", q: [["conferida"], ["conferida"], ["conferida"]] },
  {
    nome: "Davi",
    q: [["travou", "porcentagem"], ["nao_comecou"], ["nao_comecou"]],
  },
  { nome: "Elisa", q: [["conferida"], ["travou", "sinal"], ["nao_comecou"]] },
];
const ROTULO: Record<Celula, string> = {
  conferida: "conferida",
  travou: "travou",
  fazendo: "fazendo",
  nao_comecou: "não começou",
};

const CODIGOS = [
  ["Ana Souza", "K4P9-7RXH"],
  ["Bruno Lima", "T3WC-9MFA"],
  ["Carla Dias", "QH7E-4DNU"],
  ["Davi Rocha", "M8ZB-2KTE"],
  ["Elisa Nunes", "R6JD-5XWP"],
  ["Fábio Melo", "W2HN-8QCL"],
];

export default function InicioPage() {
  const folha = useCorrigirAoVer();

  return (
    <div className="ap">
      {/* Abertura: a folha pautada */}
      <section className="ap-papel ap-abertura" aria-labelledby="ap-titulo">
        <div className="ap-faixa">
          <div className="ap-abertura-texto">
            <h1 id="ap-titulo">
              O caderno que acha o erro sem dar a resposta.
            </h1>
            <p className="ap-lead">
              O aluno resolve uma conta por linha. O caderno confere cada passo,
              marca a primeira linha errada e devolve uma pergunta. Quem acha o
              erro é o aluno.
            </p>
            <div className="ap-acoes">
              <a
                className="ap-botao ap-botao--ambar"
                href="#/caderno?problema=equacao-1"
              >
                Abrir o caderno
              </a>
              <a className="ap-botao ap-botao--contorno" href="#/demonstracao">
                Ver a área da escola
              </a>
            </div>
            <p className="ap-nota">
              Grátis, sem cadastro, no celular ou no computador.
            </p>
          </div>
          <div className="ap-abertura-cena">
            <p className="ap-mao ap-recado" aria-hidden="true">
              experimente errar
              <svg width="64" height="40" viewBox="0 0 64 40">
                <path d="M4 5c16 1 34 8 46 25" />
                <path d="M40 29l11 3 1-11" />
              </svg>
            </p>
            <CadernoEmAcao />
          </div>
        </div>
      </section>

      {/* A folha corrigida */}
      <section className="ap-secao" aria-labelledby="ap-erros">
        <div className="ap-faixa">
          <h2 id="ap-erros">
            Ele não diz só "errado". Diz onde, e que tipo de erro foi.
          </h2>
          <p className="ap-lead">
            A conferência usa álgebra, passo a passo. Por isso o caderno sabe o
            que aconteceu na linha e escolhe a pergunta certa para aquele erro.
            Seis dos erros que ele reconhece:
          </p>
          <ol className="fc ap-papel" ref={folha}>
            {ERROS.map((e, i) => (
              <li key={e.titulo} className="fc-linha" style={ordem(i)}>
                <span className="fc-num" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="fc-conta">{e.conta}</span>
                <XisCaneta />
                <span className="fc-nota">
                  <span className="ap-mao fc-titulo">{e.titulo}</span>
                  <span className="fc-texto">{e.texto}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Como funciona */}
      <section className="ap-secao ap-secao--clara" aria-labelledby="ap-como">
        <div className="ap-faixa">
          <h2 id="ap-como">Do enunciado à resposta conferida</h2>
          <ol className="ap-passos">
            {PASSOS.map(([t, p], i) => (
              <li key={t}>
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

      {/* Para a escola */}
      <section className="ap-secao" aria-labelledby="ap-escola">
        <div className="ap-faixa">
          <h2 id="ap-escola">Pronto para a sala de aula no mesmo dia</h2>
          <p className="ap-lead">
            A secretaria importa a planilha que já tem. O professor imprime uma
            folha. A turma começa a resolver.
          </p>

          <div className="ap-par">
            <figure className="mini-painel">
              <figcaption>
                <strong>Porcentagem e juros: revisão</strong>
                <span>Painel do professor, com alunos de exemplo</span>
              </figcaption>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Aluno</th>
                    <th scope="col">Questão 1</th>
                    <th scope="col">Questão 2</th>
                    <th scope="col">Questão 3</th>
                  </tr>
                </thead>
                <tbody>
                  {PAINEL.map((a) => (
                    <tr key={a.nome}>
                      <th scope="row">{a.nome}</th>
                      {a.q.map(([s, erro], j) => (
                        <td key={j}>
                          <span className={`mini-celula mini-celula--${s}`}>
                            {ROTULO[s]}
                            {erro && <small>{erro}</small>}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mini-comuns">
                <span>Erros mais comuns</span>
                <div>
                  <b>sinal</b>
                  <i style={{ width: "66%" }} />
                  <em>2 alunos</em>
                </div>
                <div>
                  <b>porcentagem</b>
                  <i style={{ width: "33%" }} />
                  <em>1 aluno</em>
                </div>
              </div>
            </figure>
            <div className="ap-par-texto">
              <h3>Professor</h3>
              <ul className="ap-lista">
                <li>
                  <Certo />
                  <span>
                    Monta a atividade com problemas prontos ou escritos por ele,
                    e marca a resposta certa, que só ele vê.
                  </span>
                </li>
                <li>
                  <Certo />
                  <span>
                    Vê no painel quem travou, em que questão e com qual erro,
                    sem esperar a prova.
                  </span>
                </li>
                <li>
                  <Certo />
                  <span>
                    Abre a resolução de um aluno linha por linha, com as dicas
                    que ele viu.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="ap-par ap-par--invertido">
            <figure className="mini-folha">
              <div className="mini-folha-grade">
                {CODIGOS.map(([n, c]) => (
                  <div key={c}>
                    <span>{n}</span>
                    <b>{c}</b>
                    <small>9º B, código pessoal</small>
                  </div>
                ))}
              </div>
              <figcaption>Folha de códigos para imprimir e recortar</figcaption>
            </figure>
            <div className="ap-par-texto">
              <h3>Direção e secretaria</h3>
              <ul className="ap-lista">
                <li>
                  <Certo />
                  <span>
                    Importa a planilha da secretaria (do Excel ou do Google
                    Planilhas), com prévia antes de gravar.
                  </span>
                </li>
                <li>
                  <Certo />
                  <span>
                    Gera a folha de códigos da turma, um recorte por aluno.
                    Criança não precisa de e-mail.
                  </span>
                </li>
                <li>
                  <Certo />
                  <span>
                    Convida os professores e cria as turmas. Importar o mesmo
                    arquivo de novo não duplica ninguém.
                  </span>
                </li>
              </ul>
              <a className="ap-link" href="#/demonstracao">
                Fazer a demonstração guiada, com dados de exemplo
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Segurança */}
      <section className="ap-secao ap-seguranca" aria-labelledby="ap-seguranca">
        <div className="ap-faixa ap-seguranca-grade">
          <div>
            <h2 id="ap-seguranca">Dados de criança, tratados com cuidado</h2>
            <p className="ap-lead">
              A conferência das contas roda no próprio aparelho. O que vai para
              o servidor é o mínimo para a escola funcionar.
            </p>
          </div>
          <ul>
            {SEGURANCA.map((s) => (
              <li key={s.titulo}>
                {s.icone}
                <div>
                  <h3>{s.titulo}</h3>
                  <p>{s.texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Integrações */}
      <div className="ap-faixa">
        <p className="ap-integra">
          <span>Conversa com o que a escola já usa:</span>
          <span className="ap-integra-item">
            <Icone nome="planilha" tamanho={18} /> Planilha da secretaria{" "}
            <em className="ok">disponível</em>
          </span>
          <span className="ap-integra-item">
            <Icone nome="turma" tamanho={18} /> Google Sala de Aula{" "}
            <em>em construção</em>
          </span>
          <span className="ap-integra-item">
            <Icone nome="mapa" tamanho={18} /> Moodle <em>em construção</em>
          </span>
        </p>
      </div>

      {/* Sumário de problemas */}
      <section className="ap-secao" aria-labelledby="ap-praticar">
        <div className="ap-faixa">
          <h2 id="ap-praticar">
            Escolha um problema e tente errar de propósito
          </h2>
          <p className="ap-lead">
            Não precisa de conta. Resolva no caderno e veja a pergunta que
            aparece.
          </p>
          <ol className="sumario">
            {PROBLEMAS.map((p) => (
              <li key={p.id}>
                <a href={`#/caderno?problema=${encodeURIComponent(p.id)}`}>
                  <span className="sumario-tema">{p.tema}</span>
                  <span className="sumario-enunciado">{p.enunciado}</span>
                  <span className="sumario-ir">Resolver</span>
                </a>
              </li>
            ))}
            <li className="sumario-livre">
              <a href="#/caderno">
                <span className="sumario-tema">Problema seu</span>
                <span className="sumario-enunciado">
                  Escreva o enunciado que quiser e resolva do seu jeito.
                </span>
                <span className="sumario-ir">Abrir o caderno</span>
              </a>
            </li>
          </ol>
        </div>
      </section>

      {/* Chamada final */}
      <section className="ap-chamada" aria-labelledby="ap-chamada">
        <div className="ap-faixa">
          <h2 id="ap-chamada">Quer levar o caderno para a sua escola?</h2>
          <p className="ap-lead">
            Veja em poucos minutos como a direção, o professor e o aluno usam,
            com dados de exemplo.
          </p>
          <div className="ap-acoes">
            <a className="ap-botao ap-botao--ambar" href="#/demonstracao">
              Começar a demonstração guiada
            </a>
            <a className="ap-botao ap-botao--claro" href="#/aluno/entrar">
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
