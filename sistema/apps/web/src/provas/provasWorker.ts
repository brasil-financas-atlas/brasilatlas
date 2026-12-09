/// <reference lib="webworker" />
/* Trabalhador que roda a pré-correção de provas do protótipo Atlas Ink no navegador (Pyodide), fora da
   linha principal. Cada chamada ao modelo é um pedido síncrono à rota /v1/provas/modelo do site
   (pedido síncrono é permitido num Web Worker; o pipeline do protótipo é síncrono). */
import ponte from "./py/ponte.py?raw";
import reviewExam from "./py/review_exam.py?raw";
import gradeExam from "./py/grade_exam.py?raw";
import llm from "./py/llm.py?raw";
import config from "./py/config.py?raw";
import dims from "./py/dims.py?raw";
import limits from "./py/limits.py?raw";
import ocrGuards from "./py/ocr_guards.py?raw";
import steps from "./py/steps.py?raw";
import { criarPreparador } from "./executarTrabalhador";
import type { MensagemTrabalhador, PedidoRevisao } from "./tipos";

declare const self: DedicatedWorkerGlobalScope;

// A mesma versão do Pyodide do caderno (SymPy 1.14).
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const PASTA = "/home/pyodide/provas";
const ARQUIVOS: Record<string, string> = {
  "ponte.py": ponte,
  "review_exam.py": reviewExam,
  "grade_exam.py": gradeExam,
  "llm.py": llm,
  "config.py": config,
  "dims.py": dims,
  "limits.py": limits,
  "ocr_guards.py": ocrGuards,
  "steps.py": steps,
};

interface Pyodide {
  loadPackage(nomes: string[]): Promise<unknown>;
  runPython(codigo: string): unknown;
  runPythonAsync(codigo: string): Promise<unknown>;
  FS: { writeFile(caminho: string, conteudo: string): void; mkdirTree(caminho: string): void };
  globals: { set(nome: string, valor: unknown): void };
}

const obterPyodide = criarPreparador(preparar);
let senha = "";

const enviar = (m: MensagemTrabalhador) => self.postMessage(m);

/** Chamada síncrona ao modelo pela rota do site; devolve o texto do streaming. */
function chamarModelo(corpo: string): string {
  const x = new XMLHttpRequest();
  x.open("POST", "/v1/provas/modelo", false);
  x.setRequestHeader("content-type", "application/json");
  x.setRequestHeader("x-senha", senha);
  x.send(corpo);
  if (x.status !== 200) {
    let titulo = `erro ${x.status}`;
    try {
      titulo = (JSON.parse(x.responseText) as { title?: string }).title ?? titulo;
    } catch {
      /* corpo sem JSON */
    }
    throw new Error(titulo);
  }
  return x.responseText;
}

async function preparar(): Promise<Pyodide> {
  enviar({ tipo: "log", texto: "Preparando o corretor neste aparelho (só demora na primeira vez)..." });
  const modulo = (await import(/* @vite-ignore */ `${PYODIDE}pyodide.mjs`)) as {
    loadPyodide(opcoes: { indexURL: string }): Promise<Pyodide>;
  };
  const pyodide = await modulo.loadPyodide({ indexURL: PYODIDE });
  await pyodide.loadPackage(["sympy", "micropip"]);
  // O leitor de LaTeX do SymPy (parse_latex) usa o ANTLR 4.11, como no protótipo.
  await pyodide.runPythonAsync('import micropip\nawait micropip.install("antlr4-python3-runtime==4.11.1")');
  pyodide.FS.mkdirTree(PASTA);
  for (const [nome, codigo] of Object.entries(ARQUIVOS)) pyodide.FS.writeFile(`${PASTA}/${nome}`, codigo);
  pyodide.globals.set("chamar_js", chamarModelo);
  pyodide.globals.set("log_js", (texto: string) => enviar({ tipo: "log", texto }));
  pyodide.globals.set("previa_js", (json: string) => {
    const p = JSON.parse(json) as { q: number | string; estagio: string; itens: [] };
    enviar({ tipo: "previa", q: String(p.q), estagio: p.estagio, itens: p.itens });
  });
  pyodide.runPython(`import sys\nsys.path.insert(0, "${PASTA}")\nimport ponte\nponte.chamar_modelo = chamar_js`);
  return pyodide;
}

self.onmessage = async ({ data }: MessageEvent<PedidoRevisao>) => {
  try {
    const pyodide = await obterPyodide();
    senha = data.senha;
    const { senha: _s, ...entrada } = data;
    pyodide.globals.set("entrada_json", JSON.stringify(entrada));
    const saida = pyodide.runPython("ponte.revisar(entrada_json, log_js, previa_js)");
    enviar({ tipo: "pronto", resultado: JSON.parse(String(saida)) });
  } catch (erro) {
    const texto = erro instanceof Error ? erro.message : String(erro);
    // A última linha do erro do Python é a que interessa ao professor.
    const linhas = texto.trim().split("\n");
    enviar({ tipo: "erro", texto: (linhas[linhas.length - 1] ?? texto).slice(0, 300) });
  }
};
