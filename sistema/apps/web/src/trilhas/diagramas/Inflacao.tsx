import { useEffect, useState, type ReactNode } from "react";
import { Botoes, Deslizante, Figura, fmt } from "./comum";
import { acumulada, jurosReal } from "./financas-modelo";

/*
 * Dois modos: juro real (quanto R$ 1.000 viram em reais e em poder de compra, pela equação de Fisher)
 * e inflação acumulada (multiplicar os meses contra somar).
 */

type Modo = "real" | "acumulada";

const L = 400;
const H = 230;
const ROT = 150;

function Barras({ itens, max, titulo, leitura }: { itens: { nome: string; valor: number; texto: string; cor: string }[]; max: number; titulo: string; leitura: string }) {
  const larg = L - ROT - 70;
  const alt = 34;
  const passo = (H - 20) / itens.length;
  return (
    <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
      {itens.map((it, k) => {
        const yy = 10 + k * passo + (passo - alt) / 2;
        const w = Math.max(2, (Math.max(0, it.valor) / max) * larg);
        return (
          <g key={it.nome}>
            <text x={ROT - 8} y={yy + alt / 2 + 4} textAnchor="end" className="diag-rotulo-eixo">
              {it.nome}
            </text>
            <rect x={ROT} y={yy} width={w} height={alt} rx={4} fill={it.cor} />
            <text x={ROT + w + 6} y={yy + alt / 2 + 4} className="diag-valor">
              {it.texto}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function Inflacao({
  acao = "juro_real_positivo",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const inicial = {
    juro_real_positivo: { modo: "real" as Modo, nominal: 12, inflacao: 4.5 },
    juro_real_negativo: { modo: "real" as Modo, nominal: 3, inflacao: 6 },
    acumulada: { modo: "acumulada" as Modo, nominal: 12, inflacao: 4.5 },
  }[acao] ?? { modo: "real" as Modo, nominal: 12, inflacao: 4.5 };
  const [modo, setModo] = useState<Modo>(inicial.modo);
  const [nominal, setNominal] = useState(inicial.nominal);
  const [inflacao, setInflacao] = useState(inicial.inflacao);
  const [mensal, setMensal] = useState(0.5);
  const [meses, setMeses] = useState(12);
  useEffect(() => {
    setModo(inicial.modo);
    setNominal(inicial.nominal);
    setInflacao(inicial.inflacao);
    setMensal(0.5);
    setMeses(12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acao]);

  const real = jurosReal(nominal / 100, inflacao / 100);
  const emReais = 1000 * (1 + nominal / 100);
  const poder = emReais / (1 + inflacao / 100);
  const somada = (mensal * meses) / 100;
  const certa = acumulada(mensal / 100, meses);

  const leitura =
    modo === "real"
      ? `R$ 1.000 rendendo ${fmt(nominal, 1)}% viram R$ ${fmt(emReais, 2)}. Com inflação de ${fmt(inflacao, 1)}%, isso compra o que R$ ${fmt(poder, 2)} compram hoje: juro real de ${fmt(
          real * 100,
          2,
        )}%${real < 0 ? ", ou seja, você perdeu poder de compra" : ""}. Subtrair dá ${fmt(nominal - inflacao, 1)}%, perto, mas não igual.`
      : `${fmt(mensal, 1)}% ao mês por ${meses} meses: somando dá ${fmt(somada * 100, 2)}%, mas a inflação acumulada é ${fmt(certa * 100, 2)}%, porque cada mês aumenta preços que já tinham subido.`;

  const max = modo === "real" ? Math.max(1250, emReais) : Math.max(certa, somada, 0.01);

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
              { valor: "real", rotulo: "Juro real" },
              { valor: "acumulada", rotulo: "Inflação acumulada" },
            ]}
            valor={modo}
            aoEscolher={setModo}
          />
          {modo === "real" ? (
            <>
              <Deslizante rotulo="Rendimento no ano" valor={nominal} min={0} max={20} passo={0.5} aoMudar={setNominal} formatar={(v) => `${fmt(v, 1)}%`} />
              <Deslizante rotulo="Inflação no ano" valor={inflacao} min={0} max={15} passo={0.5} aoMudar={setInflacao} formatar={(v) => `${fmt(v, 1)}%`} />
              <p className="diag-gini">
                Juro real <strong>{fmt(real * 100, 2)}%</strong>
              </p>
            </>
          ) : (
            <>
              <Deslizante rotulo="Inflação por mês" valor={mensal} min={0.1} max={3} passo={0.1} aoMudar={setMensal} formatar={(v) => `${fmt(v, 1)}%`} />
              <Deslizante rotulo="Meses" valor={meses} min={2} max={36} passo={1} aoMudar={setMeses} formatar={(v) => fmt(v, 0)} />
              <p className="diag-gini">
                Acumulada <strong>{fmt(certa * 100, 2)}%</strong>
              </p>
            </>
          )}
        </>
      }
    >
      {modo === "real" ? (
        <Barras
          titulo={titulo}
          leitura={leitura}
          max={max}
          itens={[
            { nome: "Aplicado hoje", valor: 1000, texto: "R$ 1.000,00", cor: "var(--nevoa-forte)" },
            { nome: "Daqui a 1 ano", valor: emReais, texto: `R$ ${fmt(emReais, 2)}`, cor: "var(--guara)" },
            { nome: "Em preços de hoje", valor: poder, texto: `R$ ${fmt(poder, 2)}`, cor: real < 0 ? "var(--erro)" : "var(--folha)" },
          ]}
        />
      ) : (
        <Barras
          titulo={titulo}
          leitura={leitura}
          max={max}
          itens={[
            { nome: "Somando os meses", valor: somada, texto: `${fmt(somada * 100, 2)}%`, cor: "var(--nevoa-forte)" },
            { nome: "Acumulando", valor: certa, texto: `${fmt(certa * 100, 2)}%`, cor: "var(--folha)" },
          ]}
        />
      )}
    </Figura>
  );
}
