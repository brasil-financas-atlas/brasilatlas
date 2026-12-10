import { useEffect, useState, type ReactNode } from "react";
import type { Visual } from "../../../api/src/visuais";
import { carregarKatex } from "../katex";
import "./relembre.css";

/*
 * "Relembre": desenho do conceito + fórmula, ao lado da dica. Os desenhos são SVG feitos aqui
 * (sem imagem externa), com cores chapadas, e nunca mostram a resposta do problema: usam letras
 * ou números do próprio enunciado e da linha de cima do aluno.
 */

function Formula({ latex }: { latex: string }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let ativo = true;
    void carregarKatex().then((katex) => {
      if (ativo) setHtml(katex.renderToString(latex, { throwOnError: false, trust: false, strict: "ignore", displayMode: true }));
    });
    return () => {
      ativo = false;
    };
  }, [latex]);
  return html ? (
    <div className="relembre-formula" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <div className="relembre-formula relembre-formula--texto">{latex}</div>
  );
}

interface Ficha {
  titulo: string;
  formula: string;
  legenda: string;
  desenho: ReactNode;
}

const AZUL = "#022D94";
const TINTA = "#1B2430";

function Pitagoras() {
  return (
    <svg viewBox="50 -12 240 248" role="img" aria-label="Triângulo retângulo com um quadrado em cada lado">
      <polygon className="r-area" points="70,80 130,80 130,140 70,140" fill="#FCE9A8" stroke="#B8930A" strokeWidth="2" />
      <polygon className="r-area r-a2" points="130,140 210,140 210,220 130,220" fill="#DCE5FB" stroke={AZUL} strokeWidth="2" />
      <polygon className="r-area r-a3" points="130,80 210,140 270,60 190,0" fill="#DDF3E6" stroke="#1E7A4C" strokeWidth="2" />
      <polygon className="r-traco" points="130,80 130,140 210,140" fill="#fff" stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
      <polyline points="130,128 142,128 142,140" fill="none" stroke={TINTA} strokeWidth="2" />
      <text x="98" y="117" className="r-rotulo" textAnchor="middle">a²</text>
      <text x="170" y="186" className="r-rotulo" textAnchor="middle">b²</text>
      <text x="200" y="76" className="r-rotulo" textAnchor="middle">c²</text>
      <text x="137" y="120" className="r-lado">a</text>
      <text x="172" y="135" className="r-lado" textAnchor="middle">b</text>
      <text x="174" y="103" className="r-lado r-hip">c</text>
    </svg>
  );
}

function Porcentagem({ p }: { p: number }) {
  const cheias = Math.max(1, Math.min(100, Math.round(p)));
  return (
    <svg viewBox="0 0 220 220" role="img" aria-label={`Quadro de 100 quadradinhos com ${cheias} pintados`}>
      {Array.from({ length: 100 }, (_, i) => (
        <rect
          key={i}
          x={10 + (i % 10) * 20}
          y={10 + Math.floor(i / 10) * 20}
          width="18"
          height="18"
          rx="3"
          className={i < cheias ? "r-cheio" : undefined}
          style={i < cheias ? { animationDelay: `${i * 12}ms` } : undefined}
          fill={i < cheias ? "#D6AE0C" : "#EEF2FC"}
        />
      ))}
    </svg>
  );
}

