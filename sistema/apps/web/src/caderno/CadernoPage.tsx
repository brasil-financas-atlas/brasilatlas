import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import Icone from "./Icone";
import MarcaLinha, { type EstadoMarca } from "./MarcaLinha";
import CartaoDica from "./CartaoDica";
import { Ouvir } from "../voz";
import { mensagemFinal } from "./dicas";
import { DICA_SEM_ERRO } from "../../../api/src/dicas-prontas";
import { api, ErroServidor } from "../escola/api";
import { LIMITE_CARACTERES, paraGuardar, resultadoGuardado, useQuestaoGuardada, type Envio } from "./guardar";
import { prepararVerificador, verificarLinhas } from "./cas/casCliente";
import type { Resultado } from "./cas/tipos";
import { PROBLEMAS } from "../problemas";
import { ComConceitos } from "../conceitos/Conceito";
import { registrar } from "../aluno/historico";
import "./caderno.css";

/* ==========================================================================
   Caderno inteligente: resolução digitada, uma conta por linha.
   O verificador simbólico (SymPy, no próprio navegador) confere cada linha
   contra a anterior e aponta o PRIMEIRO erro com uma dica.

   Dois modos:
   - livre (problemas de exemplo ou enunciado colado): nada sai do aparelho;
   - atividade (questão publicada pelo professor): a resolução é guardada no
     servidor (guardar.ts), a dica vem do servidor e a resposta final é conferida
     lá, porque o gabarito nunca vem para o aparelho do aluno.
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

const AVISO_ENVIO: Record<Envio, string> = {
  guardado: "Guardado",
  guardando: "Guardando...",
  sem_rede: "Sem internet: guardado neste aparelho",
  conflito: "Escolha qual versão manter",
  erro: "Não foi possível guardar",
  fechada: "Atividade encerrada: só leitura",
};

interface Props {
  problemaId: string | null;
  atividadeId?: string | null;
  questaoId?: string | null;
}

export default function CadernoPage({ problemaId, atividadeId = null, questaoId = null }: Props) {
  const modoAtividade = !!(atividadeId && questaoId);
  const problema = useMemo(
    () => (modoAtividade ? null : (PROBLEMAS.find((p) => p.id === problemaId) ?? null)),
    [problemaId, modoAtividade],
  );
  const gabarito = problema?.gabarito ?? null;

  const [enunciado, setEnunciado] = useState("");
  const [linhas, setLinhas] = useState<string[]>([""]);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [situacao, setSituacao] = useState<Situacao>("carregando");
  const [mensagemErro, setMensagemErro] = useState("");
  const campos = useRef<(HTMLInputElement | null)[]>([]);
  const focoPendente = useRef<number | null>(null);
  // Modo atividade: resposta final conferida no servidor e dica que veio de lá.
  const [finalServidor, setFinalServidor] = useState<"confere" | "nao_confere" | null>(null);
  const [dicaServidor, setDicaServidor] = useState<{ linha: number; texto: string; ajuda: boolean } | null>(null);
  const [terminando, setTerminando] = useState(false);

  const guardada = useQuestaoGuardada(atividadeId, questaoId, (salvas, situacao) => {
    setLinhas(salvas.length ? salvas.map((l) => l.texto) : [""]);
    setResultado(resultadoGuardado(salvas));
    setFinalServidor(situacao === "conferida" ? "confere" : situacao === "nao_confere" ? "nao_confere" : null);
    setDicaServidor(null);
  });
  const somenteLeitura = modoAtividade && (guardada.envio === "fechada" || !!guardada.conflito || guardada.carregando);

  // Modo atividade: cada mudança vai para o servidor depois de uma pausa.
  const { agendar } = guardada;
  useEffect(() => {
    if (!modoAtividade || guardada.carregando || guardada.erro) return;
    agendar(paraGuardar(linhas, resultado));
  }, [modoAtividade, guardada.carregando, guardada.erro, linhas, resultado, agendar]);

  // Carrega o rascunho guardado neste aparelho (modo livre).
  useEffect(() => {
    if (modoAtividade) return;
    const salvo = lerRascunho(problemaId);
    setLinhas(salvo ? salvo.linhas : [""]);
    setEnunciado(salvo?.enunciado ?? "");
    setResultado(null);
  }, [problemaId, modoAtividade]);

  // Guarda o rascunho a cada mudança (modo livre).
  useEffect(() => {
    if (modoAtividade) return;
    try {
      localStorage.setItem(chaveRascunho(problemaId), JSON.stringify({ linhas, enunciado } satisfies Rascunho));
    } catch {
      /* armazenamento cheio ou bloqueado: segue sem rascunho */
    }
  }, [linhas, enunciado, problemaId, modoAtividade]);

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

  /** O resultado antigo não vale mais para o texto novo. */
  const invalidar = () => {
    setResultado(null);
    setFinalServidor(null);
    setDicaServidor(null);
  };

  const mudarLinha = (i: number, valor: string) => {
    setLinhas((atual) => atual.map((l, k) => (k === i ? valor : l)));
    invalidar();
  };

  const inserirDepois = (i: number) => {
    if (somenteLeitura) return;
    setLinhas((atual) => [...atual.slice(0, i + 1), "", ...atual.slice(i + 1)]);
    invalidar();
    focoPendente.current = i + 1;
  };

  const removerLinha = (i: number) => {
    if (somenteLeitura) return;
    setLinhas((atual) => (atual.length === 1 ? [""] : atual.filter((_, k) => k !== i)));
    invalidar();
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

  /** Pede a dica ao servidor (que registra o que o aluno viu); sem resposta, fica a dica pronta deste aparelho. */
  const buscarDica = async (linha: number, tipo: Resultado["tipo_erro"], ajuda: boolean) => {
    if (!questaoId) return;
    try {
      const { texto } = await api.pedirDica(questaoId, linha, tipo);
      setDicaServidor({ linha, texto, ajuda });
    } catch {
      if (ajuda) setDicaServidor({ linha, texto: DICA_SEM_ERRO, ajuda });
    }
  };

  const conferir = async (): Promise<Resultado | null> => {
    if (!temTexto) return null;
    setSituacao("conferindo");
    setMensagemErro("");
    try {
      const novo = await verificarLinhas(linhas, gabarito);
      setResultado(novo);
      registrar({
        problemaId: problema?.id ?? null,
        tema: problema?.tema ?? guardada.questao?.tema ?? null,
        tipoErro: novo.tipo_erro,
        confere: novo.final === "confere",
      });
      setDicaServidor(null);
      if (modoAtividade) {
        // Guarda já (com o resultado das linhas) e, se houver erro, pede a dica.
        const chegou = await guardada.salvarAgora(paraGuardar(linhas, novo));
        if (chegou && novo.primeiro_erro) await buscarDica(novo.primeiro_erro, novo.tipo_erro, false);
      }
      return novo;
    } catch (erro) {
      setMensagemErro(
        erro instanceof Error && erro.message === "demorou"
          ? "A conferência demorou demais. Tente dividir a conta em passos menores."
          : "Não foi possível conferir agora. Verifique a conexão e tente de novo.",
      );
      return null;
    } finally {
      setSituacao("pronto");
    }
  };

  const pedirAjuda = async () => {
    const guardadas = paraGuardar(linhas, resultado);
    if (!guardadas.length) return;
    setMensagemErro("");
    const chegou = await guardada.salvarAgora(guardadas);
    if (chegou) await buscarDica(guardadas.length, null, true);
    else setDicaServidor({ linha: guardadas.length, texto: DICA_SEM_ERRO, ajuda: true });
  };

  /** "Terminei": confere as linhas, guarda e manda a última linha para o servidor conferir com o gabarito. */
  const terminar = async () => {
    if (!questaoId) return;
    setTerminando(true);
    setMensagemErro("");
    try {
      const r = resultado ?? (await conferir());
      if (!r) return;
      if (r.primeiro_erro) {
        setMensagemErro(`Antes de terminar, confira a linha ${r.primeiro_erro}.`);
        return;
      }
      const ultima = [...linhas].reverse().find((l) => l.trim());
      if (!ultima) return;
      const chegou = await guardada.salvarAgora(paraGuardar(linhas, r));
      if (!chegou) {
        setMensagemErro("A resolução ainda não chegou ao servidor. A resposta final é conferida quando a conexão voltar.");
        return;
      }
      const { final } = await api.terminar(questaoId, ultima.trim());
      setFinalServidor(final);
    } catch (falha) {
      setMensagemErro(falha instanceof ErroServidor ? falha.message : "Não foi possível conferir a resposta final.");
    } finally {
      setTerminando(false);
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
  const textoFinal = modoAtividade
    ? finalServidor === "confere"
      ? "Resposta final confere. Questão conferida."
      : finalServidor === "nao_confere"
        ? mensagemFinal("nao_confere")
        : null
    : resultado
      ? mensagemFinal(resultado.final)
      : null;
  const finalOk = modoAtividade ? finalServidor === "confere" : resultado?.final === "confere";
  const { atividade, questao } = guardada;
  const indice = atividade && questao ? atividade.questoes.findIndex((q) => q.id === questao.id) : -1;
  const vizinha = (passo: number) => {
    const q = atividade?.questoes[indice + passo];
    return q ? `#/caderno?atividade=${atividade!.id}&questao=${q.id}` : null;
  };
  const anterior = vizinha(-1);
  const proxima = vizinha(1);

  if (modoAtividade && guardada.erro) {
    return (
      <main className="caderno-pagina">
        <p className="caderno-resumo caderno-resumo--erro" role="alert">
          {guardada.erro}
        </p>
        <a className="caderno-link" href="#/aluno">
          Voltar para o início
        </a>
      </main>
    );
  }

  return (
    <main className="caderno-pagina">
      <header className="caderno-cabecalho">
        {modoAtividade ? (
          <nav className="caderno-trilha" aria-label="Atividade">
            <a href={atividade ? `#/aluno/atividade?id=${atividade.id}` : "#/aluno"}>
              <Icone nome="voltar" tamanho={16} />
              {atividade?.titulo ?? "Atividade"}
            </a>
            {indice >= 0 && atividade && (
              <span>
                Questão {indice + 1} de {atividade.questoes.length}
              </span>
            )}
          </nav>
        ) : (
          <p className="caderno-sobretitulo">Caderno inteligente</p>
        )}
        <h1>Resolva passo a passo</h1>
        <p className="caderno-instrucao">
          Escreva uma conta por linha, como na calculadora: <code>2x + 3 = 7</code>, <code>1000 * 1,01^24</code>,{" "}
          <code>x = 2 ou x = -3</code>. Uma linha que começa com <code>=</code> continua a conta de cima. Use vírgula
          nos decimais e <code>%</code> para porcentagem. Enter cria a próxima linha.
        </p>
      </header>

      <section className="caderno-enunciado" aria-label="Enunciado">
        {modoAtividade ? (
          questao ? (
            <>
              {questao.tema && <div className="caderno-enunciado__origem">{questao.tema}</div>}
              <p>
                <ComConceitos texto={questao.enunciado} />
              </p>
              <Ouvir texto={questao.enunciado} rotulo="Ouvir o enunciado" />
            </>
          ) : (
            <div className="esqueleto" role="status" aria-label="Carregando">
              <span />
              <span />
            </div>
          )
        ) : problema ? (
          <>
            <div className="caderno-enunciado__origem">
              {problema.tema}
              {problema.nivel === "desafio" && <span className="caderno-desafio">Desafio</span>}
            </div>
            <p>
              <ComConceitos texto={problema.enunciado} />
            </p>
            <Ouvir texto={problema.enunciado} rotulo="Ouvir o enunciado" />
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

      {guardada.conflito && (
        <div className="caderno-conflito" role="alert">
          <p>
            <strong>Esta questão também foi mexida em outro aparelho.</strong> Escolha qual resolução manter. A outra é
            descartada.
          </p>
          <ol className="caderno-conflito__linhas" aria-label="Resolução guardada no servidor">
            {guardada.conflito.length === 0 ? <li>(vazia)</li> : guardada.conflito.map((l, i) => <li key={i}>{l.texto || " "}</li>)}
          </ol>
          <div className="caderno-acoes">
            <button type="button" className="caderno-botao" onClick={guardada.ficarComEste}>
              Ficar com a deste aparelho
            </button>
            <button type="button" className="caderno-botao caderno-botao--secundario" onClick={guardada.usarGuardado}>
              Usar a do outro aparelho (acima)
            </button>
          </div>
        </div>
      )}
      {modoAtividade && guardada.envio === "fechada" && (
        <p className="caderno-fechada" role="note">
          <Icone nome="cadeado" tamanho={16} />
          Esta atividade está encerrada. Dá para ver o que você fez, mas não para mudar.
        </p>
      )}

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
                    readOnly={somenteLeitura}
                    maxLength={modoAtividade ? LIMITE_CARACTERES : undefined}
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
                  disabled={somenteLeitura}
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
        <button
          type="button"
          className="caderno-link caderno-nova-linha"
          disabled={somenteLeitura}
          onClick={() => inserirDepois(linhas.length - 1)}
        >
          + Nova linha
        </button>
      </section>

      <div className="caderno-acoes">
        <button
          type="button"
          className="caderno-botao"
          onClick={() => void conferir()}
          disabled={situacao !== "pronto" || !temTexto || somenteLeitura}
        >
          <Icone nome="conferir" />
          {situacao === "conferindo" ? "Conferindo..." : "Conferir resolução"}
        </button>
        {modoAtividade ? (
          <>
            <button
              type="button"
              className="caderno-botao caderno-botao--secundario"
              onClick={() => void terminar()}
              disabled={situacao !== "pronto" || !temTexto || somenteLeitura || terminando}
            >
              <Icone nome="enviar" />
              {terminando ? "Conferindo a resposta..." : "Terminei"}
            </button>
            <button
              type="button"
              className="caderno-link"
              onClick={() => void pedirAjuda()}
              disabled={!temTexto || somenteLeitura || !!primeiroErro}
            >
              Pedir uma dica
            </button>
          </>
        ) : (
          <button type="button" className="caderno-botao caderno-botao--secundario" onClick={recomecar}>
            Começar de novo
          </button>
        )}
        <span className="caderno-situacao" role="status">
          {situacao === "carregando" && "Preparando o verificador (demora só na primeira vez)..."}
          {situacao === "falhou" && "Não foi possível carregar o verificador. Confira a internet e recarregue a página."}
          {mensagemErro}
        </span>
        {modoAtividade && !guardada.carregando && guardada.envio !== "fechada" && (
          <span className={`caderno-envio caderno-envio--${guardada.envio}`} title={guardada.mensagemEnvio || undefined}>
            <Icone nome={guardada.envio === "guardado" ? "conferir" : guardada.envio === "guardando" ? "nuvem" : "alerta"} tamanho={14} />
            {AVISO_ENVIO[guardada.envio]}
          </span>
        )}
      </div>

      <section aria-live="polite" className="caderno-resultado">
        {resumo && <p className={`caderno-resumo${primeiroErro ? " caderno-resumo--erro" : ""}`}>{resumo}</p>}
        {primeiroErro && resultado && (
          <CartaoDica
            key={`${primeiroErro}-${resultado.tipo_erro}`}
            linha={primeiroErro}
            tipo={resultado.tipo_erro}
            texto={dicaServidor && !dicaServidor.ajuda && dicaServidor.linha === primeiroErro ? dicaServidor.texto : undefined}
          />
        )}
        {!primeiroErro && dicaServidor?.ajuda && (
          <CartaoDica linha={dicaServidor.linha} tipo={null} texto={dicaServidor.texto} titulo="Dica" />
        )}
        {aviso && <CartaoDica linha={aviso.linha} tipo={aviso.tipo} />}
        {textoFinal && !primeiroErro && (modoAtividade || resultado) && (
          <p className={`caderno-final caderno-final--${finalOk ? "ok" : "atencao"}`}>{textoFinal}</p>
        )}
        {modoAtividade && finalServidor === "confere" && (
          <p className="caderno-seguir">
            {proxima ? (
              <a className="caderno-botao" href={proxima}>
                Próxima questão
                <Icone nome="seta" />
              </a>
            ) : (
              <a className="caderno-botao" href={atividade ? `#/aluno/atividade?id=${atividade.id}` : "#/aluno"}>
                Voltar para a atividade
              </a>
            )}
          </p>
        )}
      </section>

      {modoAtividade && (anterior || proxima) && (
        <nav className="caderno-paginacao" aria-label="Outras questões">
          {anterior ? (
            <a className="caderno-link" href={anterior}>
              Questão anterior
            </a>
          ) : (
            <span />
          )}
          {proxima && (
            <a className="caderno-link" href={proxima}>
              Próxima questão
            </a>
          )}
        </nav>
      )}

      <p className="caderno-rodape">
        {modoAtividade
          ? "A conferência das linhas roda neste aparelho. A resolução fica guardada na escola: você e seu professor podem ver. A resposta certa não vem para este aparelho; a resposta final é conferida no servidor."
          : "A conferência roda neste aparelho e nada do que você escreve é enviado. Ela prova erros de conta e de álgebra; erros de interpretação do problema ainda dependem do gabarito e do professor."}
      </p>
    </main>
  );
}
