import { useEffect, useState, type ReactElement, type ReactNode } from "react";
import { Botoes, Deslizante, Figura, fmt } from "./comum";

/* PIB pela ótica da despesa (barras empilhadas, importações descontadas) e PIB nominal contra real. */

const COMPONENTES = [
  { chave: "c", nome: "Consumo das famílias (C)", cor: "var(--capim)" },
  { chave: "i", nome: "Investimento (I)", cor: "var(--certo)" },
  { chave: "g", nome: "Gasto do governo (G)", cor: "var(--folha)" },
  { chave: "x", nome: "Exportações (X)", cor: "var(--guara)" },
] as const;

type Valores = { c: number; i: number; g: number; x: number; m: number };
const INICIAL: Valores = { c: 620, i: 180, g: 240, x: 130, m: 170 };

export const pibDespesa = (v: Valores) => v.c + v.i + v.g + v.x - v.m;
/** Crescimento real a partir do nominal e da inflação (deflator): (1 + n) / (1 + p) - 1. */
export const crescimentoReal = (nominal: number, inflacao: number) => (1 + nominal) / (1 + inflacao) - 1;

export default function Pib({
  acao = "pib_despesa",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const [modo, setModo] = useState(acao === "pib_real" ? "pib_real" : "pib_despesa");
  const [v, setV] = useState<Valores>(INICIAL);
  const [nominal2, setNominal2] = useState(1100);
  const [inflacao, setInflacao] = useState(6);
  useEffect(() => setModo(acao === "pib_real" ? "pib_real" : "pib_despesa"), [acao]);

  const pib = pibDespesa(v);
  const L = 400;
  const escala = 300 / 1400;

  let leitura: string;
  let desenho: ReactElement;
  if (modo === "pib_despesa") {
    leitura = `PIB = C + I + G + X - M = ${v.c} + ${v.i} + ${v.g} + ${v.x} - ${v.m} = ${pib} bilhões. A importação entra com sinal de menos porque o que foi produzido lá fora já está dentro de C, I e G.`;
    let acum = 40;
    desenho = (
      <svg viewBox={`0 0 ${L} 220`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <text x={40} y={22} className="diag-rotulo-eixo">
          Gastos com bens e serviços (R$ bilhões)
        </text>
        {COMPONENTES.map((c) => {
          const largura = v[c.chave] * escala;
          const xi = acum;
          acum += largura;
          return (
            <g key={c.chave}>
              <rect x={xi} y={34} width={largura} height={54} fill={c.cor} stroke="var(--papel)" strokeWidth="2" />
              {largura > 26 && (
                <text x={xi + largura / 2} y={66} textAnchor="middle" className="diag-nome-curva" fill={c.chave === "c" ? "var(--folha)" : "var(--papel)"}>
                  {c.chave.toUpperCase()}
                </text>
              )}
            </g>
          );
        })}
        {/* Importações: descontadas do fim da barra */}
        <rect x={acum - v.m * escala} y={96} width={v.m * escala} height={30} fill="var(--erro-claro)" stroke="var(--erro)" strokeWidth="2" strokeDasharray="5 3" />
        <text x={acum - (v.m * escala) / 2} y={116} textAnchor="middle" className="diag-nome-curva" fill="var(--erro)">
          - M
        </text>
        <rect x={40} y={150} width={pib * escala} height={40} rx={6} fill="var(--folha)" />
        <text x={48} y={176} className="diag-nome-curva" fill="var(--papel)">
          PIB = {pib}
        </text>
        <line x1={40 + pib * escala} x2={40 + pib * escala} y1={30} y2={196} className="diag-guia" />
      </svg>
    );
  } else {
    const n = nominal2 / 1000 - 1;
    const p = inflacao / 100;
    const real2 = nominal2 / (1 + p);
    const g = crescimentoReal(n, p);
    leitura = `O PIB nominal foi de 1.000 para ${fmt(nominal2, 0)} bilhões (${fmt(n * 100, 1)}%). Com preços ${fmt(inflacao, 1)}% mais altos, o PIB real do ano 2, a preços do ano 1, é ${fmt(real2, 0)} bilhões: crescimento real de ${fmt(g * 100, 1)}%. ${
      g < 0 ? "A economia produziu menos, mesmo com o número nominal maior." : ""
    }`;
    const barra = (valor: number, xi: number, cor: string, rotulo: string) => (
      <g>
        <rect x={xi} y={190 - valor * 0.13} width={70} height={valor * 0.13} fill={cor} />
        <text x={xi + 35} y={184 - valor * 0.13} textAnchor="middle" className="diag-valor">
          {fmt(valor, 0)}
        </text>
        <text x={xi + 35} y={206} textAnchor="middle" className="diag-valor">
          {rotulo}
        </text>
      </g>
    );
    desenho = (
      <svg viewBox={`0 0 ${L} 214`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <line x1={20} x2={L - 10} y1={190} y2={190} className="diag-eixo" />
        {barra(1000, 40, "var(--nevoa-forte)", "Ano 1")}
        {barra(nominal2, 150, "var(--capim)", "Ano 2 nominal")}
        {barra(real2, 260, "var(--folha)", "Ano 2 real")}
      </svg>
    );
  }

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
            valor={modo}
            aoEscolher={setModo}
            opcoes={[
              { valor: "pib_despesa", rotulo: "PIB pela despesa" },
              { valor: "pib_real", rotulo: "Nominal e real" },
            ]}
          />
          {modo === "pib_despesa" ? (
            <>
              {COMPONENTES.map((c) => (
                <Deslizante key={c.chave} rotulo={c.nome} valor={v[c.chave]} min={0} max={800} passo={10} aoMudar={(n) => setV((a) => ({ ...a, [c.chave]: n }))} formatar={(n) => fmt(n, 0)} />
              ))}
              <Deslizante rotulo="Importações (M)" valor={v.m} min={0} max={400} passo={10} aoMudar={(n) => setV((a) => ({ ...a, m: n }))} formatar={(n) => fmt(n, 0)} />
            </>
          ) : (
            <>
              <Deslizante rotulo="PIB nominal do ano 2" valor={nominal2} min={900} max={1300} passo={10} aoMudar={setNominal2} formatar={(n) => fmt(n, 0)} />
              <Deslizante rotulo="Inflação no ano (deflator)" valor={inflacao} min={0} max={25} passo={0.5} aoMudar={setInflacao} formatar={(n) => `${fmt(n, 1)}%`} />
            </>
          )}
        </>
      }
    >
      {desenho}
    </Figura>
  );
}
