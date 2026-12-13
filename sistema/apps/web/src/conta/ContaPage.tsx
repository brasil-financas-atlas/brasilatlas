import { useEffect, useRef, useState, type FormEvent } from "react";
import IAguara from "../design/IAguara";
import { liberarLeituraAposEntrar } from "../caderno/ia/leitura";
import { contaAtual, contaDisponivel, criarConta, entrarComSenha, pedirCodigoDeSenha, sair, trocarSenha } from "./sessao";
import "../escola/escola.css";
import "../aluno/aluno.css";
import "./conta.css";
import ApagarRespostas from "./ApagarRespostas";

/*
 * #/conta: aluno avulso entra com e-mail e senha (ou cria a conta). Esqueceu a senha: código no e-mail.
 * A conta libera a leitura da letra pela caneta e as ajudas da IA. Não pede nome, escola nem idade.
 * ?volta=<rota> leva de volta para onde a pessoa estava (por exemplo, o caderno).
 */

type Etapa =
  | { tipo: "carregando" }
  | { tipo: "entrar" }
  | { tipo: "criar" }
  | { tipo: "esqueci" }
  | { tipo: "novaSenha"; email: string }
  | { tipo: "dentro"; email: string };

/** Só aceita voltar para uma rota do próprio site (#/...), nunca para outro endereço. */
export function voltaSegura(valor: string | null): string {
  return valor && /^#\/[\w\-/?=&%.]*$/.test(valor) ? valor : "#/trilhas";
}

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SENHA_MINIMA = 8;

