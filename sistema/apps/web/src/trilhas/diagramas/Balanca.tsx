import { useEffect, useState, type ReactNode } from "react";
import { Figura } from "./comum";
import { EQUACOES_BALANCA } from "./financas-modelo";

/*
 * Equação como balança de dois pratos: a·x + b = c. Cada passo faz a mesma coisa dos dois lados,
 * e a balança continua equilibrada: tira b, depois divide por a.
 */

const L = 400;
const H = 250;

function Prato({ cx, caixas, pesos, rotuloCaixa }: { cx: number; caixas: number; pesos: number; rotuloCaixa: string }) {
  const itens = [...Array.from({ length: caixas }, () => "x"), ...Array.from({ length: pesos }, () => "1")];
  const porLinha = 6;
  const t = 22;
  return (
    <g>
      <line x1={cx - 78} x2={cx + 78} y1={170} y2={170} stroke="var(--linha)" strokeWidth={4} strokeLinecap="round" />
      {itens.map((it, k) => {
        const col = k % porLinha;
        const lin = Math.floor(k / porLinha);
        const nLinha = Math.min(porLinha, itens.length - lin * porLinha);
        const x0 = cx - (nLinha * (t + 3)) / 2 + col * (t + 3);
        const y0 = 168 - t - lin * (t + 3);
        return it === "x" ? (
          <g key={k}>
            <rect x={x0} y={y0} width={t} height={t} rx={3} fill="var(--guara)" />
            <text x={x0 + t / 2} y={y0 + 15} textAnchor="middle" className="diag-valor" fill="var(--papel)">
              {rotuloCaixa}
            </text>
          </g>
        ) : (
          <circle key={k} cx={x0 + t / 2} cy={y0 + t / 2} r={t / 2 - 2} fill="var(--folha)" />
        );
      })}
    </g>
  );
}

export default function Balanca({ acao = "equacao", titulo, legenda, destaque }: { acao?: string; titulo: string; legenda?: ReactNode; destaque?: string | null }) {
  const [qual, setQual] = useState(0);
  const [passo, setPasso] = useState(0);
  useEffect(() => {
    setQual(0);
    setPasso(acao === "isolar" ? 1 : 0);
  }, [acao]);

  const { a, b, c } = EQUACOES_BALANCA[qual]!;
  const x = (c - b) / a;
  const estados = [
    { esq: { caixas: a, pesos: b }, dir: c, eq: `${a}x + ${b} = ${c}`, txt: `Os dois pratos pesam o mesmo: ${a} caixas de peso x e ${b} bolinhas de um lado, ${c} bolinhas do outro.` },
    { esq: { caixas: a, pesos: 0 }, dir: c - b, eq: `${a}x = ${c - b}`, txt: `Tira ${b} bolinhas dos dois pratos: a balança continua equilibrada. Sobra ${a}x = ${c - b}.` },
    { esq: { caixas: 1, pesos: 0 }, dir: x, eq: `x = ${x}`, txt: `Divide os dois pratos em ${a} partes iguais e fica com uma: cada caixa pesa ${x}. Confira: ${a} · ${x} + ${b} = ${c}.` },
  ] as const;
  const e = estados[passo]!;

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={`${e.eq}. ${e.txt}`}
      destaque={destaque}
      controles={
        <>
          <p className="diag-gini">
            <strong>{e.eq}</strong>
          </p>
          <div className="diag-botoes__lista">
            <button type="button" className="diag-botao" disabled={passo === 0} onClick={() => setPasso((p) => p - 1)}>
              Passo anterior
            </button>
            <button type="button" className="diag-botao" disabled={passo === 2} onClick={() => setPasso((p) => p + 1)}>
              Próximo passo
            </button>
            <button
              type="button"
              className="diag-botao"
              onClick={() => {
                setQual((q) => (q + 1) % EQUACOES_BALANCA.length);
                setPasso(0);
              }}
            >
              Outra equação
            </button>
          </div>
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${e.eq}. ${e.txt}`}>
        <polygon points={`${L / 2 - 26},${H - 20} ${L / 2 + 26},${H - 20} ${L / 2},${180}`} fill="var(--nevoa-forte)" />
        <line x1={L / 2} x2={L / 2} y1={180} y2={170} stroke="var(--linha)" strokeWidth={4} />
        <line x1={L / 2 - 110} x2={L / 2 + 110} y1={170} y2={170} stroke="var(--linha)" strokeWidth={3} />
        <Prato cx={L / 2 - 110} caixas={e.esq.caixas} pesos={e.esq.pesos} rotuloCaixa="x" />
        <Prato cx={L / 2 + 110} caixas={0} pesos={e.dir} rotuloCaixa="x" />
        <text x={L / 2} y={H - 4} textAnchor="middle" className="diag-rotulo-eixo">
          {e.eq}
        </text>
      </svg>
    </Figura>
  );
}
