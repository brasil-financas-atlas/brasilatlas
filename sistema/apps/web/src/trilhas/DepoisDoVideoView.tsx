import { useState } from "react";
import IAguara from "../design/IAguara";
import ConversaPausa from "../ia/ConversaPausa";
import { conversarSobre } from "../ia/contexto";
import type { DepoisDoVideo, PerguntaVideo } from "./depoisDoVideo";
import "./depois-do-video.css";

/*
 * Logo abaixo do vídeo: o IAguará puxa a conversa com três perguntas rápidas e uma para responder com
 * as próprias palavras. Ninguém leva nota: cada resposta só mostra a explicação. Do ensino médio em diante,
 * o erro e a resposta aberta viram conversa no painel do IAguará; antes disso, a resposta da equipe.
 */

function Rapida({ p, n, titulo, iaLigada }: { p: PerguntaVideo; n: number; titulo: string; iaLigada: boolean }) {
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const op = escolhida === null ? null : p.opcoes[escolhida]!;
  return (
    <li className="dv-pergunta">
      <p className="dv-pergunta__texto">
        <span className="dv-pergunta__n">{n}</span>
        {p.pergunta}
      </p>
      <div className="dv-opcoes">
        {p.opcoes.map((o, i) => (
          <button
            key={i}
            type="button"
            className={`dv-opcao${escolhida === i ? (o.certa ? " dv-opcao--certa" : " dv-opcao--errada") : ""}`}
            aria-pressed={escolhida === i}
            onClick={() => setEscolhida(i)}
          >
            {o.texto}
          </button>
        ))}
      </div>
      <p className="dv-retorno" aria-live="polite">
        {op && (
          <>
            <strong>{op.certa ? "Isso. " : "Ainda não. "}</strong>
            {op.porQue}
          </>
        )}
      </p>
      {op && !op.certa && (
        <>
          <button type="button" className="dv-link" onClick={() => setEscolhida(null)}>
            Tentar de novo
          </button>
          {iaLigada && <ConversaPausa key={escolhida} contexto={`Pergunta sobre o vídeo da aula "${titulo}": ${p.pergunta} Eu marquei: ${op.texto}`} />}
        </>
      )}
    </li>
  );
}

function Aberta({ conteudo, titulo, iaLigada }: { conteudo: DepoisDoVideo["aberta"]; titulo: string; iaLigada: boolean }) {
  const [texto, setTexto] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const limpo = texto.trim();
  return (
    <div className="dv-aberta">
      <label className="dv-aberta__rotulo" htmlFor="dv-aberta">
        Agora com as suas palavras: {conteudo.pergunta}
      </label>
      <textarea id="dv-aberta" value={texto} maxLength={220} rows={3} onChange={(e) => setTexto(e.target.value)} />
      <div className="dv-aberta__acoes">
        {iaLigada && (
          <button
            type="button"
            className="bt"
            disabled={!limpo}
            onClick={() => {
              conversarSobre(`Pergunta sobre o vídeo da aula "${titulo}": ${conteudo.pergunta}`, `Minha resposta: ${limpo}. O que está certo e o que falta?`);
              setEnviado(true);
            }}
          >
            Mostrar ao IAguará
          </button>
        )}
        <button type="button" className="bt bt--secundario" disabled={!limpo && !mostrar} aria-expanded={mostrar} onClick={() => setMostrar(!mostrar)}>
          {mostrar ? "Esconder a resposta da equipe" : "Comparar com a resposta da equipe"}
        </button>
      </div>
      {!limpo && !mostrar && <p className="dv-dica">Escreva a sua resposta primeiro, mesmo curta. Depois compare.</p>}
      {enviado && <p className="dv-dica">O IAguará abriu ao lado com a sua resposta.</p>}
      {mostrar && (
        <p className="dv-resposta">
          <strong>Uma resposta possível: </strong>
          {conteudo.respostaPossivel}
        </p>
      )}
    </div>
  );
}

export default function DepoisDoVideoView({ conteudo, titulo, iaLigada }: { conteudo: DepoisDoVideo; titulo: string; iaLigada: boolean }) {
  return (
    <section className="dv" aria-labelledby="dv-titulo">
      <div className="dv-topo">
        <IAguara expressao="atento" tamanho={44} />
        <div>
          <h2 id="dv-titulo">Depois do vídeo, o IAguará pergunta</h2>
          <p>Três perguntas rápidas e uma para responder do seu jeito. Ninguém dá nota: é para você ver o que ficou.</p>
        </div>
      </div>
      <ol className="dv-lista">
        {conteudo.rapidas.map((p, i) => (
          <Rapida key={p.pergunta} p={p} n={i + 1} titulo={titulo} iaLigada={iaLigada} />
        ))}
      </ol>
      <Aberta conteudo={conteudo.aberta} titulo={titulo} iaLigada={iaLigada} />
    </section>
  );
}
