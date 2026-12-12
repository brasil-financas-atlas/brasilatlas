import { useEffect, useRef, useState, type FormEvent } from "react";
import IAguara from "../design/IAguara";
import { liberarLeituraAposEntrar } from "../caderno/ia/leitura";
import { contaAtual, contaDisponivel, entrarComCodigo, enviarCodigo, sair } from "./sessao";
import "../escola/escola.css";
import "../aluno/aluno.css";
import "./conta.css";

/*
 * #/conta: aluno avulso entra com o e-mail, sem senha. A Neon manda um código; a conta nasce na primeira entrada.
 * A conta libera a leitura da letra pela caneta e as ajudas da IA. Não pede nome, escola nem idade.
 * ?volta=<rota> leva de volta para onde a pessoa estava (por exemplo, o caderno).
 */

type Etapa = { tipo: "carregando" } | { tipo: "email" } | { tipo: "codigo"; email: string } | { tipo: "dentro"; email: string };

/** Só aceita voltar para uma rota do próprio site (#/...), nunca para outro endereço. */
export function voltaSegura(valor: string | null): string {
  return valor && /^#\/[\w\-/?=&%.]*$/.test(valor) ? valor : "#/trilhas";
}

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function ContaPage({ volta }: { volta: string | null }) {
  const destino = voltaSegura(volta);
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "carregando" });
  const [email, setEmail] = useState("");
  const [autorizo, setAutorizo] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const campoCodigo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivo = true;
    void contaAtual().then((c) => vivo && setEtapa(c ? { tipo: "dentro", email: c.email } : { tipo: "email" }));
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (etapa.tipo === "codigo") campoCodigo.current?.focus();
  }, [etapa.tipo]);

  if (!contaDisponivel()) {
    return (
      <main className="aluno-pagina">
        <h1 className="escola-titulo">Entrar</h1>
        <p className="escola-ajuda">O login de alunos ainda não está ligado neste endereço. Você pode usar o caderno no teclado normalmente.</p>
      </main>
    );
  }

  const pedirCodigo = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!EMAIL_VALIDO.test(email.trim()) || !autorizo) return;
    setEnviando(true);
    setErro(null);
    const r = await enviarCodigo(email);
    setEnviando(false);
    if (r.ok) {
      setCodigo("");
      setEtapa({ tipo: "codigo", email: email.trim() });
    } else setErro(r.mensagem);
  };

  const conferirCodigo = async (e: FormEvent) => {
    e.preventDefault();
    if (etapa.tipo !== "codigo" || codigo.replace(/\D/g, "").length < 6) return;
    setEnviando(true);
    setErro(null);
    const r = await entrarComCodigo(etapa.email, codigo);
    setEnviando(false);
    if (!r.ok) {
      setErro(r.mensagem);
      return;
    }
    liberarLeituraAposEntrar();
    window.location.hash = destino;
  };

  return (
    <main className="aluno-pagina conta">
      <div className="conta-topo">
        <IAguara expressao={etapa.tipo === "dentro" ? "comemorando" : "atento"} tamanho={72} />
        <div>
          <p className="escola-sobretitulo">Conta de aluno</p>
          <h1 className="escola-titulo">{etapa.tipo === "dentro" ? "Você entrou" : "Entrar com o seu e-mail"}</h1>
        </div>
      </div>

      {etapa.tipo === "carregando" && <p className="carregando">Conferindo...</p>}

      {etapa.tipo === "email" && (
        <form className="aluno-cartao surgir" onSubmit={pedirCodigo} noValidate>
          <p className="conta-explica">Sem senha: mandamos um código para o seu e-mail. Na primeira vez, a conta é criada.</p>
          <label className="aluno-rotulo" htmlFor="conta-email">
            Seu e-mail
          </label>
          <input
            id="conta-email"
            className="aluno-campo"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            maxLength={120}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
          />
          <label className="conta-autorizo">
            <input type="checkbox" checked={autorizo} onChange={(e) => setAutorizo(e.target.checked)} />
            <span>Tenho 18 anos ou mais, ou os meus responsáveis sabem e autorizam que eu use o Brasil Atlas.</span>
          </label>
          {erro && (
            <p className="escola-erro" role="alert">
              {erro}
            </p>
          )}
          <button type="submit" className="aluno-botao" disabled={!EMAIL_VALIDO.test(email.trim()) || !autorizo || enviando}>
            {enviando ? "Enviando..." : "Receber o código"}
          </button>
          <details className="conta-privacidade">
            <summary>O que acontece com os meus dados?</summary>
            <ul>
              <li>O e-mail serve só para você entrar. Não pedimos nome, escola nem idade.</li>
              <li>
                Com a caneta, a imagem de cada linha que você escreve vai para a inteligência artificial só para ler a conta.
                O Brasil Atlas não guarda essa imagem.
              </li>
              <li>Nada aqui dá nota, e ninguém vê os seus erros.</li>
            </ul>
          </details>
        </form>
      )}

      {etapa.tipo === "codigo" && (
        <form className="aluno-cartao surgir" onSubmit={conferirCodigo}>
          <p className="conta-explica">
            Mandamos um código para <strong>{etapa.email}</strong>. Pode levar um minuto; confira também o spam.
          </p>
          <label className="aluno-rotulo" htmlFor="conta-codigo">
            Código de 6 números
          </label>
          <input
            ref={campoCodigo}
            id="conta-codigo"
            className="aluno-codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))}
          />
          {erro && (
            <p className="escola-erro" role="alert">
              {erro}
            </p>
          )}
          <button type="submit" className="aluno-botao" disabled={codigo.length < 6 || enviando}>
            {enviando ? "Conferindo..." : "Entrar"}
          </button>
          <div className="conta-links">
            <button type="button" className="escola-link" onClick={() => void pedirCodigo()} disabled={enviando}>
              Mandar outro código
            </button>
            <button
              type="button"
              className="escola-link"
              onClick={() => {
                setErro(null);
                setEtapa({ tipo: "email" });
              }}
            >
              Trocar o e-mail
            </button>
          </div>
        </form>
      )}

      {etapa.tipo === "dentro" && (
        <div className="aluno-cartao surgir">
          <p className="conta-explica">
            Conta: <strong>{etapa.email}</strong>. A caneta lê a sua letra e as ajudas do IAguará estão liberadas neste aparelho.
          </p>
          <a className="aluno-botao conta-botao-link" href={destino}>
            Continuar
          </a>
          <button
            type="button"
            className="escola-link"
            onClick={() => {
              void sair().then(() => setEtapa({ tipo: "email" }));
            }}
          >
            Sair desta conta
          </button>
        </div>
      )}
    </main>
  );
}
