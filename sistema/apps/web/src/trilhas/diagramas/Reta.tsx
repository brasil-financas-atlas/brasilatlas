import { useEffect, useState, type ReactNode } from "react";
import { Botoes, DefSeta, Deslizante, Figura, fmt, useTransicao } from "./comum";

/*
 * Reta numérica do saldo: à esquerda do zero fica a dívida, à direita o dinheiro seu.
 * Depositar ou pagar anda para a direita; gastar anda para a esquerda.
 */

const L = 400;
const H = 170;
const MIN = -800;
const MAX = 800;
const X0 = 24;
const X1 = L - 24;
const Y = 96;

const x = (v: number) => X0 + ((v - MIN) / (MAX - MIN)) * (X1 - X0);
const reais = (v: number) => `${v < 0 ? "−" : ""}R$ ${fmt(Math.abs(v), 0)}`;

type Sentido = "entra" | "sai";

const PRESETS: Record<string, { saldo: number; valor: number; sentido: Sentido }> = {
  pagar_divida: { saldo: -300, valor: 180, sentido: "entra" },
  gastar_alem: { saldo: 200, valor: 350, sentido: "sai" },
  quitar: { saldo: -250, valor: 250, sentido: "entra" },
};

export function estadoSaldo(saldo: number, mov: number): string {
  const fim = saldo + mov;
  return fim < 0 ? "dívida" : fim === 0 ? "quitado" : "dinheiro seu";
}

export default function Reta({
  acao = "pagar_divida",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const inicial = PRESETS[acao] ?? PRESETS.pagar_divida!;
  const [saldo, setSaldo] = useState(inicial.saldo);
  const [valor, setValor] = useState(inicial.valor);
  const [sentido, setSentido] = useState<Sentido>(inicial.sentido);
  useEffect(() => {
    setSaldo(inicial.saldo);
    setValor(inicial.valor);
    setSentido(inicial.sentido);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acao]);

  const mov = sentido === "entra" ? valor : -valor;
  const fim = saldo + mov;
  const t = useTransicao({ saldo, fim });

  const num = (v: number) => `${v < 0 ? "−" : ""}${fmt(Math.abs(v), 0)}`;
  const conta = `${saldo < 0 ? `(${num(saldo)})` : num(saldo)} ${mov >= 0 ? "+" : "−"} ${fmt(Math.abs(mov), 0)} = ${num(fim)}`;
  const situacao = estadoSaldo(saldo, mov);
  const leitura =
    `Saldo de ${reais(saldo)}, ${sentido === "entra" ? "entram" : "saem"} R$ ${fmt(valor, 0)}: ${conta}. ` +
    (situacao === "dívida"
      ? `Ainda é dívida: faltam R$ ${fmt(-fim, 0)} para chegar ao zero.`
      : situacao === "quitado"
        ? "Chegou ao zero: a dívida está quitada, mas não sobra nada."
        : saldo < 0
          ? `Passou do zero: quitou a dívida e sobram R$ ${fmt(fim, 0)}.`
          : `Sobram R$ ${fmt(fim, 0)}.`);

  const marcas = [-800, -600, -400, -200, 0, 200, 400, 600, 800];
  const cor = mov >= 0 ? "var(--certo)" : "var(--guara)";

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Deslizante rotulo="Saldo no começo" valor={saldo} min={-400} max={400} passo={10} aoMudar={setSaldo} formatar={reais} />
          <Botoes
            rotulo="O dinheiro"
            opcoes={[
              { valor: "entra", rotulo: "Entra (depósito, pagamento)" },
              { valor: "sai", rotulo: "Sai (gasto)" },
            ]}
            valor={sentido}
            aoEscolher={setSentido}
          />
          <Deslizante rotulo="Valor" valor={valor} min={0} max={400} passo={10} aoMudar={setValor} formatar={(v) => `R$ ${fmt(v, 0)}`} />
          <p className="diag-gini">
            Saldo no fim <strong>{reais(fim)}</strong>
          </p>
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <defs>
          <DefSeta id="reta-seta" cor={cor} />
        </defs>
        <rect x={X0} y={Y - 10} width={x(0) - X0} height={20} fill="var(--erro-claro)" />
        <rect x={x(0)} y={Y - 10} width={X1 - x(0)} height={20} fill="var(--certo-claro)" />
        <text x={(X0 + x(0)) / 2} y={Y + 48} textAnchor="middle" className="diag-rotulo-eixo">
          dívida
        </text>
        <text x={(x(0) + X1) / 2} y={Y + 48} textAnchor="middle" className="diag-rotulo-eixo">
          dinheiro seu
        </text>
        <line x1={X0} x2={X1} y1={Y} y2={Y} className="diag-eixo" />
        {marcas.map((m) => (
          <g key={m}>
            <line x1={x(m)} x2={x(m)} y1={Y - (m === 0 ? 14 : 6)} y2={Y + (m === 0 ? 14 : 6)} className="diag-eixo" />
            <text x={x(m)} y={Y + 28} textAnchor="middle" className="diag-valor">
              {m === 0 ? "0" : fmt(m, 0)}
            </text>
          </g>
        ))}
        {Math.abs(t.fim - t.saldo) > 4 && (
          <path
            d={`M ${x(t.saldo)} ${Y - 22} Q ${(x(t.saldo) + x(t.fim)) / 2} ${Y - 64} ${x(t.fim)} ${Y - 22}`}
            fill="none"
            stroke={cor}
            strokeWidth={3}
            markerEnd="url(#reta-seta)"
          />
        )}
        <text x={(x(t.saldo) + x(t.fim)) / 2} y={Y - 50} textAnchor="middle" className="diag-valor" fill={cor}>
          {mov >= 0 ? "+" : "−"}
          {fmt(Math.abs(mov), 0)}
        </text>
        <circle cx={x(t.saldo)} cy={Y} r={7} fill="var(--papel)" stroke="var(--folha)" strokeWidth={2.5} />
        <circle cx={x(t.fim)} cy={Y} r={8} fill="var(--folha)" />
      </svg>
    </Figura>
  );
}
