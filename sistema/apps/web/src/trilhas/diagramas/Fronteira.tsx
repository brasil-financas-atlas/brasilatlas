import { useEffect, useState, type ReactNode } from "react";
import { Botoes, Deslizante, Figura, fmt } from "./comum";
import { comparar, custoDeB, custoMarginal, fronteiraY, type Produtor } from "./economia-modelo";

/*
 * Fronteira de possibilidades de produção.
 * - custo_oportunidade: um ponto anda sobre a fronteira curva e mostra quanto se abre mão a cada unidade a mais.
 * - crescimento: tecnologia ou mais trabalhadores empurram a fronteira para fora.
 * - vantagem_comparativa: Ana e Bruno, com fronteiras retas, ganham ao se especializar e trocar.
 */

const L = 400;
const H = 280;
const M = { e: 46, d: 16, t: 16, b: 40 };
const XMAX = 100;
const YMAX = 100;

const ANA: Produtor = { nome: "Ana", a: 30, b: 10 };
const BRUNO: Produtor = { nome: "Bruno", a: 20, b: 10 };

type Modo = "custo_oportunidade" | "crescimento" | "vantagem_comparativa";
const modoDe = (a?: string): Modo => (a === "crescimento" || a === "vantagem_comparativa" ? a : "custo_oportunidade");

