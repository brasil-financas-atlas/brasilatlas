import { useEffect, useRef, useState } from "react";
import BarraSelecao from "../ia/BarraSelecao";
import { lerLegenda, minutos, type Fala } from "./legenda";

/*
 * "O que foi dito no vídeo": a transcrição, fechada até o aluno abrir. O minuto leva o vídeo para aquele ponto, e
 * dá para selecionar uma fala e perguntar ao IAguará, do mesmo jeito que no texto da aula.
 */
export default function TranscricaoVideo({
  aulaId,
  titulo,
  tempo,
  podePerguntar,
  irPara,
}: {
  aulaId: string;
  titulo: string;
  tempo: number;
  podePerguntar: boolean;
  /** Leva o vídeo para o segundo (ausente quando o vídeo não deixa). */
  irPara?: (seg: number) => void;
}) {
  const [aberta, setAberta] = useState(false);
  const [falas, setFalas] = useState<Fala[] | null | "erro">(null);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberta || Array.isArray(falas)) return;
    let ativo = true;
    void lerLegenda(aulaId).then((l) => ativo && setFalas(l.length ? l : "erro"));
    return () => {
      ativo = false;
    };
  }, [aberta, aulaId, falas]);

  // A fala que está passando: a última que começou antes do minuto atual.
  const atual = Array.isArray(falas) && tempo > 0 ? falas.filter((f) => f.s <= tempo).length - 1 : -1;
  return (
    <details className="transcricao" onToggle={(e) => setAberta(e.currentTarget.open)}>
      <summary>O que foi dito no vídeo</summary>
      {aberta && (
        <>
          <p className="transcricao__nota">
            Transcrição automática, pode ter erros de escrita.{" "}
            {podePerguntar ? "Toque no minuto para ir até lá ou selecione uma fala para perguntar ao IAguará." : "Toque no minuto para ir até lá."}
          </p>
          {falas === null && <p className="transcricao__nota">Abrindo...</p>}
          {falas === "erro" && <p className="transcricao__nota">Não deu para abrir a transcrição agora.</p>}
          {Array.isArray(falas) && (
            <>
              <BarraSelecao alvo={caixa} aula={{ id: aulaId, titulo }} podePerguntar={podePerguntar} />
              <div className="transcricao__falas" ref={caixa} tabIndex={0} role="region" aria-label="Transcrição do vídeo">
                {falas.map((f, i) => (
                  <p key={f.s} className={i === atual ? "transcricao__fala transcricao__fala--agora" : "transcricao__fala"}>
                    {irPara ? (
                      <button type="button" className="transcricao__minuto" onClick={() => irPara(f.s)} aria-label={`Ir para ${minutos(f.s)}`}>
                        {minutos(f.s)}
                      </button>
                    ) : (
                      <span className="transcricao__minuto">{minutos(f.s)}</span>
                    )}
                    <span>{f.t}</span>
                  </p>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </details>
  );
}
