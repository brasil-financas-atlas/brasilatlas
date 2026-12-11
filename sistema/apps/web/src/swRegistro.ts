/** Registro do Service Worker apenas em produção e coordenação para garantir cache já na 1ª visita. */

const LIMITE_ATIVACAO_MS = 1500;

let esperaSw: Promise<void> | null = null;

export function deveRegistrarServiceWorker(producao: boolean, suportaSw: boolean): boolean {
  return producao && suportaSw;
}

export function filtrarRecursosParaCache(urls: string[], origem: string): string[] {
  const unicos = new Set<string>();
  for (const bruto of urls) {
    let u: URL;
    try {
      u = new URL(bruto, origem);
    } catch {
      continue;
    }
    if (u.origin !== origem) continue;
    const p = u.pathname;
    if (p === "/v1" || p.startsWith("/v1/") || p === "/api" || p.startsWith("/api/") || p === "/sw.js") continue;
    if (p.endsWith(".py") || p.startsWith("/assets/") || p.startsWith("/fontes/") || p === "/simbolo.svg" || p.startsWith("/marcas/")) {
      unicos.add(u.href);
    }
  }
  return Array.from(unicos);
}

function coletarUrlsDaPagina(): string[] {
  if (typeof performance === "undefined" || typeof window === "undefined") return [];
  const entradas = performance.getEntriesByType("resource").map((e) => e.name);
  return filtrarRecursosParaCache(entradas, window.location.origin);
}

/** Pede ao Service Worker ativo para guardar os assets já baixados nesta página (sem tráfego extra). */
export function guardarRecursosDaPagina(): void {
  if (!deveRegistrarServiceWorker(import.meta.env.PROD, typeof navigator !== "undefined" && "serviceWorker" in navigator)) {
    return;
  }
  const alvo = navigator.serviceWorker.controller;
  if (!alvo) return;
  const urls = coletarUrlsDaPagina();
  if (urls.length) alvo.postMessage({ tipo: "cachear-pagina", urls });
}

let precacheAgendado = false;

/**
 * Depois que a página termina de carregar, pede ao Service Worker para pré-cachear em segundo
 * plano os pedaços das telas de Problemas e Conceitos, sem disputar banda com a primeira visita.
 */
export function agendarPrecacheSecundarias(): void {
  if (precacheAgendado) return;
  if (!deveRegistrarServiceWorker(import.meta.env.PROD, typeof navigator !== "undefined" && "serviceWorker" in navigator)) {
    return;
  }
  if (typeof window === "undefined" || typeof document === "undefined") return;
  precacheAgendado = true;

  const enviar = () => {
    const alvo = navigator.serviceWorker.controller;
    if (alvo) alvo.postMessage({ tipo: "precachear-rotas" });
  };

  const dispararOcioso = () => {
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof w.requestIdleCallback === "function") {
      w.requestIdleCallback(enviar, { timeout: 1500 });
    } else {
      window.setTimeout(enviar, 150);
    }
  };

  if (document.readyState === "complete") {
    dispararOcioso();
  } else {
    window.addEventListener("load", dispararOcioso, { once: true });
  }
}

/** Registra `/sw.js` em produção e devolve uma promessa que resolve assim que ele controla a página (ou no limite). */
export function registrarServiceWorker(): Promise<void> {
  if (esperaSw) return esperaSw;
  const suporta = typeof navigator !== "undefined" && "serviceWorker" in navigator;
  if (!deveRegistrarServiceWorker(import.meta.env.PROD, suporta)) {
    esperaSw = Promise.resolve();
    return esperaSw;
  }

  const sw = navigator.serviceWorker;
  const controlar = new Promise<void>((resolver) => {
    if (sw.controller) {
      guardarRecursosDaPagina();
      agendarPrecacheSecundarias();
      resolver();
      return;
    }
    const relogio = setTimeout(() => {
      sw.removeEventListener("controllerchange", aoControlar);
      resolver();
    }, LIMITE_ATIVACAO_MS);
    const aoControlar = () => {
      clearTimeout(relogio);
      sw.removeEventListener("controllerchange", aoControlar);
      guardarRecursosDaPagina();
      agendarPrecacheSecundarias();
      resolver();
    };
    sw.addEventListener("controllerchange", aoControlar);
  });

  esperaSw = sw
    .register("/sw.js", { scope: "/" })
    .then(() => controlar)
    .catch(() => {
      /* navegador em modo privado ou bloqueando SW: o aplicativo segue funcionando normalmente */
    });

  return esperaSw;
}

/** Aguarda o registro inicial do SW (0 ms fora de produção ou a partir da 2ª visita). */
export function aguardarServiceWorker(): Promise<void> {
  return esperaSw ?? registrarServiceWorker();
}