export default function ContaPage({ volta }: { volta: string | null }) {
  const destino = voltaSegura(volta);
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "carregando" });
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const campoCodigo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivo = true;
    void contaAtual().then((c) => {
      if (!vivo) return;
      // Já tem conta: o caderno esquece um "precisa entrar" antigo, senão "Continuar" volta para o mesmo aviso.
      if (c) liberarLeituraAposEntrar();
      setEtapa(c ? { tipo: "dentro", email: c.email } : { tipo: "entrar" });
    });
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (etapa.tipo === "novaSenha") campoCodigo.current?.focus();
  }, [etapa.tipo]);

  if (!contaDisponivel()) {
    return (
      <main className="aluno-pagina">
        <h1 className="escola-titulo">Entrar</h1>
        <p className="escola-ajuda">O login de alunos ainda não está ligado neste endereço. Você pode usar o caderno no teclado normalmente.</p>
      </main>
    );
  }

  const ir = (e: Etapa) => {
    setErro(null);
    setAviso(null);
    setEtapa(e);
  };
  const emailOk = EMAIL_VALIDO.test(email.trim());
  const senhaOk = senha.length >= SENHA_MINIMA;

  const terminar = (r: { ok: true } | { ok: false; mensagem: string }) => {
    if (!r.ok) {
      setErro(r.mensagem);
      return;
    }
    liberarLeituraAposEntrar();
    window.location.hash = destino;
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!emailOk || enviando) return;
    setEnviando(true);
    setErro(null);
    if (etapa.tipo === "entrar" && senha) terminar(await entrarComSenha(email, senha));
    else if (etapa.tipo === "criar" && senhaOk) terminar(await criarConta(email, senha));
    else if (etapa.tipo === "esqueci") {
      const r = await pedirCodigoDeSenha(email);
      if (r.ok) {
        setCodigo("");
        setSenha("");
        ir({ tipo: "novaSenha", email: email.trim() });
      } else setErro(r.mensagem);
    } else if (etapa.tipo === "novaSenha" && senhaOk && codigo.length === 6) terminar(await trocarSenha(etapa.email, codigo, senha));
    setEnviando(false);
  };

  const campoEmail = (
    <>
      <label className="aluno-rotulo" htmlFor="conta-email">
        E-mail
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
    </>
  );
  const campoSenha = (rotulo: string, completar: "current-password" | "new-password") => (
    <>
      <label className="aluno-rotulo" htmlFor="conta-senha">
        {rotulo}
      </label>
      <div className="conta-senha">
        <input
          id="conta-senha"
          className="aluno-campo"
          type={mostrarSenha ? "text" : "password"}
          autoComplete={completar}
          value={senha}
          maxLength={128}
          onChange={(e) => setSenha(e.target.value)}
        />
        <button type="button" className="escola-link conta-ver-senha" onClick={() => setMostrarSenha((v) => !v)} aria-pressed={mostrarSenha}>
          {mostrarSenha ? "Esconder" : "Mostrar"}
        </button>
      </div>
      {completar === "new-password" && <p className="conta-dica-senha">Pelo menos {SENHA_MINIMA} caracteres.</p>}
    </>
  );
  const mensagens = (
    <>
      {erro && (
        <p className="escola-erro" role="alert">
          {erro}
        </p>
      )}
      {aviso && (
        <p className="conta-aviso" role="status">
          {aviso}
        </p>
      )}
    </>
  );
  const dados = (
    <details className="conta-privacidade">
      <summary>
        Ao entrar, você concorda com o jeito que usamos os seus dados: o e-mail é só para entrar. <span>Ver detalhes</span>
      </summary>
      <ul>
        <li>O e-mail serve só para você entrar. Não pedimos nome, escola nem idade.</li>
        <li>
          Com a caneta, a imagem de cada linha que você escreve vai para a inteligência artificial só para ler a conta. O
          Brasil Atlas não guarda essa imagem.
        </li>
        <li>Nada aqui dá nota, e ninguém vê os seus erros.</li>
      </ul>
    </details>
  );

  return (
    <main className="aluno-pagina conta">
      <div className="conta-topo">
        <IAguara expressao={etapa.tipo === "dentro" ? "comemorando" : "atento"} tamanho={72} />
        <div>
          <p className="escola-sobretitulo">Conta de aluno</p>
          <h1 className="escola-titulo">
            {etapa.tipo === "dentro"
              ? "Você entrou"
              : etapa.tipo === "criar"
                ? "Criar conta"
                : etapa.tipo === "esqueci" || etapa.tipo === "novaSenha"
                  ? "Nova senha"
                  : "Entrar"}
          </h1>
        </div>
      </div>

      {etapa.tipo === "carregando" && <p className="carregando">Conferindo...</p>}

      {(etapa.tipo === "entrar" || etapa.tipo === "criar") && (
        <form className="aluno-cartao surgir" onSubmit={enviar} noValidate>
          <div className="conta-abas" role="group" aria-label="Entrar ou criar conta">
            <button type="button" aria-pressed={etapa.tipo === "entrar"} onClick={() => ir({ tipo: "entrar" })}>
              Entrar
            </button>
            <button type="button" aria-pressed={etapa.tipo === "criar"} onClick={() => ir({ tipo: "criar" })}>
              Criar conta
            </button>
          </div>
          {campoEmail}
          {campoSenha(etapa.tipo === "criar" ? "Crie uma senha" : "Senha", etapa.tipo === "criar" ? "new-password" : "current-password")}
          {mensagens}
          <button
            type="submit"
            className="aluno-botao"
            disabled={!emailOk || (etapa.tipo === "criar" ? !senhaOk : !senha) || enviando}
          >
            {enviando ? "Um instante..." : etapa.tipo === "criar" ? "Criar conta" : "Entrar"}
          </button>
          {etapa.tipo === "entrar" && (
            <button type="button" className="escola-link" onClick={() => ir({ tipo: "esqueci" })}>
              Esqueci minha senha
            </button>
          )}
          {dados}
        </form>
      )}

      {etapa.tipo === "esqueci" && (
        <form className="aluno-cartao surgir" onSubmit={enviar} noValidate>
          <p className="conta-explica">Mandamos um código para o seu e-mail para você escolher uma senha nova.</p>
          {campoEmail}
          {mensagens}
          <button type="submit" className="aluno-botao" disabled={!emailOk || enviando}>
            {enviando ? "Enviando..." : "Receber o código"}
          </button>
          <button type="button" className="escola-link" onClick={() => ir({ tipo: "entrar" })}>
            Voltar
          </button>
        </form>
      )}

      {etapa.tipo === "novaSenha" && (
        <form className="aluno-cartao surgir" onSubmit={enviar} noValidate>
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
          {campoSenha("Nova senha", "new-password")}
          {mensagens}
          <button type="submit" className="aluno-botao" disabled={codigo.length < 6 || !senhaOk || enviando}>
            {enviando ? "Um instante..." : "Salvar e entrar"}
          </button>
          <button
            type="button"
            className="escola-link"
            onClick={async () => {
              const r = await pedirCodigoDeSenha(etapa.email);
              if (r.ok) setAviso("Mandamos outro código.");
              else setErro(r.mensagem);
            }}
          >
            Mandar outro código
          </button>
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
              void sair().then(() => ir({ tipo: "entrar" }));
            }}
          >
            Sair desta conta
          </button>
          <ApagarRespostas />
        </div>
      )}
    </main>
  );
}
