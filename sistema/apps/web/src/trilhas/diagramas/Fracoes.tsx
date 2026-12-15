import { useEffect, useState, type ReactNode } from "react";
import { Deslizante, Figura, fmt } from "./comum";

/*
 * Frações equivalentes em barras: a de cima divide o todo em d partes e pinta n; a de baixo corta
 * cada parte em k pedaços (n·k de d·k). A parte pintada tem o mesmo tamanho: é a mesma fração.
 * Numerador acima do denominador desenha mais de um todo (fração maior que 1).
 */

const L = 400;
const H = 210;
const M = 20;

const PRESETS: Record<string, { n: number; d: number; k: number }> = {
  equivalentes: { n: 1, d: 4, k: 2 },
  decimal_porcentagem: { n: 3, d: 5, k: 20 },
  maior_que_um: { n: 5, d: 4, k: 1 },
};

export function mdc(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : mdc(b, a % b);
}

/** Maior multiplicador que ainda cabe na barra de baixo (até 100 pedaços por todo). */
export const maxMultiplicador = (d: number) => Math.max(1, Math.floor(100 / d));

function Barra({ n, d, y, todos, cor }: { n: number; d: number; y: number; todos: number; cor: string }) {
  const larguraTodo = (L - 2 * M - (todos - 1) * 10) / todos;
  const fina = larguraTodo / d < 6;
  const pecas = [];
  for (let t = 0; t < todos; t++) {
    const x0 = M + t * (larguraTodo + 10);
    for (let i = 0; i < d; i++) {
      const pintada = t * d + i < n;
      pecas.push(
        <rect
          key={`${t}-${i}`}
          x={x0 + (i * larguraTodo) / d}
          y={y}
          width={larguraTodo / d}
          height={44}
          fill={pintada ? cor : "var(--nevoa)"}
          stroke={fina ? "none" : "var(--papel)"}
          strokeWidth={fina ? 0 : 2}
        />,
      );
    }
    pecas.push(<rect key={`borda-${t}`} x={x0} y={y} width={larguraTodo} height={44} fill="none" stroke="var(--folha)" strokeWidth={1.6} rx={3} />);
  }
  return <g>{pecas}</g>;
}

export default function Fracoes({
  acao = "equivalentes",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const inicial = PRESETS[acao] ?? PRESETS.equivalentes!;
  const [n, setN] = useState(inicial.n);
  const [d, setD] = useState(inicial.d);
  const [k, setK] = useState(inicial.k);
  useEffect(() => {
    setN(inicial.n);
    setD(inicial.d);
    setK(inicial.k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acao]);

  const nMax = 2 * d;
  const kMax = maxMultiplicador(d);
  const nn = Math.min(n, nMax);
  const kk = Math.min(k, kMax);
  const todos = Math.max(1, Math.ceil(nn / d));
  const valor = nn / d;
  const g = mdc(nn, d) || 1;
  const simples = g > 1 ? ` Simplificando (dividir em cima e embaixo por ${g}): ${nn / g}/${d / g}.` : "";
  const decimal = Number.isInteger(valor * 10) ? fmt(valor, 1) : Number.isInteger(valor * 100) ? fmt(valor, 2) : `${fmt(valor, 3)}...`;
  const pct = fmt(valor * 100, Number.isInteger(valor * 100) ? 0 : 1);
  const leitura =
    `${nn}/${d}${kk > 1 ? ` = ${nn * kk}/${d * kk}` : ""} = ${decimal} = ${pct}%. ` +
    (kk > 1 ? `Cortar cada parte em ${kk} pedaços muda os números, mas a parte pintada continua do mesmo tamanho.` : "Aumente o corte para ver uma fração equivalente.") +
    (nn > d ? " Mais de um todo: a fração é maior que 1." : "") +
    simples;
  const W = (L - 2 * M - (todos - 1) * 10) / todos;
  const tFim = Math.floor((nn - 1) / d);
  const xFim = M + tFim * (W + 10) + ((nn - tFim * d) * W) / d;

  const mudarD = (v: number) => {
    setD(v);
    setN((x) => Math.min(x, 2 * v));
    setK((x) => Math.min(x, maxMultiplicador(v)));
  };

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Deslizante rotulo="Partes pintadas (numerador)" valor={nn} min={0} max={nMax} passo={1} aoMudar={setN} formatar={(v) => fmt(v, 0)} />
          <Deslizante rotulo="Partes do todo (denominador)" valor={d} min={1} max={12} passo={1} aoMudar={mudarD} formatar={(v) => fmt(v, 0)} />
          <Deslizante rotulo="Cortar cada parte em" valor={kk} min={1} max={kMax} passo={1} aoMudar={setK} formatar={(v) => `${fmt(v, 0)} pedaço${v > 1 ? "s" : ""}`} />
          <p className="diag-gini">
            Valor <strong>{pct}%</strong>
          </p>
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <text x={M} y={22} className="diag-rotulo-eixo">
          {nn}/{d}
        </text>
        <Barra n={nn} d={d} y={30} todos={todos} cor="var(--folha)" />
        <text x={M} y={122} className="diag-rotulo-eixo">
          {nn * kk}/{d * kk}
        </text>
        <Barra n={nn * kk} d={d * kk} y={130} todos={todos} cor="var(--guara)" />
        {nn > 0 && <line x1={xFim} x2={xFim} y1={78} y2={126} className="diag-guia" />}
      </svg>
    </Figura>
  );
}
