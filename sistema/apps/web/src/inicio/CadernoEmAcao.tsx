import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import SuaVez from "./SuaVez";

/*
 * Cena encenada da abertura: o aluno escreve linha por linha, o caderno confere cada uma,
 * marca a linha errada, pergunta em vez de entregar a resposta, e confere a correção.
 * O comportamento mostrado é o do caderno de verdade (#/caderno); só a cena é roteirizada.
 * Pausa sozinha fora da tela e para quem pede menos movimento mostra a cena já pronta.
 * Depois dos dois exemplos, para na aba "Sua vez", em que o visitante escolhe as linhas.
 */

interface Linha {
  id: string;
  conteudo: ReactNode;
  estado: "certa" | "errada" | "corrigida";
}

interface Cena {
  aba: string;
  enunciado: ReactNode;
  /** Linhas na ordem em que aparecem. Uma linha "errada" é seguida da dica e depois da corrigida. */
  passos: (
    | { tipo: "linha"; linha: Linha }
    | { tipo: "dica"; alvo: string; texto: ReactNode; detecta: string }
    | { tipo: "corrige"; alvo: string; linha: Linha }
    | { tipo: "final"; texto: ReactNode }
  )[];
}

const CENAS: Cena[] = [
  {
    aba: "Equação",
    enunciado: (
      <>
        Resolva: <b>5x − 2 = 3x + 8</b>
      </>
    ),
    passos: [
      {
        tipo: "linha",
        linha: { id: "e1", conteudo: <>5x − 2 = 3x + 8</>, estado: "certa" },
      },
      {
        tipo: "linha",
        linha: { id: "e2", conteudo: <>5x − 3x = 8 − 2</>, estado: "errada" },
      },
      {
        tipo: "dica",
        alvo: "e2",
        detecta: "Erro de sinal ao mudar de lado",
        texto: (
          <>
            Quando o −2 passou para o outro lado da igualdade, o que aconteceu
            com o sinal dele?
          </>
        ),
      },
      {
        tipo: "corrige",
        alvo: "e2",
        linha: {
          id: "e2b",
          conteudo: <>5x − 3x = 8 + 2</>,
          estado: "corrigida",
        },
      },
      {
        tipo: "linha",
        linha: { id: "e3", conteudo: <>2x = 10</>, estado: "certa" },
      },
      {
        tipo: "linha",
        linha: { id: "e4", conteudo: <>x = 5</>, estado: "certa" },
      },
      { tipo: "final", texto: <>Resposta conferida: x = 5</> },
    ],
  },
  {
    aba: "Juros compostos",
    enunciado: (
      <>Quanto R$ 3.000 viram em 2 anos a juros compostos de 5% ao ano?</>
    ),
    passos: [
      {
        tipo: "linha",
        linha: {
          id: "j1",
          conteudo: (
            <>
              M = 3000 · 1,05<sup>2</sup>
            </>
          ),
          estado: "certa",
        },
      },
      {
        tipo: "linha",
        linha: { id: "j2", conteudo: <>M = 3000 · 1,10</>, estado: "errada" },
      },
      {
        tipo: "dica",
        alvo: "j2",
        detecta: "Potência calculada errado",
        texto: (
          <>
            Elevar ao quadrado é multiplicar por ele mesmo. Quanto dá 1,05 × 1,05?
          </>
        ),
      },
      {
        tipo: "corrige",
        alvo: "j2",
        linha: {
          id: "j2b",
          conteudo: <>M = 3000 · 1,1025</>,
          estado: "corrigida",
        },
      },
      {
        tipo: "linha",
        linha: { id: "j3", conteudo: <>M = R$ 3.307,50</>, estado: "certa" },
      },
      { tipo: "final", texto: <>Resposta conferida: R$ 3.307,50</> },
    ],
  },
];

/** Tempo de cada passo, em milissegundos. */
const RITMO = {
  linha: 1200,
  errada: 1700,
  dica: 3800,
  corrige: 1400,
  final: 3600,
} as const;

