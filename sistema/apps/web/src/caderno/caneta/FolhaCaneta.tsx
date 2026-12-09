import { forwardRef, memo, useEffect, useImperativeHandle, useRef } from "react";
import type { EstadoMarca } from "../MarcaLinha";
import {
  ALTURA_GRANDE,
  ALTURA_NORMAL,
  apagarEm,
  desenharTraco,
  largura,
  linhaDoTraco,
  linhasDaFolha,
  type Ponto,
  type Traco,
} from "./tinta";

/* ==========================================================================
   Folha pautada para escrever com a caneta, como num app de anotação:

   - toda amostra da caneta é guardada (getCoalescedEvents) e a tinta nova é desenhada
     uma vez por quadro (requestAnimationFrame), só o pedaço novo;
   - os pontos que o navegador prevê (getPredictedEvents) vão numa camada "molhada"
     por cima, redesenhada a cada quadro, para esconder o atraso da tela;
   - quando a caneta sobe, o traço exato substitui a tinta molhada;
   - com uma caneta vista, toques de dedo e da mão são ignorados (mão apoiada na tela);
   - a borracha (botão ou a ponta borracha da caneta) tira o traço inteiro que toca;
   - nada desta folha muda enquanto a caneta está no papel: marcas e mudanças de tamanho
     esperam a caneta subir. A conferência roda noutro trabalhador e nunca bloqueia a escrita.
   ========================================================================== */

export interface ControleFolha {
  /** Resolve quando a caneta não está no papel (na hora, se já não está). */
  esperarCanetaSubir(): Promise<void>;
  /** Linha da pauta sob a caneta enquanto escreve; null com a caneta fora do papel. */
  linhaAtiva(): number | null;
  tracos(): Traco[];
  alturaLinha(): number;
  desfazer(): void;
}

export type MotivoMudanca = "traco" | "apagou" | "desfez";

interface Props {
  tracosIniciais: Traco[];
  /** Quantas linhas de texto existem (a folha tem pelo menos essas). */
  totalTextos: number;
  limite: number;
  /** Marca de cada linha da pauta, na ordem. */
  marcas: (EstadoMarca | null)[];
  somenteLeitura: boolean;
  borracha: boolean;
  linhasGrandes: boolean;
  aoMudarTinta(tracos: Traco[], motivo: MotivoMudanca): void;
  /** A caneta desceu numa linha diferente da anterior: a anterior terminou. */
  aoTrocarDeLinha(anterior: number): void;
}

const CORES_MARCA: Partial<Record<EstadoMarca, string>> = {
  ok: "#047857",
  erro: "#B91C1C",
  erro_depois: "#B91C1C",
  aviso: "#B45309",
};

interface Cores {
  papel: string;
  pauta: string;
  margem: string;
  numero: string;
  tinta: string;
  erroFundo: string;
}

function lerCores(el: Element): Cores {
  const css = getComputedStyle(el);
  const v = (nome: string, padrao: string) => css.getPropertyValue(nome).trim() || padrao;
  return {
    papel: v("--caderno-papel", "#FFFDF8"),
    pauta: v("--caderno-pauta", "#D9E3EF"),
    margem: v("--caderno-margem", "#F1B8B8"),
    numero: v("--caderno-numero", "#8A96A6"),
    tinta: v("--caderno-tinta-caneta", "#1B2A4A"),
    erroFundo: v("--caderno-erro-fundo", "rgba(194, 55, 47, 0.08)"),
  };
}

const REJEICAO_PALMA_MS = 5000;

type Atual =
  | { tipo: "traco"; traco: Traco; desenhado: number }
  | { tipo: "borracha"; antes: Traco[]; apagou: boolean };

