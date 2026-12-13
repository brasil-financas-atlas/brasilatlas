import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import type { AcaoDiagrama, IdDiagrama } from "../../../../api/src/obecon/diagramas";
import type { AulaObecon, Bloco, Exercicio, Letra } from "../../../../api/src/obecon/tipos";
import IAguara from "../../design/IAguara";
import { carregarKatex } from "../../katex";
import ChatFlutuante from "../ChatFlutuante";
import Diagrama from "../diagramas/Diagrama";
import { estadoIAAula, pedirIAAula, type EstadoIAAula } from "./ia";
import "./aula-rica.css";

/* Aula OBECON: texto com fórmulas, desenhos interativos, exercícios e as três ajudas do IAguará. */

/* ---------- Texto ---------- */

export function Tex({ tex, bloco = false }: { tex: string; bloco?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let ativo = true;
    void carregarKatex().then((katex) => {
      if (!ativo || !ref.current) return;
      katex.render(tex, ref.current, { displayMode: bloco, throwOnError: false, strict: "ignore", trust: false });
    });
    return () => {
      ativo = false;
    };
  }, [tex, bloco]);
  return (
    <span ref={ref} className={bloco ? "rica-tex rica-tex--bloco" : "rica-tex"} aria-label={tex} role="math">
      {tex}
    </span>
  );
}

/** Marcação mínima: **negrito**, *itálico* e $TeX$. Sem HTML. "R$" é dinheiro, não abre fórmula. */
export function partesDoTexto(bruto: string): { tipo: "texto" | "negrito" | "italico" | "tex"; v: string }[] {
  const MOEDA = "\u0001";
  const texto = bruto.replace(/R\$/g, `R${MOEDA}`);
  const partes: { tipo: "texto" | "negrito" | "italico" | "tex"; v: string }[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*|\$([^$]+)\$/g;
  let ultimo = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    if (m.index > ultimo) partes.push({ tipo: "texto", v: texto.slice(ultimo, m.index) });
    if (m[1] !== undefined) partes.push({ tipo: "negrito", v: m[1] });
    else if (m[2] !== undefined) partes.push({ tipo: "italico", v: m[2] });
    else partes.push({ tipo: "tex", v: m[3]! });
    ultimo = re.lastIndex;
  }
  if (ultimo < texto.length) partes.push({ tipo: "texto", v: texto.slice(ultimo) });
  return partes.map((p) => ({ ...p, v: p.v.split(MOEDA).join("$") }));
}

export function Rico({ texto }: { texto: string }) {
  return (
    <>
      {partesDoTexto(texto).map((p, i) =>
        p.tipo === "negrito" ? (
          <strong key={i}>{p.v}</strong>
        ) : p.tipo === "italico" ? (
          <em key={i}>{p.v}</em>
        ) : p.tipo === "tex" ? (
          <Tex key={i} tex={p.v} />
        ) : (
          <Fragment key={i}>{p.v}</Fragment>
        ),
      )}
    </>
  );
}

const ROTULO_QUADRO = { ideia: "Guarde isto", exemplo: "Exemplo", cuidado: "Cuidado", obecon: "Na OBECON", historia: "História" } as const;

/** "Pare e pense": pergunta rápida no meio da aula, para não ler um bloco enorme sem pensar. */
function Pare({ b }: { b: Extract<Bloco, { tipo: "pare" }> }) {
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const op = escolhida === null ? null : b.opcoes[escolhida]!;
  return (
    <aside className="rica-pare" aria-label="Pare e pense">
      <p className="rica-pare__tipo">Pare e pense</p>
      <p className="rica-pare__pergunta">
        <Rico texto={b.pergunta} />
      </p>
      <div className="rica-pare__opcoes">
        {b.opcoes.map((o, i) => (
          <button
            key={i}
            type="button"
            className={`rica-pare__opcao${escolhida === i ? (o.certa ? " rica-pare__opcao--certa" : " rica-pare__opcao--errada") : ""}`}
            aria-pressed={escolhida === i}
            onClick={() => setEscolhida(i)}
          >
            <Rico texto={o.texto} />
          </button>
        ))}
      </div>
      <p className="rica-pare__retorno" aria-live="polite">
        {op && (
          <>
            <strong>{op.certa ? "Isso. " : "Ainda não. "}</strong>
            <Rico texto={op.porQue} />
          </>
        )}
      </p>
    </aside>
  );
}

