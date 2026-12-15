import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Icone from "../caderno/Icone";
import IAguara from "../design/IAguara";
import { lerHistorico } from "../aluno/historico";
import { lerCheckin, montarResumo, perguntarTutor, podeTutorIA, tutorLigado, type Troca } from "../aluno/jornada";
import { lerRespostasLocais } from "../aluno/perguntas";
import { contaDisponivel, estaLogado } from "../conta/sessao";
import { fotoQuestaoDisponivel, ligarLeituraDoServidor } from "../caderno/ia/leitura";
import { guardarEntradaCaderno } from "../caderno/entrada";
import { aulaPorId, rotaAula, trilhaDaAula } from "../trilhas/trilhas";
import AvisoIA, { useAnoMudou } from "./AvisoIA";
import { lerQuestaoDaFoto, type QuestaoLida } from "./fotoQuestao";
import "../aluno/jornada.css";
import "./iaguara.css";
import {
  abrirIAguara,
  chaveConversa,
  esquecerPedido,
  esquecerTrecho,
  fecharIAguara,
  SUGESTOES_TRECHO,
  sugestoesPara,
  useEstadoIA,
  type CadernoNaTela,
} from "./contexto";

/*
 * O IAguará no canto da tela das páginas do aluno: um botão que abre um painel de conversa. O painel
 * sabe onde o aluno está (a aula aberta, o problema do caderno e o erro que o verificador achou) e
 * usa o mesmo tutor da jornada (POST /v1/caderno/tutor), com as mesmas regras: só texto, sem dado
 * pessoal, sem nota, sem fazer a conta pelo aluno, só para o ensino médio (Resolução CNE/CP 1/2026)
 * e só quando a IA está ligada no servidor. A conversa fica na aba (sessionStorage), uma por aula ou
 * problema, e some quando a aba fecha.
 */

const LIMITE = 300;
const FALHOU =
  "Não consegui responder agora. Tente de novo daqui a pouco. Se você ainda não entrou, entre na sua conta (no alto da página): o IAguará conversa com quem entrou.";

function lerTrocas(chave: string): Troca[] {
  try {
    const lista = JSON.parse(sessionStorage.getItem(`atlas.iaguara.${chave}`) ?? "[]") as Troca[];
    return Array.isArray(lista) ? lista.slice(-20) : [];
  } catch {
    return [];
  }
}

function guardarTrocas(chave: string, lista: Troca[]) {
  try {
    sessionStorage.setItem(`atlas.iaguara.${chave}`, JSON.stringify(lista.slice(-20)));
  } catch {
    // Só na memória da tela.
  }
}

const temConteudo = (c: CadernoNaTela | null): c is CadernoNaTela => !!c && (!!c.enunciado.trim() || c.linhas.some((l) => l.trim()));

