import katex from "katex";
import "katex/dist/katex.min.css";
import { CONCEITOS } from "../conceitos/conceitos";
import { Faixa } from "../escola/Faixa";
import { useRevelar } from "../movimento";
import { PROBLEMAS } from "../problemas";
import { conceitosDe } from "./filtro";
import "../escola/escola.css";
import "./banco.css";

/* Guia de conceitos: cada conceito com explicação, fórmula, exemplo e os problemas que o usam. */

function Formula({ latex }: { latex: string }) {
  const html = katex.renderToString(latex, { throwOnError: false, trust: false, strict: "ignore", displayMode: true });
  return <div className="guia-formula" dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function ConceitosPage() {
  const raiz = useRevelar<HTMLElement>();
  const irPara = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById(`conceito-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    el.querySelector("h2")?.focus({ preventScroll: true });
  };
  return (
    <main className="escola-pagina escola-pagina--larga" ref={raiz}>
      <Faixa
        sobretitulo="Guia de conceitos"
        titulo="As ideias por trás das contas"
        detalhe={
          <span>
            {CONCEITOS.length} conceitos de matemática financeira e álgebra, explicados em linguagem de sala de aula. São as
            mesmas janelas que abrem nos enunciados.
          </span>
        }
        atalhos={[
          { rotulo: "Banco de problemas", icone: "grade", href: "#/problemas", destaque: true },
          { rotulo: "Caderno livre", icone: "caderno", href: "#/caderno" },
        ]}
      />
      <nav aria-label="Conceitos">
        <ul className="guia-indice">
          {CONCEITOS.map((c) => (
            <li key={c.id}>
              <a href={`#conceito-${c.id}`} onClick={irPara(c.id)}>
                {c.titulo}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <ul className="guia-lista">
        {CONCEITOS.map((c, i) => {
          const usam = PROBLEMAS.filter((p) => conceitosDe(p).some((x) => x.id === c.id));
          return (
            <li key={c.id} id={`conceito-${c.id}`} className="guia-cartao revelar" style={{ ["--i" as string]: i % 2 }}>
              <h2 tabIndex={-1}>{c.titulo}</h2>
              <p>{c.explicacao}</p>
              {c.formula && <Formula latex={c.formula} />}
              <p className="guia-exemplo">{c.exemplo}</p>
              {usam.length > 0 && (
                <div className="guia-problemas">
                  <span className="escola-ajuda">Praticar:</span>
                  {usam.map((p) => {
                    const mesmoTema = usam.filter((x) => x.tema === p.tema);
                    const numero = mesmoTema.length > 1 ? ` ${mesmoTema.indexOf(p) + 1}` : "";
                    return (
                      <a key={p.id} href={`#/caderno?problema=${encodeURIComponent(p.id)}`}>
                        {p.tema}
                        {numero}
                        {p.nivel === "desafio" ? " (desafio)" : ""}
                      </a>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
