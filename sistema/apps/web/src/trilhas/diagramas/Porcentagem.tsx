import { useEffect, useState, type ReactNode } from "react";
import { Botoes, Deslizante, Figura, fmt } from "./comum";
import { aplicarVariacoes } from "./financas-modelo";

/*
 * Dois modos: parte do todo (grade de 100 quadradinhos) e variações sucessivas de um preço
 * (subir 20% e cair 20% não volta ao começo; dois descontos de 10% não somam 20%).
 */

type Modo = "parte" | "variacoes";

const L = 400;
const H = 250;

const sinal = (v: number) => `${v > 0 ? "+" : ""}${fmt(v, 0)}%`;

export default function Porcentagem({
  acao = "parte_do_todo",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const inicial =
    acao === "aumento_desconto"
      ? { modo: "variacoes" as Modo, v1: 20, v2: -20 }
      : acao === "descontos_sucessivos"
        ? { modo: "variacoes" as Modo, v1: -10, v2: -10 }
        : { modo: "parte" as Modo, v1: 20, v2: -20 };
  const [modo, setModo] = useState<Modo>(inicial.modo);
  const [p, setP] = useState(25);
  const [total, setTotal] = useState(80);
  const [v1, setV1] = useState(inicial.v1);
  const [v2, setV2] = useState(inicial.v2);
  useEffect(() => {
    setModo(inicial.modo);
    setV1(inicial.v1);
    setV2(inicial.v2);
    setP(25);
    setTotal(80);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acao]);

  const parte = (p / 100) * total;
  const depois1 = aplicarVariacoes(100, [v1 / 100]);
  const fim = aplicarVariacoes(100, [v1 / 100, v2 / 100]);
  const variacaoTotal = fim - 100;

  const leitura =
    modo === "parte"
      ? `${fmt(p, 0)}% de ${fmt(total, 0)} é ${fmt(parte, 2)}: ${fmt(p, 0)} de cada 100 partes, ou ${fmt(p / 100, 2)} vezes o total.`
      : `Um preço de R$ 100 muda ${sinal(v1)} e vai a R$ ${fmt(depois1, 2)}. Depois muda ${sinal(v2)} e termina em R$ ${fmt(fim, 2)}: variação total de ${variacaoTotal > 0 ? "+" : ""}${fmt(variacaoTotal, 2)}%${v1 !== 0 && v2 !== 0 ? `, não ${sinal(v1 + v2)}. A segunda porcentagem incide sobre o preço que já tinha mudado` : ""}.`;

  const lado = 17;
  const grade = Array.from({ length: 100 }, (_, k) => k);
  const larg = (v: number) => (v / Math.max(150, depois1, fim)) * (L - 150);

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Botoes
            rotulo="Ver"
            opcoes={[
              { valor: "parte", rotulo: "Parte do todo" },
              { valor: "variacoes", rotulo: "Uma depois da outra" },
            ]}
            valor={modo}
            aoEscolher={setModo}
          />
          {modo === "parte" ? (
            <>
              <Deslizante rotulo="Porcentagem" valor={p} min={0} max={100} passo={1} aoMudar={setP} formatar={(v) => `${fmt(v, 0)}%`} />
              <Deslizante rotulo="Total" valor={total} min={10} max={500} passo={10} aoMudar={setTotal} formatar={(v) => fmt(v, 0)} />
              <p className="diag-gini">
                Resultado <strong>{fmt(parte, 2)}</strong>
              </p>
            </>
          ) : (
            <>
              <Deslizante rotulo="1ª mudança" valor={v1} min={-50} max={50} passo={5} aoMudar={setV1} formatar={sinal} />
              <Deslizante rotulo="2ª mudança" valor={v2} min={-50} max={50} passo={5} aoMudar={setV2} formatar={sinal} />
              <p className="diag-gini">
                No fim <strong>R$ {fmt(fim, 2)}</strong>
              </p>
            </>
          )}
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        {modo === "parte" ? (
          <g transform={`translate(${(L - lado * 10 - 18) / 2}, 20)`}>
            {grade.map((k) => (
              <rect
                key={k}
                x={(k % 10) * (lado + 2)}
                y={Math.floor(k / 10) * (lado + 2)}
                width={lado}
                height={lado}
                rx={2}
                fill={k < p ? "var(--folha)" : "var(--nevoa)"}
              />
            ))}
          </g>
        ) : (
          [
            { nome: "Começo", v: 100, cor: "var(--nevoa-forte)" },
            { nome: `Depois de ${sinal(v1)}`, v: depois1, cor: "var(--guara)" },
            { nome: `Depois de ${sinal(v2)}`, v: fim, cor: "var(--folha)" },
          ].map((b, k) => (
            <g key={b.nome}>
              <text x={132} y={52 + k * 70} textAnchor="end" className="diag-rotulo-eixo">
                {b.nome}
              </text>
              <rect x={140} y={30 + k * 70} width={Math.max(2, larg(b.v))} height={36} rx={4} fill={b.cor} />
              <text x={146 + larg(b.v)} y={52 + k * 70} className="diag-valor">
                R$ {fmt(b.v, 2)}
              </text>
            </g>
          ))
        )}
        {modo === "variacoes" && <line x1={140 + larg(100)} x2={140 + larg(100)} y1={20} y2={H - 14} className="diag-guia" />}
      </svg>
    </Figura>
  );
}
