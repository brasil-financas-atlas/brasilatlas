import { useEffect, useRef, useState, type FormEvent } from "react";
import { carregarKatex } from "../katex";
import { MAX_PAGINAS, prepararPaginas } from "./paginas";
import { executarNoTrabalhador } from "./executarTrabalhador";
import ProvaRapida from "./ProvaRapida";
import type { ItemRevisado, Modo, Pagina, ResultadoRevisao } from "./tipos";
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
  limit_equivalent: "equivalente no limite",
  mismatch: "difere",
  missing: "ausente",
  unknown: "não decidido",
};
const ESTAGIOS: Record<string, string> = {
  cas: "verificador matemático",
  rapida: "leitura rápida",
  final: "revisão final",
};
const TIPOS_ERRO: Record<string, string> = {
  algebrico: "algébrico",
  "algébrico": "algébrico",
  logico: "lógico",
  "lógico": "lógico",
  conceitual: "conceitual",
  montagem: "montagem",
  aritmetico: "aritmético",
  "aritmético": "aritmético",
  calculo: "cálculo",
  "cálculo": "cálculo",
};
const FONTES: Record<string, string> = {
  cas: "verificador matemático",
  ia: "inteligência artificial",
  "ia rápida": "inteligência artificial (leitura rápida)",
  "ia rápida (só o item)": "inteligência artificial (leitura rápida)",
  "ia confirmada (raciocínio longo + imagem)": "inteligência artificial (revisão aprofundada)",
  "ia confirmação (raciocínio longo + imagem)": "inteligência artificial (revisão aprofundada)",
  "ia (1 chamada por questão, raciocínio longo)": "inteligência artificial (revisão aprofundada)",
  "ia (resposta rápida, sem raciocínio)": "inteligência artificial (leitura rápida)",
  "ia (segunda opinião sobre o trecho acusado)": "inteligência artificial (segunda opinião)",
  "ia (resposta a partir do raciocínio cortado)": "inteligência artificial (revisão parcial)",
  estrutura: "estrutura da prova",
};

export function simplificarTermosTecnicos(texto: string): string {
  return texto
    .replace(/\bde leitura \(OCR\)/gi, "de leitura automática")
    .replace(/\bmodelo de OCR\b/gi, "leitor automático")
    .replace(/\(OCR\)/gi, "(leitura automática)")
    .replace(/\bse o OCR\b/g, "se a leitura automática")
    .replace(/\bO OCR\b/g, "A leitura automática")
    .replace(/\bo OCR\b/g, "a leitura automática")
    .replace(/\bpelo OCR\b/gi, "pela leitura automática")
    .replace(/\bdo OCR\b/gi, "da leitura automática")
    .replace(/\bno OCR\b/gi, "na leitura automática")
    .replace(/\bOCR\b/g, "leitura automática")
    .replace(/\bCAS:\s*[A-Za-z_][A-Za-z0-9_]*(?:Error|Exception)\b/g, "verificador matemático não conseguiu interpretar")
    .replace(/^CAS:/, "Verificador matemático:")
    .replace(/\bCAS:/g, "verificador matemático:")
    .replace(/\bO CAS\b/g, "O verificador matemático")
    .replace(/\bo CAS\b/g, "o verificador matemático")
    .replace(/\bpelo CAS\b/gi, "pelo verificador matemático")
    .replace(/\bdo CAS\b/gi, "do verificador matemático")
    .replace(/\bno CAS\b/gi, "no verificador matemático")
    .replace(/\bCAS\b/g, "verificador matemático");
}

export function nomeDoTipoErro(tipo?: string | null): string | null {
  const limpo = (tipo ?? "").trim();
  if (!limpo) return null;
  const chave = limpo.toLowerCase();
  if (chave === "nenhum") return null;
  return TIPOS_ERRO[chave] ?? limpo;
}

export function nomeDaFonte(source?: string | null): string {
  const limpo = (source ?? "").trim();
  if (!limpo) return "inteligência artificial";
  return FONTES[limpo.toLowerCase()] ?? simplificarTermosTecnicos(limpo);
}

export function nomeDoEstagio(estagio?: string | null): string {
  const limpo = (estagio ?? "").trim();
  if (!limpo) return "";
  return ESTAGIOS[limpo.toLowerCase()] ?? simplificarTermosTecnicos(limpo);
}

export function textoVolumeIA(tokens: number): string {
  if (!tokens || tokens <= 0) return "sem texto gerado pela IA";
  const palavras = Math.max(1, Math.round(tokens * 0.75));
  return `cerca de ${palavras.toLocaleString("pt-BR")} ${palavras === 1 ? "palavra gerada" : "palavras geradas"}`;
}

