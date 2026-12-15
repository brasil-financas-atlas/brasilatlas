import { useState } from "react";
import IAguara from "../design/IAguara";
import { conversarSobre } from "./contexto";
import "./conversa-pausa.css";

/*
 * Depois de um erro numa pausa da aula (ou numa pergunta de depois do vídeo), o IAguará pergunta o que o
 * aluno pensou e conversa a partir disso. Só aparece quando a IA pode conversar (ensino médio em diante);
 * do 6º ao 9º ano fica a explicação pronta da equipe e o "Tentar de novo".
 */

const LIMITE = 220;

export default function ConversaPausa({ contexto, convite = "Me conta como você pensou" }: { contexto: string; convite?: string }) {
  const [texto, setTexto] = useState("");
  const [enviado, setEnviado] = useState(false);
  const limpo = texto.trim();
  const enviar = () => {
    if (!limpo) return;
    conversarSobre(contexto, `Eu pensei assim: ${limpo}. Onde está o furo no meu raciocínio?`);
    setEnviado(true);
  };
  if (enviado) {
    return (
      <p className="conversa-pausa__ok">
        O IAguará abriu ao lado para conversar sobre isso.{" "}
        <button type="button" className="conversa-pausa__link" onClick={() => { setEnviado(false); setTexto(""); }}>
          Escrever outra coisa
        </button>
      </p>
    );
  }
  return (
    <form
      className="conversa-pausa"
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      <label className="conversa-pausa__rotulo">
        <span className="conversa-pausa__convite">
          <IAguara expressao="atento" tamanho={30} />
          {convite}
        </span>
        <textarea
          value={texto}
          maxLength={LIMITE}
          rows={2}
          placeholder="Ex.: achei que era só somar as duas porcentagens"
          onChange={(e) => setTexto(e.target.value)}
        />
      </label>
      <button type="submit" className="bt bt--secundario conversa-pausa__enviar" disabled={!limpo}>
        Conversar com o IAguará
      </button>
    </form>
  );
}
