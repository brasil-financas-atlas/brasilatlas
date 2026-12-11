import { useEffect, useState, type ReactNode } from "react";
import { Botoes, Deslizante, Figura, fmt } from "./comum";

/* Caminho da Selic até a inflação, aceso um elo por vez, e uma calculadora da regra de Taylor. */

const ELOS_SOBE = [
  { s: "sobe", t: "Copom sobe a Selic", d: "Os juros de curto prazo da economia sobem junto." },
  { s: "sobe", t: "Crédito fica mais caro e poupar rende mais", d: "Financiamento, cartão e empréstimo encarecem; a renda fixa paga mais." },
  { s: "desce", t: "Consumo e investimento caem", d: "Famílias adiam compras a prazo; empresas adiam máquinas e obras." },
  { s: "sobe", t: "O real tende a se valorizar", d: "Juro alto atrai dinheiro de fora; o dólar mais barato barateia importados." },
  { s: "desce", t: "Demanda menor, preços sobem menos", d: "Com menos compradores, fica difícil reajustar. A inflação cede em 6 a 18 meses." },
] as const;

const ELOS_DESCE = ELOS_SOBE.map((e, i) => ({
  ...e,
  s: e.s === "sobe" ? ("desce" as const) : ("sobe" as const),
  t: ["Copom corta a Selic", "Crédito fica mais barato e poupar rende menos", "Consumo e investimento aumentam", "O real tende a se desvalorizar", "Demanda maior, preços sobem mais"][i]!,
  d: [
    "Os juros de curto prazo da economia caem junto.",
    "Financiar fica mais fácil; a renda fixa paga menos.",
    "Vale a pena comprar a prazo e investir agora.",
    "Sai dinheiro do país; importados e insumos ficam mais caros.",
    "A economia aquece. Se passar do potencial, a inflação sobe.",
  ][i]!,
}));

/** Regra de Taylor: i = r* + pi + 0,5 (pi - meta) + 0,5 hiato. Tudo em % ao ano. */
export function taylor(inflacao: number, meta: number, hiato: number, neutro: number) {
  return neutro + inflacao + 0.5 * (inflacao - meta) + 0.5 * hiato;
}

function semMovimento() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export default function Selic({
  acao = "selic_sobe",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const [sentido, setSentido] = useState(acao === "selic_desce" ? "selic_desce" : "selic_sobe");
  const [acesos, setAcesos] = useState(semMovimento() ? 5 : 1);
  const [pi, setPi] = useState(6);
  const [hiato, setHiato] = useState(1);
  const meta = 3;
  const neutro = 5;

  useEffect(() => setSentido(acao === "selic_desce" ? "selic_desce" : "selic_sobe"), [acao]);
  useEffect(() => {
    if (semMovimento()) {
      setAcesos(5);
      return;
    }
    setAcesos(1);
    const ids = [1, 2, 3, 4].map((k) => window.setTimeout(() => setAcesos(k + 1), k * 700));
    return () => ids.forEach((i) => window.clearTimeout(i));
  }, [sentido]);

  const elos = sentido === "selic_sobe" ? ELOS_SOBE : ELOS_DESCE;
  const sugerida = taylor(pi, meta, hiato, neutro);
  const leitura = `${elos.slice(0, acesos).map((e) => e.t).join(", depois ")}. Regra de Taylor com inflação de ${fmt(pi, 1)}%, meta de ${meta}%, hiato de ${fmt(hiato, 1)}% e juro neutro de ${neutro}% sugere Selic de ${fmt(sugerida, 2)}% ao ano.`;

  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Botoes
            rotulo="Decisão do Copom"
            valor={sentido}
            aoEscolher={setSentido}
            opcoes={[
              { valor: "selic_sobe", rotulo: "Subir a Selic" },
              { valor: "selic_desce", rotulo: "Cortar a Selic" },
            ]}
          />
          <div className="diag-taylor">
            <p className="diag-botoes__rotulo">Regra de Taylor</p>
            <Deslizante rotulo="Inflação esperada" valor={pi} min={0} max={12} passo={0.5} aoMudar={setPi} formatar={(v) => `${fmt(v, 1)}%`} />
            <Deslizante
              rotulo="Hiato do produto"
              valor={hiato}
              min={-4}
              max={4}
              passo={0.5}
              aoMudar={setHiato}
              formatar={(v) => `${fmt(v, 1)}% ${v > 0 ? "(aquecida)" : v < 0 ? "(fria)" : ""}`}
            />
            <p className="diag-gini">
              Selic sugerida <strong>{fmt(sugerida, 2)}%</strong>
            </p>
            <p className="diag-nota">
              Meta de {meta}% e juro neutro real de {neutro}%, valores de exemplo. A regra é um guia: o Copom olha também expectativas e riscos.
            </p>
          </div>
        </>
      }
    >
      <ol className="diag-cadeia">
        {elos.map((e, i) => (
          <li key={e.t} className={`diag-elo${i < acesos ? " diag-elo--aceso" : ""}`}>
            <span className={`diag-elo__seta diag-elo__seta--${e.s}`} aria-hidden="true">
              {e.s === "sobe" ? "↑" : "↓"}
            </span>
            <span>
              <strong>{e.t}</strong>
              <span>{e.d}</span>
            </span>
          </li>
        ))}
      </ol>
    </Figura>
  );
}
