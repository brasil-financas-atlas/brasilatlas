import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { acharConceitos } from "../conceitos/conceitos";
import { paraFala } from "../voz";
import { perguntarSobreTrecho } from "./contexto";
import { guardarDuvida } from "./duvidas";
import { MAXIMO_TRECHO, textoDoTrecho } from "./trecho";
import "./barra-selecao.css";

/*
 * O aluno seleciona um trecho da aula e aparece uma barra com o que dá para fazer com ele:
 * perguntar ao IAguará sobre o trecho (ensino médio em diante), ouvir, ver o conceito do
 * guia (texto pronto) e guardar a dúvida para mostrar ao professor. Sem IA, tudo menos a pergunta
 * funciona em qualquer ano. Nada sai do aparelho, a não ser a pergunta que o aluno enviar.
 */

const MINIMO = 3;

interface Selecao {
  texto: string;
  x: number;
  y: number;
  embaixo: boolean;
}

const temVoz = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

function falar(texto: string) {
  const voz = window.speechSynthesis;
  voz.cancel();
  const fala = new SpeechSynthesisUtterance(paraFala(texto));
  fala.lang = "pt-BR";
  fala.rate = 0.95;
  const brasileira = voz.getVoices().find((v) => v.lang.toLowerCase().replace("_", "-") === "pt-br");
  if (brasileira) fala.voice = brasileira;
  voz.speak(fala);
}

export default function BarraSelecao({
  alvo,
  aula,
  podePerguntar,
}: {
  alvo: RefObject<HTMLElement | null>;
  aula: { id: string; titulo: string };
  podePerguntar: boolean;
}) {
  const [sel, setSel] = useState<Selecao | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [conceitoAberto, setConceitoAberto] = useState(false);
  const espera = useRef<number | undefined>(undefined);

  const ler = useCallback(() => {
    const s = window.getSelection();
    const raiz = alvo.current;
    if (!s || s.isCollapsed || s.rangeCount === 0 || !raiz) return setSel(null);
    const range = s.getRangeAt(0);
    if (!raiz.contains(range.commonAncestorContainer)) return setSel(null);
    // Seleção dentro de campo, botão ou alternativa não é leitura da aula.
    const el = range.commonAncestorContainer instanceof Element ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    if (el?.closest("input, textarea, button, select, .barra-selecao")) return setSel(null);
    const texto = textoDoTrecho(range);
    if (texto.length < MINIMO) return setSel(null);
    const r = range.getBoundingClientRect();
    if (!r.width && !r.height) return setSel(null);
    // No celular o menu do próprio sistema fica em cima da seleção: a barra vai embaixo.
    const toque = window.matchMedia("(pointer: coarse)").matches;
    const embaixo = toque || r.top < 70;
    // Seleção maior que a tela ou fora dela: a barra fica sempre visível.
    const y = Math.min(Math.max(embaixo ? r.bottom + 8 : r.top - 8, embaixo ? 8 : 70), window.innerHeight - (embaixo ? 70 : 8));
    setSel({ texto: texto.slice(0, MAXIMO_TRECHO), x: Math.min(Math.max(r.left + r.width / 2, 150), window.innerWidth - 150), y, embaixo });
    setConceitoAberto(false);
  }, [alvo]);

  useEffect(() => {
    const agendar = () => {
      window.clearTimeout(espera.current);
      espera.current = window.setTimeout(ler, 180);
    };
    // Rolou a tela com o trecho ainda selecionado: some agora e volta quando a rolagem parar.
    const sumir = () => {
      setSel(null);
      window.clearTimeout(espera.current);
      espera.current = window.setTimeout(ler, 300);
    };
    document.addEventListener("selectionchange", agendar);
    window.addEventListener("scroll", sumir, { passive: true });
    window.addEventListener("resize", sumir);
    return () => {
      window.clearTimeout(espera.current);
      document.removeEventListener("selectionchange", agendar);
      window.removeEventListener("scroll", sumir);
      window.removeEventListener("resize", sumir);
    };
  }, [ler]);

  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(null), 2600);
    return () => window.clearTimeout(t);
  }, [aviso]);

  const conceito = sel ? acharConceitos(sel.texto).find((p) => p.conceito)?.conceito : undefined;
  const limpar = () => {
    window.getSelection()?.removeAllRanges();
    setSel(null);
  };

  return (
    <>
      {sel && (
        <div
          className={`barra-selecao${sel.embaixo ? " barra-selecao--embaixo" : ""}`}
          style={{ left: sel.x, top: sel.y }}
          role="toolbar"
          aria-label="O que fazer com o trecho selecionado"
          // Manter a seleção ao clicar na barra.
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="barra-selecao__botoes">
            {podePerguntar && (
              <button
                type="button"
                className="barra-selecao__principal"
                onClick={() => {
                  perguntarSobreTrecho(sel.texto);
                  limpar();
                }}
              >
                Perguntar ao IAguará
              </button>
            )}
            {temVoz() && (
              <button type="button" onClick={() => falar(sel.texto)}>
                Ouvir
              </button>
            )}
            {conceito && (
              <button type="button" aria-expanded={conceitoAberto} onClick={() => setConceitoAberto((a) => !a)}>
                O que é {conceito.titulo.toLowerCase()}?
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                guardarDuvida({ aula: aula.id, titulo: aula.titulo, trecho: sel.texto });
                setAviso("Dúvida guardada. Ela aparece no fim da aula, para mostrar ao professor.");
                limpar();
              }}
            >
              Guardar dúvida
            </button>
          </div>
          {conceitoAberto && conceito && (
            <div className="barra-selecao__conceito">
              <p>
                <strong>{conceito.titulo}.</strong> {conceito.explicacao}
              </p>
              <p>
                <strong>Exemplo:</strong> {conceito.exemplo}
              </p>
            </div>
          )}
        </div>
      )}
      <p className="barra-selecao__aviso" role="status" aria-live="polite">
        {aviso}
      </p>
    </>
  );
}