function Barras({ alturas, rotulos, setas }: { alturas: number[]; rotulos: string[]; setas: string }) {
  const larg = 300 / alturas.length;
  return (
    <svg viewBox="0 0 320 200" role="img" aria-label={`Barras crescendo: ${rotulos.join(", ")}`}>
      <line x1="8" y1="170" x2="312" y2="170" stroke={TINTA} strokeWidth="2" />
      {alturas.map((h, i) => {
        const x = 14 + i * larg;
        return (
          <g key={i}>
            <rect className="r-barra" style={{ animationDelay: `${i * 140}ms` }} x={x} y={170 - h} width={larg - 22} height={h} rx="4" fill={i === 0 ? "#DCE5FB" : AZUL} />
            <text x={x + (larg - 22) / 2} y="190" className="r-pequeno" textAnchor="middle">
              {rotulos[i]}
            </text>
            {i > 0 && (
              <text x={x - 11} y={170 - h - 8} className="r-seta" textAnchor="middle">
                {setas}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Desconto() {
  return (
    <svg viewBox="0 0 320 170" role="img" aria-label="Preço 100, desconto de 10% vira 90, outro desconto de 10% vira 81">
      {[
        [100, "100"],
        [90, "90"],
        [81, "81"],
      ].map(([v, t], i) => (
        <g key={i}>
          <rect className="r-barra" style={{ animationDelay: `${i * 160}ms` }} x={20 + i * 105} y={140 - Number(v)} width="70" height={Number(v)} rx="4" fill={i === 0 ? "#DCE5FB" : AZUL} />
          <text x={55 + i * 105} y="160" className="r-pequeno" textAnchor="middle">
            R$ {t}
          </text>
        </g>
      ))}
      <text x="108" y="28" className="r-seta" textAnchor="middle">−10% de 100</text>
      <text x="213" y="38" className="r-seta" textAnchor="middle">−10% de 90</text>
    </svg>
  );
}

function Balanca({ esquerda, direita }: { esquerda: string; direita: string }) {
  const corta = (t: string) => (t.length > 14 ? `${t.slice(0, 13)}…` : t);
  return (
    <svg viewBox="0 0 320 190" role="img" aria-label={`Balança em equilíbrio: ${esquerda} de um lado, ${direita} do outro`}>
      <polygon points="160,60 145,170 175,170" fill="#DDE2E9" />
      <rect x="110" y="168" width="100" height="8" rx="4" fill={TINTA} />
      <g className="r-balanco">
        <line x1="40" y1="60" x2="280" y2="60" stroke={TINTA} strokeWidth="5" strokeLinecap="round" />
        <circle cx="160" cy="60" r="7" fill="#D6AE0C" />
        <line x1="60" y1="60" x2="40" y2="110" stroke={TINTA} strokeWidth="2" />
        <line x1="60" y1="60" x2="100" y2="110" stroke={TINTA} strokeWidth="2" />
        <line x1="260" y1="60" x2="220" y2="110" stroke={TINTA} strokeWidth="2" />
        <line x1="260" y1="60" x2="300" y2="110" stroke={TINTA} strokeWidth="2" />
        <path d="M24 110 h92 a46 20 0 0 1 -92 0z" fill="#DCE5FB" stroke={AZUL} strokeWidth="2" />
        <path d="M204 110 h92 a46 20 0 0 1 -92 0z" fill="#DCE5FB" stroke={AZUL} strokeWidth="2" />
        <text x="70" y="100" className="r-conta" textAnchor="middle">{corta(esquerda)}</text>
        <text x="250" y="100" className="r-conta" textAnchor="middle">{corta(direita)}</text>
      </g>
    </svg>
  );
}

function Parabola() {
  return (
    <svg viewBox="0 0 320 190" role="img" aria-label="Parábola cortando o eixo em dois pontos, x1 e x2">
      <line x1="10" y1="120" x2="310" y2="120" stroke={TINTA} strokeWidth="2" />
      <line x1="160" y1="10" x2="160" y2="180" stroke="#B9C2CF" strokeWidth="1.5" />
      <path className="r-traco" d="M60 20 Q160 220 260 20" fill="none" stroke={AZUL} strokeWidth="4" />
      <circle cx="96" cy="120" r="7" fill="#D6AE0C" stroke={TINTA} strokeWidth="2" />
      <circle cx="224" cy="120" r="7" fill="#D6AE0C" stroke={TINTA} strokeWidth="2" />
      <text x="96" y="146" className="r-lado" textAnchor="middle">x₁</text>
      <text x="224" y="146" className="r-lado" textAnchor="middle">x₂</text>
    </svg>
  );
}

function Posicional() {
  const casas = ["C", "D", "U", ",", "d", "c"];
  return (
    <svg viewBox="0 0 320 170" role="img" aria-label="Quadro de valor posicional: multiplicar por 10 anda a vírgula uma casa">
      {casas.map((c, i) => (
        <g key={c + i}>
          <rect x={16 + i * 48} y="20" width="44" height="40" rx="6" fill={c === "," ? "#FFF3C4" : "#EEF2FC"} stroke="#B9C2CF" />
          <text x={38 + i * 48} y="46" className="r-pequeno" textAnchor="middle">{c === "," ? "vírgula" : c}</text>
        </g>
      ))}
      <text x="16" y="100" className="r-conta">12,5</text>
      <text x="200" y="100" className="r-conta">125</text>
      <path className="r-traco" d="M80 92 C 120 70, 160 70, 190 92" fill="none" stroke={AZUL} strokeWidth="3" />
      <text x="135" y="72" className="r-seta" textAnchor="middle">× 10</text>
      <text x="16" y="140" className="r-pequeno">Centena, dezena, unidade, décimo, centésimo</text>
    </svg>
  );
}

function DivisaoZero() {
  return (
    <svg viewBox="0 0 320 120" role="img" aria-label="Reta numérica com o zero marcado: não dá para dividir por zero">
      <line x1="10" y1="60" x2="310" y2="60" stroke={TINTA} strokeWidth="2" />
      {[-3, -2, -1, 0, 1, 2, 3].map((n, i) => (
        <g key={n}>
          <line x1={40 + i * 40} y1="52" x2={40 + i * 40} y2="68" stroke={TINTA} strokeWidth="2" />
          <text x={40 + i * 40} y="92" className="r-pequeno" textAnchor="middle">{n}</text>
        </g>
      ))}
      <circle cx="160" cy="60" r="14" fill="#FDECEC" stroke="#C2372F" strokeWidth="3" />
      <path d="M152 52 L168 68 M168 52 L152 68" stroke="#C2372F" strokeWidth="3" />
      <text x="160" y="28" className="r-seta" textAnchor="middle">x = 0 sumiu?</text>
    </svg>
  );
}

function separar(linha: string | undefined): [string, string] {
  const partes = (linha ?? "").split("=");
  if (partes.length === 2 && partes[0]!.trim() && partes[1]!.trim()) return [partes[0]!.trim(), partes[1]!.trim()];
  return ["lado esquerdo", "lado direito"];
}

export function ficha(visual: Visual, ctx: { enunciado: string; linhaAcima?: string }): Ficha {
  switch (visual) {
    case "pitagoras":
      return {
        titulo: "Teorema de Pitágoras",
        formula: "a^2 + b^2 = c^2",
        legenda:
          "No triângulo retângulo, a área do quadrado da hipotenusa (c, o lado maior, em frente ao ângulo reto) é a soma das áreas dos quadrados dos catetos.",
        desenho: <Pitagoras />,
      };
    case "porcentagem": {
      const m = /(\d+(?:[.,]\d+)?)\s*%/.exec(ctx.enunciado);
      const p = m ? Number(m[1]!.replace(",", ".")) : 25;
      const pTexto = m ? m[1]! : "25";
      return {
        titulo: "Porcentagem",
        formula: `${pTexto}\\% = \\frac{${pTexto}}{100}`,
        legenda: `${pTexto}% quer dizer ${pTexto} de cada 100. Na conta, ${pTexto}% entra dividido por 100.`,
        desenho: <Porcentagem p={p > 0 && p <= 100 ? p : 25} />,
      };
    }
    case "juros-compostos":
      return {
        titulo: "Juros compostos",
        formula: "M = C \\cdot (1 + i)^{t}",
        legenda: "A cada período, o valor todo é multiplicado por (1 + i): o juro rende sobre o juro. O expoente é o número de períodos.",
        desenho: <Barras alturas={[60, 75, 94, 117, 146]} rotulos={["C", "1º", "2º", "3º", "4º"]} setas="×(1+i)" />,
      };
    case "juros-simples":
      return {
        titulo: "Juros simples",
        formula: "M = C \\cdot (1 + i \\cdot t)",
        legenda: "O juro de cada período é sempre o mesmo, calculado sobre o valor inicial C. O montante cresce em degraus iguais.",
        desenho: <Barras alturas={[60, 80, 100, 120, 140]} rotulos={["C", "1º", "2º", "3º", "4º"]} setas="+J" />,
      };
    case "desconto-sucessivo":
      return {
        titulo: "Descontos em sequência",
        formula: "P_{final} = P \\cdot (1 - d_1) \\cdot (1 - d_2)",
        legenda: "O segundo desconto é sobre o preço que sobrou, não sobre o original. Dois descontos de 10% dão 19% no total, não 20%.",
        desenho: <Desconto />,
      };
    case "balanca": {
      const [e, d] = separar(ctx.linhaAcima);
      return {
        titulo: "Equação é uma balança",
        formula: "a = b \\;\\Rightarrow\\; a + k = b + k",
        legenda: "Os dois lados estão em equilíbrio. Toda operação feita de um lado precisa ser feita do outro: é isso que \"passar para o outro lado\" quer dizer.",
        desenho: <Balanca esquerda={e} direita={d} />,
      };
    }
    case "segundo-grau":
      return {
        titulo: "Equação do 2º grau",
        formula: "x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}, \\quad \\Delta = b^2 - 4ac",
        legenda: "A parábola pode cortar o eixo em dois pontos: com Δ maior que zero, são duas soluções. O ± dá as duas.",
        desenho: <Parabola />,
      };
    case "valor-posicional":
      return {
        titulo: "Lugar da vírgula",
        formula: "12{,}5 \\times 10 = 125",
        legenda: "Cada casa vale 10 vezes a da direita. Multiplicar por 10 anda a vírgula uma casa para a direita; dividir anda para a esquerda.",
        desenho: <Posicional />,
      };
    case "divisao-por-zero":
      return {
        titulo: "Dividir por x",
        formula: "\\frac{a}{x} \\text{ só existe se } x \\neq 0",
        legenda: "Dividir os dois lados por x supõe que x não é zero. Se zero era uma solução, ela some nesse passo.",
        desenho: <DivisaoZero />,
      };
  }
}

export default function Relembre({ visual, enunciado, linhaAcima }: { visual: Visual; enunciado: string; linhaAcima?: string }) {
  const f = ficha(visual, { enunciado, ...(linhaAcima !== undefined ? { linhaAcima } : {}) });
  return (
    <figure className="relembre" key={visual}>
      <div className="relembre-desenho">{f.desenho}</div>
      <figcaption>
        <span className="relembre-sobretitulo">Relembre</span>
        <strong className="relembre-titulo">{f.titulo}</strong>
        <Formula latex={f.formula} />
        <p>{f.legenda}</p>
      </figcaption>
    </figure>
  );
}
