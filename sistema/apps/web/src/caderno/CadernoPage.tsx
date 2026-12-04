import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import Icone from "./Icone";
import MarcaLinha, { type EstadoMarca } from "./MarcaLinha";
import CartaoDica from "./CartaoDica";
import { mensagemFinal } from "./dicas";
import { prepararVerificador, verificarLinhas } from "./cas/casCliente";
import type { Resultado } from "./cas/tipos";
import { PROBLEMAS } from "../problemas";
import "./caderno.css";

/* ==========================================================================
   Caderno inteligente, etapa 1: resolução digitada, uma conta por linha.
   O verificador simbólico (SymPy, no próprio navegador) confere cada linha
   contra a anterior e aponta o PRIMEIRO erro com uma dica. Nada sai do
   aparelho: sem servidor e sem inteligência artificial nesta etapa.
   ========================================================================== */

type Situacao = "carregando" | "pronto" | "conferindo" | "falhou";

interface Rascunho {
  linhas: string[];
  enunciado: string;
}

const chaveRascunho = (problemaId: string | null) => `atlas-caderno:${problemaId ?? "livre"}`;

function lerRascunho(problemaId: string | null): Rascunho | null {
  try {
    const salvo = JSON.parse(localStorage.getItem(chaveRascunho(problemaId)) ?? "null") as Rascunho | null;
    if (salvo && Array.isArray(salvo.linhas) && salvo.linhas.length) return salvo;
  } catch {
    /* rascunho corrompido: começa do zero */
  }
  return null;
}

