import { useEffect, useState, type ReactNode } from "react";
import { Botoes, Deslizante, Figura, fmt } from "./comum";

/*
 * Curva de Lorenz por quintos da população e o Gini calculado com eles.
 * Participações aproximadas na renda (Banco Mundial, anos recentes). Com só 5 grupos o Gini sai
 * um pouco menor que o oficial, que usa a renda de cada domicílio.
 */

export const PRESETS: Record<string, { nome: string; quintos: number[] }> = {
  brasil: { nome: "Brasil", quintos: [3.3, 7.7, 12.4, 19.3, 57.3] },
  nordico: { nome: "País nórdico", quintos: [9.4, 14.2, 17.8, 22.0, 36.6] },
  igualdade: { nome: "Igualdade perfeita", quintos: [20, 20, 20, 20, 20] },
};

/** Gini pela regra do trapézio: G = 1 - soma de (X_k - X_k-1)(Y_k + Y_k-1). Participações em %. */
export function gini(quintos: number[]): number {
  const total = quintos.reduce((a, b) => a + b, 0);
  let acum = 0;
  let soma = 0;
  for (const q of quintos) {
    const antes = acum;
    acum += q / total;
    soma += (1 / quintos.length) * (antes + acum);
  }
  return 1 - soma;
}

const L = 360;
const P = 34;
const T = L - 2 * P;
const px = (f: number) => P + f * T;
const py = (f: number) => L - P - f * T;

export default function Lorenz({
  acao = "brasil",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const [base, setBase] = useState(acao in PRESETS ? acao : "brasil");
  const [transf, setTransf] = useState(0);
  useEffect(() => {
    if (acao in PRESETS) {
      setBase(acao);
      setTransf(0);
    }
  }, [acao]);

  const q = [...PRESETS[base]!.quintos];
  const maxTransf = Math.max(0, Math.min(q[4]! - q[0]!, 30) / 2);
  const t = Math.min(transf, maxTransf);
  q[0] = q[0]! + t;
  q[4] = q[4]! - t;
  const g = gini(q);

  const pontos: [number, number][] = [[0, 0]];
  let acum = 0;
  q.forEach((v, i) => {
    acum += v / 100;
    pontos.push([(i + 1) / 5, acum]);
  });
  const curva = pontos.map(([a, b]) => `${px(a).toFixed(1)},${py(b).toFixed(1)}`).join(" ");
  const areaA = `${curva} ${px(0)},${py(0)}`;

  const leitura = `${PRESETS[base]!.nome}${t > 0 ? `, com ${fmt(t, 1)} pontos da renda passados dos 20% mais ricos para os 20% mais pobres` : ""}: os 20% mais pobres ficam com ${fmt(q[0]!, 1)}% da renda e os 20% mais ricos com ${fmt(q[4]!, 1)}%. Gini calculado com 5 grupos: ${fmt(g, 2)}.`;

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Botoes
            rotulo="Distribuição"
            valor={base}
            aoEscolher={(v) => {
              setBase(v);
              setTransf(0);
            }}
            opcoes={Object.entries(PRESETS).map(([valor, p]) => ({ valor, rotulo: p.nome }))}
          />
          <Deslizante
            rotulo="Passar renda dos 20% mais ricos para os 20% mais pobres"
            valor={t}
            min={0}
            max={Math.max(0.5, maxTransf)}
            passo={0.5}
            aoMudar={setTransf}
            formatar={(v) => `${fmt(v, 1)} pontos`}
          />
          <p className="diag-gini" aria-hidden="true">
            Gini <strong>{fmt(g, 2)}</strong>
          </p>
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${L}`} className="diag-svg diag-svg--quadrado" role="img" aria-label={`${titulo}. ${leitura}`}>
        <rect x={P} y={P} width={T} height={T} fill="none" stroke="var(--linha)" />
        <polygon points={areaA} className="diag-area diag-area--imposto" />
        <polygon points={`${curva} ${px(1)},${py(0)}`} className="diag-area diag-area--produtor" />
        <line x1={px(0)} y1={py(0)} x2={px(1)} y2={py(1)} stroke="var(--folha)" strokeWidth="2" strokeDasharray="6 5" />
        <polyline points={curva} className="diag-curva" stroke="var(--guara)" />
        {pontos.slice(1, 5).map(([a, b]) => (
          <circle key={a} cx={px(a)} cy={py(b)} r={4} className="diag-ponto" />
        ))}
        <text x={px(0.5) - 6} y={py(0.5) - 10} className="diag-nome-curva" fill="var(--folha)" transform={`rotate(-45 ${px(0.5)} ${py(0.5)})`}>
          Igualdade perfeita
        </text>
        <text x={px(0.47)} y={py(0.38)} className="diag-nome-curva" fill="var(--guara-escuro)">
          A
        </text>
        <text x={px(0.74)} y={py(0.16)} className="diag-nome-curva" fill="var(--certo)">
          B
        </text>
        <text x={px(1)} y={L - 8} textAnchor="end" className="diag-rotulo-eixo">
          % da população, do mais pobre ao mais rico
        </text>
        <text x={12} y={py(1)} className="diag-rotulo-eixo" transform={`rotate(-90 12 ${py(1)})`} textAnchor="end">
          % da renda acumulada
        </text>
        {[0.2, 0.4, 0.6, 0.8].map((f) => (
          <text key={f} x={px(f)} y={py(0) + 14} textAnchor="middle" className="diag-valor">
            {f * 100}%
          </text>
        ))}
      </svg>
    </Figura>
  );
}
