import { useEffect, useRef, useState, type FormEvent } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { MAX_PAGINAS, prepararPaginas } from "./paginas";
import type { ItemRevisado, MensagemTrabalhador, Modo, Pagina, ResultadoRevisao } from "./tipos";
import "../escola/escola.css";
import "./provas.css";

/*
 * Pré-correção de provas manuscritas, a mesma do protótipo Atlas Ink (/provas). O professor manda o
 * gabarito e a resolução do aluno (PDF ou fotos); o pipeline roda neste aparelho e só as chamadas ao
 * modelo passam pelo servidor. A IA aponta erros e dá uma dica: não dá nota (Resolução CNE/CP 1/2026).
 */

const STATUS: Record<string, [string, string]> = {
  sem_erros: ["sem erros encontrados", "ok"],
  com_erros: ["com erros", "erro"],
  incompleto: ["incompleto", "atencao"],
  verificar: ["verificar", "atencao"],
  nao_feito: ["não feito", "neutro"],
};
const CAS: Record<string, string> = {
  match: "confere",
  other_form: "equivalente, outra forma",
  shifted: "equivalente, outra origem",
  mismatch: "difere",
  missing: "ausente",
  unknown: "não decidido",
};
const CHAVE_SENHA = "atlas-provas:senha";

function Tex({ fonte }: { fonte: string }) {
  const limpo = String(fonte).trim().replace(/^\$+|\$+$/g, "");
  const html = katex.renderToString(limpo, { throwOnError: false, trust: false, strict: "ignore" });
  return <span className="provas-tex" dangerouslySetInnerHTML={{ __html: html }} />;
}

