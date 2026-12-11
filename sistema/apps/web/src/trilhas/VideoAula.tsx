import { useEffect, useState } from "react";
import type { AulaCatalogo } from "./tipos";

/*
 * Vídeo da aula. Preferimos o MP4 servido pelo próprio site em /videos (mesma origem: dá para, no futuro,
 * o aluno recortar um pedaço do quadro e perguntar ao IAguará). Ele só baixa quando o aluno aperta play
 * (preload="none"). Enquanto o MP4 não estiver no ar, usamos o vídeo não listado do YouTube, sem cookies.
 */

type Fonte = { tipo: "verificando" } | { tipo: "mp4"; src: string } | { tipo: "youtube"; id: string } | { tipo: "nenhuma" };

export default function VideoAula({ titulo, video }: { titulo: string; video: NonNullable<AulaCatalogo["video"]> }) {
  const reserva = (): Fonte => (video.youtube ? { tipo: "youtube", id: video.youtube } : { tipo: "nenhuma" });
  const [fonte, setFonte] = useState<Fonte>(video.mp4 ? { tipo: "verificando" } : reserva());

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
        />
      ) : (
        <iframe
          className="aula-video__quadro"
          src={`https://www.youtube-nocookie.com/embed/${fonte.id}?rel=0`}
          title={`Vídeo da aula: ${titulo}`}
          loading="lazy"
          allow="encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      )}
    </figure>
  );
}
