import { useEffect, useState, type ReactNode } from "react";
import { Deslizante, Figura, fmt } from "./comum";
import { classificarElasticidade, elasticidadePonto, quantidadeDemandada, receita } from "./economia-modelo";

/*
 * Elasticidade-preço e receita: demanda Q = 100 - 10P. O retângulo é a receita (P x Q).
 * Na parte de cima da reta a demanda é elástica (subir o preço derruba a receita); na de baixo, inelástica.
 */

const L = 400;
const H = 280;
const M = { e: 46, d: 16, t: 16, b: 40 };
const INICIAL: Record<string, number> = { elastica: 8, inelastica: 2, receita: 5 };

export default function Elasticidade({ acao = "receita", titulo, legenda, destaque }: { acao?: string; titulo: string; legenda?: ReactNode; destaque?: string | null }) {
  const [p, setP] = useState(INICIAL[acao] ?? 5);
  useEffect(() => setP(INICIAL[acao] ?? 5), [acao]);

  const x = (q: number) => M.e + (q / 100) * (L - M.e - M.d);
  const y = (v: number) => M.t + (1 - v / 10) * (H - M.t - M.b);
  const q = quantidadeDemandada(p);
  const e = elasticidadePonto(p);
  const tipo = classificarElasticidade(e);
  const p2 = Math.min(10, p * 1.1);
  const r1 = receita(p);
  const r2 = receita(p2);
  const leitura = `A R$ ${fmt(p, 1)}, vendem-se ${fmt(q, 0)} unidades e a receita é R$ ${fmt(r1, 0)}. A elasticidade é ${Number.isFinite(e) ? fmt(e, 2) : "infinita"}: demanda ${tipo}. Se o preço subir 10%, a receita ${
    Math.abs(r2 - r1) < 1 ? "quase não muda" : r2 > r1 ? `sobe para R$ ${fmt(r2, 0)}` : `cai para R$ ${fmt(r2, 0)}`
  }.`;

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Deslizante rotulo="Preço" valor={p} min={0.5} max={9.5} passo={0.5} aoMudar={setP} formatar={(v) => `R$ ${fmt(v, 1)}`} />
          <p className="diag-gini">
            Elasticidade <strong>{Number.isFinite(e) ? fmt(e, 2) : "infinita"}</strong> ({tipo})
          </p>
          <p className="diag-gini">
            Receita <strong>R$ {fmt(r1, 0)}</strong>
          </p>
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <rect x={x(0)} y={y(p)} width={x(q) - x(0)} height={y(0) - y(p)} className="diag-area diag-area--consumidor" />
        <line x1={x(0)} y1={y(0)} x2={x(100)} y2={y(0)} className="diag-eixo" />
        <line x1={x(0)} y1={y(0)} x2={x(0)} y2={y(10)} className="diag-eixo" />
        <text x={L - M.d} y={H - 8} textAnchor="end" className="diag-rotulo-eixo">
          Quantidade
        </text>
        <text x={8} y={M.t + 2} className="diag-rotulo-eixo">
          Preço
        </text>
        <line x1={x(0)} y1={y(10)} x2={x(50)} y2={y(5)} className="diag-curva" stroke="var(--guara)" />
        <line x1={x(50)} y1={y(5)} x2={x(100)} y2={y(0)} className="diag-curva" stroke="var(--folha)" />
        <text x={x(14)} y={y(8.2)} className="diag-nome-curva" fill="var(--guara)">
          elástica
        </text>
        <text x={x(70)} y={y(2.2)} className="diag-nome-curva" fill="var(--folha)">
          inelástica
        </text>
        <text x={x(50) + 8} y={y(5) - 6} className="diag-valor">
          unitária
        </text>
        <text x={x(q / 2)} y={y(p / 2) + 4} textAnchor="middle" className="diag-nome-curva" fill="var(--folha)">
          receita
        </text>
        <circle cx={x(q)} cy={y(p)} r={7} className="diag-ponto" />
      </svg>
    </Figura>
  );
}