const CHAVE_SENHA = "atlas-provas:senha";

function Tex({ fonte }: { fonte: string }) {
  const limpo = String(fonte).trim().replace(/^\$+|\$+$/g, "");
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let ativo = true;
    void carregarKatex().then((katex) => {
      if (!ativo) return;
      setHtml(katex.renderToString(limpo, { throwOnError: false, trust: false, strict: "ignore" }));
    });
    return () => {
      ativo = false;
    };
  }, [limpo]);
  if (html === null) return <span className="provas-tex">{limpo}</span>;
  return <span className="provas-tex" dangerouslySetInnerHTML={{ __html: html }} />;
}

function CartaoItem({ r }: { r: ItemRevisado }) {
  const [rotulo0, classe] = STATUS[r.status] ?? [r.status, "neutro"];
  const rotulo =
    r.status === "verificar" && r.revisar
      ? ({ leitura: "verificar leitura", resposta: "verificar resposta final" } as Record<string, string>)[r.revisar] ?? "verificar raciocínio"
      : rotulo0;
  const tipoErro = nomeDoTipoErro(r.error_type);
  const verificacoes = [...(r.cas ?? []), ...(r.rereads ?? []), ...(r.guards ?? [])];
  return (
    <article className={`provas-item provas-item--${classe}`}>
      <div className="provas-item__cabeca">
        <strong>({r.item})</strong>
        <span className={`provas-chip provas-chip--${classe}`}>{rotulo}</span>
        <span className="provas-fonte">decidido por: {nomeDaFonte(r.source)}</span>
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
              <span className="provas-rotulo">Primeiro erro{tipoErro ? ` (${tipoErro})` : ""}</span>
              <Tex fonte={r.first_error} />
            </div>
          )}
          {r.explanation && (
            <p className="provas-texto">
              <strong>Para o professor:</strong> {simplificarTermosTecnicos(r.explanation)}
            </p>
          )}
          {r.hint && r.status !== "sem_erros" && (
            <p className="provas-texto provas-dica">
              <strong>Dica para o aluno:</strong> {r.hint}
            </p>
          )}
          {r.ia_remark?.explanation && (
            <p className="provas-texto">
              <strong>Observação (a IA desconfiou, mas o verificador confirmou a resposta):</strong>{" "}
              {simplificarTermosTecnicos(r.ia_remark.explanation)}
            </p>
          )}
          {verificacoes.length > 0 && (
            <details className="provas-verificacoes" open={(r.guards ?? []).length > 0}>
              <summary>Verificações automáticas</summary>
              <ul>
                {(r.cas ?? []).map((c, i) => (
                  <li key={`c${i}`}>
                    Verificador {CAS[c.result] ?? c.result}: <Tex fonte={c.official} />
                    {c.why ? ` (${simplificarTermosTecnicos(c.why)})` : ""}
                  </li>
                ))}
                {(r.rereads ?? []).map((x, i) => (
                  <li key={`r${i}`}>
                    Releitura: <Tex fonte={x.antes} /> → <Tex fonte={x.depois} />
                  </li>
                ))}
                {(r.guards ?? []).map((g, i) => (
                  <li key={`g${i}`}>Proteção: {simplificarTermosTecnicos(g)}</li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </article>
  );
}

function Resultado({ out, folhas }: { out: ResultadoRevisao; folhas: Pagina[] }) {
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
          {chamadas} {chamadas === 1 ? "consulta" : "consultas"} à inteligência artificial · {textoVolumeIA(out.stats.completion_tokens)} · {Math.round(out.stats.wall)} s no total
        </p>
        <p className="provas-legal">
          "Sem erros encontrados" quer dizer que a resposta final e os passos principais foram conferidos, não que a resolução está garantida:
          um deslize num passo intermediário que não muda a resposta pode passar. "Com erros" é uma suspeita para o professor conferir na folha.
        </p>
      </section>
      {Object.entries(out.results).map(([q, itens]) => (
        <section key={q} className="provas-painel">
          <h2>
            Questão {q}
            {out.specs[q] && <small> · páginas do aluno {out.specs[q][1].join(", ")}</small>}
          </h2>
          {itens.map((r, i) => (
            <CartaoItem key={i} r={r} />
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
  const [rodando, setRodando] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [previas, setPrevias] = useState<Record<string, { estagio: string; itens: ItemRevisado[] }>>({});
  const [resultado, setResultado] = useState<ResultadoRevisao | null>(null);
  // As páginas do aluno ficam só neste aparelho, para o professor conferir a folha ao lado do resultado.
  const [folhas, setFolhas] = useState<Pagina[]>([]);
  const [erro, setErro] = useState("");
  const [erroCampo, setErroCampo] = useState<"senha" | "gabarito" | "aluno" | null>(null);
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
    setErroCampo(null);
    setResultado(null);
    setPrevias({});
    setLog([]);
    if (!senha.trim()) {
      setErro("Digite a senha da correção de provas.");
      setErroCampo("senha");
      requestAnimationFrame(() => document.getElementById("provas-senha")?.focus());
      return;
    }
    if (!gabarito.length) {
      setErro("Escolha o gabarito e a resolução do aluno.");
      setErroCampo("gabarito");
      requestAnimationFrame(() => document.getElementById("provas-gabarito")?.focus());
      return;
    }
    if (!aluno.length) {
      setErro("Escolha o gabarito e a resolução do aluno.");
      setErroCampo("aluno");
      requestAnimationFrame(() => document.getElementById("provas-aluno")?.focus());
      return;
    }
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
      await executarNoTrabalhador(
        w,
        { gabarito: paginasGabarito, aluno: paginasAluno, modo, senha: senha.trim() },
        {
          aoLog: (texto) => setLog((l) => [...l, texto]),
          aoPrevia: (q, estagio, itens) => setPrevias((p) => ({ ...p, [q]: { estagio, itens } })),
          aoPronto: (res) => setResultado(res),
          aoErro: (texto) => setErro(texto),
          aoFalhaFatal: () => {
            if (trabalhador.current === w) trabalhador.current = null;
          },
        },
      );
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
    setErroCampo(null);
  };

  const segundos = inicio ? Math.round((agora - inicio) / 1000) : 0;

  return (
    <main className="provas-pagina">
      <p className="provas-sobretitulo">Para professores</p>
      <h1>Pré-correção de provas</h1>
      <p className="provas-lead">
        A inteligência artificial (IA) lê a resolução manuscrita, aponta erros, falhas de lógica e trechos a verificar, com uma dica para o aluno. Ela não dá nota: a avaliação
        é sempre do professor.
      </p>
      <p className="provas-aviso">
        Os arquivos são preparados neste aparelho e não ficam guardados em servidor. As páginas vão a um modelo de inteligência artificial de fora (por um provedor que não
        guarda nem treina com os pedidos) para a leitura e a revisão.
      </p>

      <form className="provas-painel provas-form" onSubmit={enviar}>
        <label>
          Senha da correção de provas
          <input
            id="provas-senha"
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="current-password"
            disabled={rodando}
            aria-invalid={erroCampo === "senha" ? true : undefined}
            aria-describedby={erroCampo === "senha" ? "provas-erro" : undefined}
          />
        </label>
        <div className="provas-arquivos">
          <label className="provas-arquivo">
            <span>Gabarito</span>
            <small>Arquivo PDF com enunciado e solução, ou fotos</small>
            <input
              id="provas-gabarito"
              type="file"
              accept="application/pdf,image/*"
              multiple
              disabled={rodando}
              onChange={(e) => setGabarito(Array.from(e.target.files ?? []))}
              aria-invalid={erroCampo === "gabarito" ? true : undefined}
              aria-describedby={erroCampo === "gabarito" ? "provas-erro" : undefined}
            />
            <em>{gabarito.length ? gabarito.map((f) => f.name).join(", ") : "nenhum arquivo"}</em>
          </label>
          <label className="provas-arquivo">
            <span>Resolução do aluno</span>
            <small>Arquivo PDF escaneado, ou fotos das páginas em ordem</small>
            <input
              id="provas-aluno"
              type="file"
              accept="application/pdf,image/*"
              multiple
              disabled={rodando}
              onChange={(e) => setAluno(Array.from(e.target.files ?? []))}
              aria-invalid={erroCampo === "aluno" ? true : undefined}
              aria-describedby={erroCampo === "aluno" ? "provas-erro" : undefined}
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
          <p id="provas-erro" className="provas-falha" role="alert">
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
              <li key={i}>{simplificarTermosTecnicos(l)}</li>
            ))}
          </ol>
        </section>
      )}

      {!resultado &&
        Object.entries(previas).map(([q, p]) => (
          <section key={q} className="provas-painel provas-previa">
            <h2>
              Questão {q} <small>· prévia ({nomeDoEstagio(p.estagio)})</small>
            </h2>
            {p.itens.map((r, i) => (
              <CartaoItem key={i} r={r} />
            ))}
          </section>
        ))}

      {resultado && <Resultado out={resultado} folhas={folhas} />}

      <ProvaRapida />
    </main>
  );
}
