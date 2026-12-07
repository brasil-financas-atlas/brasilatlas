import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Icone from "../caderno/Icone";
import { PROBLEMAS } from "../problemas";
import { Conceito } from "../conceitos/Conceito";
import { conceitoPorId } from "../conceitos/conceitos";
import CadernoEmAcao from "./CadernoEmAcao";
import { Contador, useRevelar } from "../movimento";
import "./inicio.css";

/*
 * Página de apresentação. Estrutura em faixas com contraste forte (azul-escuro, branco,
 * cinza-claro, azul) e, dentro delas, o caderno: contas escritas à mão pelo aluno e
 * correção a caneta vermelha. O único movimento que acontece sozinho, além do caderno da
 * abertura, é a correção da folha de erros quando ela aparece na tela.
 * O que ainda não existe fica marcado como "em construção".
 */

const ordem = (i: number) => ({ "--i": i }) as CSSProperties;

/** Liga a classe "corrigida" na folha quando ela entra na tela, uma vez só. */
function useCorrigirAoVer() {
  const folha = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = folha.current;
    if (!el) return;
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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
  <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/** Xis de caneta, com um círculo à mão em volta. */
const XisCaneta = () => (
  <svg className="fc-xis" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
    <path className="fc-circulo" pathLength={1} d="M20 4.5c9 0 15.5 6.4 15.5 15.2 0 8.9-7 15.6-15.8 15.6C11 35.3 4.5 28.6 4.6 20 4.7 11.6 10.8 5.2 19.5 4.3" />
    <path className="fc-traco" pathLength={1} d="M14 14l12 12M26 14L14 26" />
  </svg>
);

const Brilho = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" fill="currentColor" />
    <path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="currentColor" />
  </svg>
);

const MENU: [string, string][] = [
  ["#ap-publico", "Para quem é"],
  ["#ap-erros", "O que ele corrige"],
  ["#ap-assistente", "Assistente"],
  ["#ap-escola", "Para a escola"],
  ["#ap-seguranca", "Segurança"],
  ["#ap-praticar", "Problemas"],
  ["#ap-perguntas", "Perguntas"],
];

const ERROS: { titulo: string; texto: string; conta: ReactNode }[] = [
  { titulo: "o sinal não trocou", texto: "O −2 passou para o outro lado e continuou −2.", conta: <>5x − 3x = 8 <s>− 2</s></> },
  { titulo: "10% e depois 5% não é 15%", texto: "O segundo desconto é sobre o preço novo.", conta: <>250 · <s>0,85</s></> },
  { titulo: "a vírgula andou uma casa", texto: "O valor ficou dez vezes maior.", conta: <>R$ <s>24.200,00</s></> },
  { titulo: "arredondou cedo demais", texto: "Cortar casas no meio da conta muda os centavos do fim.", conta: <>1,01<sup>24</sup> ≈ <s>1,26</s></> },
  { titulo: "e o x = 0?", texto: "Dividir os dois lados por x fez uma solução sumir.", conta: <>x² = 3x, logo <s>x = 3</s></> },
  { titulo: "não volta na equação", texto: "O caderno testa a resposta no enunciado antes de aceitar.", conta: <>√(x + 2) = x, logo <s>x = −1</s></> },
];

const PUBLICO: { icone: ReactNode; titulo: string; texto: string; itens: string[]; acao: [string, string]; extra: [string, string] }[] = [
  {
    icone: <Icone nome="caderno" tamanho={26} />,
    titulo: "Aluno",
    texto: "Resolve no caderno e descobre sozinho onde errou.",
    itens: ["Correção linha por linha, com uma pergunta no lugar da resposta", "Cronograma da semana montado pelo assistente", "Explicação dos conceitos difíceis com um toque"],
    acao: ["#/caderno", "Abrir o caderno"],
    extra: ["#/aluno/entrar", "Entrar com meu código"],
  },
  {
    icone: <Icone nome="turma" tamanho={26} />,
    titulo: "Professor",
    texto: "Vê quem travou, em que linha e com qual erro.",
    itens: ["Atividades com problemas prontos ou escritos por você", "Painel da turma que se atualiza sozinho", "Retorno da turma e comentário sugerido para cada aluno"],
    acao: ["#/demonstracao", "Ver o painel de exemplo"],
    extra: ["#/escola", "Entrar na área da escola"],
  },
  {
    icone: <Icone nome="escola" tamanho={26} />,
    titulo: "Direção e secretaria",
    texto: "Coloca a escola inteira para usar no mesmo dia.",
    itens: ["Importa a planilha que a secretaria já tem", "Folha de códigos para imprimir: aluno sem e-mail", "Convites para professores e turmas organizadas"],
    acao: ["#/demonstracao", "Fazer a demonstração guiada"],
    extra: ["#ap-seguranca", "Como os dados são protegidos"],
  },
];

