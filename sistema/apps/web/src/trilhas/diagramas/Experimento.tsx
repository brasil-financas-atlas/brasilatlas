import { useEffect, useState, type ReactNode } from "react";
import { Botoes, Figura, fmt } from "./comum";
import { EFEITO_REAL, experimento } from "./economia-modelo";

/*
 * Causa ou coincidência: 200 alunos, metade motivada. Quem escolhe fazer reforço já tende a ir melhor,
 * então a comparação simples exagera o efeito. Com sorteio, os dois grupos ficam parecidos e sobra só o efeito do reforço.
 */

type Modo = "escolha_propria" | "sorteio";
const L = 400;
const H = 250;

function Grupo({ x, rotulo, motivados, outros, media }: { x: number; rotulo: string; motivados: number; outros: number; media: number }) {
  // 10 bolinhas por linha; cada bolinha vale 2 alunos.
  const bolinhas = [...Array.from({ length: motivados / 2 }, () => true), ...Array.from({ length: outros / 2 }, () => false)];
  return (
    <g>
      <text x={x} y={20} className="diag-rotulo-eixo">
        {rotulo}
      </text>
      {bolinhas.map((m, i) => (
        <circle key={i} cx={x + 8 + (i % 10) * 15} cy={36 + Math.floor(i / 10) * 15} r={5.5} fill={m ? "var(--capim)" : "var(--nevoa-forte)"} stroke="var(--folha)" strokeWidth="1" />
      ))}
      <rect x={x} y={H - 40 - (media - 50) * 3} width={150} height={(media - 50) * 3} fill="var(--folha)" opacity="0.15" />
      <text x={x + 75} y={H - 46 - (media - 50) * 3} textAnchor="middle" className="diag-nome-curva" fill="var(--folha)">
        média {fmt(media, 1)}
      </text>
    </g>
  );
}

export default function Experimento({ acao, titulo, legenda, destaque }: { acao?: string; titulo: string; legenda?: ReactNode; destaque?: string | null }) {
  const [modo, setModo] = useState<Modo>(acao === "sorteio" ? "sorteio" : "escolha_propria");
  useEffect(() => setModo(acao === "sorteio" ? "sorteio" : "escolha_propria"), [acao]);
  const r = experimento(modo);
  const leitura =
    modo === "sorteio"
      ? `Com sorteio, cada grupo tem metade de motivados. A diferença de notas é ${fmt(r.diferenca, 1)} pontos: exatamente o efeito do reforço. O sorteio deixa os grupos iguais em tudo, menos no reforço.`
      : `Cada um escolheu. No reforço ficaram ${r.reforco.motivados} motivados e ${r.reforco.outros} não motivados; fora dele, o contrário. A diferença de notas é ${fmt(r.diferenca, 1)} pontos, mas o reforço só vale ${EFEITO_REAL}: os outros ${fmt(r.diferenca - EFEITO_REAL, 1)} vêm da motivação, não do reforço.`;
  return (
    <Figura
      titulo={titulo}
      legenda={legenda}
      leitura={leitura}
      destaque={destaque}
      controles={
        <>
          <Botoes
            rotulo="Quem faz o reforço"
            valor={modo}
            aoEscolher={setModo}
            opcoes={[
              { valor: "escolha_propria", rotulo: "Cada aluno escolhe" },
              { valor: "sorteio", rotulo: "Sorteio" },
            ]}
          />
          <p className="diag-gini">
            Diferença medida <strong>{fmt(r.diferenca, 1)} pontos</strong>
          </p>
          <p className="diag-gini">
            Efeito verdadeiro <strong>{EFEITO_REAL} pontos</strong>
          </p>
          <ul className="diag-legenda-areas">
            <li>
              <span className="diag-amostra" style={{ background: "var(--capim)" }} /> motivado (2 alunos)
            </li>
            <li>
              <span className="diag-amostra" style={{ background: "var(--nevoa-forte)" }} /> não motivado
            </li>
          </ul>
        </>
      }
    >
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <Grupo x={20} rotulo="Fez o reforço" motivados={r.reforco.motivados} outros={r.reforco.outros} media={r.mReforco} />
        <Grupo x={220} rotulo="Não fez" motivados={r.controle.motivados} outros={r.controle.outros} media={r.mControle} />
        <line x1={10} x2={L - 10} y1={H - 40} y2={H - 40} className="diag-eixo" />
        <text x={L / 2} y={H - 18} textAnchor="middle" className="diag-valor">
          altura da faixa: nota média (a partir de 50)
        </text>
      </svg>
    </Figura>
  );
}