const menosMovimento = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function CadernoEmAcao() {
  /** Índice da cena; CENAS.length é a aba "Sua vez". */
  const [cena, setCena] = useState(0);
  const [passo, setPasso] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [visivel, setVisivel] = useState(true);
  const raiz = useRef<HTMLDivElement>(null);
  const abas = useRef<(HTMLButtonElement | null)[]>([]);
  const reduzido = useRef(menosMovimento());

  // Sem movimento: a cena aparece completa e não troca sozinha.
  useEffect(() => {
    if (reduzido.current && CENAS[cena]) setPasso(CENAS[cena].passos.length);
  }, [cena]);

  // Fora da tela, não anima (economiza bateria e não "pula" quando a pessoa volta).
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => setVisivel(!!e?.isIntersecting),
      { threshold: 0.2 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (reduzido.current || pausado || !visivel || !CENAS[cena]) return;
    const passos = CENAS[cena].passos;
    if (passo >= passos.length) {
      // Depois do último exemplo, a vez é do visitante: a animação para ali.
      const t = setTimeout(() => {
        setCena((c) => c + 1);
        setPasso(0);
      }, RITMO.final);
      return () => clearTimeout(t);
    }
    // Quanto tempo o passo que acabou de aparecer fica sozinho na tela antes do próximo.
    const anterior = passos[passo - 1];
    const espera = !anterior
      ? 700
      : anterior.tipo === "linha" && anterior.linha.estado === "errada"
        ? RITMO.errada
        : RITMO[anterior.tipo === "final" ? "final" : anterior.tipo];
    const t = setTimeout(() => setPasso((p) => p + 1), espera);
    return () => clearTimeout(t);
  }, [cena, passo, pausado, visivel]);

  const suaVez = cena >= CENAS.length;
  const atual = CENAS[Math.min(cena, CENAS.length - 1)]!;
  const feitos = atual.passos.slice(0, passo);
  const corrigidas = new Map(
    feitos.flatMap((p) =>
      p.tipo === "corrige" ? [[p.alvo, p.linha] as const] : [],
    ),
  );
  const dica = feitos.findLast((p) => p.tipo === "dica");
  const dicaAberta =
    dica && dica.tipo === "dica" && !corrigidas.has(dica.alvo) ? dica : null;
  const final = feitos.find((p) => p.tipo === "final");
  const linhas = feitos.flatMap((p) => (p.tipo === "linha" ? [p.linha] : []));
  const conferindo =
    !suaVez && !final && !dicaAberta && passo < atual.passos.length;

  const trocar = (i: number) => {
    setCena(i);
    setPasso(reduzido.current && CENAS[i] ? CENAS[i].passos.length : 0);
  };

  const totalAbas = CENAS.length + 1;
  const tecladoAbas = (e: KeyboardEvent<HTMLDivElement>) => {
    const mover = { ArrowRight: 1, ArrowLeft: -1 }[e.key as "ArrowRight" | "ArrowLeft"];
    let novo: number | null = mover ? (cena + mover + totalAbas) % totalAbas : null;
    if (e.key === "Home") novo = 0;
    if (e.key === "End") novo = totalAbas - 1;
    if (novo === null) return;
    e.preventDefault();
    trocar(novo);
    abas.current[novo]?.focus();
  };

  const abaAtivaId = suaVez ? "cena-aba-sua-vez" : `cena-aba-${cena}`;
  const painelAtivoId = suaVez ? "cena-painel-sua-vez" : `cena-painel-${cena}`;

  return (
    <div className="cena" ref={raiz}>
      <div className="cena-topo">
        <div className="cena-abas" role="tablist" aria-label="Exemplos" onKeyDown={tecladoAbas}>
          {CENAS.map((c, i) => (
            <button
              key={c.aba}
              ref={(el) => {
                abas.current[i] = el;
              }}
              id={`cena-aba-${i}`}
              type="button"
              role="tab"
              aria-selected={i === cena}
              aria-controls={i === cena ? `cena-painel-${i}` : undefined}
              tabIndex={i === cena ? 0 : -1}
              className={i === cena ? "ativa" : ""}
              onClick={() => trocar(i)}
            >
              {c.aba}
            </button>
          ))}
          <button
            ref={(el) => {
              abas.current[CENAS.length] = el;
            }}
            id="cena-aba-sua-vez"
            type="button"
            role="tab"
            aria-selected={suaVez}
            aria-controls={suaVez ? "cena-painel-sua-vez" : undefined}
            tabIndex={suaVez ? 0 : -1}
            className={`cena-aba-sua${suaVez ? " ativa" : ""}`}
            onClick={() => trocar(CENAS.length)}
          >
            Sua vez
          </button>
        </div>
        {!suaVez && (
          <button
            type="button"
            className="cena-pausa"
            onClick={() => setPausado((p) => !p)}
            aria-label={pausado ? "Continuar a animação" : "Pausar a animação"}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              {pausado ? (
                <path d="M7 5l12 7-12 7z" fill="currentColor" />
              ) : (
                <path
                  d="M8 5v14M16 5v14"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        )}
      </div>

      {suaVez ? (
        <div className="cena-folha" role="tabpanel" id={painelAtivoId} aria-labelledby={abaAtivaId}>
          <SuaVez />
        </div>
      ) : (
        <div className="cena-folha" role="tabpanel" id={painelAtivoId} aria-labelledby={abaAtivaId}>
          <p className="cena-enunciado">{atual.enunciado}</p>
          <ol className="cena-linhas" key={cena}>
            {linhas.map((l, i) => {
              const nova = corrigidas.get(l.id);
              const mostrada = nova ?? l;
              const estado = nova ? "corrigida" : l.estado;
              return (
                <li
                  key={mostrada.id}
                  className={`cena-linha cena-linha--${estado}`}
                >
                  <span className="cena-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="cena-escrita">{mostrada.conteudo}</span>
                  <span
                    className="cena-marca"
                    role="img"
                    aria-label={
                      estado === "errada" ? "linha com erro" : "linha conferida"
                    }
                  >
                    {estado === "errada" ? (
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          d="M7 7l10 10M17 7L7 17"
                          stroke="currentColor"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : (
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          d="M5 12.5l4.5 4.5L19 7.5"
                          stroke="currentColor"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                        />
                      </svg>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>

          {dicaAberta && (
            <div className="cena-dica" key={dicaAberta.alvo} role="note">
              <span className="cena-dica-rotulo">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
                {dicaAberta.detecta}
              </span>
              <p>{dicaAberta.texto}</p>
            </div>
          )}

          {final && final.tipo === "final" && (
            <div className="cena-final" role="status">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" fill="currentColor" />
                <path
                  d="M7 12.5l3.5 3.5L17 9"
                  stroke="#fff"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
              {final.texto}
            </div>
          )}
        </div>
      )}

      <div className="cena-rodape">
        <span
          className={`cena-status${conferindo ? " cena-status--ativo" : ""}`}
        >
          <i aria-hidden="true" />
          {suaVez
            ? "Sua vez de resolver"
            : dicaAberta
              ? "Esperando o aluno pensar"
              : final
                ? "Tudo conferido"
                : "Conferindo cada linha"}
        </span>
        <span className="cena-selo">Álgebra, sem inteligência artificial</span>
      </div>
    </div>
  );
}
