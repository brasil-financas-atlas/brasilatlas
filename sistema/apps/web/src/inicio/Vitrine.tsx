import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Icone, { type NomeIcone } from "../caderno/Icone";
import IAguara from "../design/IAguara";
import CadernoEmAcao from "./CadernoEmAcao";

/*
 * Vitrine da abertura: os recursos do Brasil Atlas num palco só. O caderno aparece funcionando ao vivo;
 * os outros, com a tela de verdade. A faixa de baixo troca de recurso sozinha (a barra mostra o tempo),
 * para ao passar o mouse ou ao focar, tem botão de pausa e, para quem pede menos movimento, não anda.
 */

interface Recurso {
  id: string;
  icone: NomeIcone;
  titulo: string;
  texto: string;
  /** Segundos no palco antes de passar para o próximo. */
  segundos: number;
  imagem?: { src: string; largura: number; altura: number; alt: string };
  selo: string;
  link: [string, string];
}

const RECURSOS: Recurso[] = [
  {
    id: "caderno",
    icone: "caneta",
    titulo: "Caderno que confere",
    texto: "Marca a linha em que a conta errou e devolve uma pergunta.",
    segundos: 14,
    selo: "Acha o erro na linha certa",
    link: ["#/problemas", "Resolver um problema"],
  },
  {
    id: "podcast",
    icone: "som",
    titulo: "Aula em podcast",
    texto: "Bia e Téo explicam a aula numa conversa para ouvir em qualquer lugar.",
    segundos: 7,
    imagem: { src: "/inicio/podcast.webp", largura: 1100, altura: 913, alt: "Player do podcast da aula, com a transcrição da conversa entre Bia e Téo" },
    selo: "▶ 1x · 1,25x · 1,5x",
    link: ["#/trilhas", "Ouvir uma aula"],
  },
  {
    id: "iaguara",
    icone: "lampada",
    titulo: "Tutor IAguará",
    texto: "Dá pistas, não a resposta. Lê até a foto de uma questão.",
    segundos: 7,
    imagem: { src: "/inicio/iaguara.webp", largura: 800, altura: 840, alt: "Conversa com o IAguará: ele responde com uma pista e uma pergunta" },
    selo: "Pista, não resposta",
    link: ["#/caderno?problema=desconto-sucessivo", "Conversar com ele"],
  },
  {
    id: "prova",
    icone: "relogio",
    titulo: "Modo prova",
    texto: "Simulado cronometrado e gabarito comentado no fim.",
    segundos: 7,
    imagem: { src: "/inicio/modo-prova.webp", largura: 1100, altura: 766, alt: "Simulado com o relógio correndo e a questão 1 de 5 marcada" },
    selo: "Errou? Volta em 1, 3 e 7 dias",
    link: ["#/simulado", "Fazer um simulado"],
  },
  {
    id: "rotina",
    icone: "calendario",
    titulo: "Agenda e resumo",
    texto: "Estudo no Google Agenda e o resumo do dia em áudio.",
    segundos: 7,
    imagem: { src: "/inicio/rotina.webp", largura: 1100, altura: 625, alt: "Revisão de hoje, resumo do dia para ouvir e agenda de estudos com os dias da semana" },
    selo: "Seg · Qua · Sex, 19h",
    link: ["#/jornada", "Montar minha rotina"],
  },
  {
    id: "jeito",
    icone: "mapa",
    titulo: "Do seu jeito",
    texto: "Vídeo, podcast, papel, seu material ou conversa: você escolhe.",
    segundos: 7,
    imagem: { src: "/inicio/seu-jeito.webp", largura: 1100, altura: 1000, alt: "Pergunta De que jeito você prefere estudar, com seis opções" },
    selo: "Escolha até 3 jeitos",
    link: ["#/comecar", "Escolher o meu jeito"],
  },
];

const menosMovimento = () => typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useVitrine() {
  const [ativo, setAtivo] = useState(0);
  const [pausado, setPausado] = useState(() => menosMovimento());
  const [segurando, setSegurando] = useState(false);
  return { ativo, setAtivo, pausado, setPausado, segurando, setSegurando };
}

type Estado = ReturnType<typeof useVitrine>;