const PASSOS: [string, string][] = [
  ["O aluno escreve uma conta por linha", "Como no caderno de papel. Vale vírgula, R$, porcentagem e fração."],
  ["O caderno confere cada passo", "Cada linha é comparada com a anterior, com álgebra de verdade. A primeira que não segue recebe a marca."],
  ["Volta uma pergunta, não a resposta", "A dica aponta onde olhar. O aluno corrige, e a linha fica verde."],
];

const SEGURANCA: { icone: ReactNode; titulo: string; texto: string }[] = [
  { icone: <Icone nome="chave" tamanho={24} />, titulo: "Aluno sem e-mail", texto: "Criança entra com um código pessoal impresso. Nenhum endereço de aluno é pedido." },
  { icone: <Icone nome="escola" tamanho={24} />, titulo: "Cada escola separada", texto: "O próprio banco de dados impede que uma escola veja os dados de outra." },
  { icone: <Icone nome="relogio" tamanho={24} />, titulo: "Sessão que termina", texto: "No computador da escola, a sessão do aluno acaba no fim do dia." },
  { icone: <Icone nome="cadeado" tamanho={24} />, titulo: "Só entra quem foi convidado", texto: "Adultos entram por um link no e-mail, e só com convite da direção." },
];

const PERGUNTAS: [string, string][] = [
  ["Precisa instalar alguma coisa?", "Não. Funciona no navegador do celular, do computador ou do Chromebook da escola. A conferência roda no próprio aparelho, então continua rápida mesmo com internet fraca."],
  ["O caderno dá a resposta para o aluno?", "Nunca. Ele mostra a primeira linha errada e faz uma pergunta sobre aquele tipo de erro. A resposta certa do professor não vai para o aparelho do aluno."],
  ["O assistente usa inteligência artificial?", "Hoje o cronograma, o retorno da turma e o comentário sugerido são montados por regras, a partir dos dados do caderno, sem enviar nada para fora. A versão escrita pelo Claude, da Anthropic, entra quando a escola ligar esse recurso."],
  ["E a correção das contas, também é inteligência artificial?", "Não. A conferência é feita com álgebra (a mesma matemática de uma calculadora científica), por isso ela prova o erro em vez de adivinhar."],
  ["Quanto custa?", "O caderno para praticar é grátis e não pede cadastro. Para usar com turmas, a escola é cadastrada pela nossa equipe; a demonstração guiada mostra tudo o que ela recebe."],
  ["Funciona com o Google Sala de Aula e o Moodle?", "A importação pela planilha da secretaria já funciona. Google Sala de Aula e Moodle estão em construção."],
];

/* Painel em miniatura: alunos fictícios, as mesmas cores do painel de verdade. */
type Celula = "conferida" | "travou" | "fazendo" | "nao_comecou";
const PAINEL: { nome: string; q: [Celula, string?][] }[] = [
  { nome: "Ana", q: [["conferida"], ["conferida"], ["fazendo"]] },
  { nome: "Bruno", q: [["conferida"], ["travou", "sinal"], ["nao_comecou"]] },
  { nome: "Carla", q: [["conferida"], ["conferida"], ["conferida"]] },
  { nome: "Davi", q: [["travou", "porcentagem"], ["nao_comecou"], ["nao_comecou"]] },
  { nome: "Elisa", q: [["conferida"], ["travou", "sinal"], ["nao_comecou"]] },
];
const ROTULO: Record<Celula, string> = { conferida: "conferida", travou: "travou", fazendo: "fazendo", nao_comecou: "não começou" };

const CODIGOS = [
  ["Ana Souza", "K4P9-7RXH"],
  ["Bruno Lima", "T3WC-9MFA"],
  ["Carla Dias", "QH7E-4DNU"],
  ["Davi Rocha", "M8ZB-2KTE"],
  ["Elisa Nunes", "R6JD-5XWP"],
  ["Fábio Melo", "W2HN-8QCL"],
];