function BlocoView({ b }: { b: Bloco }) {
  switch (b.tipo) {
    case "pare":
      return <Pare b={b} />;
    case "p":
      return (
        <p>
          <Rico texto={b.texto} />
        </p>
      );
    case "lista": {
      const Tag = b.numerada ? "ol" : "ul";
      return (
        <Tag>
          {b.itens.map((t, i) => (
            <li key={i}>
              <Rico texto={t} />
            </li>
          ))}
        </Tag>
      );
    }
    case "quadro":
      return (
        <aside className={`rica-quadro rica-quadro--${b.estilo}`}>
          <p className="rica-quadro__tipo">{ROTULO_QUADRO[b.estilo]}</p>
          <p className="rica-quadro__titulo">{b.titulo}</p>
          {b.texto.map((t, i) => (
            <p key={i}>
              <Rico texto={t} />
            </p>
          ))}
        </aside>
      );
    case "formula":
      return (
        <div className="rica-formula">
          <Tex tex={b.tex} bloco />
          {b.legenda && (
            <p className="rica-formula__legenda">
              <Rico texto={b.legenda} />
            </p>
          )}
        </div>
      );
    case "tabela":
      return (
        <div className="rica-tabela">
          <table>
            {b.legenda && <caption>{b.legenda}</caption>}
            <thead>
              <tr>
                {b.cabecalho.map((c) => (
                  <th key={c} scope="col">
                    <Rico texto={c} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.linhas.map((l, i) => (
                <tr key={i}>
                  {l.map((c, k) =>
                    k === 0 ? (
                      <th key={k} scope="row">
                        <Rico texto={c} />
                      </th>
                    ) : (
                      <td key={k}>
                        <Rico texto={c} />
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "diagrama":
      return <Diagrama id={b.diagrama} acao={b.acao} titulo={b.titulo} legenda={<Rico texto={b.legenda} />} />;
    case "passos":
      return (
        <div className="rica-passos">
          <p className="rica-passos__titulo">{b.titulo}</p>
          <ol>
            {b.passos.map((p, i) => (
              <li key={i}>
                <Rico texto={p.texto} />
                {p.tex && <Tex tex={p.tex} bloco />}
              </li>
            ))}
          </ol>
        </div>
      );
  }
}

/* ---------- Ajuda do IAguará ---------- */

function useEstadoIA() {
  const [estado, setEstado] = useState<EstadoIAAula | null>(null);
  useEffect(() => {
    let ativo = true;
    void estadoIAAula().then((e) => ativo && setEstado(e));
    return () => {
      ativo = false;
    };
  }, []);
  return estado;
}

function AvisoSemIA({ estado }: { estado: EstadoIAAula | null }) {
  if (estado === null) return <p className="rica-aviso-ia">Vendo se o IAguará está por aqui...</p>;
  if (estado === "ligada") return null;
  if (estado === "sem_ano") {
    return (
      <p className="rica-aviso-ia">
        Para conversar com o IAguará, responda antes às perguntas de <a href="#/comecar">Começar</a>. Ele precisa saber o seu ano.
      </p>
    );
  }
  const texto =
    estado === "ano_sem_ia"
      ? "Do 6º ao 9º ano, a conversa com a IA só acontece em atividade aberta pelo professor. Aqui você vê a explicação pronta."
      : "O IAguará está sem IA agora. Você vê a explicação pronta da equipe.";
  return <p className="rica-aviso-ia">{texto}</p>;
}

const LINHA_IA = "O IAguará usa inteligência artificial. Ela pode errar: confira com o texto da aula.";

/* Exercícios */

function ExercicioView({ ex, n, estadoIA }: { ex: Exercicio; n: number; estadoIA: EstadoIAAula | null }) {
  const [tentativas, setTentativas] = useState<Letra[]>([]);
  const [porque, setPorque] = useState("");
  const [ia, setIa] = useState<{ carregando: boolean; texto: string | null }>({ carregando: false, texto: null });
  const ultima = tentativas[tentativas.length - 1];
  const acertou = ultima === ex.correta;
  const mostrarResolucao = acertou || tentativas.length >= 2;
  const alt = (l: Letra) => ex.alternativas.find((a) => a.letra === l)!;

  async function explicar() {
    if (!ultima) return;
    setIa({ carregando: true, texto: null });
    const r = await pedirIAAula({ tipo: "erro", exercicioId: ex.id, escolhida: ultima, texto: porque.trim() });
    setIa({ carregando: false, texto: r?.resposta ?? alt(ultima).porQue });
  }

  return (
    <li className="rica-exercicio">
      <p className="rica-exercicio__numero">Questão {n}</p>
      {ex.enunciado.map((t, i) => (
        <p key={i}>
          <Rico texto={t} />
        </p>
      ))}
      <div className="rica-alternativas" role="group" aria-label={`Alternativas da questão ${n}`}>
        {ex.alternativas.map((a) => {
          const marcada = tentativas.includes(a.letra);
          const estado = marcada ? (a.letra === ex.correta ? "certa" : "errada") : "";
          return (
            <button
              key={a.letra}
              type="button"
              className={`rica-alternativa${estado ? ` rica-alternativa--${estado}` : ""}`}
              aria-pressed={marcada}
              disabled={acertou || marcada || tentativas.length >= 2}
              onClick={() => {
                setTentativas((t) => [...t, a.letra]);
                setIa({ carregando: false, texto: null });
              }}
            >
              <span className="rica-alternativa__letra">{a.letra}</span>
              <span>
                <Rico texto={a.texto} />
              </span>
            </button>
          );
        })}
      </div>

      <div aria-live="polite">
        {ultima && acertou && (
          <p className="rica-retorno rica-retorno--certo">
            <Rico texto={alt(ultima).porQue} />
          </p>
        )}
        {ultima && !acertou && (
          <div className="rica-retorno rica-retorno--errado">
            <p>
              <strong>A {ultima} não é a melhor.</strong>{" "}
              {tentativas.length < 2 ? "Tente outra. Se quiser, peça ao IAguará para explicar o que pesou na sua escolha." : ""}
            </p>
            {estadoIA === "ligada" ? (
              ia.texto ? (
                <div className="rica-fala">
                  <IAguara expressao="pensando" tamanho={44} />
                  <div>
                    <p>{ia.texto}</p>
                    <p className="rica-fala__nota">{LINHA_IA}</p>
                  </div>
                </div>
              ) : (
                <div className="rica-explicar">
                  <label>
                    Por que você escolheu a {ultima}? (opcional)
                    <input value={porque} maxLength={300} onChange={(e) => setPorque(e.target.value)} placeholder="Ex.: achei que o imposto ficava todo com o comprador" />
                  </label>
                  <button type="button" className="bt bt--secundario" onClick={explicar} disabled={ia.carregando}>
                    {ia.carregando ? "O IAguará está pensando..." : "Explicar o meu erro"}
                  </button>
                </div>
              )
            ) : (
              <p>
                <Rico texto={alt(ultima).porQue} />
              </p>
            )}
          </div>
        )}
      </div>

      {mostrarResolucao && (
        <details className="rica-resolucao" open={acertou ? undefined : true}>
          <summary>Resolução comentada (resposta: {ex.correta})</summary>
          {ex.resolucao.map((t, i) => (
            <p key={i}>
              <Rico texto={t} />
            </p>
          ))}
        </details>
      )}
    </li>
  );
}

/* Economia no seu dia */

const EXEMPLOS_DIA = [
  "O preço do ovo subiu muito este mês",
  "O governo quer tabelar o preço do gás de cozinha",
  "A prefeitura vai cobrar uma taxa de quem joga lixo no rio",
];

function EconomiaNoDia({ aula, estadoIA }: { aula: AulaObecon; estadoIA: EstadoIAAula | null }) {
  const [texto, setTexto] = useState("");
  const [r, setR] = useState<{ resposta: string; diagrama: IdDiagrama | null; acao: AcaoDiagrama | null } | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const ligada = estadoIA === "ligada";

  async function enviar(t: string) {
    if (!t.trim()) return;
    setCarregando(true);
    setFalhou(false);
    const resp = await pedirIAAula({ tipo: "no-dia", aulaId: aula.id, texto: t.trim() });
    setCarregando(false);
    if (resp) setR(resp);
    else setFalhou(true);
  }

  return (
    <section className="rica-dia" aria-labelledby={`dia-${aula.id}`}>
      <div className="rica-dia__topo">
        <IAguara expressao="atento" tamanho={64} />
        <div>
          <h2 id={`dia-${aula.id}`}>Economia no seu dia</h2>
          <p>Conte uma notícia ou algo que você viu acontecer. O IAguará explica com o que você aprendeu e mexe no desenho para mostrar.</p>
        </div>
      </div>
      <AvisoSemIA estado={estadoIA} />
      {ligada && (
        <>
          <form
            className="rica-dia__form"
            onSubmit={(e) => {
              e.preventDefault();
              void enviar(texto);
            }}
          >
            <label className="visualmente-oculto" htmlFor={`dia-texto-${aula.id}`}>
              O que aconteceu?
            </label>
            <textarea
              id={`dia-texto-${aula.id}`}
              value={texto}
              maxLength={300}
              rows={2}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Ex.: o preço do ovo subiu muito este mês"
            />
            <button type="submit" className="bt" disabled={carregando || !texto.trim()}>
              {carregando ? "Pensando..." : "Explicar"}
            </button>
          </form>
          <div className="rica-dia__exemplos">
            {EXEMPLOS_DIA.map((ex) => (
              <button
                key={ex}
                type="button"
                className="rica-chip"
                onClick={() => {
                  setTexto(ex);
                  void enviar(ex);
                }}
                disabled={carregando}
              >
                {ex}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {falhou && <p className="rica-aviso-ia">O IAguará não conseguiu responder agora. Tente de novo daqui a pouco.</p>}
            {r && (
              <>
                <div className="rica-fala">
                  <IAguara expressao="comemorando" tamanho={44} />
                  <div>
                    <p>{r.resposta}</p>
                    <p className="rica-fala__nota">{LINHA_IA}</p>
                  </div>
                </div>
                {r.diagrama && (
                  <Diagrama
                    key={`${r.diagrama}-${r.acao}-${r.resposta.length}`}
                    id={r.diagrama}
                    acao={r.acao ?? undefined}
                    titulo="O desenho que o IAguará escolheu"
                    destaque="O IAguará deixou o desenho nesta situação. Mexa você também."
                  />
                )}
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/* Dúvida socrática */

function Duvida({ aula, estadoIA }: { aula: AulaObecon; estadoIA: EstadoIAAula | null }) {
  const [conversa, setConversa] = useState<{ de: "aluno" | "iaguara"; texto: string }[]>([]);
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [desenho, setDesenho] = useState<{ diagrama: IdDiagrama; acao: AcaoDiagrama | null } | null>(null);
  async function enviar() {
    const pergunta = texto.trim();
    if (!pergunta) return;
    const antes = conversa;
    setConversa([...antes, { de: "aluno", texto: pergunta }]);
    setTexto("");
    setCarregando(true);
    const r = await pedirIAAula({ tipo: "duvida", aulaId: aula.id, texto: pergunta, conversa: antes.slice(-6) });
    setCarregando(false);
    setConversa((c) => [
      ...c,
      { de: "iaguara", texto: r?.resposta ?? "Não consegui responder agora. Releia a seção mais próxima da sua dúvida e tente perguntar de novo daqui a pouco." },
    ]);
    if (r?.diagrama) setDesenho({ diagrama: r.diagrama, acao: r.acao });
  }

  return (
    <ChatFlutuante>
      <section className="rica-duvida" aria-label="Conversa sobre esta aula">
        {estadoIA === "ligada" ? (
          <>
            <p>Pergunte sobre esta aula. O IAguará responde com pistas e perguntas, para você chegar lá.</p>
            {conversa.length > 0 && (
              <ol className="rica-conversa" aria-live="polite">
                {conversa.map((t, i) => (
                  <li key={i} className={`rica-conversa__fala rica-conversa__fala--${t.de}`}>
                    <span className="visualmente-oculto">{t.de === "aluno" ? "Você:" : "IAguará:"}</span>
                    {t.texto}
                  </li>
                ))}
                {carregando && <li className="rica-conversa__fala rica-conversa__fala--iaguara">Pensando...</li>}
              </ol>
            )}
            {desenho && (
              <Diagrama key={`${desenho.diagrama}-${desenho.acao}`} id={desenho.diagrama} acao={desenho.acao ?? undefined} titulo="Desenho para a sua dúvida" />
            )}
            <form
              className="rica-dia__form"
              onSubmit={(e) => {
                e.preventDefault();
                void enviar();
              }}
            >
              <label className="visualmente-oculto" htmlFor={`duvida-texto-${aula.id}`}>
                Sua dúvida
              </label>
              <textarea
                id={`duvida-texto-${aula.id}`}
                value={texto}
                maxLength={300}
                rows={2}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Ex.: por que o peso morto é um triângulo?"
              />
              <button type="submit" className="bt bt--secundario" disabled={carregando || !texto.trim() || conversa.length >= 12}>
                Perguntar
              </button>
            </form>
            <p className="rica-fala__nota">{LINHA_IA}</p>
          </>
        ) : (
          <AvisoSemIA estado={estadoIA} />
        )}
      </section>
    </ChatFlutuante>
  );
}

/* ---------- Aula inteira ---------- */

export default function AulaRica({ aula, rodape }: { aula: AulaObecon; rodape?: ReactNode }) {
  const estadoIA = useEstadoIA();
  const obecon = aula.id.startsWith("eco-");
  const tituloTreino = obecon ? "Treine no estilo OBECON" : "Treine";
  return (
    <div className="rica">
      <p className="rica-chamada">
        <Rico texto={aula.chamada} />
      </p>
      <nav className="rica-sumario" aria-label="Nesta aula">
        <p>Nesta aula</p>
        <ol>
          {aula.secoes.map((s, i) => (
            <li key={s.titulo}>
              <a href={`#/trilhas/aula?id=${aula.id}&t=obecon&secao=${i}`} onClick={(e) => {
                e.preventDefault();
                document.getElementById(`secao-${aula.id}-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}>
                {s.titulo}
              </a>
            </li>
          ))}
          <li>
            <a href={`#/trilhas/aula?id=${aula.id}&t=obecon`} onClick={(e) => {
              e.preventDefault();
              document.getElementById(`treino-${aula.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}>
              {tituloTreino}
            </a>
          </li>
        </ol>
      </nav>

      {aula.secoes.map((s, i) => (
        <section key={s.titulo} className="rica-secao" id={`secao-${aula.id}-${i}`}>
          <h2>{s.titulo}</h2>
          {s.blocos.map((b, k) => (
            <BlocoView key={k} b={b} />
          ))}
        </section>
      ))}

      <section className="rica-secao" id={`treino-${aula.id}`} aria-labelledby={`treino-t-${aula.id}`}>
        <h2 id={`treino-t-${aula.id}`}>{tituloTreino}</h2>
        <p>
          {obecon
            ? "Questões originais da equipe, no formato da prova: uma situação, uma pergunta e cinco alternativas."
            : "Questões originais da equipe: uma situação, uma pergunta e cinco alternativas."}{" "}
          Ninguém vê o que você marcou e nada aqui vale nota.
        </p>
        <ol className="rica-exercicios">
          {aula.exercicios.map((ex, i) => (
            <ExercicioView key={ex.id} ex={ex} n={i + 1} estadoIA={estadoIA} />
          ))}
        </ol>
      </section>

      <EconomiaNoDia aula={aula} estadoIA={estadoIA} />
      <Duvida aula={aula} estadoIA={estadoIA} />
      {rodape}
    </div>
  );
}
