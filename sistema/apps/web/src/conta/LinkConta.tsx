import { useEffect, useState } from "react";
import { aoMudarConta, contaDisponivel, estaLogado } from "./sessao";
import "./conta.css";

/** "Entrar" ou "Minha conta" no topo do site. Não baixa o cliente de login: só olha a marca deste aparelho. */
export default function LinkConta({ ativo }: { ativo: boolean }) {
  const [logado, setLogado] = useState(estaLogado);
  useEffect(() => aoMudarConta(() => setLogado(estaLogado())), []);
  if (!contaDisponivel()) return null;
  const volta = encodeURIComponent(window.location.hash || "#/");
  return (
    <a className={`topo-conta${logado ? " topo-conta--logado" : ""}`} href={`#/conta?volta=${volta}`} aria-current={ativo ? "page" : undefined}>
      {logado ? "Minha conta" : "Entrar"}
    </a>
  );
}
