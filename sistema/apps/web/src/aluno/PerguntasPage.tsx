import { sincronizarPerfil } from "./perfilConta";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  completarDerivados,
  DIAGNOSTICO,
  diagnosticoAplicavel,
  HABILIDADES_ECONOMIA,
  PERFIL,
  perguntaSeAplica,
  valoresDe,
  type PerguntaPerfil,
} from "../../../api/src/perguntas-iniciais";
import { sugestoesDaFrase } from "./objetivos";
import { jeitosEscolhidos } from "./formatos";
import Icone from "../caderno/Icone";
import IAguara from "../design/IAguara";
import BalaoIAguara from "../design/BalaoIAguara";
import { emDemonstracao } from "../escola/estadoDemonstracao";
import { ESCOLA_VISIVEL } from "../escola/acesso";
import {
  enviarPerguntasPendentes,
  guardarRespostasLocais,
  lerRespostasLocais,
  marcarBoasVindas,
  respondeuPerguntas,
  sugerirProblemas,
  type RespostasLocais,
  type SituacaoEnvio,
} from "./perguntas";
import "../escola/escola.css";
import "./aluno.css";
import "./perguntas.css";

const COM_ESCOLAS = import.meta.env.DEV || import.meta.env.VITE_COM_ESCOLAS === "1";

type Etapa = "inicio" | "perfil" | "diagnostico" | "resultado";

/** Retorno qualitativo do diagnóstico, sem placar numérico (Resolução CNE/CP 1/2026). */
export function resumoQualitativo(resultado: readonly { confere: boolean }[]): { titulo: string; texto: string } {
  if (resultado.length > 0 && resultado.every((r) => r.confere)) {
    return {
      titulo: "Você já domina bem a base",
      texto: "Os temas básicos já estão firmes. Veja alguns problemas para ir além no caderno.",
    };
  }
  if (resultado.every((r) => !r.confere)) {
    return {
      titulo: "Veja por onde começar",
      texto: "Cada tema abaixo tem problemas passo a passo no caderno para você praticar no seu ritmo.",
    };
  }
  return {
    titulo: "Veja por onde começar",
    texto: "Você já tem uma boa base em alguns temas e outros valem treinar passo a passo no caderno.",
  };
}

