import { useState, type FormEvent } from "react";
import Icone from "../caderno/Icone";
import { api, ErroServidor } from "./api";
import "./escola.css";

/* Entrar com o link enviado ao e-mail. Só adultos convidados pela escola têm conta. */
export default function EntrarPage() {
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(() =>
    new URLSearchParams(window.location.search).has("error")
      ? "Este link venceu ou já foi usado. Peça um novo abaixo."
      : "",
  );

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    try {
      await api.pedirLink(email.trim());
      setEnviado(true);
    } catch (falha) {
      setErro(falha instanceof ErroServidor ? falha.message : "Não foi possível enviar agora.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="escola-pagina escola-pagina--estreita">
      <p className="escola-sobretitulo">Acesso das escolas</p>
      <h1>Entrar</h1>
      {enviado ? (
        <div className="escola-cartao" role="status">
          <Icone nome="envelope" tamanho={28} />
          <p>
            Se <strong>{email.trim()}</strong> tiver um convite ou uma conta, um link de entrada chegou nesse e-mail. Ele
            vale por 15 minutos e uma vez só. Confira também a caixa de spam.
          </p>
          <button type="button" className="escola-link" onClick={() => setEnviado(false)}>
            Usar outro e-mail
          </button>
        </div>
      ) : (
        <form className="escola-form" onSubmit={enviar}>
          <p className="escola-ajuda">
            Use o e-mail em que você recebeu o convite da escola. Vamos mandar um link para entrar, sem senha.
          </p>
          <label>
            <span>E-mail</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@escola.br"
            />
          </label>
          <button type="submit" className="escola-botao" disabled={enviando}>
            <Icone nome="envelope" />
            {enviando ? "Enviando..." : "Receber link de entrada"}
          </button>
          {erro && (
            <p className="escola-erro" role="alert">
              {erro}
            </p>
          )}
        </form>
      )}
    </main>
  );
}
