/*
 * IAguará: o lobo-guará que acompanha o aluno. Desenho próprio em formas chapadas (sem degradê).
 * Quatro expressões. É sempre decorativo (aria-hidden): a fala vai em texto ao lado, no BalaoIAguara.
 */

export type Expressao = "atento" | "pensando" | "comemorando" | "orelhas_baixas";

const PELO = "#D63E1E";
const CAPA = "#1B1712";
const CLARO = "#FFF4EA";
const OLHO = "#123A2C";

function Olhos({ e }: { e: Expressao }) {
  if (e === "comemorando") {
    // Olhos fechados de alegria.
    return (
      <g fill="none" stroke={OLHO} strokeWidth="5" strokeLinecap="round">
        <path d="M70 108 q9 -9 18 0" />
        <path d="M112 108 q9 -9 18 0" />
      </g>
    );
  }
  const olhar = e === "pensando" ? { dx: 3, dy: -3 } : { dx: 0, dy: 0 };
  return (
    <g>
      <ellipse cx="79" cy="108" rx="8" ry={e === "orelhas_baixas" ? 7 : 9} fill={OLHO} />
      <ellipse cx="121" cy="108" rx="8" ry={e === "orelhas_baixas" ? 7 : 9} fill={OLHO} />
      <circle cx={81 + olhar.dx} cy={105 + olhar.dy} r="2.6" fill="#fff" />
      <circle cx={123 + olhar.dx} cy={105 + olhar.dy} r="2.6" fill="#fff" />
      {e === "pensando" && (
        <path d="M110 92 q11 -7 22 -2" fill="none" stroke={CAPA} strokeWidth="4.5" strokeLinecap="round" />
      )}
      {e === "orelhas_baixas" && (
        <g fill="none" stroke={CAPA} strokeWidth="4.5" strokeLinecap="round">
          <path d="M68 99 l17 -6" />
          <path d="M132 99 l-17 -6" />
        </g>
      )}
    </g>
  );
}

function Orelhas({ e }: { e: Expressao }) {
  // Orelhas altas, a marca do lobo-guará. Baixas, elas abrem para os lados.
  const baixas = e === "orelhas_baixas";
  const esquerda = baixas ? "M66 84 L10 52 L58 112 Z" : "M62 86 L44 8 L94 70 Z";
  const esquerdaDentro = baixas ? "M64 90 L26 62 L60 104 Z" : "M64 78 L52 28 L84 68 Z";
  const direita = baixas ? "M134 84 L190 52 L142 112 Z" : "M138 86 L156 8 L106 70 Z";
  const direitaDentro = baixas ? "M136 90 L174 62 L140 104 Z" : "M136 78 L148 28 L116 68 Z";
  return (
    <g className="iaguara__orelhas">
      <path d={esquerda} fill={PELO} stroke={PELO} strokeWidth="6" strokeLinejoin="round" />
      <path d={esquerdaDentro} fill={CLARO} />
      <path d={direita} fill={PELO} stroke={PELO} strokeWidth="6" strokeLinejoin="round" />
      <path d={direitaDentro} fill={CLARO} />
    </g>
  );
}

export default function IAguara({
  expressao = "atento",
  tamanho = 96,
  className,
}: {
  expressao?: Expressao;
  tamanho?: number;
  className?: string;
}) {
  return (
    <svg
      className={`iaguara iaguara--${expressao}${className ? ` ${className}` : ""}`}
      viewBox="0 0 200 220"
      width={tamanho}
      height={(tamanho * 220) / 200}
      aria-hidden="true"
      focusable="false"
    >
      {/* Capa preta do pescoço, a crina do lobo-guará. */}
      <path d="M26 220 C30 188 58 168 100 168 C142 168 170 188 174 220 Z" fill={CAPA} />
      {/* Garganta clara, entre a capa e o focinho. */}
      <path d="M76 160 C84 178 92 196 100 210 C108 196 116 178 124 160 Z" fill={CLARO} />
      <Orelhas e={expressao} />
      {/* Cabeça: larga em cima, afinando no focinho comprido. */}
      <path
        d="M100 58 C132 58 156 78 156 106 C156 128 140 142 124 154 C116 162 110 172 100 186 C90 172 84 162 76 154 C60 142 44 128 44 106 C44 78 68 58 100 58 Z"
        fill={PELO}
      />
      <Olhos e={expressao} />
      {/* Focinho escuro e nariz. */}
      <path d="M88 150 C92 160 96 172 100 186 C104 172 108 160 112 150 C108 147 92 147 88 150 Z" fill={CAPA} />
      <ellipse cx="100" cy="182" rx="9" ry="7" fill={CAPA} />
      {expressao === "comemorando" && <path d="M91 191 q9 12 18 0 Z" fill="#E86B6B" stroke={CAPA} strokeWidth="2.5" strokeLinejoin="round" />}
    </svg>
  );
}