function Formula({ latex, texto }: { latex: string | null; texto: string }) {
  const html = useMemo(() => {
    if (!latex) return null;
    try {
      return katex.renderToString(latex, { throwOnError: false, trust: false, strict: "ignore" });
    } catch {
      return null;
    }
  }, [latex]);
  if (!html) return <span className="caderno-previa caderno-previa--texto">{texto}</span>;
  // KaTeX gera HTML seguro (trust: false impede links e comandos perigosos).
  return <span className="caderno-previa" dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function CadernoPage({ problemaId }: { problemaId: string | null }) {
  const problema = useMemo(() => PROBLEMAS.find((p) => p.id === problemaId) ?? null, [problemaId]);
  const gabarito = problema?.gabarito ?? null;

  const [enunciado, setEnunciado] = useState("");
  const [linhas, setLinhas] = useState<string[]>([""]);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [situacao, setSituacao] = useState<Situacao>("carregando");
  const [mensagemErro, setMensagemErro] = useState("");
  const campos = useRef<(HTMLInputElement | null)[]>([]);
  const focoPendente = useRef<number | null>(null);

  // Carrega o rascunho guardado neste aparelho.
  useEffect(() => {
    const salvo = lerRascunho(problemaId);
    setLinhas(salvo ? salvo.linhas : [""]);
    setEnunciado(salvo?.enunciado ?? "");
    setResultado(null);
  }, [problemaId]);

  // Guarda o rascunho a cada mudança.
  useEffect(() => {
    try {
      localStorage.setItem(chaveRascunho(problemaId), JSON.stringify({ linhas, enunciado } satisfies Rascunho));
    } catch {
      /* armazenamento cheio ou bloqueado: segue sem rascunho */
    }
  }, [linhas, enunciado, problemaId]);

  // Liga o verificador assim que a página abre (a primeira vez baixa alguns megabytes).
  useEffect(() => {
    let vivo = true;
    prepararVerificador()
      .then(() => vivo && setSituacao("pronto"))
      .catch(() => vivo && setSituacao("falhou"));
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (focoPendente.current !== null) {
      campos.current[focoPendente.current]?.focus();
      focoPendente.current = null;
    }
  });

  const mudarLinha = (i: number, valor: string) => {
    setLinhas((atual) => atual.map((l, k) => (k === i ? valor : l)));
    setResultado(null); // o resultado antigo não vale mais para o texto novo
  };

  const inserirDepois = (i: number) => {
    setLinhas((atual) => [...atual.slice(0, i + 1), "", ...atual.slice(i + 1)]);
    setResultado(null);
    focoPendente.current = i + 1;
  };

  const removerLinha = (i: number) => {
    setLinhas((atual) => (atual.length === 1 ? [""] : atual.filter((_, k) => k !== i)));
    setResultado(null);
    focoPendente.current = Math.max(0, i - 1);
  };

  const aoTeclar = (evento: KeyboardEvent<HTMLInputElement>, i: number) => {
    if (evento.key === "Enter") {
      evento.preventDefault();
      inserirDepois(i);
    } else if (evento.key === "Backspace" && linhas[i] === "" && linhas.length > 1) {
      evento.preventDefault();
      removerLinha(i);
    } else if (evento.key === "ArrowUp" && i > 0) {
      evento.preventDefault();
      campos.current[i - 1]?.focus();
    } else if (evento.key === "ArrowDown" && i < linhas.length - 1) {
      evento.preventDefault();
      campos.current[i + 1]?.focus();
    }
  };

  const temTexto = linhas.some((l) => l.trim());

  const conferir = async () => {
    if (!temTexto) return;
    setSituacao("conferindo");
    setMensagemErro("");
    try {
      setResultado(await verificarLinhas(linhas, gabarito));
    } catch (erro) {
      setMensagemErro(
        erro instanceof Error && erro.message === "demorou"
          ? "A conferência demorou demais. Tente dividir a conta em passos menores."
          : "Não foi possível conferir agora. Verifique a conexão e tente de novo.",
      );
    } finally {
      setSituacao("pronto");
    }
  };

  const recomecar = () => {
    setLinhas([""]);
    setResultado(null);
    focoPendente.current = 0;
  };

  const primeiroErro = resultado?.primeiro_erro ?? null;
  const estadoDaLinha = (i: number): EstadoMarca | null => {
    const r = resultado?.linhas[i];
    if (!r) return null;
    if (r.estado === "erro" && r.linha !== primeiroErro) return "erro_depois";
    return r.estado;
  };

  let resumo: string | null = null;
  if (resultado) {
    if (primeiroErro) {
      resumo = `Há um erro na linha ${primeiroErro}.`;
    } else {
      const naoConferidas = resultado.linhas.filter((l) => l.estado === "indeciso" || l.estado === "ilegivel").length;
      resumo = "Nenhum erro encontrado nas linhas que deu para conferir.";
      if (naoConferidas) resumo += ` ${naoConferidas} linha(s) não puderam ser conferidas.`;
    }
  }
  const aviso = !primeiroErro ? resultado?.linhas.find((l) => l.estado === "aviso") : undefined;
  const textoFinal = resultado ? mensagemFinal(resultado.final) : null;

  return (
    <main className="caderno-pagina">
      <header className="caderno-cabecalho">
        <p className="caderno-sobretitulo">Caderno inteligente</p>
        <h1>Resolva passo a passo</h1>
        <p className="caderno-instrucao">
          Escreva uma conta por linha, como na calculadora: <code>2x + 3 = 7</code>, <code>1000 * 1,01^24</code>,{" "}
          <code>x = 2 ou x = -3</code>. Uma linha que começa com <code>=</code> continua a conta de cima. Use vírgula
          nos decimais e <code>%</code> para porcentagem. Enter cria a próxima linha.
        </p>
      </header>

      <section className="caderno-enunciado" aria-label="Enunciado">
        {problema ? (
          <>
            <div className="caderno-enunciado__origem">{problema.tema}</div>
            <p>{problema.enunciado}</p>
            <a className="caderno-link" href="#/">
              Escolher outro problema
            </a>
          </>
        ) : (
          <label className="caderno-campo-enunciado">
            <span>Enunciado (opcional)</span>
            <textarea
              rows={2}
              value={enunciado}
              onChange={(e) => setEnunciado(e.target.value)}
              placeholder="Cole aqui o problema que você está resolvendo"
            />
          </label>
        )}
      </section>

      <section className="caderno-folha" aria-label="Sua resolução">
        <ol className="caderno-linhas">
          {linhas.map((texto, i) => {
            const r = resultado?.linhas[i];
            const estado = estadoDaLinha(i);
            return (
              <li key={i} className={`caderno-linha${estado === "erro" ? " caderno-linha--erro" : ""}`}>
                <span className="caderno-numero" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="caderno-linha__conteudo">
                  <input
                    ref={(el) => {
                      campos.current[i] = el;
                    }}
                    className="caderno-entrada"
                    value={texto}
                    onChange={(e) => mudarLinha(i, e.target.value)}
                    onKeyDown={(e) => aoTeclar(e, i)}
                    aria-label={`Linha ${i + 1}`}
                    placeholder={i === 0 && linhas.length === 1 ? "ex.: M = 2000(1 + 0,1)^2" : ""}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                  />
                  {r?.latex && <Formula latex={r.latex} texto={texto} />}
                  {r?.estado === "ilegivel" && (
                    <span className="caderno-nota">Não entendi esta linha. Confira parênteses e sinais.</span>
                  )}
                  {r?.nota === "arredondamento" && (
                    <span className="caderno-nota">Certo, com arredondamento de centavos.</span>
                  )}
                  {r?.nota === "descartou_raiz_falsa" && (
                    <span className="caderno-nota">Certo: você descartou a raiz que não serve.</span>
                  )}
                  {r?.nota === "substituicao" && (
                    <span className="caderno-nota">Substituição de valores: confira se os dados batem com o enunciado.</span>
                  )}
                </div>
                <MarcaLinha estado={estado} />
                <button
                  type="button"
                  className="caderno-remover"
                  onClick={() => removerLinha(i)}
                  aria-label={`Apagar linha ${i + 1}`}
                  title="Apagar linha"
                >
                  <Icone nome="lixeira" tamanho={16} />
                </button>
              </li>
            );
          })}
        </ol>
        <button type="button" className="caderno-link caderno-nova-linha" onClick={() => inserirDepois(linhas.length - 1)}>
          + Nova linha
        </button>
      </section>

      <div className="caderno-acoes">
        <button type="button" className="caderno-botao" onClick={conferir} disabled={situacao !== "pronto" || !temTexto}>
          <Icone nome="conferir" />
          {situacao === "conferindo" ? "Conferindo..." : "Conferir resolução"}
        </button>
        <button type="button" className="caderno-botao caderno-botao--secundario" onClick={recomecar}>
          Começar de novo
        </button>
        <span className="caderno-situacao" role="status">
          {situacao === "carregando" && "Preparando o verificador (demora só na primeira vez)..."}
          {situacao === "falhou" && "Não foi possível carregar o verificador. Confira a internet e recarregue a página."}
          {mensagemErro}
        </span>
      </div>

      <section aria-live="polite" className="caderno-resultado">
        {resumo && <p className={`caderno-resumo${primeiroErro ? " caderno-resumo--erro" : ""}`}>{resumo}</p>}
        {primeiroErro && resultado && (
          <CartaoDica key={`${primeiroErro}-${resultado.tipo_erro}`} linha={primeiroErro} tipo={resultado.tipo_erro} />
        )}
        {aviso && <CartaoDica linha={aviso.linha} tipo={aviso.tipo} />}
        {textoFinal && !primeiroErro && resultado && (
          <p className={`caderno-final caderno-final--${resultado.final === "confere" ? "ok" : "atencao"}`}>{textoFinal}</p>
        )}
      </section>

      <p className="caderno-rodape">
        A conferência roda neste aparelho e nada do que você escreve é enviado. Ela prova erros de conta e de álgebra;
        erros de interpretação do problema ainda dependem do gabarito e do professor.
      </p>
    </main>
  );
}