/** O palco: o recurso escolhido, grande, na coluna da direita da abertura. */
export function PalcoVitrine({ v }: { v: Estado }) {
  const r = RECURSOS[v.ativo]!;
  return (
    <div
      className={`vitrine-palco vitrine-palco--${r.id}`}
      id="vitrine-palco"
      role="tabpanel"
      aria-labelledby={`vitrine-aba-${r.id}`}
      onMouseEnter={() => v.setSegurando(true)}
      onMouseLeave={() => v.setSegurando(false)}
    >
      {r.id === "caderno" ? (
        <div className="vitrine-caderno">
          <IAguara className="ap-abertura__guara" tamanho={168} />
          <CadernoEmAcao />
        </div>
      ) : (
        <figure className="vitrine-tela" key={r.id}>
          <div className="vitrine-tela__moldura">
            <img src={r.imagem!.src} width={r.imagem!.largura} height={r.imagem!.altura} alt={r.imagem!.alt} decoding="async" />
          </div>
          <IAguara className="vitrine-tela__guara" tamanho={84} expressao={r.id === "iaguara" ? "pensando" : "atento"} />
        </figure>
      )}
      <div className="vitrine-rodape" key={`${r.id}-rodape`}>
        <span className="vitrine-selo">{r.selo}</span>
        <a className="vitrine-link" href={r.link[0]}>
          {r.link[1]}
          <Icone nome="seta" tamanho={16} />
        </a>
      </div>
    </div>
  );
}

/** A faixa com os recursos: abas que trocam o palco, com a barra do tempo de cada um. */
export function FaixaVitrine({ v }: { v: Estado }) {
  const abas = useRef<(HTMLButtonElement | null)[]>([]);
  const andando = !v.pausado && !v.segurando;

  // Pré-carrega as telas depois que a página assentou, para a troca não piscar.
  useEffect(() => {
    const t = window.setTimeout(() => {
      for (const r of RECURSOS) if (r.imagem) new Image().src = r.imagem.src;
    }, 1500);
    return () => window.clearTimeout(t);
  }, []);

  // Na fileira que desliza (celular), mantém a aba da vez à vista sem mexer na rolagem da página.
  useEffect(() => {
    const aba = abas.current[v.ativo];
    const fila = aba?.parentElement;
    if (!aba || !fila || fila.scrollWidth <= fila.clientWidth) return;
    fila.scrollTo({ left: aba.offsetLeft - fila.offsetLeft - 16, behavior: menosMovimento() ? "auto" : "smooth" });
  }, [v.ativo]);

  const escolher = (i: number, foco = false) => {
    v.setAtivo(i);
    if (foco) abas.current[i]?.focus();
  };

  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = RECURSOS.length;
    const i = e.key === "ArrowRight" ? (v.ativo + 1) % n : e.key === "ArrowLeft" ? (v.ativo - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (i < 0) return;
    e.preventDefault();
    v.setPausado(true);
    escolher(i, true);
  };

  return (
    <div
      className="vitrine-faixa"
      onMouseEnter={() => v.setSegurando(true)}
      onMouseLeave={() => v.setSegurando(false)}
      onFocus={() => v.setSegurando(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && v.setSegurando(false)}
    >
      <div className="vitrine-faixa__cabeca">
        <p className="vitrine-faixa__titulo">Tudo o que o Brasil Atlas faz</p>
        <button type="button" className="vitrine-pausa" onClick={() => v.setPausado(!v.pausado)} aria-pressed={v.pausado}>
          <Icone nome={v.pausado ? "seta" : "parar"} tamanho={14} />
          {v.pausado ? "Passar sozinho" : "Pausar"}
        </button>
      </div>
      <div className="vitrine-abas" role="tablist" aria-label="Recursos do Brasil Atlas" onKeyDown={teclado}>
        {RECURSOS.map((r, i) => {
          const sel = i === v.ativo;
          return (
            <button
              key={r.id}
              ref={(el) => {
                abas.current[i] = el;
              }}
              id={`vitrine-aba-${r.id}`}
              type="button"
              role="tab"
              aria-selected={sel}
              aria-controls="vitrine-palco"
              tabIndex={sel ? 0 : -1}
              className={`vitrine-aba${sel ? " vitrine-aba--ativa" : ""}`}
              onClick={() => {
                v.setPausado(true);
                escolher(i);
              }}
            >
              <span className="vitrine-aba__icone">
                <Icone nome={r.icone} tamanho={20} />
              </span>
              <span className="vitrine-aba__titulo">{r.titulo}</span>
              <span className="vitrine-aba__texto">{r.texto}</span>
              <span className="vitrine-aba__tempo" aria-hidden="true">
                {sel && (
                  <i
                    key={`${r.id}-${v.ativo}`}
                    style={{ animationDuration: `${r.segundos}s`, animationPlayState: andando ? "running" : "paused" }}
                    className={v.pausado ? "parado" : undefined}
                    onAnimationEnd={() => escolher((i + 1) % RECURSOS.length)}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
