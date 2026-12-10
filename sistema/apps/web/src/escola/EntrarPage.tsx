import { useEffect, useRef, useState, type FormEvent } from "react";
import Icone from "../caderno/Icone";
import { Faixa } from "./Faixa";
import { api, ErroServidor } from "./api";
import { emDemonstracao } from "./estadoDemonstracao";
import { carregarTurnstile, CHAVE_TURNSTILE } from "./turnstile";
import "./escola.css";

/* Entrar com o link enviado ao e-mail. Só adultos convidados pela escola têm conta. */
export default function EntrarPage() {
  // Na demonstração não há servidor para conferir a verificação contra robôs.
  const chaveVerificacao = emDemonstracao() ? undefined : CHAVE_TURNSTILE;
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(() =>
    new URLSearchParams(window.location.search).has("error")
      ? "Este link venceu ou já foi usado. Peça um novo abaixo."
      : "",
  );

  // Verificação contra robôs (só quando a chave do Turnstile existe na montagem).
  const caixaVerificacao = useRef<HTMLDivElement>(null);
  const idVerificacao = useRef<string | null>(null);
  const [verificacao, setVerificacao] = useState("");
  useEffect(() => {
    if (!chaveVerificacao || enviado || !caixaVerificacao.current) return;
    const caixa = caixaVerificacao.current;
    let ativo = true;
    carregarTurnstile()
      .then((t) => {
        if (!ativo) return;
        idVerificacao.current = t.render(caixa, {
          sitekey: chaveVerificacao,
          language: "pt-br",
          callback: (resposta: string) => setVerificacao(resposta),
          "expired-callback": () => setVerificacao(""),
          "error-callback": () => setVerificacao(""),
        });
      })
      .catch(() => setErro("Não foi possível carregar a verificação de segurança. Recarregue a página."));
    return () => {
      ativo = false;
      if (idVerificacao.current) window.turnstile?.remove(idVerificacao.current);
      idVerificacao.current = null;
      setVerificacao("");
    };
  }, [enviado, chaveVerificacao]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (chaveVerificacao && !verificacao) {
      setErro("Espere a verificação de segurança terminar.");
      return;
    }
    setEnviando(true);
    setErro("");
    try {
      await api.pedirLink(email.trim(), verificacao || undefined);
      setEnviado(true);
    } catch (falha) {
      setErro(falha instanceof ErroServidor ? falha.message : "Não foi possível enviar agora.");
      // Cada resposta da verificação vale uma vez só.
      if (idVerificacao.current) window.turnstile?.reset(idVerificacao.current);
      setVerificacao("");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="escola-pagina escola-pagina--estreita">
      <Faixa sobretitulo="Acesso das escolas" titulo="Entrar" detalhe={<span>Sem senha: um link chega no seu e-mail.</span>} />
      {enviado ? (
        <div className="escola-cartao" role="status">
          <Icone nome="envelope" tamanho={28} />
          <p>
            Se <strong>{email.trim()}</strong> tiver um convite ou uma conta, um link de entrada chegou nesse e-mail. Ele
            vale por 15 minutos e uma vez só. Confira também a caixa de spam.
          </p>
          {emDemonstracao() && (
            <a className="escola-botao" href="#/escola">
              Abrir o link (na demonstração, nenhum e-mail é enviado)
            </a>
          )}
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
              aria-invalid={erro ? true : undefined}
              aria-describedby={erro ? "entrar-erro" : undefined}
            />
          </label>
          {chaveVerificacao && <div ref={caixaVerificacao} className="escola-verificacao" />}
          <button type="submit" className="escola-botao" disabled={enviando}>
            <Icone nome="envelope" />
            {enviando ? "Enviando..." : "Receber link de entrada"}
          </button>
          {erro && (
            <p id="entrar-erro" className="escola-erro" role="alert">
              {erro}
            </p>
          )}
        </form>
      )}
    </main>
  );
}
