import { useEffect, useRef, useState } from "react";
import Icone from "./caderno/Icone";

/*
 * Botão "Ouvir": lê um texto em voz alta com a voz do próprio aparelho (nada é enviado).
 * Ajuda quem tem dificuldade de leitura. Some quando o navegador não sabe falar.
 */

/** Deixa contas e símbolos do jeito que se fala. */
export function paraFala(texto: string): string {
  return texto
    .replace(/R\$\s*([\d.]+(?:,\d+)?)/g, "$1 reais")
    .replace(/(\d)\s*%/g, "$1 por cento")
    .replace(/\^\s*2\b|²/g, " ao quadrado")
    .replace(/\^\s*3\b|³/g, " ao cubo")
    .replace(/\^\s*\(?([^\s)]+)\)?/g, " elevado a $1")
    .replace(/√\s*\(?/g, "raiz quadrada de ")
    .replace(/\s*[*×·]\s*/g, " vezes ")
    .replace(/(\d)\s*\/\s*(\d)/g, "$1 dividido por $2")
    .replace(/\s+−\s+|\s+-\s+/g, " menos ")
    .replace(/\s+\+\s+/g, " mais ")
    .replace(/\s+=\s+/g, " igual a ")
    .replace(/\s+/g, " ")
    .trim();
}

const temVoz = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

export function Ouvir({ texto, rotulo = "Ouvir", className }: { texto: string; rotulo?: string; className?: string }) {
  const [lendo, setLendo] = useState(false);
  const minha = useRef<SpeechSynthesisUtterance | null>(null);

  // Ao sair da tela, para a leitura que este botão começou.
  useEffect(
    () => () => {
      if (minha.current && temVoz()) window.speechSynthesis.cancel();
    },
    [],
  );

  if (!temVoz()) return null;
  const alternar = () => {
    const voz = window.speechSynthesis;
    voz.cancel();
    if (lendo) {
      setLendo(false);
      minha.current = null;
      return;
    }
    const fala = new SpeechSynthesisUtterance(paraFala(texto));
    fala.lang = "pt-BR";
    fala.rate = 0.95;
    const brasileira = voz.getVoices().find((v) => v.lang.toLowerCase().replace("_", "-") === "pt-br");
    if (brasileira) fala.voice = brasileira;
    fala.onend = fala.onerror = () => {
      if (minha.current === fala) {
        minha.current = null;
        setLendo(false);
      }
    };
    minha.current = fala;
    voz.speak(fala);
    setLendo(true);
  };
  return (
    <button type="button" className={`ouvir${lendo ? " ouvir--lendo" : ""}${className ? ` ${className}` : ""}`} aria-pressed={lendo} onClick={alternar}>
      <Icone nome={lendo ? "parar" : "som"} tamanho={16} />
      {lendo ? "Parar" : rotulo}
    </button>
  );
}