const FolhaCaneta = forwardRef<ControleFolha, Props>(function FolhaCaneta(props, ref) {
  const papelRef = useRef<HTMLDivElement>(null);
  const secaRef = useRef<HTMLCanvasElement>(null);
  const marcasRef = useRef<HTMLCanvasElement>(null);
  const molhadaRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  // Estado da tinta fora do React: nada disto provoca uma nova renderização.
  const e = useRef({
    tracos: props.tracosIniciais.slice(),
    historico: [] as Traco[][],
    atual: null as Atual | null,
    ponteiro: null as number | null,
    ultimaCanetaEm: -Infinity,
    previstos: [] as Ponto[],
    quadro: false,
    ultimaLinha: null as number | null,
    total: 0,
    altura: ALTURA_NORMAL,
    margem: 56,
    largura: 0,
    cores: null as Cores | null,
    esperando: [] as (() => void)[],
    pendenteTamanho: false,
    pendenteMarcas: false,
  }).current;

  const ctx = (c: HTMLCanvasElement | null) => c?.getContext("2d") ?? null;

  function desenharPapel() {
    const c = ctx(secaRef.current);
    if (!c || !e.cores) return;
    const { largura: w, total, altura, margem, cores } = e;
    c.clearRect(0, 0, w, total * altura);
    c.fillStyle = cores.papel;
    c.fillRect(0, 0, w, total * altura);
    c.strokeStyle = cores.pauta;
    c.lineWidth = 1;
    for (let r = 1; r <= total; r++) {
      c.beginPath();
      c.moveTo(0, r * altura - 0.5);
      c.lineTo(w, r * altura - 0.5);
      c.stroke();
    }
    c.strokeStyle = cores.margem;
    c.beginPath();
    c.moveTo(margem, 0);
    c.lineTo(margem, total * altura);
    c.stroke();
    c.fillStyle = cores.numero;
    c.font = "12px system-ui, sans-serif";
    c.textAlign = "right";
    for (let r = 0; r < total; r++) c.fillText(String(r + 1), margem - 12, r * altura + altura / 2 + 4);
    for (const t of e.tracos) desenharTraco(c, t, altura, cores.tinta);
  }

  function desenharMarcas() {
    if (e.atual) {
      e.pendenteMarcas = true;
      return;
    }
    const c = ctx(marcasRef.current);
    if (!c || !e.cores) return;
    const { largura: w, total, altura, margem } = e;
    c.clearRect(0, 0, w, total * altura);
    propsRef.current.marcas.forEach((estado, r) => {
      if (r >= total || !estado) return;
      const cor = CORES_MARCA[estado];
      if (!cor) return;
      const x = w - 26;
      const y = r * altura + altura / 2;
      if (estado === "erro") {
        c.fillStyle = e.cores!.erroFundo;
        c.fillRect(margem + 1, r * altura + 1, w - margem - 2, altura - 2);
      }
      c.strokeStyle = cor;
      c.lineWidth = 3;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      if (estado === "ok") {
        c.moveTo(x - 10, y);
        c.lineTo(x - 3, y + 8);
        c.lineTo(x + 10, y - 9);
      } else if (estado === "aviso") {
        c.moveTo(x, y - 10);
        c.lineTo(x, y + 3);
        c.moveTo(x, y + 9);
        c.lineTo(x, y + 10);
      } else {
        c.moveTo(x - 9, y - 9);
        c.lineTo(x + 9, y + 9);
        c.moveTo(x + 9, y - 9);
        c.lineTo(x - 9, y + 9);
      }
      c.stroke();
    });
  }

  /** Ajusta as três camadas ao tamanho da folha. Limpar um canvas apaga a tinta: nunca com a caneta no papel. */
  function ajustar() {
    const papel = papelRef.current;
    if (!papel) return;
    if (e.atual) {
      e.pendenteTamanho = true;
      return;
    }
    const p = propsRef.current;
    e.cores = lerCores(papel);
    e.largura = papel.clientWidth;
    e.margem = e.largura < 480 ? 30 : 56;
    e.altura = p.linhasGrandes ? ALTURA_GRANDE : ALTURA_NORMAL;
    e.total = linhasDaFolha(e.tracos, p.totalTextos, p.limite);
    const dpr = window.devicePixelRatio || 1;
    const alturaPx = e.total * e.altura;
    for (const c of [secaRef.current, marcasRef.current, molhadaRef.current]) {
      if (!c) continue;
      c.width = Math.round(e.largura * dpr);
      c.height = Math.round(alturaPx * dpr);
      c.style.height = `${alturaPx}px`;
      c.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    papel.style.height = `${alturaPx}px`;
    papel.style.setProperty("--folha-margem", `${e.margem}px`);
    desenharPapel();
    desenharMarcas();
  }

  function posicao(ev: PointerEvent): Ponto {
    const r = molhadaRef.current!.getBoundingClientRect();
    const pressao = ev.pointerType === "pen" && ev.pressure > 0 ? ev.pressure : 0.5;
    return { x: ev.clientX - r.left, y: (ev.clientY - r.top) / e.altura, p: pressao };
  }

  function guardarHistorico(snapshot: Traco[] = e.tracos.slice()) {
    e.historico.push(snapshot);
    if (e.historico.length > 100) e.historico.shift();
  }

  function apagar(q: Ponto) {
    const antes = e.tracos.length;
    e.tracos = apagarEm(e.tracos, q.x, q.y * e.altura, e.altura);
    if (e.tracos.length !== antes) {
      if (e.atual?.tipo === "borracha" && !e.atual.apagou) {
        e.atual.apagou = true;
        guardarHistorico(e.atual.antes);
      }
      desenharPapel();
    }
  }

  function desenharTintaNova() {
    e.quadro = false;
    const molhada = ctx(molhadaRef.current);
    const seca = ctx(secaRef.current);
    if (!molhada || !seca || !e.cores) return;
    molhada.clearRect(0, 0, e.largura, e.total * e.altura);
    const atual = e.atual;
    if (!atual || atual.tipo !== "traco") return;
    const p = atual.traco.pts;
    const A = e.altura;
    const cor = e.cores.tinta;
    seca.strokeStyle = cor;
    seca.lineCap = "round";
    seca.lineJoin = "round";
    // Cada pedaço novo, de ponto médio a ponto médio (o mesmo desenho do traço inteiro).
    for (let i = Math.max(atual.desenhado, 1); i < p.length - 1; i++) {
      const a = p[i - 1]!;
      const b = p[i]!;
      const c = p[i + 1]!;
      const m1 = i === 1 ? a : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      seca.lineWidth = largura(b.p);
      seca.beginPath();
      seca.moveTo(m1.x, m1.y * A);
      seca.quadraticCurveTo(b.x, b.y * A, (b.x + c.x) / 2, ((b.y + c.y) / 2) * A);
      seca.stroke();
    }
    atual.desenhado = Math.max(atual.desenhado, p.length - 1);
    // Tinta molhada: do último ponto médio desenhado até a amostra mais nova e os pontos previstos.
    const n = p.length;
    const ultimo = p[n - 1]!;
    const inicio = n > 1 ? { x: (p[n - 2]!.x + ultimo.x) / 2, y: (p[n - 2]!.y + ultimo.y) / 2 } : p[0]!;
    molhada.strokeStyle = cor;
    molhada.lineCap = "round";
    molhada.lineJoin = "round";
    molhada.lineWidth = largura(ultimo.p);
    molhada.beginPath();
    molhada.moveTo(inicio.x, inicio.y * A);
    for (const q of [ultimo, ...e.previstos]) molhada.lineTo(q.x, q.y * A);
    molhada.stroke();
  }

  function terminar(ev: PointerEvent) {
    if (ev.pointerType === "pen") e.ultimaCanetaEm = Date.now();
    if (ev.pointerId !== e.ponteiro) return;
    e.ponteiro = null;
    const atual = e.atual;
    e.atual = null;
    e.previstos = [];
    ctx(molhadaRef.current)?.clearRect(0, 0, e.largura, e.total * e.altura);
    if (atual?.tipo === "traco" && e.cores) {
      const seca = ctx(secaRef.current);
      if (seca) desenharTraco(seca, atual.traco, e.altura, e.cores.tinta);
    }
    // O que esperou a caneta subir acontece agora.
    const cresceu = linhasDaFolha(e.tracos, propsRef.current.totalTextos, propsRef.current.limite) !== e.total;
    if (e.pendenteTamanho || cresceu) {
      e.pendenteTamanho = false;
      e.pendenteMarcas = false;
      ajustar();
    } else if (e.pendenteMarcas) {
      e.pendenteMarcas = false;
      desenharMarcas();
    }
    if (atual && (atual.tipo === "traco" || atual.apagou)) {
      propsRef.current.aoMudarTinta(e.tracos, atual.tipo === "traco" ? "traco" : "apagou");
    }
    const esperando = e.esperando;
    e.esperando = [];
    for (const f of esperando) f();
  }

  useImperativeHandle(
    ref,
    (): ControleFolha => ({
      esperarCanetaSubir: () => (e.atual ? new Promise<void>((ok) => e.esperando.push(ok)) : Promise.resolve()),
      linhaAtiva: () => (e.atual?.tipo === "traco" ? linhaDoTraco(e.atual.traco, e.total) : null),
      tracos: () => e.tracos,
      alturaLinha: () => e.altura,
      desfazer: () => {
        if (e.atual || propsRef.current.somenteLeitura) return;
        const anterior = e.historico.pop();
        if (!anterior) return;
        e.tracos = anterior;
        ajustar();
        propsRef.current.aoMudarTinta(e.tracos, "desfez");
      },
    }),
    [e],
  );

  // Eventos da caneta, ligados uma vez (sem passar pelo React).
  useEffect(() => {
    const alvo = molhadaRef.current;
    if (!alvo) return;
    const pontaBorracha = (ev: PointerEvent) => ev.pointerType === "pen" && (ev.button === 5 || (ev.buttons & 32) !== 0);

    const descer = (ev: PointerEvent) => {
      const p = propsRef.current;
      if (p.somenteLeitura) return;
      if (ev.pointerType === "pen") e.ultimaCanetaEm = Date.now();
      if (ev.pointerType === "touch" && Date.now() - e.ultimaCanetaEm < REJEICAO_PALMA_MS) return; // mão apoiada na tela
      if (ev.button !== 0 && !pontaBorracha(ev)) return;
      if (e.ponteiro !== null && e.atual) return; // outro dedo durante um traço
      ev.preventDefault();
      e.ponteiro = ev.pointerId;
      try {
        alvo.setPointerCapture(ev.pointerId);
      } catch {
        /* o ponteiro já saiu */
      }
      const q = posicao(ev);
      if (p.borracha || pontaBorracha(ev)) {
        e.atual = { tipo: "borracha", antes: e.tracos.slice(), apagou: false };
        apagar(q);
        return;
      }
      guardarHistorico();
      const linha = Math.max(0, Math.min(e.total - 1, Math.floor(q.y)));
      const anterior = e.ultimaLinha;
      e.ultimaLinha = linha;
      const traco: Traco = { pts: [q] };
      e.tracos.push(traco);
      e.atual = { tipo: "traco", traco, desenhado: 1 };
      const seca = ctx(secaRef.current);
      if (seca && e.cores) desenharTraco(seca, traco, e.altura, e.cores.tinta); // só o ponto, sem redesenhar a folha
      // Mudar de linha quer dizer que a anterior terminou: ela pode ser conferida (nunca a que está sob a caneta).
      if (anterior !== null && anterior !== linha) p.aoTrocarDeLinha(anterior);
    };

    const mover = (ev: PointerEvent) => {
      if (ev.pointerType === "pen") e.ultimaCanetaEm = Date.now();
      if (!e.atual || ev.pointerId !== e.ponteiro) return;
      const amostras = ev.getCoalescedEvents?.() ?? [];
      const lista = amostras.length ? amostras : [ev];
      if (e.atual.tipo === "borracha") {
        for (const a of lista) apagar(posicao(a));
        return;
      }
      const pts = e.atual.traco.pts;
      for (const a of lista) {
        const q = posicao(a);
        const ult = pts[pts.length - 1]!;
        if (Math.abs(q.x - ult.x) + Math.abs(q.y - ult.y) * e.altura > 0.3) pts.push(q);
      }
      e.previstos = (ev.getPredictedEvents?.() ?? []).map(posicao);
      if (!e.quadro) {
        e.quadro = true;
        requestAnimationFrame(desenharTintaNova);
      }
    };

    const semMenu = (ev: Event) => ev.preventDefault();
    const semRolar = (ev: TouchEvent) => {
      if (!propsRef.current.somenteLeitura) ev.preventDefault();
    };
    alvo.addEventListener("pointerdown", descer);
    alvo.addEventListener("pointermove", mover);
    alvo.addEventListener("pointerup", terminar);
    alvo.addEventListener("pointercancel", terminar);
    alvo.addEventListener("lostpointercapture", terminar); // a caneta nunca fica presa se o "subir" se perder
    alvo.addEventListener("contextmenu", semMenu);
    alvo.addEventListener("touchstart", semRolar, { passive: false });
    alvo.addEventListener("touchmove", semRolar, { passive: false });
    return () => {
      alvo.removeEventListener("pointerdown", descer);
      alvo.removeEventListener("pointermove", mover);
      alvo.removeEventListener("pointerup", terminar);
      alvo.removeEventListener("pointercancel", terminar);
      alvo.removeEventListener("lostpointercapture", terminar);
      alvo.removeEventListener("contextmenu", semMenu);
      alvo.removeEventListener("touchstart", semRolar);
      alvo.removeEventListener("touchmove", semRolar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tamanho: largura da folha, altura das linhas, número de linhas e tema de cores.
  useEffect(() => {
    const papel = papelRef.current;
    if (!papel) return;
    let largura = papel.clientWidth;
    const observador = new ResizeObserver(() => {
      if (papel.clientWidth !== largura) {
        largura = papel.clientWidth;
        ajustar();
      }
    });
    observador.observe(papel);
    const tema = matchMedia("(prefers-color-scheme: dark)");
    const trocarTema = () => ajustar();
    tema.addEventListener("change", trocarTema);
    return () => {
      observador.disconnect();
      tema.removeEventListener("change", trocarTema);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    ajustar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.linhasGrandes, props.totalTextos, props.limite]);

  useEffect(() => {
    desenharMarcas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.marcas]);

  return (
    <div
      ref={papelRef}
      className={`folha-caneta${props.borracha ? " folha-caneta--borracha" : ""}${props.somenteLeitura ? " folha-caneta--leitura" : ""}`}
    >
      <canvas ref={secaRef} className="folha-caneta__camada" aria-hidden="true" />
      <canvas ref={marcasRef} className="folha-caneta__camada" aria-hidden="true" />
      <canvas
        ref={molhadaRef}
        className="folha-caneta__camada folha-caneta__escrita"
        role="img"
        aria-label="Folha pautada para escrever com a caneta. Uma conta por linha."
      />
      {/* A folha prende todo toque para escrever; a coluna dos números de linha fica para rolar a
          página com o dedo (num celular a folha pode ocupar a tela toda). */}
      <div className="folha-caneta__rolar" aria-hidden="true" />
    </div>
  );
});

export default memo(FolhaCaneta);
