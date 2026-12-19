import { useEffect, useRef, useState } from "react";
import Icone from "../caderno/Icone";
import { pedacosParaFala, pedirPodcast, prefereOuvir, roteiroDaLeitura, vozesDoPodcast, type RoteiroPodcast } from "./podcast";

/*
 * "Estudar ouvindo": a aula vira podcast (Bia explica, Téo pergunta) ou é lida em voz alta.
 * A voz é a do próprio aparelho; o roteiro vem do servidor só quando a IA pode ser usada (1º ano do médio
 * em diante). Para os outros, e quando a IA não responde, a aula é lida como está, sem IA.
 */

type Estado = { tipo: "parado" } | { tipo: "carregando" } | { tipo: "pronto"; roteiro: RoteiroPodcast; podcast: boolean };

const temVoz = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
const VELOCIDADES = [1, 1.25, 1.5] as const;

export default function PodcastAula({
  aulaId,
  titulo,
  podeUsarIA,
  lerTexto,
}: {
  aulaId: string;
  titulo: string;
  /** Pede o roteiro em conversa ao servidor (IA ligada e ano permitido). */
  podeUsarIA: boolean;
  /** O texto da aula como está na tela, para a leitura sem IA. */
  lerTexto: () => string;
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: "parado" });
  const [atual, setAtual] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [velocidade, setVelocidade] = useState<(typeof VELOCIDADES)[number]>(1);
  const destaque = useRef(prefereOuvir()).current;
  // Cada "tocar" ganha um número: uma fala que termina depois de pausar ou pular não avança a fila errada.
  const vez = useRef(0);
  const listaRef = useRef<HTMLOListElement>(null);

  // Ao sair da aula ou trocar de aula, para a voz.
  useEffect(() => {
    setEstado({ tipo: "parado" });
    setAtual(0);
    setTocando(false);
    return () => {
      vez.current++;
      if (temVoz()) window.speechSynthesis.cancel();
    };
  }, [aulaId]);

  useEffect(() => {
    listaRef.current?.querySelector<HTMLElement>("[data-agora]")?.scrollIntoView({ block: "nearest" });
  }, [atual]);

  if (!temVoz()) return null;

  const tocarDe = (roteiro: RoteiroPodcast, inicio: number, vel = velocidade) => {
    const voz = window.speechSynthesis;
    voz.cancel();
    const minha = ++vez.current;
    const vozes = vozesDoPodcast(voz.getVoices());
    const falar = (i: number) => {
      if (vez.current !== minha) return;
      const fala = roteiro.falas[i];
      if (!fala) {
        setTocando(false);
        setAtual(0);
        return;
      }
      setAtual(i);
      const pedacos = pedacosParaFala(fala.texto);
      const { voz: escolhida, tom } = vozes[fala.quem];
      pedacos.forEach((texto, j) => {
        const u = new SpeechSynthesisUtterance(texto);
        u.lang = "pt-BR";
        u.rate = 0.95 * vel;
        u.pitch = tom;
        if (escolhida) u.voice = escolhida;
        if (j === pedacos.length - 1) u.onend = () => falar(i + 1);
        u.onerror = (e) => {
          // "interrupted"/"canceled" vêm de pausar ou pular: não é erro.
          if (vez.current === minha && e.error !== "interrupted" && e.error !== "canceled") setTocando(false);
        };
        voz.speak(u);
      });
      if (!pedacos.length) falar(i + 1);
    };
    setTocando(true);
    falar(inicio);
  };

  const pausar = () => {
    vez.current++;
    window.speechSynthesis.cancel();
    setTocando(false);
  };

  const comecar = async (comoPodcast: boolean) => {
    setEstado({ tipo: "carregando" });
    const roteiro = comoPodcast ? await pedirPodcast(aulaId) : null;
    const pronto = roteiro ?? roteiroDaLeitura(titulo, lerTexto());
    if (!pronto.falas.length) {
      setEstado({ tipo: "parado" });
      return;
    }
    setEstado({ tipo: "pronto", roteiro: pronto, podcast: Boolean(roteiro) });
    tocarDe(pronto, 0);
  };

  if (estado.tipo !== "pronto") {
    return (
      <section className={`aula-ouvir${destaque ? " aula-ouvir--destaque" : ""}`} aria-labelledby="aula-ouvir-titulo">
        <div className="aula-ouvir__topo">
          <Icone nome="som" tamanho={22} />
          <div>
            <h2 id="aula-ouvir-titulo">Estudar ouvindo</h2>
            <p>
              {destaque ? "Você disse que prefere ouvir. " : ""}
              {podeUsarIA
                ? "A Bia explica e o Téo faz as perguntas que você faria. Dá para ouvir no ônibus ou lavando a louça."
                : "A voz do seu aparelho lê a aula inteira para você."}
            </p>
          </div>
        </div>
        <div className="aula-ouvir__acoes">
          {podeUsarIA && (
            <button type="button" className="bt" disabled={estado.tipo === "carregando"} onClick={() => void comecar(true)}>
              <Icone nome="som" tamanho={16} />
              {estado.tipo === "carregando" ? "Preparando o episódio..." : "Ouvir como podcast"}
            </button>
          )}
          <button
            type="button"
            className={`bt${podeUsarIA ? " bt--secundario" : ""}`}
            disabled={estado.tipo === "carregando"}
            onClick={() => void comecar(false)}
          >
            {podeUsarIA ? "Só ouvir a aula lida" : "Ouvir a aula"}
          </button>
        </div>
      </section>
    );
  }

  const { roteiro, podcast } = estado;
  return (
    <section className="aula-ouvir aula-ouvir--tocando" aria-labelledby="aula-ouvir-titulo">
      <div className="aula-ouvir__topo">
        <Icone nome="som" tamanho={22} />
        <div>
          <h2 id="aula-ouvir-titulo">{podcast ? roteiro.titulo : `Ouvindo: ${titulo}`}</h2>
          <p>
            {podcast
              ? "Episódio escrito pelo IAguará a partir do texto desta aula. Se algo soar diferente do texto, vale o texto."
              : "A aula lida pela voz do seu aparelho."}
          </p>
        </div>
      </div>
      <div className="aula-ouvir__acoes">
        <button type="button" className="bt" aria-pressed={tocando} onClick={() => (tocando ? pausar() : tocarDe(roteiro, atual))}>
          <Icone nome={tocando ? "parar" : "som"} tamanho={16} />
          {tocando ? "Pausar" : "Continuar"}
        </button>
        <button
          type="button"
          className="bt bt--secundario"
          aria-label={`Velocidade ${velocidade}x. Trocar`}
          onClick={() => {
            const prox = VELOCIDADES[(VELOCIDADES.indexOf(velocidade) + 1) % VELOCIDADES.length]!;
            setVelocidade(prox);
            if (tocando) tocarDe(roteiro, atual, prox);
          }}
        >
          {String(velocidade).replace(".", ",")}x
        </button>
        <span className="aula-ouvir__onde" aria-live="off">
          {atual + 1} de {roteiro.falas.length}
        </span>
      </div>
      <details className="transcricao" open={podcast}>
        <summary>{podcast ? "Roteiro do episódio" : "Trechos da aula"}</summary>
        <p className="transcricao__nota">Toque numa fala para ouvir dali.</p>
        <ol className="transcricao__falas aula-ouvir__falas" ref={listaRef}>
          {roteiro.falas.map((f, i) => (
            <li key={i} className={`transcricao__fala${i === atual ? " transcricao__fala--agora" : ""}`} {...(i === atual ? { "data-agora": "" } : {})}>
              <button type="button" className="transcricao__minuto" onClick={() => tocarDe(roteiro, i)}>
                {f.quem === "Aula" ? i + 1 : f.quem}
              </button>
              <span>{f.texto}</span>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
