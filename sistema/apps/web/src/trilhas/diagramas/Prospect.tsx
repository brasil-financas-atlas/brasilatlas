import { useEffect, useState, type ReactNode } from "react";
import { Botoes, DefSeta, Deslizante, Figura, fmt } from "./comum";

/*
 * Curva de valor da teoria da perspectiva (Kahneman e Tversky, 1979; parâmetros de Tversky e Kahneman, 1992):
 * v(x) = x^0,88 para ganhos e v(x) = -2,25 (-x)^0,88 para perdas. Perder R$ 100 pesa uns 2,25 vezes ganhar R$ 100.
 */

export const ALFA = 0.88;
export const LAMBDA = 2.25;
export const valor = (x: number) => (x >= 0 ? x ** ALFA : -LAMBDA * (-x) ** ALFA);

const L = 400;
const H = 300;
const cx = L / 2;
const cy = H / 2;
const ex = 1.7; // px por real
const ey = 0.62; // px por unidade de valor

export default function Prospect({
  acao = "ganho",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const [x, setX] = useState(acao === "perda" ? -80 : 80);
  useEffect(() => setX(acao === "perda" ? -80 : 80), [acao]);
  const id = "prospect";

  const curva: string[] = [];
  for (let r = -110; r <= 110; r += 2) curva.push(`${(cx + r * ex).toFixed(1)},${(cy - valor(r) * ey).toFixed(1)}`);
  const vx = valor(x);
  const espelho = valor(-x);
  const proporcao = Math.abs(valor(-Math.abs(x)) / valor(Math.abs(x) || 1));

  const leitura =
    x === 0
      ? "No ponto de referência (nem ganho nem perda) o valor é zero. Mova o controle."
      : x > 0
        ? `Ganhar R$ ${fmt(x, 0)} vale ${fmt(vx, 0)} na escala de satisfação. Perder os mesmos R$ ${fmt(x, 0)} vale ${fmt(espelho, 0)}: a dor é ${fmt(proporcao, 2)} vezes maior que o prazer.`
        : `Perder R$ ${fmt(-x, 0)} vale ${fmt(vx, 0)}. Ganhar os mesmos R$ ${fmt(-x, 0)} vale só ${fmt(espelho, 0)}. Por isso tanta gente recusa uma aposta de cara ou coroa que paga R$ 100 e cobra R$ 100.`;

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Botoes
            rotulo="Situação"
            valor={x > 0 ? "ganho" : x < 0 ? "perda" : null}
            aoEscolher={(v) => setX(v === "perda" ? -Math.abs(x || 80) : Math.abs(x || 80))}
            opcoes={[
              { valor: "ganho", rotulo: "Ganhar" },
              { valor: "perda", rotulo: "Perder" },
            ]}
          />
          <Deslizante rotulo="Quantia" valor={x} min={-100} max={100} passo={5} aoMudar={setX} formatar={(v) => (v < 0 ? `perder R$ ${-v}` : `ganhar R$ ${v}`)} />
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <defs>
          <DefSeta id={`seta-${id}`} cor="var(--folha)" />
        </defs>
        <line x1={10} y1={cy} x2={L - 8} y2={cy} className="diag-eixo" markerEnd={`url(#seta-${id})`} />
        <line x1={cx} y1={H - 6} x2={cx} y2={8} className="diag-eixo" markerEnd={`url(#seta-${id})`} />
        <text x={L - 10} y={cy + 18} textAnchor="end" className="diag-rotulo-eixo">
          Ganhos (R$)
        </text>
        <text x={14} y={cy + 18} className="diag-rotulo-eixo">
          Perdas
        </text>
        <text x={cx + 8} y={18} className="diag-rotulo-eixo">
          Satisfação
        </text>
        <polyline points={curva.join(" ")} className="diag-curva" stroke="var(--guara)" />
        {/* Ponto escolhido e o espelho */}
        <line x1={cx + x * ex} x2={cx + x * ex} y1={cy} y2={cy - vx * ey} className="diag-guia" />
        <line x1={cx - x * ex} x2={cx - x * ex} y1={cy} y2={cy - espelho * ey} className="diag-guia" />
        <circle cx={cx - x * ex} cy={cy - espelho * ey} r={5} className="diag-ponto diag-ponto--vazio" />
        <circle cx={cx + x * ex} cy={cy - vx * ey} r={6.5} className="diag-ponto" />
        <text x={cx + x * ex + (x > 0 ? 8 : -8)} y={cy - vx * ey + (vx > 0 ? -8 : 16)} textAnchor={x > 0 ? "start" : "end"} className="diag-valor">
          {fmt(vx, 0)}
        </text>
        <text x={cx - x * ex + (x > 0 ? -8 : 8)} y={cy - espelho * ey + (espelho > 0 ? -8 : 16)} textAnchor={x > 0 ? "end" : "start"} className="diag-valor">
          {fmt(espelho, 0)}
        </text>
      </svg>
    </Figura>
  );
}