export default function Fronteira({ acao, titulo, legenda, destaque }: { acao?: string; titulo: string; legenda?: ReactNode; destaque?: string | null }) {
  const [modo, setModo] = useState<Modo>(modoDe(acao));
  const [x, setX] = useState(40);
  const [tec, setTec] = useState(acao === "crescimento" ? 30 : 0);
  const [troca, setTroca] = useState(false);
  useEffect(() => {
    setModo(modoDe(acao));
    setTec(acao === "crescimento" ? 30 : 0);
  }, [acao]);

  const px = (v: number, max = XMAX * 1.35) => M.e + (v / max) * (L - M.e - M.d);
  const py = (v: number, max = YMAX * 1.35) => M.t + (1 - v / max) * (H - M.t - M.b);
  const curva = (xm: number, ym: number) =>
    Array.from({ length: 41 }, (_, i) => {
      const xi = (xm * i) / 40;
      return `${px(xi)},${py(fronteiraY(xi, xm, ym))}`;
    }).join(" ");

  let leitura: string;
  let corpo: ReactNode;
  let controles: ReactNode;

  if (modo === "vantagem_comparativa") {
    const r = comparar(ANA, BRUNO);
    const fim = troca ? r.com : r.sem;
    leitura = troca
      ? `Ana faz só brigadeiros (${ANA.a}) e Bruno só bolos (${BRUNO.b}). Juntos: ${fim.a} brigadeiros e ${fim.b} bolos, ${fim.a - r.sem.a} brigadeiros a mais que sem troca, com o mesmo trabalho. Cada um faz aquilo em que abre mão de menos.`
      : `Sem troca, cada um passa meio dia em cada coisa: juntos fazem ${r.sem.a} brigadeiros e ${r.sem.b} bolos. Para Ana, 1 bolo custa ${fmt(custoDeB(ANA), 0)} brigadeiros; para Bruno, só ${fmt(custoDeB(BRUNO), 0)}.`;
    const sx = (v: number) => px(v, 36);
    const sy = (v: number) => py(v, 13);
    corpo = (
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <line x1={sx(0)} y1={sy(0)} x2={sx(36)} y2={sy(0)} className="diag-eixo" />
        <line x1={sx(0)} y1={sy(0)} x2={sx(0)} y2={sy(13)} className="diag-eixo" />
        <text x={sx(36)} y={H - 8} textAnchor="end" className="diag-rotulo-eixo">
          Brigadeiros por dia
        </text>
        <text x={8} y={M.t + 2} className="diag-rotulo-eixo">
          Bolos
        </text>
        <line x1={sx(ANA.a)} y1={sy(0)} x2={sx(0)} y2={sy(ANA.b)} className="diag-curva" stroke="var(--folha)" />
        <line x1={sx(BRUNO.a)} y1={sy(0)} x2={sx(0)} y2={sy(BRUNO.b)} className="diag-curva" stroke="var(--guara)" strokeDasharray="7 4" />
        <text x={sx(ANA.a) - 4} y={sy(0) - 8} textAnchor="end" className="diag-nome-curva" fill="var(--folha)">
          Ana
        </text>
        <text x={sx(BRUNO.a) - 4} y={sy(0) - 26} textAnchor="end" className="diag-nome-curva" fill="var(--guara)">
          Bruno
        </text>
        {troca ? (
          <>
            <circle cx={sx(ANA.a)} cy={sy(0)} r={7} className="diag-ponto" />
            <circle cx={sx(0)} cy={sy(BRUNO.b)} r={7} className="diag-ponto" fill="var(--guara)" />
          </>
        ) : (
          <>
            <circle cx={sx(ANA.a / 2)} cy={sy(ANA.b / 2)} r={7} className="diag-ponto" />
            <circle cx={sx(BRUNO.a / 2)} cy={sy(BRUNO.b / 2)} r={7} className="diag-ponto" fill="var(--guara)" />
          </>
        )}
        <rect x={sx(18)} y={sy(12.6)} width={150} height={44} rx={8} fill="var(--capim-claro)" stroke="var(--folha)" />
        <text x={sx(18) + 10} y={sy(12.6) + 18} className="diag-valor">
          Juntos: {fim.a} brigadeiros
        </text>
        <text x={sx(18) + 10} y={sy(12.6) + 35} className="diag-valor">
          e {fim.b} bolos
        </text>
      </svg>
    );
    controles = (
      <Botoes
        rotulo="Como trabalham"
        valor={troca ? "troca" : "sozinhos"}
        aoEscolher={(v) => setTroca(v === "troca")}
        opcoes={[
          { valor: "sozinhos", rotulo: "Cada um faz tudo" },
          { valor: "troca", rotulo: "Especializam e trocam" },
        ]}
      />
    );
  } else {
    const fator = 1 + tec / 100;
    const xm = XMAX * (modo === "crescimento" ? fator : 1);
    const ym = YMAX * (modo === "crescimento" ? fator : 1);
    const xa = Math.min(x, XMAX - 1);
    const ya = fronteiraY(xa, XMAX, YMAX);
    const custo = custoMarginal(xa, XMAX, YMAX);
    leitura =
      modo === "crescimento"
        ? tec === 0
          ? "Sem mudança, a economia só escolhe um ponto da fronteira. Arraste a tecnologia para ver a fronteira ir para fora."
          : `Com ${fmt(tec, 0)}% mais produtividade, a fronteira vai para fora: dá para ter mais dos dois bens ao mesmo tempo. Só crescimento faz isso; escolher outro ponto não.`
        : `Fazendo ${fmt(xa, 0)} de alimentos, sobram recursos para ${fmt(ya, 0)} de roupas. Para fazer 1 de alimento a mais, abre-se mão de cerca de ${fmt(custo, 1)} de roupa. Quanto mais alimento, mais caro fica o próximo: a fronteira é curva porque os recursos não servem igualmente para tudo.`;
    corpo = (
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <line x1={px(0)} y1={py(0)} x2={px(XMAX * 1.35)} y2={py(0)} className="diag-eixo" />
        <line x1={px(0)} y1={py(0)} x2={px(0)} y2={py(YMAX * 1.35)} className="diag-eixo" />
        <text x={L - M.d} y={H - 8} textAnchor="end" className="diag-rotulo-eixo">
          Alimentos
        </text>
        <text x={8} y={M.t + 2} className="diag-rotulo-eixo">
          Roupas
        </text>
        {modo === "crescimento" && tec > 0 && <polyline points={curva(XMAX, YMAX)} className="diag-curva diag-curva--antes" stroke="var(--folha)" />}
        <polyline points={curva(xm, ym)} className="diag-curva" stroke="var(--folha)" />
        <text x={px(xm * 0.72)} y={py(fronteiraY(xm * 0.72, xm, ym)) - 10} className="diag-nome-curva" fill="var(--folha)">
          Fronteira
        </text>
        <circle cx={px(30)} cy={py(40)} r={5} className="diag-ponto diag-ponto--vazio" />
        <text x={px(30) + 8} y={py(40) + 4} className="diag-valor">
          ineficiente
        </text>
        <circle cx={px(80)} cy={py(80)} r={5} className="diag-ponto diag-ponto--vazio" />
        <text x={px(80) + 8} y={py(80) + 4} className="diag-valor">
          {fronteiraY(80, xm, ym) >= 80 ? "agora possível" : "impossível hoje"}
        </text>
        {modo === "custo_oportunidade" && (
          <>
            <line x1={px(xa)} x2={px(xa)} y1={py(0)} y2={py(ya)} className="diag-guia" />
            <line x1={px(0)} x2={px(xa)} y1={py(ya)} y2={py(ya)} className="diag-guia" />
            <circle cx={px(xa)} cy={py(ya)} r={7} className="diag-ponto" />
          </>
        )}
      </svg>
    );
    controles =
      modo === "crescimento" ? (
        <Deslizante rotulo="Ganho de produtividade" valor={tec} min={0} max={40} passo={5} aoMudar={setTec} formatar={(v) => `${fmt(v, 0)}%`} />
      ) : (
        <>
          <Deslizante rotulo="Alimentos produzidos" valor={x} min={0} max={99} passo={1} aoMudar={setX} formatar={(v) => fmt(v, 0)} />
          <p className="diag-gini">
            Custo de 1 alimento a mais <strong>{Number.isFinite(custo) ? `${fmt(custo, 1)} de roupa` : "enorme"}</strong>
          </p>
        </>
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
              { valor: "custo_oportunidade", rotulo: "Custo de oportunidade" },
              { valor: "crescimento", rotulo: "Crescimento" },
              { valor: "vantagem_comparativa", rotulo: "Vantagem comparativa" },
            ]}
          />
          {controles}
        </>
      }
    >
      {corpo}
    </Figura>
  );
}
