import type { ReactNode } from "react";
import Icone, { type NomeIcone } from "../caderno/Icone";

/*
 * Faixa azul-escura do topo das telas da escola e do aluno: caminho de volta, nome da escola,
 * título, uma linha de detalhe, botões principais e uma fileira de atalhos para as partes da tela.
 */

export type Atalho = {
  rotulo: string;
  icone: NomeIcone;
  /** Endereço de outra tela (#/...). */
  href?: string;
  /** Id de uma parte desta tela: o atalho rola até ela. */
  alvo?: string;
  /** Mostra o atalho em âmbar, como ação principal. */
  destaque?: boolean;
  aoClicar?: () => void;
};

function irPara(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
  const titulo = el.matches("h1, h2, h3") ? el : el.querySelector<HTMLElement>("h2, h3, input, select, textarea");
  if (titulo instanceof HTMLElement) {
    if (titulo.matches("h1, h2, h3") && !titulo.hasAttribute("tabindex")) titulo.setAttribute("tabindex", "-1");
    titulo.focus({ preventScroll: true });
  }
}

export function Faixa({
  voltar,
  sobretitulo,
  titulo,
  detalhe,
  acoes,
  atalhos,
  estreita,
}: {
  voltar?: { href: string; rotulo: string };
  sobretitulo?: ReactNode;
  titulo: ReactNode;
  detalhe?: ReactNode;
  acoes?: ReactNode;
  atalhos?: Atalho[];
  estreita?: boolean;
}) {
  return (
    <header className={`escola-faixa${estreita ? " escola-faixa--estreita" : ""}`}>
      {voltar && (
        <a className="escola-voltar" href={voltar.href}>
          <Icone nome="voltar" tamanho={16} />
          {voltar.rotulo}
        </a>
      )}
      <div className="escola-faixa__linha">
        <div className="escola-faixa__texto">
          {sobretitulo && <p className="escola-sobretitulo">{sobretitulo}</p>}
          <h1>{titulo}</h1>
          {detalhe && <div className="escola-faixa__detalhe">{detalhe}</div>}
        </div>
        {acoes && <div className="escola-acoes">{acoes}</div>}
      </div>
      {atalhos && atalhos.length > 0 && (
        <nav className="escola-atalhos" aria-label="Atalhos desta tela">
          {atalhos.map((a) =>
            a.href ? (
              <a key={a.rotulo} className={`escola-atalho${a.destaque ? " escola-atalho--destaque" : ""}`} href={a.href}>
                <Icone nome={a.icone} tamanho={16} />
                {a.rotulo}
              </a>
            ) : (
              <button
                key={a.rotulo}
                type="button"
                className={`escola-atalho${a.destaque ? " escola-atalho--destaque" : ""}`}
                onClick={() => (a.aoClicar ? a.aoClicar() : a.alvo && irPara(a.alvo))}
              >
                <Icone nome={a.icone} tamanho={16} />
                {a.rotulo}
              </button>
            ),
          )}
        </nav>
      )}
    </header>
  );
}