export default function PerguntasPage() {
  const guardadas = lerRespostasLocais();
  // Só o ano informado no painel do IAguará não é resultado: começa a conversa, com o ano já preenchido.
  const anterior = respondeuPerguntas(guardadas) ? guardadas : null;
  const [etapa, setEtapa] = useState<Etapa>(anterior ? "resultado" : "inicio");
  // As continhas e o resultado levam ao caderno: liga o verificador já, para a primeira conferência não esperar.
  useEffect(() => {
    if (etapa === "diagnostico" || etapa === "resultado") void import("../caderno/cas/casCliente").then((m) => m.aquecerVerificador());
  }, [etapa]);
  const [perfil, setPerfil] = useState<Record<string, string>>(() => ({ ...(guardadas?.entrada.perfil ?? {}) }));
  const [respostas, setRespostas] = useState<Record<string, string>>(() => {
    const mapa: Record<string, string> = {};
    for (const r of anterior?.entrada.diagnostico ?? []) mapa[r.id] = r.resposta;
    return mapa;
  });
  const [salvo, setSalvo] = useState<RespostasLocais | null>(anterior);
  const [envio, setEnvio] = useState<SituacaoEnvio>(anterior?.enviada ? "enviado" : "sem_sessao");
  const [enviando, setEnviando] = useState(false);
  const [puladosPerfil, setPuladosPerfil] = useState<Set<string>>(() => new Set());
  const [puladosDiag, setPuladosDiag] = useState<Set<string>>(() => new Set());
  const [textoLivre, setTextoLivre] = useState("");
  const [minha, setMinha] = useState<{ fala: string; ajustando: boolean } | null>(null);

  // Trilha pessoal: a regra monta na hora; a IA (se puder) ajusta depois. O módulo é carregado só aqui.
  const montarTrilha = async (salvoAgora: RespostasLocais, texto: string) => {
    const m = await import("../trilhas/minha");
    const perfilLimpo = salvoAgora.entrada.perfil;
    const regra = m.montarPorRegra(perfilLimpo, salvoAgora.resultado);
    m.guardarMinhaTrilha(regra);
    const podeIA = (await import("../../../api/src/jornada")).tutorIAPermitido(perfilLimpo);
    setMinha({ fala: regra.fala, ajustando: podeIA });
    if (!podeIA) return;
    const escolha = await m.pedirEscolhaIA(perfilLimpo, salvoAgora.resultado, texto);
    if (escolha) {
      const ajustada = m.aplicarEscolha(perfilLimpo, salvoAgora.resultado, escolha);
      m.guardarMinhaTrilha(ajustada);
      setMinha({ fala: ajustada.fala, ajustando: false });
    } else {
      setMinha({ fala: regra.fala, ajustando: false });
    }
  };

  // Quem volta para o resultado vê a trilha que já estava guardada (ou ganha uma pela regra).
  useEffect(() => {
    if (etapa !== "resultado" || minha || !salvo) return;
    void import("../trilhas/minha").then((m) => {
      const guardada = m.lerMinhaTrilha();
      if (guardada) setMinha({ fala: guardada.fala, ajustando: false });
      else void montarTrilha(salvo, "");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, salvo]);

  const irParaInicioDoSite = () => {
    marcarBoasVindas();
    window.location.hash = "#/";
  };

  const concluirDiagnostico = async () => {
    setEnviando(true);
    const lista = diagnosticoAplicavel(perfil).map((q) => ({ id: q.id, resposta: respostas[q.id] ?? "" }));
    const local = guardarRespostasLocais(perfil, lista, false);
    setMinha(null);
    void montarTrilha(local, textoLivre);
    void sincronizarPerfil();
    const situacao = await enviarPerguntasPendentes();
    setSalvo(lerRespostasLocais() ?? local);
    setEnvio(situacao);
    setEnviando(false);
    setEtapa("resultado");
  };

  const refazer = () => {
    setPerfil({});
    setRespostas({});
    setPuladosPerfil(new Set());
    setPuladosDiag(new Set());
    setEtapa("perfil");
  };

  if (etapa === "inicio") {
    return (
      <main className="conv-entrada">
        <div className="conv-entrada__guara">
          <IAguara expressao="atento" tamanho={220} />
        </div>
        <div className="conv-entrada__texto">
          <h1>Oi, eu sou o IAguará.</h1>
          <p className="conv-entrada__lead">
            Vou te fazer umas perguntas rápidas e algumas continhas para montar a sua trilha. Sem nome, sem idade e sem nota.
            Leva uns três minutos.
          </p>
          <div className="conv-entrada__escolhas">
            <button type="button" className="bt" onClick={() => setEtapa("perfil")}>
              Sou aluno, vamos lá
            </button>
            {ESCOLA_VISIVEL && (
              <button type="button" className="bt bt--secundario" onClick={irParaInicioDoSite}>
                Sou professor ou da escola
              </button>
            )}
          </div>
          <button type="button" className="bt bt--quieto conv-entrada__pular" onClick={irParaInicioDoSite}>
            Pular e ver o site
          </button>
        </div>
      </main>
    );
  }

  if (etapa === "perfil") {
    const aplicaveis = (PERFIL as readonly PerguntaPerfil[]).filter((p) => !p.oculta && perguntaSeAplica(p, perfil));
    const atual = aplicaveis.find((p) => !(p.id in perfil) && !puladosPerfil.has(p.id));
    const feitas = aplicaveis.filter((p) => p !== atual && (p.id in perfil || puladosPerfil.has(p.id)));
    const mudar = (id: string) => {
      setPerfil(({ [id]: antes, ...resto }) => {
        // Trocar uma resposta que preenchia outras (BRHSIC já diz a competição) apaga também o que ela tinha preenchido.
        const q = (PERFIL as readonly PerguntaPerfil[]).find((p) => p.id === id);
        if (q?.deriva) for (const k of Object.keys(q.deriva(valoresDe(antes)))) delete resto[k];
        return resto;
      });
      setPuladosPerfil((s) => new Set([...s].filter((x) => x !== id)));
    };
    return (
      <Conversa
        parte="Parte 1 de 2: sobre você"
        feitas={feitas.length}
        total={feitas.length + (atual ? 1 : 0) + diagnosticoAplicavel(perfil).length}
        historico={feitas.map((p) => ({
          id: p.id,
          pergunta: p.texto,
          resposta:
            p.id in perfil
              ? valoresDe(perfil[p.id])
                  .map((v) => p.opcoes.find((o) => o.valor === v)?.rotulo ?? v)
                  .join("; ")
              : null,
          mudar: () => mudar(p.id),
        }))}
        atual={
          atual && atual.cartoes ? (
            <PerguntaCartoes
              chave={atual.id}
              texto={atual.texto}
              ajuda={atual.ajuda}
              opcoes={atual.opcoes}
              frase={textoLivre}
              mudarFrase={setTextoLivre}
              escolher={(v) => setPerfil((x) => completarDerivados({ ...x, [atual.id]: v }) as Record<string, string>)}
              pular={() => setPuladosPerfil((s) => new Set(s).add(atual.id))}
            />
          ) : atual && atual.multipla ? (
            <PerguntaVarias
              chave={atual.id}
              texto={atual.texto}
              ajuda={atual.ajuda}
              opcoes={atual.opcoes}
              maximo={atual.multipla}
              iniciais={sugestoesDaFrase(atual.id, textoLivre)}
              confirmar={(valores) => setPerfil((x) => completarDerivados({ ...x, [atual.id]: valores.join(" ") }) as Record<string, string>)}
              pular={() => setPuladosPerfil((s) => new Set(s).add(atual.id))}
            />
          ) : atual ? (
            <PerguntaAtual
              chave={atual.id}
              texto={atual.texto}
              ajuda={atual.ajuda}
              opcoes={atual.opcoes}
              sugerida={sugestoesDaFrase(atual.id, textoLivre)[0]}
              escolher={(v) => setPerfil((x) => completarDerivados({ ...x, [atual.id]: v }) as Record<string, string>)}
              pular={() => setPuladosPerfil((s) => new Set(s).add(atual.id))}
            />
          ) : (
            <BalaoIAguara expressao="comemorando" vivo>
              <p>
                Valeu! Agora {diagnosticoAplicavel(perfil).length > 5 ? "cinco continhas e três perguntas de economia" : "cinco continhas rápidas"}. Não
                vale nota, e pode pular a que não souber.
              </p>
            </BalaoIAguara>
          )
        }
        rodape={
          <>
            <button type="button" className="bt bt--quieto" onClick={irParaInicioDoSite}>
              Sair
            </button>
            <button type="button" className={atual ? "bt bt--secundario" : "bt"} onClick={() => setEtapa("diagnostico")}>
              Ir para as continhas
              <Icone nome="seta" />
            </button>
          </>
        }
      />
    );
  }

  if (etapa === "diagnostico") {
    const diag = diagnosticoAplicavel(perfil);
    const atual = diag.find((q) => !(q.id in respostas) && !puladosDiag.has(q.id));
    const feitas = diag.filter((q) => q !== atual && (q.id in respostas || puladosDiag.has(q.id)));
    const n = atual ? diag.indexOf(atual) + 1 : diag.length;
    const mudar = (id: string) => {
      setRespostas(({ [id]: _, ...resto }) => resto);
      setPuladosDiag((s) => new Set([...s].filter((x) => x !== id)));
    };
    return (
      <Conversa
        parte="Parte 2 de 2: continhas"
        feitas={feitas.length + 5}
        total={diag.length + 5}
        historico={feitas.map((q) => ({
          id: q.id,
          pergunta: q.enunciado,
          resposta: q.id in respostas ? rotuloResposta(q, respostas[q.id]!) : null,
          mudar: () => mudar(q.id),
        }))}
        atual={
          atual ? (
            <PerguntaAtual
              chave={atual.id}
              rotulo={`${HABILIDADES_ECONOMIA.includes(atual.habilidade) ? "Pergunta" : "Conta"} ${n} de ${diag.length}: ${atual.nome}`}
              texto={atual.enunciado}
              opcoes={atual.tipo === "escolha" ? atual.opcoes : undefined}
              numero={atual.tipo === "numero"}
              escolher={(v) => setRespostas((x) => ({ ...x, [atual.id]: v }))}
              pular={() => setPuladosDiag((s) => new Set(s).add(atual.id))}
            />
          ) : (
            <BalaoIAguara expressao="comemorando" vivo>
              <p>Prontinho. Vamos ver por onde você começa?</p>
            </BalaoIAguara>
          )
        }
        rodape={
          <>
            <button type="button" className="bt bt--quieto" onClick={() => setEtapa("perfil")}>
              Voltar ao perfil
            </button>
            <button type="button" className={atual ? "bt bt--secundario" : "bt"} disabled={enviando} onClick={concluirDiagnostico}>
              {enviando ? "Conferindo..." : "Ver resultado"}
              {!enviando && <Icone nome="seta" />}
            </button>
          </>
        }
      />
    );
  }

  // Etapa "resultado"
  const atual = salvo!;
  const porId = new Map(DIAGNOSTICO.map((q) => [q.id, q]));
  const sugeridos = sugerirProblemas(atual.resultado, atual.entrada.perfil);
  const podeEntrar = (COM_ESCOLAS && ESCOLA_VISIVEL) || emDemonstracao();
  const sintese = resumoQualitativo(atual.resultado);
  const jeitos = jeitosEscolhidos(atual.entrada.perfil.formato);
  const paraTestar = (atual.entrada.perfil.formato ?? "").split(" ").includes("testar");

  return (
    <main className="perg-pagina">
      <div className="perg-resultado__topo">
        <IAguara expressao="comemorando" tamanho={120} />
        <div>
          <p className="perg-resultado__sobre">Seu ponto de partida</p>
          <h1>{sintese.titulo}</h1>
          <p className="perg-lead">{sintese.texto}</p>
        </div>
      </div>

      <a className="perg-jornada perg-jornada--trilha" href="#/trilhas/minha" aria-busy={minha?.ajustando ?? true}>
        <span className="perg-jornada__icone" aria-hidden="true">
          <Icone nome="caderno" tamanho={22} />
        </span>
        <span className="perg-jornada__texto" aria-live="polite">
          <strong>{minha?.ajustando ? "O IAguará está ajustando a sua trilha..." : "Sua trilha está pronta"}</strong>
          <span>{minha?.fala ?? "Montando a trilha com as suas respostas..."}</span>
        </span>
        <Icone nome="seta" />
      </a>

      <a className="perg-jornada" href="#/jornada">
        <span className="perg-jornada__icone" aria-hidden="true">
          <Icone nome="mapa" tamanho={22} />
        </span>
        <span className="perg-jornada__texto">
          <strong>Seu plano com o tutor</strong>
          <span>Foco da semana, próximo problema e um tutor para tirar dúvidas.</span>
        </span>
        <Icone nome="seta" />
      </a>

      {jeitos.length > 0 && (
        <section className="escola-secao perg-jeitos" aria-labelledby="perg-jeitos-titulo">
          <h2 id="perg-jeitos-titulo">{paraTestar ? "Jeitos de estudar para testar" : "Do seu jeito"}</h2>
          <p className="escola-ajuda">
            {paraTestar
              ? "Você não precisa ficar só no vídeo e no texto. Experimente estes na primeira aula e fique com o que funcionar."
              : "Você não precisa ficar só no vídeo e no texto. Onde fica o jeito que você escolheu:"}
          </p>
          <ul className="perg-jeitos__lista">
            {jeitos.map((j) => (
              <li key={j.valor}>
                <strong>{j.titulo}</strong>
                <span>{j.texto}</span>
                <a className="escola-link" href={j.href}>
                  {j.acao}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ul className="perg-resumo" aria-label="Resultado por habilidade">
        {atual.resultado.map((r) => {
          const q = porId.get(r.id);
          return (
            <li key={r.id}>
              <div>
                <div className="perg-resumo__nome">{q?.nome ?? r.habilidade}</div>
                <div className="perg-resumo__resp">
                  {r.resposta ? `Sua resposta: ${rotuloResposta(q, r.resposta)}` : "Pulada"}
                </div>
              </div>
              <span className={`perg-selo ${r.confere ? "perg-selo--ok" : "perg-selo--treinar"}`}>
                {r.confere ? "Foi bem" : "Vale treinar"}
              </span>
            </li>
          );
        })}
      </ul>

      {envio === "enviado" ? (
        <div className="perg-aviso perg-aviso--ok" role="status">
          <p>Suas respostas foram guardadas na sua conta.</p>
          <div className="perg-aviso__acoes">
            <a className="escola-botao" href="#/aluno">
              Ir para minha área
            </a>
          </div>
        </div>
      ) : (
        <div className="perg-aviso" role="note">
          <p>
            {envio === "erro"
              ? "Não deu para enviar agora. Suas respostas ficaram guardadas neste aparelho e serão enviadas na próxima entrada."
              : podeEntrar
                ? "Suas respostas ficaram guardadas neste aparelho. Quando você entrar com o código do professor, elas vão para a sua conta."
                : "Suas respostas ficaram guardadas neste aparelho."}
          </p>
          <div className="perg-aviso__acoes">
            {podeEntrar ? (
              <a className="escola-botao" href="#/aluno/entrar">
                Entrar com código do professor
              </a>
            ) : (
              <a className="escola-botao" href="#/conta?volta=%23%2Ftrilhas%2Fminha">
                Entrar na minha conta
              </a>
            )}
            <a className="escola-botao escola-botao--secundario" href="#/">
              Ver o site
            </a>
          </div>
        </div>
      )}

      <section className="escola-secao" aria-labelledby="sugeridos">
        <h2 id="sugeridos">Por onde começar no caderno</h2>
        <p className="escola-ajuda">
          Resolva passo a passo. Se errar uma linha, o caderno faz uma pergunta para ajudar.
        </p>
        <ul className="aluno-problemas">
          {sugeridos.map((p) => (
            <li key={p.id}>
              <a href={`#/caderno?problema=${encodeURIComponent(p.id)}`}>
                <span className="tema">
                  {p.tema}
                  {p.nivel === "desafio" && <span className="caderno-desafio">Desafio</span>}
                </span>
                <span>{p.enunciado}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <div className="perg-rodape">
        <button type="button" className="escola-link" onClick={refazer}>
          Responder de novo
        </button>
        <a className="escola-link" href="#/problemas">
          Ver todos os problemas
        </a>
      </div>
    </main>
  );
}

function rotuloResposta(q: (typeof DIAGNOSTICO)[number] | undefined, valor: string): string {
  if (q?.tipo === "escolha") {
    return q.opcoes.find((o) => o.valor === valor)?.rotulo ?? valor;
  }
  return valor;
}

/* Conversa com o IAguará: o que já foi respondido em cima, a pergunta da vez embaixo. */
function Conversa({
  parte,
  feitas,
  total,
  historico,
  atual,
  rodape,
}: {
  parte: string;
  feitas: number;
  total: number;
  historico: { id: string; pergunta: string; resposta: string | null; mudar: () => void }[];
  atual: ReactNode;
  rodape: ReactNode;
}) {
  return (
    <main className="conv">
      <div className="conv__topo">
        <h1 className="conv__parte">{parte}</h1>
        <div
          className="conv__barra"
          role="progressbar"
          aria-label="Andamento"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={feitas}
        >
          <span style={{ width: `${Math.round((feitas / Math.max(total, 1)) * 100)}%` }} />
        </div>
      </div>
      <ol className="conv__historico" aria-label="O que você já respondeu">
        {historico.map((h) => (
          <li key={h.id}>
            <p className="conv__pergunta-feita">{h.pergunta}</p>
            <p className={`conv__resposta${h.resposta === null ? " conv__resposta--pulada" : ""}`}>
              <span className="visualmente-oculto">Sua resposta: </span>
              {h.resposta ?? "Pulei"}
              <button type="button" className="conv__mudar" onClick={h.mudar}>
                Mudar<span className="visualmente-oculto"> a resposta de: {h.pergunta}</span>
              </button>
            </p>
          </li>
        ))}
      </ol>
      <div className="conv__atual">{atual}</div>
      <div className="conv__rodape">{rodape}</div>
    </main>
  );
}

function PerguntaAtual({
  chave,
  rotulo,
  texto,
  ajuda,
  opcoes,
  numero,
  sugerida,
  escolher,
  pular,
}: {
  chave: string;
  sugerida?: string;
  rotulo?: string;
  texto: string;
  ajuda?: string;
  opcoes?: readonly { valor: string; rotulo: string }[];
  numero?: boolean;
  escolher: (valor: string) => void;
  pular: () => void;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const [valor, setValor] = useState("");
  // A cada pergunta nova, o foco vai para ela: quem usa teclado ou leitor de tela segue a conversa.
  useEffect(() => {
    setValor("");
    titulo.current?.focus({ preventScroll: false });
  }, [chave]);
  const responder = (e: FormEvent) => {
    e.preventDefault();
    if (valor.trim()) escolher(valor.trim());
  };
  return (
    <div className="conv__pergunta">
      <BalaoIAguara expressao="atento" tamanho={72}>
        {rotulo && <p className="conv__rotulo">{rotulo}</p>}
        <h2 ref={titulo} tabIndex={-1} className="conv__texto">
          {texto}
        </h2>
        {ajuda && <p className="conv__ajuda">{ajuda}</p>}
      </BalaoIAguara>
      {opcoes ? (
        <div className="conv__opcoes" role="group" aria-label={texto}>
          {opcoes.map((o) => (
            <button
              key={o.valor}
              type="button"
              className={`conv__opcao${o.valor === sugerida ? " conv__opcao--sugerida" : ""}`}
              onClick={() => escolher(o.valor)}
            >
              {o.rotulo}
              {o.valor === sugerida && <span className="conv__sugerida"> pela sua frase</span>}
            </button>
          ))}
        </div>
      ) : numero ? (
        <form className="conv__numero" onSubmit={responder}>
          <label className="visualmente-oculto" htmlFor={`conv-${chave}`}>
            Sua resposta
          </label>
          <input
            id={`conv-${chave}`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Ex.: 25 ou R$ 25,00"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
          />
          <button type="submit" className="bt" disabled={!valor.trim()}>
            Responder
          </button>
        </form>
      ) : null}
      <button type="button" className="bt bt--quieto conv__pular" onClick={pular}>
        Pular esta
      </button>
    </div>
  );
}

/** Primeira pergunta em cartões grandes, com uma frase opcional ("para que é") que deixa as próximas já marcadas. */
function PerguntaCartoes({
  chave,
  texto,
  ajuda,
  opcoes,
  frase,
  mudarFrase,
  escolher,
  pular,
}: {
  chave: string;
  texto: string;
  ajuda?: string;
  opcoes: readonly { valor: string; rotulo: string; descricao?: string }[];
  frase: string;
  mudarFrase: (t: string) => void;
  escolher: (valor: string) => void;
  pular: () => void;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titulo.current?.focus({ preventScroll: false });
  }, [chave]);
  const icones = ["mapa", "caderno", "grade"] as const;
  return (
    <div className="conv__pergunta">
      <BalaoIAguara expressao="atento" tamanho={72}>
        <h2 ref={titulo} tabIndex={-1} className="conv__texto">
          {texto}
        </h2>
        {ajuda && <p className="conv__ajuda">{ajuda}</p>}
      </BalaoIAguara>
      <div className="conv__cartoes" role="group" aria-label={texto}>
        {opcoes.map((o, i) => (
          <button key={o.valor} type="button" className="conv__cartao" onClick={() => escolher(o.valor)}>
            <span className="conv__cartao-icone" aria-hidden="true">
              <Icone nome={icones[i % icones.length]!} tamanho={26} />
            </span>
            <span className="conv__cartao-titulo">{o.rotulo}</span>
            {o.descricao && <span className="conv__cartao-descricao">{o.descricao}</span>}
          </button>
        ))}
      </div>
      <label className="conv__frase">
        <span>Se quiser, conte para que é (opcional)</span>
        <input
          type="text"
          autoComplete="off"
          maxLength={300}
          placeholder="Ex.: quero trabalhar em banco de investimento"
          value={frase}
          onChange={(e) => mudarFrase(e.target.value)}
        />
        <span className="conv__frase-nota">Não escreva nome, escola nem contato.</span>
      </label>
      <button type="button" className="bt bt--quieto conv__pular" onClick={pular}>
        Pular esta
      </button>
    </div>
  );
}

/** Várias escolhas (até N), com "Continuar". As sugestões da frase do aluno já vêm marcadas. */
function PerguntaVarias({
  chave,
  texto,
  ajuda,
  opcoes,
  maximo,
  iniciais,
  confirmar,
  pular,
}: {
  chave: string;
  texto: string;
  ajuda?: string;
  opcoes: readonly { valor: string; rotulo: string }[];
  maximo: number;
  iniciais: string[];
  confirmar: (valores: string[]) => void;
  pular: () => void;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const [marcados, setMarcados] = useState<string[]>(() => iniciais.slice(0, maximo));
  useEffect(() => {
    titulo.current?.focus({ preventScroll: false });
  }, [chave]);
  const alternar = (v: string) =>
    setMarcados((m) => (m.includes(v) ? m.filter((x) => x !== v) : m.length >= maximo ? m : [...m, v]));
  return (
    <div className="conv__pergunta">
      <BalaoIAguara expressao="atento" tamanho={72}>
        <h2 ref={titulo} tabIndex={-1} className="conv__texto">
          {texto}
        </h2>
        {ajuda && <p className="conv__ajuda">{ajuda}</p>}
        {iniciais.length > 0 && <p className="conv__ajuda">Já marquei o que entendi da sua frase. Ajuste se quiser.</p>}
      </BalaoIAguara>
      <div className="conv__opcoes conv__opcoes--varias" role="group" aria-label={texto}>
        {opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            className="conv__opcao"
            aria-pressed={marcados.includes(o.valor)}
            disabled={!marcados.includes(o.valor) && marcados.length >= maximo}
            onClick={() => alternar(o.valor)}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
      <div className="conv__varias-rodape">
        <span aria-live="polite">{marcados.length ? `${marcados.length} de ${maximo} escolhidos` : `Escolha de 1 a ${maximo}`}</span>
        <button type="button" className="bt" disabled={!marcados.length} onClick={() => confirmar(marcados)}>
          Continuar
          <Icone nome="seta" />
        </button>
      </div>
      <button type="button" className="bt bt--quieto conv__pular" onClick={pular}>
        Pular esta
      </button>
    </div>
  );
}
