import { useState } from "react";
import { DICAS_PRONTAS, type TipoErro } from "../../../api/src/dicas-prontas";

/*
 * "Sua vez", na abertura: o visitante resolve a equação escolhendo a próxima linha.
 * Cada opção errada é um erro real, com o tipo e a pergunta que o caderno de verdade
 * mostraria (mesmo texto de dicas-prontas.ts). Nada é calculado aqui: as respostas
 * estão prontas, para a página abrir na hora sem baixar o verificador.
 */

interface Opcao {
  texto: string;
  /** null: a linha certa. */
  erro: TipoErro | null;
}

const ENUNCIADO = "5x − 2 = 3x + 8";

const PASSOS: Opcao[][] = [
  [
    { texto: "5x − 3x = 8 − 2", erro: "sinal" },
    { texto: "5x − 3x = 8 + 2", erro: null },
    { texto: "5x + 3x = 8 + 2", erro: "sinal" },
  ],
  [
    { texto: "8x = 10", erro: "conta" },
    { texto: "2x = 10", erro: null },
    { texto: "2x = 6", erro: "conta" },
  ],
  [
    { texto: "x = 20", erro: "algebra" },
    { texto: "x = 8", erro: "algebra" },
    { texto: "x = 5", erro: null },
  ],
];

const Marca = ({ certa }: { certa: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    {certa ? (
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    ) : (
      <path
        d="M7 7l10 10M17 7L7 17"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    )}
  </svg>
);

export default function SuaVez() {
  const [feitas, setFeitas] = useState<string[]>([]);
  const [errada, setErrada] = useState<Opcao | null>(null);
  const [tentativas, setTentativas] = useState(0);

  const passo = feitas.length;
  const terminou = passo === PASSOS.length;

  const escolher = (o: Opcao) => {
    setTentativas((t) => t + 1);
    if (o.erro) {
      setErrada(o);
      return;
    }
    setErrada(null);
    setFeitas((f) => [...f, o.texto]);
  };

  const recomecar = () => {
    setFeitas([]);
    setErrada(null);
    setTentativas(0);
  };

  return (
    <div className="sv">
      <p className="cena-enunciado">
        Resolva: <b>{ENUNCIADO}</b>
      </p>
      <ol className="cena-linhas">
        <li className="cena-linha cena-linha--inicio">
          <span className="cena-num" aria-hidden="true">
            1
          </span>
          <span className="cena-escrita">{ENUNCIADO}</span>
          <span className="cena-marca" />
        </li>
        {feitas.map((l, i) => (
          <li key={l} className="cena-linha cena-linha--certa">
            <span className="cena-num" aria-hidden="true">
              {i + 2}
            </span>
            <span className="cena-escrita">{l}</span>
            <span className="cena-marca" role="img" aria-label="linha certa">
              <Marca certa />
            </span>
          </li>
        ))}
        {errada && (
          <li key={errada.texto} className="cena-linha cena-linha--errada">
            <span className="cena-num" aria-hidden="true">
              {passo + 2}
            </span>
            <span className="cena-escrita">{errada.texto}</span>
            <span className="cena-marca" role="img" aria-label="linha com erro">
              <Marca certa={false} />
            </span>
          </li>
        )}
      </ol>

      <div aria-live="polite">
        {errada?.erro && (
          <div className="cena-dica" key={errada.texto} role="note">
            <span className="cena-dica-rotulo">
              {DICAS_PRONTAS[errada.erro].nome}
            </span>
            <p>{DICAS_PRONTAS[errada.erro].dica}</p>
          </div>
        )}
        {terminou && (
          <div className="cena-final" role="status">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="currentColor" />
              <path
                d="M7 12.5l3.5 3.5L17 9"
                stroke="#fff"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </svg>
            {tentativas === PASSOS.length
              ? "Resolvido sem tropeçar: x = 5."
              : `Resolvido: x = 5. Você achou ${tentativas - PASSOS.length === 1 ? "o erro" : "os erros"} sem ninguém dar a resposta.`}
          </div>
        )}
      </div>

      {!terminou ? (
        <fieldset className="sv-opcoes">
          <legend>
            {errada
              ? "Qual linha você escreve no lugar?"
              : `Qual é a linha ${passo + 2}?`}
          </legend>
          {PASSOS[passo]!.map((o) => (
            <button
              key={o.texto}
              type="button"
              className="sv-opcao"
              disabled={errada?.texto === o.texto}
              onClick={() => escolher(o)}
            >
              {o.texto}
            </button>
          ))}
        </fieldset>
      ) : (
        <div className="sv-fim">
          <a className="sv-link" href="#/caderno">
            Escrever do seu jeito no caderno
          </a>
          <button type="button" className="sv-de-novo" onClick={recomecar}>
            Errar de propósito outra vez
          </button>
        </div>
      )}
    </div>
  );
}
