import { useEffect, useRef, useState, type DependencyList } from "react";

/*
 * Movimento ligado ao conteúdo: blocos que entram quando chegam à tela e números que contam até o valor.
 * Quem pede menos movimento no sistema vê tudo pronto, sem animação.
 */

const poucoMovimento = () =>
  typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Marca com "visivel" cada ".revelar" dentro do elemento quando ele entra na tela (uma vez só). */
export function useRevelar<T extends HTMLElement>(deps: DependencyList = []) {
  const raiz = useRef<T>(null);
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const alvos = [...el.querySelectorAll<HTMLElement>(".revelar:not(.visivel)")];
    if (poucoMovimento() || !("IntersectionObserver" in window)) {
      alvos.forEach((a) => a.classList.add("visivel"));
      return;
    }
    const obs = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) {
            e.target.classList.add("visivel");
            obs.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    alvos.forEach((a) => obs.observe(a));
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return raiz;
}

/** Número que conta de 0 até o valor quando aparece na tela. O texto final já está no leitor de tela. */
export function Contador({ valor, duracao = 900 }: { valor: number; duracao?: number }) {
  const [mostrado, setMostrado] = useState(() => (poucoMovimento() ? valor : 0));
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (poucoMovimento() || !ref.current || !("IntersectionObserver" in window)) {
      setMostrado(valor);
      return;
    }
    let quadro = 0;
    const obs = new IntersectionObserver((entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      obs.disconnect();
      const inicio = performance.now();
      const passo = (agora: number) => {
        const t = Math.min(1, (agora - inicio) / duracao);
        const suave = 1 - Math.pow(1 - t, 3);
        setMostrado(Math.round(valor * suave));
        if (t < 1) quadro = requestAnimationFrame(passo);
      };
      quadro = requestAnimationFrame(passo);
    });
    obs.observe(ref.current);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(quadro);
    };
  }, [valor, duracao]);
  return (
    <span ref={ref}>
      <span aria-hidden="true">{mostrado}</span>
      <span className="visualmente-oculto">{valor}</span>
    </span>
  );
}
