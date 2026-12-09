/// <reference lib="webworker" />
/* Trabalhador em segundo plano que roda o verificador simbólico (SymPy) no navegador
   pelo Pyodide. Fica fora da linha principal para a tela não travar enquanto confere. */
import codigoCas from "./cas.py?raw";
import { urlPyodide } from "../../pyodide";
import type { Pedido, Resposta, Resultado } from "./tipos";

declare const self: DedicatedWorkerGlobalScope;

// Servido do próprio site (/pyodide/<versao>/), com a mesma versão do SymPy (1.14.0) usada em test_cas.py.
const PYODIDE = urlPyodide(self.location.origin);

interface Pyodide {
  loadPackage(nomes: string[]): Promise<unknown>;
  runPython(codigo: string): unknown;
  FS: { writeFile(caminho: string, conteudo: string): void };
  globals: { set(nome: string, valor: unknown): void };
}

let pronto: Promise<Pyodide> | null = null;

async function preparar(): Promise<Pyodide> {
  const modulo = (await import(/* @vite-ignore */ `${PYODIDE}pyodide.mjs`)) as {
    loadPyodide(opcoes: { indexURL: string }): Promise<Pyodide>;
  };
  const pyodide = await modulo.loadPyodide({ indexURL: PYODIDE });
  await pyodide.loadPackage(["sympy"]);
  pyodide.FS.writeFile("/home/pyodide/cas.py", codigoCas);
  pyodide.runPython('import sys, json\nsys.path.insert(0, "/home/pyodide")\nimport cas');
  return pyodide;
}

function responder(resposta: Resposta) {
  self.postMessage(resposta);
}

self.onmessage = async ({ data }: MessageEvent<Pedido>) => {
  try {
    pronto = pronto ?? preparar();
    const pyodide = await pronto;
    if (data.tipo === "preparar") {
      responder({ id: data.id, ok: true });
      return;
    }
    pyodide.globals.set("entrada_json", JSON.stringify({ linhas: data.linhas, gabarito: data.gabarito, enunciado: data.enunciado }));
    const saida = pyodide.runPython(
      'e = json.loads(entrada_json)\njson.dumps(cas.verificar(e["linhas"], e["gabarito"], e.get("enunciado")), default=str)',
    );
    responder({ id: data.id, ok: true, resultado: JSON.parse(String(saida)) as Resultado });
  } catch (erro) {
    if (data.tipo === "preparar") pronto = null; // permite tentar de novo (por exemplo, voltou a internet)
    const texto = erro instanceof Error ? erro.message : String(erro);
    responder({ id: data.id, ok: false, erro: texto.slice(0, 300) });
  }
};
