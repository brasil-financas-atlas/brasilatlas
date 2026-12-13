import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Icone from "../caderno/Icone";
import IAguara from "../design/IAguara";
import "./chat-flutuante.css";

export default function ChatFlutuante({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  const gatilho = useRef<HTMLButtonElement>(null);
  const janela = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    janela.current?.querySelector<HTMLButtonElement>(".chat-flutuante__fechar")?.focus();
    const aoPressionarTecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        setAberto(false);
        gatilho.current?.focus();
      }
    };
    window.addEventListener("keydown", aoPressionarTecla);
    return () => window.removeEventListener("keydown", aoPressionarTecla);
  }, [aberto]);

  return (
    <div className="chat-flutuante">
      <div
        ref={janela}
        id={id}
        className="chat-flutuante__janela"
        role="dialog"
        aria-labelledby={`${id}-titulo`}
        aria-hidden={!aberto}
        data-aberto={aberto}
      >
        <header className="chat-flutuante__cabecalho">
          <IAguara tamanho={34} />
          <div>
            <h2 id={`${id}-titulo`}>IAguará</h2>
            <p>Sobre o que você estuda aqui</p>
          </div>
          <button
            type="button"
            className="chat-flutuante__fechar"
            aria-label="Fechar conversa com o IAguará"
            onClick={() => {
              setAberto(false);
              gatilho.current?.focus();
            }}
          >
            <Icone nome="fechar" tamanho={18} />
          </button>
        </header>
        <div className="chat-flutuante__conteudo">{children}</div>
      </div>
      <button
        ref={gatilho}
        type="button"
        className="chat-flutuante__gatilho"
        aria-expanded={aberto}
        aria-controls={id}
        aria-label={aberto ? "Fechar conversa com o IAguará" : "Pergunte ao IAguará"}
        onClick={() => setAberto((valor) => !valor)}
      >
        <IAguara tamanho={26} />
        Pergunte ao IAguará
      </button>
    </div>
  );
}
