/*
 * Verificação contra robôs da Cloudflare (Turnstile) no pedido do link de entrada.
 * Só liga quando VITE_TURNSTILE_CHAVE existe na montagem (chave pública do site);
 * o servidor confere a resposta com o segredo (TURNSTILE_SEGREDO).
 */

export const CHAVE_TURNSTILE: string | undefined = import.meta.env.VITE_TURNSTILE_CHAVE || undefined;

interface Turnstile {
  render(elemento: HTMLElement, opcoes: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let carregando: Promise<Turnstile> | null = null;

export function carregarTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  carregando ??= new Promise((resolver, rejeitar) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => (window.turnstile ? resolver(window.turnstile) : rejeitar(new Error("Turnstile")));
    s.onerror = () => {
      carregando = null;
      rejeitar(new Error("Turnstile"));
    };
    document.head.appendChild(s);
  });
  return carregando;
}
