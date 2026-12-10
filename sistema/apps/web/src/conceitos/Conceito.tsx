import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { carregarKatex } from "../katex";
import { acharConceitos, type Conceito as TipoConceito } from "./conceitos";
import { Ouvir } from "../voz";
import "./conceitos.css";
import "../assistente/sala.css";

/*
 * Termo sublinhado que abre uma janelinha com a explicação, a fórmula e um exemplo.
 * Abre com clique, toque ou Enter; fecha com Esc, clique fora ou no botão "Fechar".
 * Não é modal: a página continua utilizável com a janela aberta.
 */

function Formula({ latex }: { latex: string }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let ativo = true;
    void carregarKatex().then((katex) => {
      if (!ativo) return;
      setHtml(
        katex.renderToString(latex, {
          throwOnError: false,
          trust: false,
          strict: "ignore",
          displayMode: true,
        }),
      );
    });
    return () => {
      ativo = false;
    };
  }, [latex]);
  if (html === null) return <span className="conceito-formula">{latex}</span>;
  return <span className="conceito-formula" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Conceito({ conceito, children }: { conceito: TipoConceito; children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const [deslocar, setDeslocar] = useState(0);
  const raiz = useRef<HTMLSpanElement>(null);
  const janela = useRef<HTMLSpanElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        botao.current?.focus();
      }
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  // Mantém a janela dentro da tela, mesmo com o termo perto da borda direita.
  useLayoutEffect(() => {
    if (!aberto || !janela.current) return setDeslocar(0);
    const r = janela.current.getBoundingClientRect();
    const sobra = window.innerWidth - 12 - (r.right - deslocar);
    setDeslocar(sobra < 0 ? sobra : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  return (
    <span className="conceito" ref={raiz}>
      <button
        ref={botao}
        type="button"
        className="conceito-termo"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={() => setAberto((a) => !a)}
      >
        {children}
      </button>
      {aberto && (
        <span
          className="conceito-janela"
          id={id}
          role="dialog"
          aria-label={conceito.titulo}
          ref={janela}
          style={{ translate: `${deslocar}px 0` }}
        >
          <span className="conceito-topo">
            <strong>{conceito.titulo}</strong>
            <Ouvir texto={`${conceito.titulo}. ${conceito.explicacao} Exemplo: ${conceito.exemplo}`} className="conceito-ouvir" />
            <button
              type="button"
              className="conceito-fechar"
              onClick={() => setAberto(false)}
              aria-label="Fechar explicação"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
          </span>
          <span className="conceito-texto">{conceito.explicacao}</span>
          {conceito.formula && <Formula latex={conceito.formula} />}
          <span className="conceito-exemplo">
            <b>Exemplo:</b> {conceito.exemplo}
          </span>
        </span>
      )}
    </span>
  );
}

/** Texto com os conceitos conhecidos marcados (cada um na primeira vez que aparece). */
export function ComConceitos({ texto, so }: { texto: string; so?: string[] }) {
  return (
    <>
      {acharConceitos(texto, so).map((p, i) =>
        p.conceito ? (
          <Conceito key={i} conceito={p.conceito}>
            {p.texto}
          </Conceito>
        ) : (
          <span key={i}>{p.texto}</span>
        ),
      )}
    </>
  );
}