export default function PainelIAguara() {
  const { fonte, aberto, pedido, trecho } = useEstadoIA();
  const chave = chaveConversa(fonte);
  const [trocas, setTrocas] = useState<Troca[]>(() => lerTrocas(chave));
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [pedeEntrar, setPedeEntrar] = useState(false);
  const [ligado, setLigado] = useState<boolean | null>(null);
  const [resumo, setResumo] = useState(() => montarResumo(lerHistorico(), lerRespostasLocais(), lerCheckin()));
  const campo = useRef<HTMLTextAreaElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const fim = useRef<HTMLDivElement>(null);
  const permitido = podeTutorIA(resumo);
  const prontoParaConversar = ligado === true && permitido;
  const [comFoto, setComFoto] = useState(false);
  const [questao, setQuestao] = useState<{ lendo: boolean; lida: QuestaoLida | null; erro: string | null }>({ lendo: false, lida: null, erro: null });
  const arquivo = useRef<HTMLInputElement>(null);
  useAnoMudou(useCallback(() => setResumo(montarResumo(lerHistorico(), lerRespostasLocais(), lerCheckin())), []));

  useEffect(() => setTrocas(lerTrocas(chave)), [chave]);

  // Liga só quando o aluno abre: quem nunca abre o painel não faz consulta nenhuma.
  useEffect(() => {
    if (!aberto) return;
    setResumo(montarResumo(lerHistorico(), lerRespostasLocais(), lerCheckin()));
    let vivo = true;
    void tutorLigado().then((l) => vivo && setLigado(l));
    void ligarLeituraDoServidor().then(() => vivo && setComFoto(fotoQuestaoDisponivel()));
    return () => {
      vivo = false;
    };
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") fecharIAguara();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  const jaAbriu = useRef(false);
  useEffect(() => {
    if (aberto) {
      jaAbriu.current = true;
      campo.current?.focus();
    } else if (jaAbriu.current) {
      botao.current?.focus();
    }
  }, [aberto, prontoParaConversar, trecho]);

  useEffect(() => {
    if (trocas.length) fim.current?.scrollIntoView({ block: "nearest" });
  }, [trocas, pensando, questao]);

  const enviar = async (pergunta: string) => {
    const limpa = pergunta.trim().slice(0, LIMITE);
    if (!limpa || pensando) return;
    const antes = trocas;
    const sobreTrecho = trecho;
    const curto = sobreTrecho && sobreTrecho.length > 140 ? `${sobreTrecho.slice(0, 137)}...` : sobreTrecho;
    const comPergunta: Troca[] = [...antes, { de: "aluno", texto: curto ? `Sobre o trecho “${curto}”: ${limpa}` : limpa }];
    esquecerTrecho();
    setTrocas(comPergunta);
    setTexto("");
    setPensando(true);
    const caderno = fonte?.tipo === "caderno" ? fonte.ler() : null;
    const resposta = await perguntarTutor(resumo, limpa, antes, {
      ...(fonte?.tipo === "aula" ? { aula: fonte.aula } : {}),
      ...(temConteudo(caderno) ? { caderno } : {}),
      ...(sobreTrecho ? { trecho: sobreTrecho } : {}),
    });
    setPedeEntrar(resposta === null && contaDisponivel() && !estaLogado());
    const final: Troca[] = [...comPergunta, { de: "tutor", texto: resposta ?? FALHOU }];
    setTrocas(final);
    guardarTrocas(chave, final);
    setPensando(false);
  };

  // Pergunta pedida de fora (botão no fim da aula, convite do caderno): envia assim que pode.
  useEffect(() => {
    if (!pedido || !aberto || !prontoParaConversar || pensando) return;
    esquecerPedido();
    void enviar(pedido.pergunta);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedido, aberto, prontoParaConversar]);

  const aoEscolherFoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || questao.lendo) return;
    setQuestao({ lendo: true, lida: null, erro: null });
    try {
      const lida = await lerQuestaoDaFoto(f);
      if (!lida.enunciado) {
        setQuestao({ lendo: false, lida: null, erro: "Não achei uma questão nessa foto. Tente com a questão inteira no enquadramento e mais luz." });
        return;
      }
      setQuestao({ lendo: false, lida, erro: null });
      if (lida.pista) {
        const final: Troca[] = [
          ...trocas,
          { de: "aluno", texto: `Mandei a foto desta questão: ${lida.enunciado.slice(0, 600)}` },
          { de: "tutor", texto: lida.pista },
        ];
        setTrocas(final);
        guardarTrocas(chave, final);
      }
    } catch (erro) {
      setQuestao({ lendo: false, lida: null, erro: erro instanceof Error ? erro.message : "Não deu para ler a foto agora." });
    }
  };

  const aulaIndicada = questao.lida?.aula ? aulaPorId(questao.lida.aula) : undefined;

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    void enviar(texto);
  };

  const caderno = aberto && fonte?.tipo === "caderno" ? fonte.ler() : null;
  const sugestoesDaTela = useMemo(() => sugestoesPara(fonte, caderno), [fonte, caderno?.linhaErro]); // eslint-disable-line react-hooks/exhaustive-deps
  const sugestoes = trecho ? SUGESTOES_TRECHO : sugestoesDaTela;
  const anoMarcado = lerRespostasLocais()?.entrada.perfil.ano;
  const sobre = fonte ? (fonte.tipo === "aula" ? `Sobre a aula: ${fonte.titulo}` : `Sobre o problema: ${fonte.titulo}`) : "Sobre o que você estuda aqui";

  // Um contêiner sem caixa: o layout dá largura 100% a todo filho direto de #raiz.
  return (
    <div className="iaguara-canto">
      <button
        ref={botao}
        type="button"
        className="iaguara-botao"
        aria-expanded={aberto}
        aria-controls="iaguara-painel"
        onClick={() => (aberto ? fecharIAguara() : abrirIAguara())}
        hidden={aberto}
      >
        <IAguara expressao="atento" tamanho={36} className="iaguara-botao__avatar" />
        <span>Pergunte ao IAguará</span>
      </button>

      {aberto && (
        <section id="iaguara-painel" className="iaguara-painel" role="dialog" aria-modal="false" aria-labelledby="iaguara-titulo">
          <header className="iaguara-painel__topo">
            <IAguara expressao={pensando ? "pensando" : "atento"} tamanho={44} />
            <div>
              <h2 id="iaguara-titulo">IAguará</h2>
              <p className="iaguara-painel__sobre">{sobre}</p>
            </div>
            <button type="button" className="iaguara-fechar" onClick={fecharIAguara} aria-label="Fechar o IAguará">
              <Icone nome="fechar" tamanho={18} />
            </button>
          </header>

          {ligado === null ? (
            <p className="jornada-ajuda">Vendo se o IAguará está por aqui...</p>
          ) : !permitido ? (
            <div className="iaguara-sem-ia">
              <AvisoIA motivo={anoMarcado ? "ano_sem_ia" : "sem_ano"} compacto />
              <p className="jornada-ajuda">
                Sem IA, o guia de{" "}
                <a href="#/conceitos" onClick={fecharIAguara}>
                  conceitos
                </a>{" "}
                explica cada assunto, e nas aulas você pode selecionar um trecho para ouvir ou guardar a dúvida para o professor.
              </p>
            </div>
          ) : !ligado ? (
            <p className="jornada-ajuda">
              O IAguará com IA ainda não está ligado neste endereço. Enquanto isso, o guia de{" "}
              <a href="#/conceitos" onClick={fecharIAguara}>
                conceitos
              </a>{" "}
              explica cada assunto.
            </p>
          ) : (
            <>
              <div className="jornada-trocas iaguara-trocas" aria-live="polite">
                {trocas.length === 0 && (
                  <p className="jornada-troca jornada-troca--tutor">
                    {fonte?.tipo === "caderno"
                      ? "Eu vejo o enunciado, as suas linhas e onde o verificador achou erro. Pergunte: eu dou pistas, não a resposta."
                      : fonte?.tipo === "aula"
                        ? "Eu sei o que esta aula ensina. Pergunte o que não ficou claro."
                        : "Pergunte sobre matemática e finanças. Eu também sei os erros que o caderno achou nas suas contas."}
                  </p>
                )}
                {trocas.map((t, i) => (
                  <p key={i} className={`jornada-troca jornada-troca--${t.de}`}>
                    <span className="visualmente-oculto">{t.de === "aluno" ? "Você:" : "IAguará:"}</span>
                    {t.texto}
                  </p>
                ))}
                {pensando && (
                  <p className="jornada-troca jornada-troca--tutor jornada-troca--pensando" role="status">
                    O IAguará está pensando...
                  </p>
                )}
                {pedeEntrar && !pensando && (
                  <a
                    className="bt bt--secundario bt--pequeno iaguara-entrar"
                    href={`#/conta?volta=${encodeURIComponent(window.location.hash || "#/")}`}
                    onClick={fecharIAguara}
                  >
                    Entrar ou criar conta
                  </a>
                )}
                {questao.lida && (
                  <div className="iaguara-questao">
                    <p className="iaguara-questao__titulo">Li assim a sua questão</p>
                    <p className="iaguara-questao__enunciado">{questao.lida.enunciado}</p>
                    <div className="iaguara-questao__acoes">
                      {aulaIndicada && (
                        <a className="bt bt--secundario bt--pequeno" href={rotaAula(aulaIndicada.aula.id, trilhaDaAula(aulaIndicada.aula.id))} onClick={fecharIAguara}>
                          Abrir a aula: {aulaIndicada.aula.titulo}
                        </a>
                      )}
                      <a
                        className="bt bt--secundario bt--pequeno"
                        href="#/caderno"
                        onClick={(e) => {
                          e.preventDefault();
                          const lida = questao.lida;
                          if (!lida) return;
                          window.location.hash = guardarEntradaCaderno(`foto-${Date.now().toString(36)}`, {
                            enunciado: lida.enunciado,
                            volta: { href: window.location.hash || "#/", rotulo: "Voltar" },
                          });
                          fecharIAguara();
                        }}
                      >
                        Resolver no caderno
                      </a>
                    </div>
                  </div>
                )}
                {questao.lendo && (
                  <p className="jornada-troca jornada-troca--tutor jornada-troca--pensando" role="status">
                    Lendo a foto...
                  </p>
                )}
                {questao.erro && <p className="jornada-troca jornada-troca--tutor">{questao.erro}</p>}
                <div ref={fim} />
              </div>
              {trecho && (
                <div className="iaguara-trecho">
                  <p>
                    <span>Sobre o trecho:</span> “{trecho.length > 160 ? `${trecho.slice(0, 157)}...` : trecho}”
                  </p>
                  <button type="button" className="iaguara-fechar" onClick={esquecerTrecho} aria-label="Tirar o trecho da pergunta">
                    <Icone nome="fechar" tamanho={14} />
                  </button>
                </div>
              )}
              {!pensando && (
                <div className="jornada-sugestoes iaguara-sugestoes">
                  {sugestoes.map((s) => (
                    <button key={s} type="button" onClick={() => void enviar(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {comFoto && (
                <>
                  <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/*" hidden onChange={(e) => void aoEscolherFoto(e)} />
                  <button type="button" className="iaguara-foto" onClick={() => arquivo.current?.click()} disabled={questao.lendo}>
                    <Icone nome="camera" tamanho={16} />
                    Foto de uma questão (da escola, do livro, de prova)
                  </button>
                </>
              )}
              <form className="jornada-form iaguara-form" onSubmit={aoEnviar}>
                <label className="visualmente-oculto" htmlFor="iaguara-campo">
                  Sua pergunta ao IAguará
                </label>
                <textarea
                  ref={campo}
                  id="iaguara-campo"
                  rows={2}
                  maxLength={LIMITE}
                  value={texto}
                  placeholder="Escreva sua dúvida (sem nome nem dados pessoais)"
                  onChange={(e) => setTexto(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void enviar(texto);
                    }
                  }}
                />
                <button type="submit" className="escola-botao" disabled={pensando || !texto.trim()} aria-label="Enviar pergunta">
                  <Icone nome="enviar" tamanho={16} />
                </button>
              </form>
              <p className="iaguara-nota">A conversa fica só nesta aba e some quando ela fecha.</p>
            </>
          )}
        </section>
      )}
    </div>
  );
}