type Filtro = "todos" | "basicos" | "desafios";

function Termo({ id, children }: { id: string; children: ReactNode }) {
  const c = conceitoPorId(id);
  return c ? <Conceito conceito={c}>{children}</Conceito> : <>{children}</>;
}

export default function InicioPage() {
  const folha = useCorrigirAoVer();
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const problemas = PROBLEMAS.filter((p) => (filtro === "todos" ? true : filtro === "desafios" ? p.nivel === "desafio" : p.nivel !== "desafio"));
  const desafios = PROBLEMAS.filter((p) => p.nivel === "desafio").length;
  const raiz = useRevelar<HTMLDivElement>([filtro]);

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
      {/* Abertura */}
      <section className="ap-abertura" aria-labelledby="ap-titulo">
        <div className="ap-faixa">
          <div className="ap-abertura-texto">
            <span className="ap-selo">
              <i aria-hidden="true" />
              Matemática e educação financeira para a escola
            </span>
            <h1 id="ap-titulo">O caderno que acha o erro sem dar a resposta.</h1>
            <p className="ap-lead">
              O aluno resolve uma conta por linha. O caderno confere cada passo, marca a primeira linha errada e devolve
              uma pergunta. Quem acha o erro é o aluno.
            </p>
            <div className="ap-acoes">
              <a className="ap-botao ap-botao--ambar" href="#/caderno?problema=equacao-1">
                Abrir o caderno
                <Icone nome="seta" />
              </a>
              <a className="ap-botao ap-botao--claro" href="#/demonstracao">
                Ver a área da escola
              </a>
              <a className="ap-botao ap-botao--fantasma" href="#/aluno/entrar">
                Sou aluno
              </a>
            </div>
            <ul className="ap-garantias">
              <li>
                <Certo />
                Grátis para praticar
              </li>
              <li>
                <Certo />
                Sem cadastro
              </li>
              <li>
                <Certo />
                Celular ou computador
              </li>
            </ul>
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

      {/* Menu da página */}
      <nav className="ap-menu" aria-label="Seções da página">
        <div className="ap-faixa">
          <ul>
            {MENU.map(([href, nome]) => (
              <li key={href}>
                <a href={href}>{nome}</a>
              </li>
            ))}
          </ul>
          <a className="ap-botao ap-botao--azul ap-botao--pequeno" href="#/demonstracao">
            Demonstração
          </a>
        </div>
      </nav>

      {/* Números */}
      <div className="ap-faixa">
        <dl className="ap-numeros">
          <div>
            <dt>
              <Contador valor={10} />
            </dt>
            <dd>tipos de erro reconhecidos</dd>
          </div>
          <div>
            <dt>1ª</dt>
            <dd>linha errada apontada, não só a resposta</dd>
          </div>
          <div>
            <dt>
              <Contador valor={PROBLEMAS.length} />
            </dt>
            <dd>problemas prontos, {desafios} de desafio</dd>
          </div>
          <div>
            <dt>0</dt>
            <dd>e-mails de aluno pedidos</dd>
          </div>
        </dl>
      </div>

      {/* Para quem é */}
      <section className="ap-secao" id="ap-publico" aria-labelledby="ap-publico-titulo">
        <div className="ap-faixa">
          <h2 tabIndex={-1} id="ap-publico-titulo">Um caderno, três jeitos de usar</h2>
          <p className="ap-lead">Cada pessoa da escola tem a sua área. Escolha por onde começar.</p>
          <div className="ap-publico">
            {PUBLICO.map((p, i) => (
              <article key={p.titulo} className={`ap-publico-cartao ap-publico-cartao--${i} revelar`}>
                <span className="ap-icone">{p.icone}</span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
                <ul className="ap-lista">
                  {p.itens.map((t) => (
                    <li key={t}>
                      <Certo />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
                <div className="ap-publico-acoes">
                  <a className="ap-botao ap-botao--azul" href={p.acao[0]}>
                    {p.acao[1]}
                  </a>
                  <a className="ap-link" href={p.extra[0]}>
                    {p.extra[1]}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* A folha corrigida */}
      <section className="ap-secao ap-secao--clara" aria-labelledby="ap-erros">
        <div className="ap-faixa">
          <h2 tabIndex={-1} id="ap-erros">Ele não diz só "errado". Diz onde, e que tipo de erro foi.</h2>
          <p className="ap-lead">
            A conferência usa álgebra, passo a passo. Por isso o caderno sabe o que aconteceu na linha e escolhe a
            pergunta certa para aquele erro. Seis dos erros que ele reconhece:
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
          <div className="ap-acoes">
            <a className="ap-botao ap-botao--azul" href="#/caderno?problema=desconto-sucessivo">
              Tentar errar de propósito
            </a>
            <a className="ap-botao ap-botao--contorno" href="#ap-praticar">
              Ver todos os problemas
            </a>
          </div>
        </div>
      </section>

      {/* Assistente */}
      <section className="ap-secao" id="ap-assistente" aria-labelledby="ap-assistente-titulo">
        <div className="ap-faixa">
          <span className="ap-selo-assistente">
            <Brilho />
            Assistente
          </span>
          <h2 tabIndex={-1} id="ap-assistente-titulo">Um assistente para o aluno e para o professor</h2>
          <p className="ap-lead">
            Ele lê o que a turma fez no caderno e transforma em plano de estudo, retorno para a aula e explicação na
            hora da dúvida.
          </p>
          <div className="ap-assist">
            <article className="ap-assist-cartao revelar">
              <h3>Cronograma da semana</h3>
              <p>O aluno diz quanto tempo tem por dia. O assistente divide as questões até o prazo, com um dia de folga.</p>
              <ol className="ap-mini-semana" aria-label="Exemplo de cronograma">
                <li className="hoje">
                  <b>Hoje</b>
                  <span>Juros: questões 1 e 2</span>
                </li>
                <li>
                  <b>Amanhã</b>
                  <span>Juros: questão 3</span>
                </li>
                <li className="desafio">
                  <b>Quinta</b>
                  <span>Desafio: tabela Price</span>
                </li>
              </ol>
              <a className="ap-link" href="#/demonstracao">
                Ver o cronograma do aluno de exemplo
              </a>
            </article>
            <article className="ap-assist-cartao revelar">
              <h3>Retorno da turma</h3>
              <p>Depois da atividade, o professor recebe o que revisar, quem chamar para conversar e uma mensagem pronta.</p>
              <div className="ap-mini-retorno" aria-label="Exemplo de retorno">
                <p>
                  <b>Revisar:</b> sinal ao mudar de lado (questão 3). 2 alunos travaram.
                </p>
                <p className="chamar">
                  <b>Chamar:</b> Bruno, Elisa
                </p>
              </div>
              <a className="ap-link" href="#/demonstracao">
                Ver o painel com o retorno
              </a>
            </article>
            <article className="ap-assist-cartao revelar">
              <h3>Conceito na hora da dúvida</h3>
              <p>
                Palavras difíceis nos problemas viram um link. Experimente aqui: o que é{" "}
                <Termo id="tabela-price">tabela Price</Termo>, <Termo id="taxa-equivalente">taxa equivalente</Termo> ou{" "}
                <Termo id="rendimento-real">rendimento real</Termo>?
              </p>
              <p className="ap-assist-nota">Cada explicação traz a fórmula e um exemplo com números.</p>
              <a className="ap-link" href="#/caderno?problema=parcela-price">
                Abrir um desafio com explicação
              </a>
            </article>
            <article className="ap-assist-cartao revelar">
              <h3>Comentário para cada aluno</h3>
              <p>Na resolução de um aluno, o professor recebe um comentário sugerido, que edita e copia.</p>
              <blockquote className="ap-mini-comentario">
                Bruno, na questão 2, olhe de novo a linha 3: o caderno apontou sinal ao mudar de lado.
              </blockquote>
              <a className="ap-link" href="#/demonstracao">
                Ver na resolução de exemplo
              </a>
            </article>
          </div>
          <p className="ap-assist-aviso">
            Hoje o assistente funciona por regras, no próprio aparelho, a partir dos dados do caderno. A versão escrita
            pelo Claude, a inteligência artificial da Anthropic, entra quando a escola ligar esse recurso.
          </p>
        </div>
      </section>

      {/* Como funciona */}
      <section className="ap-secao ap-secao--clara" aria-labelledby="ap-como">
        <div className="ap-faixa">
          <h2 tabIndex={-1} id="ap-como">Do enunciado à resposta conferida</h2>
          <ol className="ap-passos">
            {PASSOS.map(([t, p], i) => (
              <li key={t} className="revelar">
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
      <section className="ap-secao" id="ap-escola" aria-labelledby="ap-escola-titulo">
        <div className="ap-faixa">
          <h2 tabIndex={-1} id="ap-escola-titulo">Pronto para a sala de aula no mesmo dia</h2>
          <p className="ap-lead">A secretaria importa a planilha que já tem. O professor imprime uma folha. A turma começa a resolver.</p>

          <div className="ap-par revelar">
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
                  <span>Monta a atividade com problemas prontos ou escritos por ele, e marca a resposta certa, que só ele vê.</span>
                </li>
                <li>
                  <Certo />
                  <span>Vê no painel quem travou, em que questão e com qual erro, sem esperar a prova.</span>
                </li>
                <li>
                  <Certo />
                  <span>Abre a resolução de um aluno linha por linha, com as dicas que ele viu.</span>
                </li>
              </ul>
              <div className="ap-acoes">
                <a className="ap-botao ap-botao--azul" href="#/demonstracao">
                  Abrir o painel de exemplo
                </a>
              </div>
            </div>
          </div>

          <div className="ap-par ap-par--invertido revelar">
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
                  <span>Importa a planilha da secretaria (do Excel ou do Google Planilhas), com prévia antes de gravar.</span>
                </li>
                <li>
                  <Certo />
                  <span>Gera a folha de códigos da turma, um recorte por aluno. Criança não precisa de e-mail.</span>
                </li>
                <li>
                  <Certo />
                  <span>Convida os professores e cria as turmas. Importar o mesmo arquivo de novo não duplica ninguém.</span>
                </li>
              </ul>
              <div className="ap-acoes">
                <a className="ap-botao ap-botao--azul" href="#/demonstracao">
                  Fazer a demonstração guiada
                </a>
                <a className="ap-botao ap-botao--contorno" href="#/escola">
                  Entrar na área da escola
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Segurança */}
      <section className="ap-secao ap-seguranca" id="ap-seguranca" aria-labelledby="ap-seguranca-titulo">
        <div className="ap-faixa">
          <h2 tabIndex={-1} id="ap-seguranca-titulo">Dados de criança, tratados com cuidado</h2>
          <p className="ap-lead">
            A conferência das contas roda no próprio aparelho. O que vai para o servidor é o mínimo para a escola
            funcionar.
          </p>
          <ul className="ap-seguranca-grade">
            {SEGURANCA.map((s) => (
              <li key={s.titulo} className="revelar">
                {s.icone}
                <h3>{s.titulo}</h3>
                <p>{s.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Integrações */}
      <section className="ap-secao ap-secao--clara ap-secao--curta" aria-labelledby="ap-integracoes">
        <div className="ap-faixa">
          <h2 tabIndex={-1} id="ap-integracoes">Conversa com o que a escola já usa</h2>
          <div className="ap-integracoes">
            {[
              { icone: <Icone nome="planilha" tamanho={22} />, nome: "Planilha da secretaria", situacao: "Disponível", ok: true },
              { icone: <Icone nome="turma" tamanho={22} />, nome: "Google Sala de Aula", situacao: "Em construção", ok: false },
              { icone: <Icone nome="mapa" tamanho={22} />, nome: "Moodle", situacao: "Em construção", ok: false },
            ].map((x) => (
              <div key={x.nome} className="ap-integracao revelar">
                <span className="ap-icone">{x.icone}</span>
                <div>
                  <strong>{x.nome}</strong>
                  <em className={x.ok ? "ok" : undefined}>{x.situacao}</em>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Problemas */}
      <section className="ap-secao" id="ap-praticar" aria-labelledby="ap-praticar-titulo">
        <div className="ap-faixa">
          <div className="ap-cabeca">
            <div>
              <h2 tabIndex={-1} id="ap-praticar-titulo">Escolha um problema e tente errar de propósito</h2>
              <p className="ap-lead">Não precisa de conta. Resolva no caderno e veja a pergunta que aparece.</p>
            </div>
            <div className="ap-filtro" role="group" aria-label="Mostrar problemas">
              {(
                [
                  ["todos", `Todos (${PROBLEMAS.length})`],
                  ["basicos", `Básicos (${PROBLEMAS.length - desafios})`],
                  ["desafios", `Desafios (${desafios})`],
                ] as [Filtro, string][]
              ).map(([f, nome]) => (
                <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro(f)}>
                  {nome}
                </button>
              ))}
            </div>
          </div>
          <ul className="ap-problemas">
            {problemas.map((p) => (
              <li key={p.id} className="revelar">
                <a href={`#/caderno?problema=${encodeURIComponent(p.id)}`} className={p.nivel === "desafio" ? "desafio" : undefined}>
                  <span className="tema">
                    {p.tema}
                    {p.nivel === "desafio" && <span className="caderno-desafio">Desafio</span>}
                  </span>
                  <span className="enunciado">{p.enunciado}</span>
                  <span className="abrir">
                    Resolver
                    <Icone nome="seta" tamanho={16} />
                  </span>
                </a>
              </li>
            ))}
            <li className="livre revelar">
              <a href="#/caderno">
                <span className="tema">Problema seu</span>
                <span className="enunciado">Escreva o enunciado que quiser e resolva do seu jeito.</span>
                <span className="abrir">
                  Abrir o caderno
                  <Icone nome="seta" tamanho={16} />
                </span>
              </a>
            </li>
          </ul>
          <p className="ap-mais-problemas">
            <a className="ap-botao ap-botao--contorno" href="#/problemas">
              Abrir o banco completo, com busca e temas
              <Icone nome="seta" tamanho={18} />
            </a>
            <a className="ap-botao ap-botao--fantasma-escuro" href="#/conceitos">
              Guia de conceitos
            </a>
          </p>
        </div>
      </section>

      {/* Perguntas */}
      <section className="ap-secao ap-secao--clara" id="ap-perguntas" aria-labelledby="ap-perguntas-titulo">
        <div className="ap-faixa ap-perguntas-grade">
          <div>
            <h2 tabIndex={-1} id="ap-perguntas-titulo">Perguntas frequentes</h2>
            <p className="ap-lead">O que diretores e professores mais perguntam antes de começar.</p>
            <div className="ap-acoes">
              <a className="ap-botao ap-botao--azul" href="#/demonstracao">
                Ver na prática
              </a>
            </div>
          </div>
          <div className="ap-perguntas">
            {PERGUNTAS.map(([q, r]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Chamada final */}
      <section className="ap-chamada" aria-labelledby="ap-chamada">
        <div className="ap-faixa">
          <h2 tabIndex={-1} id="ap-chamada">Quer levar o caderno para a sua escola?</h2>
          <p className="ap-lead">Veja em poucos minutos como a direção, o professor e o aluno usam, com dados de exemplo.</p>
          <div className="ap-acoes">
            <a className="ap-botao ap-botao--ambar" href="#/demonstracao">
              Começar a demonstração guiada
              <Icone nome="seta" />
            </a>
            <a className="ap-botao ap-botao--claro" href="#/caderno">
              Abrir o caderno
            </a>
            <a className="ap-botao ap-botao--fantasma" href="#/aluno/entrar">
              Sou aluno
            </a>
          </div>
        </div>
      </section>

      <footer className="ap-rodape">
        <div className="ap-faixa ap-rodape-grade">
          <div>
            <span className="ap-rodape-marca">
              <img src="/simbolo.svg" alt="" width="24" height="24" />
              Brasil Atlas
            </span>
            <p>Matemática e educação financeira para a escola pública.</p>
          </div>
          <nav aria-label="Caderno">
            <strong>Caderno</strong>
            <a href="#/caderno">Abrir o caderno</a>
            <a href="#/problemas">Banco de problemas</a>
            <a href="#/conceitos">Guia de conceitos</a>
            <a href="#ap-erros">Erros que ele corrige</a>
          </nav>
          <nav aria-label="Escola">
            <strong>Escola</strong>
            <a href="#/demonstracao">Demonstração guiada</a>
            <a href="#/escola">Área da escola</a>
            <a href="#/aluno/entrar">Entrada do aluno</a>
          </nav>
          <nav aria-label="Sobre">
            <strong>Sobre</strong>
            <a href="#ap-seguranca">Segurança e dados</a>
            <a href="#ap-assistente">Assistente</a>
            <a href="#ap-perguntas">Perguntas frequentes</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
