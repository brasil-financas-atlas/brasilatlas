import { Component, type ErrorInfo, type ReactNode } from "react";
import IAguara from "./design/IAguara";

export function ehErroConexao(erro: unknown, online = typeof navigator === "undefined" ? true : navigator.onLine): boolean {
  if (!online) return true;
  if (!(erro instanceof Error)) return false;
  return /preload|dynamically imported|failed to fetch|network|loading chunk|failed to load/i.test(erro.message);
}

interface Props {
  chave: string;
  aoTentarDeNovo: () => void;
  children: ReactNode;
}

interface Estado {
  erro: Error | null;
}

/**
 * Evita tela branca quando uma rota carregada sob demanda falha (por exemplo, sem internet
 * no modo avião). Mantém o cabeçalho no lugar e oferece saída segura para tentar de novo ou
 * voltar ao caderno.
 */
export default class ErroRota extends Component<Props, Estado> {
  state: Estado = { erro: null };

  static getDerivedStateFromError(erro: Error): Estado {
    return { erro };
  }

  componentDidCatch(_erro: Error, _info: ErrorInfo) {
    /* Mantido silencioso no console: a interface já mostra o aviso ao usuário. */
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.erro && prevProps.chave !== this.props.chave) {
      this.setState({ erro: null });
    }
  }

  private tentarDeNovo = () => {
    this.props.aoTentarDeNovo();
    this.setState({ erro: null });
  };

  private voltarAoCaderno = () => {
    this.setState({ erro: null });
    window.location.hash = "#/caderno";
  };

  render() {
    if (!this.state.erro) return this.props.children;
    const semConexao = ehErroConexao(this.state.erro);
    return (
      <main className="erro-rota" role="alert">
        <IAguara expressao="orelhas_baixas" tamanho={88} />
        <p className="erro-rota__sobretitulo">{semConexao ? "Sem conexão" : "Algo deu errado"}</p>
        <h1>{semConexao ? "Sem conexão para abrir esta tela" : "Não foi possível abrir esta tela"}</h1>
        <p className="erro-rota__texto">
          {semConexao
            ? "Esta tela ainda não está guardada neste aparelho e precisa de internet para abrir. Você pode tentar de novo quando a conexão voltar ou voltar ao caderno."
            : "Ocorreu um problema inesperado ao abrir esta tela. Tente de novo ou volte ao caderno."}
        </p>
        <div className="erro-rota__acoes">
          <button type="button" className="erro-rota__botao" onClick={this.tentarDeNovo}>
            Tentar de novo
          </button>
          <button type="button" className="erro-rota__botao erro-rota__botao--secundario" onClick={this.voltarAoCaderno}>
            Voltar ao caderno
          </button>
        </div>
      </main>
    );
  }
}
