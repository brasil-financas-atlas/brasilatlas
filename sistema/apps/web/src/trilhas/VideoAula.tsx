import { useEffect, useRef, useState } from "react";
import { guardarDuvida } from "../ia/duvidas";
import { perguntarSobreTrecho } from "../ia/contexto";
import type { AulaCatalogo } from "./tipos";

/*
 * Vídeo da aula. Preferimos o MP4 servido pelo próprio site em /videos (mesma origem: dá para, no futuro,
 * o aluno recortar um pedaço do quadro e perguntar ao IAguará). Ele só baixa quando o aluno aperta play
 * (preload="none"). Enquanto o MP4 não estiver no ar, usamos o vídeo não listado do YouTube, sem cookies.
 */

type Fonte = { tipo: "verificando" } | { tipo: "mp4"; src: string } | { tipo: "youtube"; id: string } | { tipo: "nenhuma" };

export const minutos = (seg: number) => `${Math.floor(seg / 60)}:${String(Math.floor(seg % 60)).padStart(2, "0")}`;

/** Legenda opcional em /aulas/<id>.legenda.json: [{ s: segundo do início, t: texto }]. */
type Legenda = { s: number; t: string }[];

/** O que foi dito nos ~30 s antes do momento (e um pouco depois), para ir junto da pergunta. */
export function falaPerto(legenda: Legenda, seg: number): string {
  return legenda
    .filter((l) => l.s >= seg - 30 && l.s <= seg + 5)
    .map((l) => l.t.trim())
    .join(" ")
    .slice(-420);
}

const ORIGENS_YT = ["https://www.youtube-nocookie.com", "https://www.youtube.com"];

export default function VideoAula({
  aulaId,
  titulo,
  video,
  podePerguntar = false,
}: {
  aulaId?: string;
  titulo: string;
  video: NonNullable<AulaCatalogo["video"]>;
  podePerguntar?: boolean;
}) {
  const reserva = (): Fonte => (video.youtube ? { tipo: "youtube", id: video.youtube } : { tipo: "nenhuma" });
  const [fonte, setFonte] = useState<Fonte>(video.mp4 ? { tipo: "verificando" } : reserva());
  // Minuto em que o aluno está: o <video> diz direto; o YouTube manda pelo postMessage (enablejsapi).
  const [tempo, setTempo] = useState(0);
  const quadro = useRef<HTMLIFrameElement>(null);
  const [guardada, setGuardada] = useState<string | null>(null);

  useEffect(() => {
    if (fonte.tipo !== "youtube") return;
    const ouvir = (e: MessageEvent) => {
      if (!ORIGENS_YT.includes(e.origin) || e.source !== quadro.current?.contentWindow) return;
      try {
        const dado = typeof e.data === "string" ? (JSON.parse(e.data) as { info?: { currentTime?: unknown } }) : null;
        const t = dado?.info?.currentTime;
        if (typeof t === "number" && Number.isFinite(t)) setTempo(t);
      } catch {
        /* mensagem que não é do player */
      }
    };
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, [fonte.tipo]);

  const duvidaAgora = async () => {
    const momento = tempo > 0 ? `no minuto ${minutos(tempo)}` : "";
    if (!podePerguntar) {
      if (!aulaId) return;
      guardarDuvida({ aula: aulaId, titulo, trecho: `Vídeo da aula${momento ? `, ${momento}` : ""}` });
      setGuardada(tempo > 0 ? minutos(tempo) : "");
      return;
    }
    let fala = "";
    if (aulaId && tempo > 0) {
      try {
        const r = await fetch(`/aulas/${encodeURIComponent(aulaId)}.legenda.json`);
        if (r.ok && (r.headers.get("content-type") ?? "").includes("json")) fala = falaPerto((await r.json()) as Legenda, tempo);
      } catch {
        /* sem legenda: vai só o minuto */
      }
    }
    perguntarSobreTrecho(`Vídeo da aula "${titulo}"${momento ? `, ${momento}` : ""}.${fala ? ` O vídeo dizia: "${fala}"` : ""}`);
  };

  useEffect(() => {
    if (!video.mp4) return;
    let ativo = true;
    const src = `/videos/${encodeURIComponent(video.mp4)}`;
    // HEAD não baixa o vídeo: só confirma que o arquivo já subiu.
    fetch(src, { method: "HEAD" })
      .then((r) => {
        const ehVideo = r.ok && (r.headers.get("content-type") ?? "").startsWith("video/");
        if (ativo) setFonte(ehVideo ? { tipo: "mp4", src } : reserva());
      })
      .catch(() => ativo && setFonte(reserva()));
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.mp4, video.youtube]);

  if (fonte.tipo === "nenhuma") {
    return <p className="aula-aviso">O vídeo desta aula ainda está subindo para o site.</p>;
  }

  return (
    <figure className="aula-video">
      {fonte.tipo === "verificando" ? (
        <div className="aula-video__quadro" aria-busy="true" />
      ) : fonte.tipo === "mp4" ? (
        <video
          className="aula-video__quadro"
          src={fonte.src}
          controls
          preload="none"
          playsInline
          aria-label={`Vídeo da aula: ${titulo}`}
          onError={() => setFonte(reserva())}
          onTimeUpdate={(e) => setTempo(e.currentTarget.currentTime)}
        />
      ) : (
        <iframe
          className="aula-video__quadro"
          ref={quadro}
          src={`https://www.youtube-nocookie.com/embed/${fonte.id}?rel=0&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
          onLoad={() => quadro.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*")}
          title={`Vídeo da aula: ${titulo}`}
          loading="lazy"
          allow="encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      )}
      <figcaption className="aula-video__duvida">
        <button type="button" className="bt bt--secundario" onClick={() => void duvidaAgora()}>
          {podePerguntar ? "Perguntar sobre este momento" : "Guardar dúvida deste momento"}
          {tempo > 0 && ` (${minutos(tempo)})`}
        </button>
        <span className="aula-video__nota" aria-live="polite">
          {guardada
            !== null
            ? `Guardei a dúvida${guardada ? ` do minuto ${guardada}` : " do vídeo"} para o professor. Ela está no fim da aula.`
            : podePerguntar
              ? "Pause onde ficou difícil. O IAguará recebe o minuto: conte o que estava passando."
              : "Pause onde ficou difícil e guarde a dúvida para levar ao professor."}
        </span>
      </figcaption>
    </figure>
  );
}