function CartaoItem({ r, pontuacao }: { r: ItemRevisado; pontuacao: boolean }) {
  const [rotulo0, classe] = STATUS[r.status] ?? [r.status, "neutro"];
  const rotulo =
    r.status === "verificar" && r.revisar
      ? ({ leitura: "verificar leitura", resposta: "verificar resposta final" } as Record<string, string>)[r.revisar] ?? "verificar raciocínio"
      : rotulo0;
  const verificacoes = [...(r.cas ?? []), ...(r.rereads ?? []), ...(r.guards ?? [])];
  return (
    <article className={`provas-item provas-item--${classe}`}>
      <div className="provas-item__cabeca">
        <strong>({r.item})</strong>
        <span className={`provas-chip provas-chip--${classe}`}>{rotulo}</span>
        <span className="provas-fonte">decidido por: {r.source || "IA"}</span>
        {pontuacao && r.points_suggested != null && (
          <span className="provas-pontos">
            sugestão: {r.points_suggested} / {r.points_max}
          </span>
        )}
      </div>
      {r.status !== "nao_feito" && (
        <>
          <div className="provas-respostas">
            {r.student_answer && (
              <div>
                <span className="provas-rotulo">Aluno</span>
                <Tex fonte={r.student_answer} />
              </div>
            )}
            {r.official_answer && (
              <div>
                <span className="provas-rotulo">Gabarito</span>
                <Tex fonte={r.official_answer} />
              </div>
            )}
          </div>
          {r.first_error && r.status !== "sem_erros" && (
            <div className="provas-erro">
              <span className="provas-rotulo">Primeiro erro{r.error_type && r.error_type !== "nenhum" ? ` (${r.error_type})` : ""}</span>
              <Tex fonte={r.first_error} />
            </div>
          )}
          {r.explanation && (
            <p className="provas-texto">
              <strong>Para o professor:</strong> {r.explanation}
            </p>
          )}
          {r.hint && r.status !== "sem_erros" && (
            <p className="provas-texto provas-dica">
              <strong>Dica para o aluno:</strong> {r.hint}
            </p>
          )}
          {r.ia_remark?.explanation && (
            <p className="provas-texto">
              <strong>Observação (a IA desconfiou, mas o verificador confirmou a resposta):</strong> {r.ia_remark.explanation}
            </p>
          )}
          {verificacoes.length > 0 && (
            <details className="provas-verificacoes" open={(r.guards ?? []).length > 0}>
              <summary>Verificações automáticas</summary>
              <ul>
                {(r.cas ?? []).map((c, i) => (
                  <li key={`c${i}`}>
                    Verificador {CAS[c.result] ?? c.result}: <Tex fonte={c.official} />
                    {c.why ? ` (${c.why})` : ""}
                  </li>
                ))}
                {(r.rereads ?? []).map((x, i) => (
                  <li key={`r${i}`}>
                    Releitura: <Tex fonte={x.antes} /> → <Tex fonte={x.depois} />
                  </li>
                ))}
                {(r.guards ?? []).map((g, i) => (
                  <li key={`g${i}`}>Proteção: {g}</li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </article>
  );
}

function Resultado({ out, pontuacao, folhas }: { out: ResultadoRevisao; pontuacao: boolean; folhas: Pagina[] }) {
  const todos = Object.values(out.results).flat();
  if (!todos.length) return <div className="provas-painel">Nenhuma questão foi revista. Confira se os dois arquivos são da mesma prova.</div>;
  const conta = (s: string) => todos.filter((r) => r.status === s).length;
  const chamadas = Object.values(out.stats.calls).reduce((a, b) => a + b, 0);
  return (
    <>
      <section className="provas-painel">
        <h2>Resumo</h2>
        <div className="provas-chips">
          {["com_erros", "verificar", "incompleto", "sem_erros", "nao_feito"].map((s) =>
            conta(s) ? (
              <span key={s} className={`provas-chip provas-chip--${STATUS[s]![1]}`}>
                {conta(s)} {STATUS[s]![0]}
              </span>
            ) : null,
          )}
        </div>
        <p className="provas-custo">
          {chamadas} chamadas ao modelo · {out.stats.completion_tokens} tokens gerados · {Math.round(out.stats.wall)} s no total
        </p>
        <p className="provas-legal">
          "Sem erros encontrados" quer dizer que a resposta final e os passos principais foram conferidos, não que a resolução está garantida:
          um deslize num passo intermediário que não muda a resposta pode passar. "Com erros" é uma suspeita para o professor conferir na folha.
        </p>
        {pontuacao && (
          <p className="provas-legal">
            Pontuações sugeridas são pré-correção sem efeito avaliativo: o professor lê a resolução inteira e decide cada item (Resolução CNE/CP
            nº 1/2026, art. 40 §4).
          </p>
        )}
      </section>
      {Object.entries(out.results).map(([q, itens]) => (
        <section key={q} className="provas-painel">
          <h2>
            Questão {q}
            {out.specs[q] && <small> · páginas do aluno {out.specs[q][1].join(", ")}</small>}
          </h2>
          {itens.map((r, i) => (
            <CartaoItem key={i} r={r} pontuacao={pontuacao} />
          ))}
          {(out.specs[q]?.[1] ?? []).map((n) =>
            folhas[n - 1] ? (
              <details key={n} className="provas-folha">
                <summary>Ver a folha do aluno (página {n})</summary>
                <img src={folhas[n - 1]!.imagem} alt={`Página ${n} da resolução do aluno`} loading="lazy" />
              </details>
            ) : null,
          )}
        </section>
      ))}
    </>
  );
}

export default function ProvasPage() {
  const [senha, setSenha] = useState(() => sessionStorage.getItem(CHAVE_SENHA) ?? "");
  const [gabarito, setGabarito] = useState<File[]>([]);
  const [aluno, setAluno] = useState<File[]>([]);
  const [modo, setModo] = useState<Modo>("hibrido");
  const [pontuacao, setPontuacao] = useState(false);
  const [rodando, setRodando] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [previas, setPrevias] = useState<Record<string, { estagio: string; itens: ItemRevisado[] }>>({});
  const [resultado, setResultado] = useState<ResultadoRevisao | null>(null);
  // As páginas do aluno ficam só neste aparelho, para o professor conferir a folha ao lado do resultado.
  const [folhas, setFolhas] = useState<Pagina[]>([]);
  const [erro, setErro] = useState("");
  const [inicio, setInicio] = useState<number | null>(null);
  const [agora, setAgora] = useState(Date.now());
  const trabalhador = useRef<Worker | null>(null);

  useEffect(() => () => trabalhador.current?.terminate(), []);
  useEffect(() => {
    if (!rodando) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [rodando]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (rodando) return;
    setErro("");
    setResultado(null);
    setPrevias({});
    setLog([]);
    if (!senha.trim()) return setErro("Digite a senha da correção de provas.");
    if (!gabarito.length || !aluno.length) return setErro("Escolha o gabarito e a resolução do aluno.");
    sessionStorage.setItem(CHAVE_SENHA, senha.trim());
    setRodando(true);
    setInicio(Date.now());
    try {
      setLog(["Preparando as páginas neste aparelho..."]);
      const [paginasGabarito, paginasAluno] = [await prepararPaginas(gabarito), await prepararPaginas(aluno)];
      setFolhas(paginasAluno);
      setLog((l) => [...l, `Gabarito: ${paginasGabarito.length} página(s). Aluno: ${paginasAluno.length} página(s).`]);
      trabalhador.current ??= new Worker(new URL("./provasWorker.ts", import.meta.url), { type: "module" });
      const w = trabalhador.current;
      await new Promise<void>((ok) => {
        w.onmessage = ({ data }: MessageEvent<MensagemTrabalhador>) => {
          if (data.tipo === "log") setLog((l) => [...l, data.texto]);
          else if (data.tipo === "previa") setPrevias((p) => ({ ...p, [data.q]: { estagio: data.estagio, itens: data.itens } }));
          else if (data.tipo === "pronto") {
            setResultado(data.resultado);
            ok();
          } else {
            setErro(data.texto);
            ok();
          }
        };
        w.postMessage({ gabarito: paginasGabarito, aluno: paginasAluno, pontuacao, modo, senha: senha.trim() });
      });
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Não deu para preparar os arquivos.");
    } finally {
      setRodando(false);
    }
  };

  const limpar = () => {
    setResultado(null);
    setPrevias({});
    setLog([]);
    setGabarito([]);
    setAluno([]);
    setFolhas([]);
    setErro("");
  };

  const segundos = inicio ? Math.round((agora - inicio) / 1000) : 0;

  return (
    <main className="provas-pagina">
      <p className="provas-sobretitulo">Para professores</p>
      <h1>Pré-correção de provas</h1>
      <p className="provas-lead">
        A IA lê a resolução manuscrita, aponta erros, falhas de lógica e trechos a verificar, com uma dica para o aluno. Ela não dá nota: a avaliação
        é sempre do professor.
      </p>
      <p className="provas-aviso">
        Os arquivos são preparados neste aparelho e não ficam guardados em servidor. As páginas vão a um modelo de IA de fora (por um provedor que não
        guarda nem treina com os pedidos) para a leitura e a revisão.
      </p>

      <form className="provas-painel provas-form" onSubmit={enviar}>
        <label>
          Senha da correção de provas
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" disabled={rodando} />
        </label>
        <div className="provas-arquivos">
          <label className="provas-arquivo">
            <span>Gabarito</span>
            <small>PDF com enunciado e solução, ou fotos</small>
            <input
              type="file"
              accept="application/pdf,image/*"
              multiple
              disabled={rodando}
              onChange={(e) => setGabarito(Array.from(e.target.files ?? []))}
            />
            <em>{gabarito.length ? gabarito.map((f) => f.name).join(", ") : "nenhum arquivo"}</em>
          </label>
          <label className="provas-arquivo">
            <span>Resolução do aluno</span>
            <small>PDF escaneado, ou fotos das páginas em ordem</small>
            <input
              type="file"
              accept="application/pdf,image/*"
              multiple
              disabled={rodando}
              onChange={(e) => setAluno(Array.from(e.target.files ?? []))}
            />
            <em>{aluno.length ? aluno.map((f) => f.name).join(", ") : "nenhum arquivo"}</em>
          </label>
        </div>
        <div className="provas-opcoes">
          <label>
            Modo
            <select value={modo} onChange={(e) => setModo(e.target.value as Modo)} disabled={rodando}>
              <option value="hibrido">Olimpíada (raciocínio longo e proteções)</option>
              <option value="cascata">Matemática escolar (verificador primeiro)</option>
            </select>
          </label>
          <label className="provas-marcar">
            <input type="checkbox" checked={pontuacao} onChange={(e) => setPontuacao(e.target.checked)} disabled={rodando} />
            Sugerir pontuação ao professor (pré-correção, sem efeito avaliativo)
          </label>
        </div>
        <p className="provas-ajuda">Até {MAX_PAGINAS} páginas por arquivo. Uma prova leva cerca de um minuto por questão.</p>
        <div className="provas-acoes">
          <button className="escola-botao" type="submit" disabled={rodando}>
            {rodando ? "Corrigindo..." : "Pré-corrigir"}
          </button>
          {(resultado || log.length > 0) && !rodando && (
            <button className="escola-botao escola-botao--secundario" type="button" onClick={limpar}>
              Limpar esta correção
            </button>
          )}
        </div>
        {erro && (
          <p className="provas-falha" role="alert">
            {erro}
          </p>
        )}
      </form>

      {log.length > 0 && (
        <section className="provas-painel" aria-live="polite">
          <div className="provas-andamento">
            <h2>Andamento</h2>
            {rodando && <span>{segundos} s</span>}
          </div>
          <ol className="provas-log">
            {log.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ol>
        </section>
      )}

      {!resultado &&
        Object.entries(previas).map(([q, p]) => (
          <section key={q} className="provas-painel provas-previa">
            <h2>
              Questão {q} <small>· prévia ({p.estagio})</small>
            </h2>
            {p.itens.map((r, i) => (
              <CartaoItem key={i} r={r} pontuacao={pontuacao} />
            ))}
          </section>
        ))}

      {resultado && <Resultado out={resultado} pontuacao={pontuacao} folhas={folhas} />}
    </main>
  );
}
