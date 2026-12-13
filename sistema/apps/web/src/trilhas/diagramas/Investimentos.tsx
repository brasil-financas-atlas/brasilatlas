import { useEffect, useState, type ReactNode } from "react";
import { Deslizante, Figura, fmt } from "./comum";
import { aliquotaIR, compararAplicacoes } from "./financas-modelo";

/*
 * R$ 1.000 em poupança, CDB a 100% do CDI e LCI a 90% do CDI, com taxas de exemplo, pelo prazo.
 * Mostra o bruto, o imposto de renda (tabela regressiva) e o que sobra.
 */

const L = 400;
const H = 250;
const ROT = 132;
const FAIXAS = [
  { ate: 180, rotulo: "até 180 dias", aliquota: 22.5 },
  { ate: 360, rotulo: "181 a 360 dias", aliquota: 20 },
  { ate: 720, rotulo: "361 a 720 dias", aliquota: 17.5 },
  { ate: Infinity, rotulo: "mais de 720 dias", aliquota: 15 },
];

export default function Investimentos({
  acao = "comparar",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const [cdi, setCdi] = useState(10);
  const [dias, setDias] = useState(acao === "prazo_ir" ? 180 : 365);
  useEffect(() => {
    setCdi(10);
    setDias(acao === "prazo_ir" ? 180 : 365);
  }, [acao]);

  const lista = compararAplicacoes(cdi / 100, dias);
  const melhor = lista.reduce((m, a) => (a.liquido > m.liquido ? a : m));
  const ir = aliquotaIR(dias) * 100;
  const max = Math.max(...lista.map((a) => a.bruto), 0.001);
  const larg = (v: number) => (v / max) * (L - ROT - 76);

  const leitura = `Com CDI de ${fmt(cdi, 1)}% ao ano, R$ 1.000 por ${dias} dias rendem, já sem imposto: ${lista
    .map((a) => `${a.nome}, R$ ${fmt(1000 * a.liquido, 2)}`)
    .join("; ")}. Neste prazo o imposto do CDB é ${fmt(ir, 1)}% do rendimento. Ganha ${melhor.nome}.`;

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Deslizante rotulo="CDI no ano (exemplo)" valor={cdi} min={2} max={15} passo={0.25} aoMudar={setCdi} formatar={(v) => `${fmt(v, 2)}%`} />
          <Deslizante rotulo="Prazo" valor={dias} min={30} max={1080} passo={15} aoMudar={setDias} formatar={(v) => `${fmt(v, 0)} dias`} />
          <table className="diag-tabela-mini">
            <caption>Imposto de renda do CDB</caption>
            <tbody>
              {FAIXAS.map((f, k) => {
                const atual = dias <= f.ate && (k === 0 || dias > FAIXAS[k - 1]!.ate);
                return (
                  <tr key={f.rotulo} aria-current={atual ? "true" : undefined}>
                    <td>{f.rotulo}</td>
                    <td>{atual ? <strong>{fmt(f.aliquota, 1)}%</strong> : `${fmt(f.aliquota, 1)}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        {lista.map((a, k) => {
          const y0 = 28 + k * 72;
          return (
            <g key={a.nome}>
              <text x={ROT - 8} y={y0 + 22} textAnchor="end" className="diag-rotulo-eixo">
                {a.nome}
              </text>
              <rect x={ROT} y={y0} width={Math.max(2, larg(a.liquido))} height={34} rx={4} fill={a === melhor ? "var(--folha)" : "var(--guara)"} />
              {a.imposto > 0 && (
                <rect x={ROT + larg(a.liquido)} y={y0} width={larg(a.imposto)} height={34} rx={4} fill="var(--erro-claro)" stroke="var(--erro)" strokeDasharray="4 3" />
              )}
              <text x={ROT + larg(a.bruto) + 6} y={y0 + 16} className="diag-valor">
                R$ {fmt(1000 * a.liquido, 2)}
              </text>
              {a.imposto > 0 && (
                <text x={ROT + larg(a.bruto) + 6} y={y0 + 32} className="diag-valor" fill="var(--erro)">
                  IR R$ {fmt(1000 * a.imposto, 2)}
                </text>
              )}
            </g>
          );
        })}
        <text x={ROT} y={H - 6} className="diag-rotulo-eixo">
          Rendimento de R$ 1.000, já sem imposto
        </text>
      </svg>
    </Figura>
  );
}
