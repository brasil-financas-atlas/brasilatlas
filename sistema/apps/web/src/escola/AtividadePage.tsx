import { useEffect, useState, type FormEvent } from "react";
import Icone from "../caderno/Icone";
import { Faixa } from "./Faixa";
import { PROBLEMAS } from "../problemas";
import { api, ErroServidor, type AtividadeProfessor, type QuestaoEntrada, type Turma } from "./api";
import { FUSO, NOMES_SITUACAO_ATIVIDADE } from "./atividades";
import { filtrar, FILTRO_VAZIO, type Filtro } from "../banco/filtro";
import { FiltroBarra } from "../banco/FiltroBarra";
import "../banco/banco.css";
import "./escola.css";
import "./atividades.css";

/*
 * Criar ou editar uma atividade (professor da turma). Rascunho pode mudar à vontade;
 * depois de publicada, a atividade só é encerrada ou reaberta, para não mexer no que
 * os alunos já resolveram.
 */

const mensagem = (falha: unknown) => (falha instanceof ErroServidor ? falha.message : "Algo deu errado. Tente de novo.");

/** "2026-12-10T18:00" (campo do formulário, horário do aparelho) para ISO e de volta. */
const paraIso = (local: string) => (local ? new Date(local).toISOString() : null);
function paraCampo(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

interface QuestaoForm extends QuestaoEntrada {
  chave: number;
  /** Problema pronto de onde veio (só para marcar no seletor). */
  origem: string | null;
}

let contador = 0;
const vazia = (): QuestaoForm => ({ chave: ++contador, tema: "", enunciado: "", gabarito: "", origem: null });

export default function AtividadePage({
  id,
  turmaId,
  problemas,
}: {
  id: string | null;
  turmaId: string | null;
  /** Ids do banco de problemas, separados por vírgula, para já começar com eles. */
  problemas?: string | null;
}) {
  const [atividade, setAtividade] = useState<AtividadeProfessor | null>(null);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [turmaEscolhida, setTurmaEscolhida] = useState(turmaId ?? "");
  const [turma, setTurma] = useState<Turma | null>(null);
  const [titulo, setTitulo] = useState("");
  const [abreEm, setAbreEm] = useState("");
  const [fechaEm, setFechaEm] = useState("");
  const [dicaGerada, setDicaGerada] = useState(false);
  const [questoes, setQuestoes] = useState<QuestaoForm[]>(() =>
    (problemas ?? "")
      .split(",")
      .map((pid) => PROBLEMAS.find((p) => p.id === pid))
      .filter((p): p is (typeof PROBLEMAS)[number] => !!p)
      .map((p) => ({ chave: ++contador, tema: p.tema, enunciado: p.enunciado, gabarito: p.gabarito, origem: p.id })),
  );
  const [filtro, setFiltro] = useState<Filtro>(FILTRO_VAZIO);
  const [erro, setErro] = useState("");
  const [erroCampo, setErroCampo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [carregando, setCarregando] = useState(!!id);

  const idTurma = atividade?.turmaId ?? (turmaId || turmaEscolhida || null);
  const turmaAtual = turma ?? turmas.find((t) => t.id === idTurma) ?? null;
  const editavel = !atividade || atividade.situacao === "rascunho";

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const a = id ? await api.atividade(id) : null;
        const { turmas: lista } = await api.turmas();
        if (!vivo) return;
        const disponiveis = lista.filter((t) => t.leciona !== false);
        setTurmas(disponiveis);
        if (a) {
          setAtividade(a);
          setTitulo(a.titulo);
          setAbreEm(paraCampo(a.abreEm));
          setFechaEm(paraCampo(a.fechaEm));
          setDicaGerada(a.dicaGerada);
          setQuestoes(
            a.questoes.map((q) => ({
              chave: ++contador,
              tema: q.tema ?? "",
              enunciado: q.enunciado,
              gabarito: q.gabarito,
              origem: PROBLEMAS.find((p) => p.enunciado === q.enunciado)?.id ?? null,
            })),
          );
        }
        setTurma(lista.find((t) => t.id === (a?.turmaId ?? turmaId)) ?? null);
      } catch (falha) {
        if (falha instanceof ErroServidor && falha.status === 401) window.location.hash = "#/escola";
        else if (vivo) setErro(mensagem(falha));
      } finally {
        if (vivo) setCarregando(false);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [id, turmaId]);

  const escolhidos = new Set(questoes.map((q) => q.origem).filter(Boolean));

  const alternarPronto = (problemaId: string) => {
    if (escolhidos.has(problemaId)) {
      setQuestoes((lista) => lista.filter((q) => q.origem !== problemaId));
      return;
    }
    const p = PROBLEMAS.find((x) => x.id === problemaId)!;
    setQuestoes((lista) => [
      // Uma questão vazia no fim é substituída pela escolhida.
      ...lista.filter((q) => q.enunciado.trim() || q.gabarito.trim()),
      { chave: ++contador, tema: p.tema, enunciado: p.enunciado, gabarito: p.gabarito, origem: p.id },
    ]);
  };

  const mudar = (chave: number, campo: "tema" | "enunciado" | "gabarito", valor: string) =>
    setQuestoes((lista) => lista.map((q) => (q.chave === chave ? { ...q, [campo]: valor, origem: null } : q)));

  const mover = (i: number, passo: -1 | 1) =>
    setQuestoes((lista) => {
      const nova = [...lista];
      const [q] = nova.splice(i, 1);
      nova.splice(i + passo, 0, q!);
      return nova;
    });

  const indicarErro = (texto: string, campo: string | null = null, elementoId?: string) => {
    setErro(texto);
    setErroCampo(campo);
    if (elementoId) requestAnimationFrame(() => document.getElementById(elementoId)?.focus());
  };

  const guardar = async (publicar: boolean) => {
    setErro("");
    setErroCampo(null);
    const prontas = questoes.filter((q) => q.enunciado.trim() || q.gabarito.trim());
    if (!idTurma) return indicarErro("Escolha uma turma.", "turma", "atividade-turma");
    if (!titulo.trim()) return indicarErro("Dê um título à atividade.", "titulo", "atividade-titulo");
    if (abreEm && fechaEm && new Date(fechaEm) <= new Date(abreEm)) {
      return indicarErro("O prazo precisa ser depois da abertura.", "prazo", "atividade-prazo");
    }
    if (prontas.length === 0) return indicarErro("Inclua pelo menos uma questão.", "questoes", "questoes");
    const incompleta = prontas.findIndex((q) => !q.enunciado.trim() || !q.gabarito.trim());
    if (incompleta >= 0) {
      const q = prontas[incompleta]!;
      const faltaEnunciado = !q.enunciado.trim();
      const campo = faltaEnunciado ? `enunciado-${q.chave}` : `gabarito-${q.chave}`;
      return indicarErro(`A questão ${incompleta + 1} precisa de enunciado e de resposta certa.`, campo, `atividade-${campo}`);
    }
    const corpo = {
      titulo: titulo.trim(),
      abreEm: paraIso(abreEm),
      fechaEm: paraIso(fechaEm),
      questoes: prontas.map((q) => ({ tema: q.tema?.trim() || null, enunciado: q.enunciado.trim(), gabarito: q.gabarito.trim() })),
      publicar,
      // Anos iniciais (1º ao 5º ano) recebem só a dica pronta, sempre.
      dicaGerada: turmaAtual?.etapa === "anos_iniciais" ? false : dicaGerada,
    };
    setOcupado(true);
    try {
      const salva = atividade ? await api.editarAtividade(atividade.id, corpo) : await api.criarAtividade(idTurma, corpo);
      window.location.hash = publicar ? `#/escola/painel?id=${salva.id}` : `#/escola/turma?id=${idTurma}`;
    } catch (falha) {
      indicarErro(mensagem(falha));
    } finally {
      setOcupado(false);
    }
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void guardar(true);
  };

  const apagar = async () => {
    if (!atividade || !window.confirm("Apagar este rascunho? Não dá para desfazer.")) return;
    setOcupado(true);
    try {
      await api.apagarAtividade(atividade.id);
      window.location.hash = `#/escola/turma?id=${atividade.turmaId}`;
    } catch (falha) {
      setErro(mensagem(falha));
      setOcupado(false);
    }
  };

  if (carregando) {
    return (
      <main className="escola-pagina">
        <div className="esqueleto" role="status" aria-label="Carregando">
          <span />
          <span />
          <span />
        </div>
      </main>
    );
  }

  return (
    <main className="escola-pagina">
      <Faixa
        voltar={idTurma ? { href: `#/escola/turma?id=${idTurma}`, rotulo: turmaAtual ? turmaAtual.nome : "Turma" } : { href: "#/escola", rotulo: "Turmas" }}
        sobretitulo={atividade ? NOMES_SITUACAO_ATIVIDADE[atividade.situacao] : "Nova atividade"}
        titulo={atividade ? atividade.titulo : `Atividade para ${turmaAtual?.nome ?? "a turma"}`}
        detalhe={<span>Escolha questões prontas ou escreva as suas; o gabarito fica só com você.</span>}
        atalhos={[
          { rotulo: "Questões", icone: "grade", alvo: "questoes", destaque: true },
          ...(atividade && atividade.situacao !== "rascunho"
            ? [{ rotulo: "Painel da turma", icone: "turma" as const, href: `#/escola/painel?id=${atividade.id}` }]
            : []),
          { rotulo: "Testar no caderno", icone: "caderno", href: "#/caderno" },
        ]}
      />

      {!editavel && atividade && (
        <div className="escola-aviso surgir" role="note" style={{ marginTop: "1rem" }}>
          <Icone nome="cadeado" />
          <p>
            Publicada: as questões não mudam mais, para não alterar o que os alunos já resolveram.{" "}
            <a href={`#/escola/painel?id=${atividade.id}`}>Abrir o painel da turma</a>.
          </p>
        </div>
      )}

      <form className="atividade-form" onSubmit={enviar}>
        <fieldset disabled={!editavel || ocupado}>
          <div className="escola-form">
            {!atividade && !turmaId && (
              <label>
                Turma
                <select
                  id="atividade-turma"
                  value={turmaEscolhida}
                  onChange={(e) => setTurmaEscolhida(e.target.value)}
                  aria-invalid={erroCampo === "turma" ? true : undefined}
                  aria-describedby={erroCampo === "turma" ? "atividade-erro" : undefined}
                >
                  <option value="">Escolha uma turma</option>
                  {turmas.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome} ({t.serie})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Título
              <input
                id="atividade-titulo"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                maxLength={120}
                placeholder="ex.: Juros compostos, lista 2"
                required
                aria-invalid={erroCampo === "titulo" ? true : undefined}
                aria-describedby={erroCampo === "titulo" ? "atividade-erro" : undefined}
              />
            </label>
            <div className="atividade-datas">
              <label>
                <span>
                  Abre em <span className="opcional">(vazio: assim que publicar)</span>
                </span>
                <input type="datetime-local" value={abreEm} onChange={(e) => setAbreEm(e.target.value)} />
              </label>
              <label>
                <span>
                  Prazo <span className="opcional">(vazio: sem prazo)</span>
                </span>
                <input
                  id="atividade-prazo"
                  type="datetime-local"
                  value={fechaEm}
                  onChange={(e) => setFechaEm(e.target.value)}
                  aria-invalid={erroCampo === "prazo" ? true : undefined}
                  aria-describedby={erroCampo === "prazo" ? "atividade-erro" : undefined}
                />
              </label>
            </div>
            {turmaAtual && turmaAtual.etapa !== "anos_iniciais" && (
              <label className="atividade-opcao">
                <input type="checkbox" checked={dicaGerada} onChange={(e) => setDicaGerada(e.target.checked)} />
                <span>
                  Dica escrita por inteligência artificial
                  <span className="opcional">
                    Quando o aluno erra, a inteligência artificial escreve uma pergunta sobre o que ele escreveu. A álgebra continua decidindo o que está
                    certo, e a dica que entregaria a resposta é trocada pela pronta. Você vê no painel cada dica que o aluno viu. Só
                    funciona quando a escola tiver a inteligência artificial ligada; sem ela, vale a dica pronta.
                  </span>
                </span>
              </label>
            )}
          </div>

          <section className="escola-secao" aria-labelledby="questoes">
            <h2 id="questoes" tabIndex={-1}>
              Questões
            </h2>
            {editavel && (
              <>
                <p className="escola-ajuda">Escolha problemas prontos ou escreva os seus. A resposta certa nunca aparece para o aluno.</p>
                <FiltroBarra filtro={filtro} mudar={setFiltro} total={filtrar(filtro).length} />
                <div className="atividade-prontos" role="group" aria-label="Problemas prontos">
                  {filtrar(filtro).map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      className={`atividade-pronto${escolhidos.has(p.id) ? " atividade-pronto--escolhido" : ""}`}
                      aria-pressed={escolhidos.has(p.id)}
                      onClick={() => alternarPronto(p.id)}
                    >
                      <span className="tema">
                        {escolhidos.has(p.id) && <Icone nome="conferir" tamanho={14} />}
                        {p.tema}
                        {p.nivel === "desafio" && <span className="caderno-desafio">Desafio</span>}
                      </span>
                      <span className="texto">{p.enunciado}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            <ol className="atividade-questoes">
              {questoes.map((q, i) => (
                <li key={q.chave} className="atividade-questao surgir">
                  <div className="atividade-questao__topo">
                    <span className="atividade-numero">{i + 1}</span>
                    <input
                      className="atividade-tema"
                      value={q.tema ?? ""}
                      onChange={(e) => mudar(q.chave, "tema", e.target.value)}
                      placeholder="Tema (opcional)"
                      maxLength={60}
                      aria-label={`Tema da questão ${i + 1}`}
                    />
                    {editavel && (
                      <div className="atividade-questao__acoes">
                        <button type="button" className="atividade-icone" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Subir questão ${i + 1}`}>
                          <span className="seta-cima" aria-hidden="true">
                            <Icone nome="seta" tamanho={16} />
                          </span>
                        </button>
                        <button
                          type="button"
                          className="atividade-icone"
                          onClick={() => mover(i, 1)}
                          disabled={i === questoes.length - 1}
                          aria-label={`Descer questão ${i + 1}`}
                        >
                          <span className="seta-baixo" aria-hidden="true">
                            <Icone nome="seta" tamanho={16} />
                          </span>
                        </button>
                        <button
                          type="button"
                          className="atividade-icone"
                          onClick={() => setQuestoes((lista) => lista.filter((x) => x.chave !== q.chave))}
                          aria-label={`Tirar questão ${i + 1}`}
                        >
                          <Icone nome="lixeira" tamanho={16} />
                        </button>
                      </div>
                    )}
                  </div>
                  <label className="atividade-campo">
                    <span>
                      Enunciado<span className="visualmente-oculto"> da questão {i + 1}</span>
                    </span>
                    <textarea
                      id={`atividade-enunciado-${q.chave}`}
                      rows={2}
                      value={q.enunciado}
                      onChange={(e) => mudar(q.chave, "enunciado", e.target.value)}
                      maxLength={1000}
                      aria-invalid={erroCampo === `enunciado-${q.chave}` ? true : undefined}
                      aria-describedby={erroCampo === `enunciado-${q.chave}` ? "atividade-erro" : undefined}
                    />
                  </label>
                  <label className="atividade-campo atividade-campo--gabarito">
                    <span>
                      <Icone nome="cadeado" tamanho={14} /> Resposta certa (só você vê)
                      <span className="visualmente-oculto"> da questão {i + 1}</span>
                    </span>
                    <input
                      id={`atividade-gabarito-${q.chave}`}
                      value={q.gabarito}
                      onChange={(e) => mudar(q.chave, "gabarito", e.target.value)}
                      maxLength={200}
                      placeholder="ex.: R$ 2.420,00 · x = 5 · x = 2 ou x = -3"
                      aria-invalid={erroCampo === `gabarito-${q.chave}` ? true : undefined}
                      aria-describedby={erroCampo === `gabarito-${q.chave}` ? "atividade-erro" : undefined}
                    />
                  </label>
                </li>
              ))}
            </ol>
            {editavel && (
              <button type="button" className="escola-botao escola-botao--secundario" onClick={() => setQuestoes((l) => [...l, vazia()])}>
                <Icone nome="mais" />
                Escrever uma questão
              </button>
            )}
            <p className="escola-ajuda" style={{ marginTop: ".75rem" }}>
              A resposta final do aluno é conferida no servidor: para valores em R$, aceita diferença de até 1 centavo por
              arredondamento, e aceita as soluções de uma equação em qualquer ordem. O aluno recebe só "confere" ou "não
              confere".
            </p>
          </section>
        </fieldset>

        {erro && (
          <p id="atividade-erro" className="escola-erro" role="alert">
            {erro}
          </p>
        )}

        {editavel && (
          <div className="atividade-rodape">
            {atividade && (
              <button type="button" className="escola-link atividade-apagar" onClick={apagar} disabled={ocupado}>
                Apagar rascunho
              </button>
            )}
            <button type="button" className="escola-botao escola-botao--secundario" disabled={ocupado} onClick={() => guardar(false)}>
              Guardar rascunho
            </button>
            <button type="submit" className="escola-botao" disabled={ocupado}>
              <Icone nome="enviar" />
              {ocupado ? "Guardando..." : "Publicar para a turma"}
            </button>
          </div>
        )}
      </form>
      {abreEm || fechaEm ? (
        <p className="escola-ajuda" style={{ marginTop: ".75rem" }}>
          Datas no horário deste aparelho ({Intl.DateTimeFormat().resolvedOptions().timeZone === FUSO.timeZone ? "Brasília" : "fuso local"}).
        </p>
      ) : null}
    </main>
  );
}
