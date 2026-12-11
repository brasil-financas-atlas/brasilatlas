import { useEffect, useRef, useState, type ReactNode } from "react";

/* Peças comuns aos desenhos interativos das aulas OBECON. */

export const fmt = (n: number, casas = 1) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

export const limitar = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

function semMovimento(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Leva cada número do objeto até o alvo em ~450 ms (sem movimento: na hora).
 * Valores não numéricos (booleanos, null) trocam na hora.
 */
export function useTransicao<T extends Record<string, number | boolean | null>>(alvo: T, ms = 450): T {
  const [atual, setAtual] = useState(alvo);
  const deRef = useRef(alvo);
  const atualRef = useRef(alvo);
  atualRef.current = atual;

  useEffect(() => {
    if (semMovimento() || ms <= 0) {
      setAtual(alvo);
      return;
    }
    deRef.current = atualRef.current;
    const inicio = performance.now();
    let quadro = 0;
    const passo = (agora: number) => {
      const t = limitar((agora - inicio) / ms, 0, 1);
      const e = 1 - (1 - t) ** 3;
      const prox = {} as Record<string, number | boolean | null>;
      for (const k of Object.keys(alvo)) {
        const a = deRef.current[k];
        const b = alvo[k] ?? null;
        prox[k] = typeof a === "number" && typeof b === "number" ? a + (b - a) * e : b;
      }
      setAtual(prox as T);
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(alvo), ms]);

  return atual;
}

/** Moldura de todo desenho: título, o desenho, controles, leitura em texto e legenda. */
export function Figura({
  titulo,
  legenda,
  leitura,
  controles,
  children,
  destaque,
}: {
  titulo: string;
  legenda?: ReactNode;
  /** Frase que descreve o estado atual (lida pelo leitor de tela a cada mudança). */
  leitura: ReactNode;
  controles?: ReactNode;
  children: ReactNode;
  /** Faixa curta acima do desenho, por exemplo quando a IA acabou de mexer nele. */
  destaque?: string | null;
}) {
  return (
    <figure className="diag">
      <figcaption className="diag__titulo">{titulo}</figcaption>
      {destaque && <p className="diag__destaque">{destaque}</p>}
      <div className="diag__corpo">
        <div className="diag__desenho">{children}</div>
        {controles && <div className="diag__controles">{controles}</div>}
      </div>
      <p className="diag__leitura" aria-live="polite">
        {leitura}
      </p>
      {legenda && <p className="diag__legenda">{legenda}</p>}
    </figure>
  );
}

export function Deslizante({
  rotulo,
  valor,
  min,
  max,
  passo,
  aoMudar,
  formatar = (v) => fmt(v),
}: {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  passo: number;
  aoMudar: (v: number) => void;
  formatar?: (v: number) => string;
}) {
  return (
    <label className="diag-deslizante">
      <span className="diag-deslizante__rotulo">
        {rotulo} <strong>{formatar(valor)}</strong>
      </span>
      <input type="range" min={min} max={max} step={passo} value={valor} onChange={(e) => aoMudar(Number(e.target.value))} />
    </label>
  );
}

export function Botoes<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoEscolher,
}: {
  rotulo: string;
  opcoes: readonly { valor: T; rotulo: string }[];
  valor: T | null;
  aoEscolher: (v: T) => void;
}) {
  return (
    <div className="diag-botoes" role="group" aria-label={rotulo}>
      <span className="diag-botoes__rotulo">{rotulo}</span>
      <div className="diag-botoes__lista">
        {opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            className="diag-botao"
            aria-pressed={valor === o.valor}
            onClick={() => aoEscolher(o.valor)}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Cabeça de seta para marcadores SVG. Cada desenho passa um id próprio. */
export function DefSeta({ id, cor }: { id: string; cor: string }) {
  return (
    <marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill={cor} />
    </marker>
  );
}

/** Hachura para áreas de perda (peso morto), sem gradiente. */
export function DefHachura({ id, cor }: { id: string; cor: string }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill="var(--erro-claro)" />
      <line x1="0" y1="0" x2="0" y2="6" stroke={cor} strokeWidth="2" />
    </pattern>
  );
}
