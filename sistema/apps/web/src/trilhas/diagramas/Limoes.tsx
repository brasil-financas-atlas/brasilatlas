import { useEffect, useState, type ReactNode } from "react";
import { Botoes, Figura, fmt } from "./comum";

/*
 * Mercado de carros usados de Akerlof. 5 carros bons e 5 "limões" (carros com defeito escondido).
 * Quem vende sabe a qualidade; quem compra não, e paga a média do que está à venda.
 * Sem garantia, os bons saem e o mercado encolhe. Com garantia (um sinal que só o carro bom aguenta), não.
 */

export const CARRO = {
  bom: { comprador: 30, vendedor: 26 },
  limao: { comprador: 12, vendedor: 10 },
} as const;

export interface Rodada {
  bons: number;
  limoes: number;
  preco: number;
  frase: string;
}

/** Rodadas até o mercado parar de mudar. Valores em R$ mil. */
export function rodadasSemGarantia(): Rodada[] {
  const lista: Rodada[] = [];
  let bons = 5;
  const limoes = 5;
  for (let r = 0; r < 4; r++) {
    const preco = (bons * CARRO.bom.comprador + limoes * CARRO.limao.comprador) / (bons + limoes);
    const ficam = preco >= CARRO.bom.vendedor ? bons : 0;
    lista.push({
      bons,
      limoes,
      preco,
      frase:
        bons === 0
          ? `Só sobraram limões. Quem compra sabe disso e paga R$ ${fmt(preco, 0)} mil. Os carros bons, que valiam R$ ${CARRO.bom.comprador} mil para quem compra, não são vendidos.`
          : ficam === bons
            ? `Preço médio de R$ ${fmt(preco, 0)} mil: dá para os bons ficarem.`
            : `Quem compra não distingue os carros e oferece a média: R$ ${fmt(preco, 0)} mil. Para o dono de um carro bom, que aceita no mínimo R$ ${CARRO.bom.vendedor} mil, não vale a pena. Os ${bons} carros bons saem do mercado.`,
    });
    if (ficam === bons) break;
    bons = ficam;
  }
  return lista;
}

function Carro({ bom, saiu, x, y }: { bom: boolean; saiu: boolean; x: number; y: number }) {
  const cor = bom ? "var(--certo)" : "var(--capim)";
  return (
    <g transform={`translate(${x} ${y})`} opacity={saiu ? 0.18 : 1} className="diag-carro">
      <rect x="2" y="12" width="56" height="18" rx="6" fill={cor} stroke="var(--folha)" strokeWidth="2" />
      <path d="M12 12 L20 2 H40 L48 12 Z" fill={cor} stroke="var(--folha)" strokeWidth="2" />
      <circle cx="16" cy="31" r="6" fill="var(--folha)" />
      <circle cx="44" cy="31" r="6" fill="var(--folha)" />
      {!bom && <text x="30" y="26" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--folha)">?</text>}
      {saiu && <line x1="0" y1="0" x2="60" y2="38" stroke="var(--erro)" strokeWidth="3" />}
    </g>
  );
}

export default function Limoes({
  acao = "sem_garantia",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const [garantia, setGarantia] = useState(acao === "com_garantia");
  const [passo, setPasso] = useState(0);
  useEffect(() => {
    setGarantia(acao === "com_garantia");
    setPasso(0);
  }, [acao]);

  const rodadas = rodadasSemGarantia();
  const ultima = rodadas.length - 1;
  const atual = rodadas[Math.min(passo, ultima)]!;
  const bonsAVenda = garantia ? 5 : atual.bons;

  const leitura = garantia
    ? `Quem tem carro bom oferece 1 ano de garantia. Dono de limão não oferece, porque pagaria o conserto. Agora quem compra distingue: carro com garantia sai por até R$ ${CARRO.bom.comprador} mil e limão por até R$ ${CARRO.limao.comprador} mil. Os 10 carros são vendidos.`
    : `Rodada ${Math.min(passo, ultima) + 1}: ${atual.frase}`;

  const controles = (
    <>
      <Botoes
        rotulo="Regra do mercado"
        valor={garantia ? "sim" : "nao"}
        aoEscolher={(v) => {
          setGarantia(v === "sim");
          setPasso(0);
        }}
        opcoes={[
          { valor: "nao", rotulo: "Sem garantia" },
          { valor: "sim", rotulo: "Com garantia" },
        ]}
      />
      {!garantia && (
        <div className="diag-botoes">
          <span className="diag-botoes__rotulo">Rodadas</span>
          <div className="diag-botoes__lista">
            <button type="button" className="diag-botao" onClick={() => setPasso((p) => Math.min(ultima, p + 1))} disabled={passo >= ultima}>
              Próxima rodada
            </button>
            <button type="button" className="diag-botao" onClick={() => setPasso(0)} disabled={passo === 0}>
              Recomeçar
            </button>
          </div>
        </div>
      )}
      <table className="diag-tabela-mini">
        <thead>
          <tr>
            <th scope="col">Carro</th>
            <th scope="col">Vale para quem compra</th>
            <th scope="col">Dono aceita no mínimo</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Bom</th>
            <td>R$ {CARRO.bom.comprador} mil</td>
            <td>R$ {CARRO.bom.vendedor} mil</td>
          </tr>
          <tr>
            <th scope="row">Limão</th>
            <td>R$ {CARRO.limao.comprador} mil</td>
            <td>R$ {CARRO.limao.vendedor} mil</td>
          </tr>
        </tbody>
      </table>
    </>
  );

  return (
    <Figura titulo={titulo} legenda={legenda} leitura={leitura} controles={controles} destaque={destaque}>
      <svg viewBox="0 0 400 210" className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <text x="0" y="16" className="diag-rotulo-eixo">
          Carros bons
        </text>
        {[0, 1, 2, 3, 4].map((i) => (
          <Carro key={`b${i}`} bom saiu={i >= bonsAVenda} x={i * 78} y={26} />
        ))}
        <text x="0" y="98" className="diag-rotulo-eixo">
          Limões (defeito escondido)
        </text>
        {[0, 1, 2, 3, 4].map((i) => (
          <Carro key={`l${i}`} bom={false} saiu={false} x={i * 78} y={108} />
        ))}
        <rect x="0" y="166" width="400" height="40" rx="12" fill="var(--nevoa)" />
        <text x="14" y="191" className="diag-nome-curva" fill="var(--folha)">
          {garantia
            ? "Com garantia: bom até R$ 30 mil, limão até R$ 12 mil"
            : `Preço que quem compra aceita pagar: R$ ${fmt(atual.preco, 0)} mil`}
        </text>
      </svg>
    </Figura>
  );
}
