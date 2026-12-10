import { useEffect, useRef, useState, type FormEvent } from "react";
import Icone from "../caderno/Icone";
import { api, ErroServidor } from "../escola/api";
import { codigoDeExemplo, codigoTurmaDeExemplo, emDemonstracao } from "../escola/demonstracao";
import { enviarPerguntasPendentes } from "./perguntas";
import "../escola/escola.css";
import "./aluno.css";

/*
 * Entrada do aluno, pensada para criança e aparelho compartilhado: um campo só, letras
 * grandes, aceita minúsculas, com ou sem hífen. Quem não veio na planilha pede entrada
 * com o código da turma e espera o professor aprovar.
 */

const mensagem = (falha: unknown) =>
  falha instanceof ErroServidor
    ? falha.status === 429
      ? "Muitas tentativas. Espere alguns minutos e tente de novo."
      : falha.message
    : "Algo deu errado. Tente de novo.";

/** Mostra o código como o aluno vê na folha: K4P9-7RXH. */
function formatar(bruto: string): string {
  const limpo = bruto.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 8);
  return limpo.length > 4 ? `${limpo.slice(0, 4)}-${limpo.slice(4)}` : limpo;
}

export default function EntrarAlunoPage() {
  const [modo, setModo] = useState<"codigo" | "turma" | "enviado">("codigo");
  return (
    <main className="aluno-pagina">
      <p className="escola-sobretitulo">Brasil Atlas</p>
      {modo === "codigo" && <ComCodigo aoTrocar={() => setModo("turma")} />}
      {modo === "turma" && <ComCodigoDaTurma aoVoltar={() => setModo("codigo")} aoEnviar={() => setModo("enviado")} />}
      {modo === "enviado" && (
        <div className="aluno-cartao surgir" role="status">
          <svg className="conferido" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#1E7A4C" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.5l5 5 9-10" />
          </svg>
          <h1 style={{ fontSize: "1.6rem" }}>Pedido enviado</h1>
          <p style={{ margin: 0 }}>
            Agora é com seu professor: quando ele aprovar, você recebe o seu código pessoal. Depois é só voltar aqui e
            digitar.
          </p>
          <button type="button" className="escola-link aluno-trocar" onClick={() => setModo("codigo")}>
            Já tenho o código
          </button>
        </div>
      )}
    </main>
  );
}

function ComCodigo({ aoTrocar }: { aoTrocar: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [tremer, setTremer] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const exemplo = emDemonstracao() ? codigoDeExemplo() : null;

  useEffect(() => campo.current?.focus(), []);

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      await api.entrarAluno(codigo);
      await enviarPerguntasPendentes();
      window.location.hash = "#/aluno";
    } catch (falha) {
      setErro(mensagem(falha));
      setTremer((n) => n + 1);
      campo.current?.select();
    } finally {
      setEnviando(false);
    }
  };

  const completo = codigo.replace("-", "").length === 8;

  return (
    <>
      <h1>Entrar</h1>
      <p className="escola-ajuda" style={{ fontSize: "1rem", marginBottom: "1.25rem" }}>
        Digite o código que você recebeu do professor.
      </p>
      <form className="aluno-cartao surgir" onSubmit={entrar}>
        <label className="aluno-rotulo" htmlFor="codigo-aluno">
          Seu código
        </label>
        <input
          key={tremer}
          ref={campo}
          id="codigo-aluno"
          className={`aluno-codigo${erro ? " aluno-codigo--erro" : ""}`}
          value={codigo}
          onChange={(e) => setCodigo(formatar(e.target.value))}
          placeholder="XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          aria-describedby={erro ? "erro-codigo" : undefined}
          aria-invalid={!!erro}
        />
        {erro && (
          <p id="erro-codigo" className="escola-erro" role="alert" style={{ margin: 0 }}>
            {erro}
          </p>
        )}
        <button type="submit" className="aluno-botao" disabled={!completo || enviando}>
          {enviando ? "Entrando..." : "Entrar"}
          {!enviando && <Icone nome="seta" />}
        </button>
        {exemplo && (
          <div className="aluno-dica" role="note">
            <Icone nome="lampada" />
            <span>
              Demonstração: o código de {exemplo.nome} é <code>{exemplo.codigo}</code>.
            </span>
          </div>
        )}
      </form>
      <p style={{ textAlign: "center", marginTop: "1.25rem" }}>
        <button type="button" className="escola-link" onClick={aoTrocar}>
          Ainda não tenho código
        </button>
      </p>
      <p className="escola-ajuda" style={{ textAlign: "center" }}>
        Usando um computador da escola? Lembre de tocar em "Sair" quando terminar.
      </p>
    </>
  );
}

function ComCodigoDaTurma({ aoVoltar, aoEnviar }: { aoVoltar: () => void; aoEnviar: () => void }) {
  const [codigoTurma, setCodigoTurma] = useState("");
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const exemplo = emDemonstracao() ? codigoTurmaDeExemplo() : null;

  const pedir = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      await api.pedirEntrada(codigoTurma, nome);
      aoEnviar();
    } catch (falha) {
      setErro(mensagem(falha));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <h1>Pedir para entrar na turma</h1>
      <p className="escola-ajuda" style={{ fontSize: "1rem", marginBottom: "1.25rem" }}>
        O professor mostra o código da turma no quadro. Seu pedido espera a aprovação dele.
      </p>
      <form className="aluno-cartao surgir" onSubmit={pedir}>
        <label className="aluno-rotulo" htmlFor="codigo-turma">
          Código da turma
        </label>
        <input
          id="codigo-turma"
          className="aluno-codigo"
          value={codigoTurma}
          onChange={(e) => setCodigoTurma(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 6))}
          placeholder="XXXXXX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
        />
        <label className="aluno-rotulo" htmlFor="nome-aluno">
          Seu nome completo
        </label>
        <input
          id="nome-aluno"
          className="aluno-campo"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          autoComplete="off"
          minLength={2}
          maxLength={120}
          required
        />
        {erro && (
          <p className="escola-erro" role="alert" style={{ margin: 0 }}>
            {erro}
          </p>
        )}
        <button type="submit" className="aluno-botao" disabled={codigoTurma.length !== 6 || nome.trim().length < 2 || enviando}>
          {enviando ? "Enviando..." : "Pedir para entrar"}
        </button>
        {exemplo && (
          <div className="aluno-dica" role="note">
            <Icone nome="lampada" />
            <span>
              Demonstração: o código da turma ligado agora é <code>{exemplo}</code>.
            </span>
          </div>
        )}
      </form>
      <p style={{ textAlign: "center", marginTop: "1.25rem" }}>
        <button type="button" className="escola-link" onClick={aoVoltar}>
          Já tenho meu código
        </button>
      </p>
    </>
  );
}
