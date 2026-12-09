/// <reference lib="webworker" />
/* Trabalhador em segundo plano que roda o verificador simbólico (SymPy) no navegador
   pelo Pyodide. Fica fora da linha principal para a tela não travar enquanto confere. */
import codigoCas from "./cas.py?raw";
import { urlPyodide } from "../../pyodide";
import {
  calcularPorcentagemEtapa,
  PESO_NUCLEO_BYTES,
  PESO_PACOTES_BYTES,
  pesoEstimadoDoArquivo,
} from "./progresso";
import type { Pedido, ProgressoVerificador, Resposta, Resultado } from "./tipos";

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

function responder(resposta: Resposta) {
  self.postMessage(resposta);
}

async function preparar(): Promise<Pyodide> {
  let etapaAtual: ProgressoVerificador["etapa"] = "motor";
  let bytesEtapa = 0;
  let ultimaPct = -1;

  const emitirProgresso = (etapa: ProgressoVerificador["etapa"], fracao: number) => {
    const pct = Math.max(ultimaPct, calcularPorcentagemEtapa(etapa, fracao));
    if (pct === ultimaPct && etapa === etapaAtual) return;
    ultimaPct = pct;
    responder({ tipo: "progresso", progresso: { porcentagem: pct, etapa } });
  };

  emitirProgresso("motor", 0);

  const fetchOriginal = self.fetch.bind(self);
  const fetchComProgresso: typeof self.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const resposta = await fetchOriginal(input, init);
    if (!url.startsWith(PYODIDE) || !resposta.ok || !resposta.body) return resposta;

    const nomeArquivo = url.slice(PYODIDE.length).split("?")[0] ?? "";
    const comCompressao = !!resposta.headers.get("content-encoding");
    const headerLen = Number(resposta.headers.get("content-length") || 0);
    const esperado = !comCompressao && headerLen > 0 ? headerLen : pesoEstimadoDoArquivo(nomeArquivo);
    const totalEtapa = etapaAtual === "motor" ? PESO_NUCLEO_BYTES : PESO_PACOTES_BYTES;
    const etapaDestePedido = etapaAtual;
    const leitor = resposta.body.getReader();
    let lidosDesteArquivo = 0;

    const fluxo = new ReadableStream<Uint8Array>({
      async pull(controller) {
        const { done, value } = await leitor.read();
        if (done) {
          if (lidosDesteArquivo < esperado && etapaDestePedido === etapaAtual) {
            bytesEtapa += esperado - lidosDesteArquivo;
            emitirProgresso(etapaAtual, bytesEtapa / totalEtapa);
          }
          controller.close();
          return;
        }
        if (etapaDestePedido === etapaAtual) {
          const antes = Math.min(lidosDesteArquivo, esperado);
          lidosDesteArquivo += value.byteLength;
          const depois = Math.min(lidosDesteArquivo, esperado);
          if (depois > antes) {
            bytesEtapa += depois - antes;
            emitirProgresso(etapaAtual, bytesEtapa / totalEtapa);
          }
        }
        controller.enqueue(value);
      },
      cancel(motivo) {
        return leitor.cancel(motivo);
      },
    });

    const cabecalhos = new Headers(resposta.headers);
    if (comCompressao) {
      cabecalhos.delete("content-encoding");
      cabecalhos.delete("content-length");
    }
    return new Response(fluxo, {
      status: resposta.status,
      statusText: resposta.statusText,
      headers: cabecalhos,
    });
  };

  self.fetch = fetchComProgresso;
  try {
    const modulo = (await import(/* @vite-ignore */ `${PYODIDE}pyodide.mjs`)) as {
      loadPyodide(opcoes: { indexURL: string }): Promise<Pyodide>;
    };
    const pyodide = await modulo.loadPyodide({ indexURL: PYODIDE });

    etapaAtual = "pacotes";
    bytesEtapa = 0;
    emitirProgresso("pacotes", 0);
    await pyodide.loadPackage(["sympy"]);

    etapaAtual = "iniciando";
    emitirProgresso("iniciando", 0.5);
    pyodide.FS.writeFile("/home/pyodide/cas.py", codigoCas);
    pyodide.runPython('import sys, json\nsys.path.insert(0, "/home/pyodide")\nimport cas');
    emitirProgresso("iniciando", 1);
    return pyodide;
  } finally {
    self.fetch = fetchOriginal;
  }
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
