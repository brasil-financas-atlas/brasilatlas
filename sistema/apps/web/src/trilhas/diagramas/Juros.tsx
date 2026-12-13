import { useEffect, useState, type ReactNode } from "react";
import { Deslizante, Figura, fmt } from "./comum";
import { montanteComposto, montanteSimples, regra72, tempoDobrar } from "./financas-modelo";

/* R$ 1.000 ao longo dos períodos: juros simples (reta) contra compostos (curva). */

const C = 1000;
const L = 400;
const H = 280;
const M = { e: 58, d: 16, t: 16, b: 38 };

const INICIAL: Record<string, { taxa: number; n: number }> = {
  simples_compostos: { taxa: 10, n: 10 },
  prazo_longo: { taxa: 10, n: 30 },
  regra_72: { taxa: 8, n: 12 },
};

const reais = (v: number) => `R$ ${fmt(v, 2)}`;

export default function Juros({
  acao = "simples_compostos",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const inicial = INICIAL[acao] ?? INICIAL.simples_compostos!;
  const [taxa, setTaxa] = useState(inicial.taxa);
  const [n, setN] = useState(inicial.n);
  useEffect(() => {
    setTaxa(inicial.taxa);
    setN(inicial.n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acao]);

  const i = taxa / 100;
  const simples = montanteSimples(C, i, n);
  const composto = montanteComposto(C, i, n);
  const ymax = Math.max(2200, composto * 1.05);
  const x = (t: number) => M.e + (t / n) * (L - M.e - M.d);
  const y = (v: number) => M.t + (1 - v / ymax) * (H - M.t - M.b);
  const pontos = (f: (t: number) => number) =>
    Array.from({ length: 61 }, (_, k) => (k / 60) * n)
      .map((t) => `${x(t).toFixed(1)},${y(f(t)).toFixed(1)}`)
      .join(" ");
  const dobra = tempoDobrar(i);
  const mostraDobra = dobra <= n;

  const leitura = `Em ${n} ${n === 1 ? "período" : "períodos"} a ${fmt(taxa, 0)}%: juros simples dão ${reais(simples)}; compostos, ${reais(composto)}. A diferença, ${reais(
    composto - simples,
  )}, é o juro que rendeu sobre juro.${mostraDobra ? ` A juros compostos o dinheiro dobra em ${fmt(dobra, 1)} períodos (a regra de 72 diz ${fmt(regra72(i), 1)}).` : ""}`;

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Deslizante rotulo="Taxa por período" valor={taxa} min={1} max={20} passo={1} aoMudar={setTaxa} formatar={(v) => `${fmt(v, 0)}%`} />
          <Deslizante rotulo="Períodos" valor={n} min={1} max={30} passo={1} aoMudar={setN} formatar={(v) => fmt(v, 0)} />
          <p className="diag-gini">
            Simples <strong>{reais(simples)}</strong>
          </p>
          <p className="diag-gini">
            Compostos <strong>{reais(composto)}</strong>
          </p>
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <line x1={x(0)} y1={y(0)} x2={x(n)} y2={y(0)} className="diag-eixo" />
        <line x1={x(0)} y1={y(0)} x2={x(0)} y2={y(ymax)} className="diag-eixo" />
        <text x={x(n)} y={H - 6} textAnchor="end" className="diag-rotulo-eixo">
          Períodos
        </text>
        <text x={8} y={M.t + 4} className="diag-rotulo-eixo">
          R$
        </text>
        <text x={M.e - 6} y={y(C) + 4} textAnchor="end" className="diag-valor">
          1.000
        </text>
        <line x1={x(0)} x2={x(n)} y1={y(2 * C)} y2={y(2 * C)} className="diag-guia" />
        <text x={M.e - 6} y={y(2 * C) + 4} textAnchor="end" className="diag-valor">
          2.000
        </text>
        <polyline points={pontos((t) => montanteSimples(C, i, t))} className="diag-curva" stroke="var(--guara)" />
        <polyline points={pontos((t) => montanteComposto(C, i, t))} className="diag-curva" stroke="var(--folha)" />
        <text x={x(n) - 4} y={y(composto) + (composto > simples * 1.15 ? 16 : -10)} textAnchor="end" className="diag-nome-curva" fill="var(--folha)">
          Compostos
        </text>
        <text x={x(n) - 4} y={y(simples) + 18} textAnchor="end" className="diag-nome-curva" fill="var(--guara)">
          Simples
        </text>
        {mostraDobra && (
          <>
            <line x1={x(dobra)} x2={x(dobra)} y1={y(0)} y2={y(2 * C)} className="diag-guia" />
            <circle cx={x(dobra)} cy={y(2 * C)} r={6} className="diag-ponto" />
            <text x={x(dobra)} y={y(0) + 14} textAnchor="middle" className="diag-valor">
              dobra em {fmt(dobra, 1)}
            </text>
          </>
        )}
        <text x={x(0)} y={y(0) + 14} textAnchor="middle" className="diag-valor">
          0
        </text>
        <text x={x(n)} y={y(0) + 14} textAnchor="middle" className="diag-valor">
          {n}
        </text>
      </svg>
    </Figura>
  );
}
