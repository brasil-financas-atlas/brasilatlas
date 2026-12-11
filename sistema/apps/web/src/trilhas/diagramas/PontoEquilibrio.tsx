import { useEffect, useState, type ReactNode } from "react";
import { Deslizante, Figura, fmt } from "./comum";

/*
 * Ponto de equilíbrio de um pequeno negócio: receita = P x Q; custo total = CF + CV x Q.
 * Equilíbrio em Q* = CF / (P - CV). Acima dele, lucro; abaixo, prejuízo.
 */

export function pontoDeEquilibrio(preco: number, custoVariavel: number, custoFixo: number): number | null {
  const margem = preco - custoVariavel;
  return margem > 0 ? custoFixo / margem : null;
}

const L = 400;
const H = 280;
const M = { e: 52, d: 14, t: 14, b: 38 };
const QMAX = 500;

export default function PontoEquilibrio({
  acao = "ponto_equilibrio",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const inicial = acao === "preco_baixo" ? { p: 1.6, cv: 1.2, cf: 300 } : { p: 3, cv: 1.2, cf: 300 };
  const [p, setP] = useState(inicial.p);
  const [cv, setCv] = useState(inicial.cv);
  const [cf, setCf] = useState(inicial.cf);
  useEffect(() => {
    setP(inicial.p);
    setCv(inicial.cv);
    setCf(inicial.cf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acao]);

  const ymax = Math.max(1500, p * QMAX * 1.02, cf + cv * QMAX);
  const x = (q: number) => M.e + (q / QMAX) * (L - M.e - M.d);
  const y = (v: number) => M.t + (1 - v / ymax) * (H - M.t - M.b);
  const qe = pontoDeEquilibrio(p, cv, cf);
  const qVisivel = qe !== null && qe <= QMAX;

  const leitura =
    qe === null
      ? `Com preço de R$ ${fmt(p, 2)} e custo de R$ ${fmt(cv, 2)} por unidade, cada venda dá prejuízo: não existe ponto de equilíbrio. Suba o preço ou baixe o custo por unidade.`
      : `Cada unidade deixa R$ ${fmt(p - cv, 2)} para pagar os R$ ${fmt(cf, 0)} de custo fixo. O negócio empata em ${fmt(Math.ceil(qe), 0)} unidades por mês; a partir daí, cada unidade a mais é lucro de R$ ${fmt(p - cv, 2)}.`;

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Deslizante rotulo="Preço de venda" valor={p} min={0.5} max={6} passo={0.1} aoMudar={setP} formatar={(v) => `R$ ${fmt(v, 2)}`} />
          <Deslizante rotulo="Custo por unidade (variável)" valor={cv} min={0.2} max={4} passo={0.1} aoMudar={setCv} formatar={(v) => `R$ ${fmt(v, 2)}`} />
          <Deslizante rotulo="Custo fixo por mês" valor={cf} min={50} max={900} passo={10} aoMudar={setCf} formatar={(v) => `R$ ${fmt(v, 0)}`} />
          <p className="diag-gini">
            Ponto de equilíbrio <strong>{qe === null ? "não há" : `${fmt(Math.ceil(qe), 0)} un.`}</strong>
          </p>
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <line x1={x(0)} y1={y(0)} x2={x(QMAX)} y2={y(0)} className="diag-eixo" />
        <line x1={x(0)} y1={y(0)} x2={x(0)} y2={y(ymax)} className="diag-eixo" />
        <text x={x(QMAX)} y={H - 6} textAnchor="end" className="diag-rotulo-eixo">
          Unidades vendidas por mês
        </text>
        <text x={8} y={M.t + 4} className="diag-rotulo-eixo">
          R$
        </text>
        {qVisivel && (
          <>
            <polygon
              points={`${x(0)},${y(cf)} ${x(qe!)},${y(cf + cv * qe!)} ${x(0)},${y(0)}`}
              className="diag-area diag-area--imposto"
            />
            <polygon
              points={`${x(qe!)},${y(p * qe!)} ${x(QMAX)},${y(p * QMAX)} ${x(QMAX)},${y(cf + cv * QMAX)}`}
              className="diag-area diag-area--produtor"
            />
          </>
        )}
        <line x1={x(0)} y1={y(cf)} x2={x(QMAX)} y2={y(cf)} className="diag-guia" />
        <polyline points={`${x(0)},${y(cf)} ${x(QMAX)},${y(cf + cv * QMAX)}`} className="diag-curva" stroke="var(--guara)" />
        <polyline points={`${x(0)},${y(0)} ${x(QMAX)},${y(p * QMAX)}`} className="diag-curva" stroke="var(--folha)" />
        <text x={x(QMAX) - 4} y={y(p * QMAX) - 8} textAnchor="end" className="diag-nome-curva" fill="var(--folha)">
          Receita
        </text>
        <text x={x(QMAX) - 4} y={y(cf + cv * QMAX) + 28} textAnchor="end" className="diag-nome-curva" fill="var(--guara)">
          Custo total
        </text>
        <text x={x(4)} y={y(cf) - 6} className="diag-valor">
          custo fixo
        </text>
        {qVisivel && (
          <>
            <line x1={x(qe!)} x2={x(qe!)} y1={y(0)} y2={y(p * qe!)} className="diag-guia" />
            <circle cx={x(qe!)} cy={y(p * qe!)} r={6} className="diag-ponto" />
            <text x={x(qe!)} y={y(0) + 14} textAnchor="middle" className="diag-valor">
              {fmt(Math.ceil(qe!), 0)}
            </text>
          </>
        )}
      </svg>
    </Figura>
  );
}
