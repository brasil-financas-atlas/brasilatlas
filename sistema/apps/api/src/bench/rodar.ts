/*
 * Atlas Bench: roda as tarefas de dica e de leitura num provedor e grava o resultado com tokens, custo e tempo.
 * Usa os mesmos módulos do site (src/ia), então mede o que o aluno veria.
 *
 *   npx tsx src/bench/rodar.ts openrouter:qwen/qwen3.6-35b-a3b            (chave em OPENROUTER_KEY ou BENCH_CHAVE_ARQUIVO)
 *   npx tsx src/bench/rodar.ts claude:claude-haiku-5-5                     (chave em ANTHROPIC_API_KEY)
 *   opções: --so dicas|leitura   --limite N (primeiros N casos de cada tarefa)
 *
 * Dados em sistema/bench/dados (gerados pelos scripts de sistema/bench); resultado em sistema/bench/resultados.
 * Nenhum dado de aluno: os casos são sintéticos.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { geradorClaude } from "../ia/dica-claude.js";
import { geradorProprio, motivoRecusa, type GeradorDica, type PedidoDica } from "../ia/dica-gerada.js";
import { leitorDeLetra, modeloProprio, type ContextoLeitura, type LeitorDeLetra } from "../ia/leitura.js";
import { modeloClaude } from "../ia/leitura-claude.js";
import type { TipoErro } from "../dicas-prontas.js";

const AQUI = dirname(fileURLToPath(import.meta.url));
const DADOS = resolve(AQUI, "../../../../bench/dados");
const RESULTADOS = resolve(AQUI, "../../../../bench/resultados");

/** US$ por milhão de tokens (entrada, saída). Modelos fora da lista contam como custo desconhecido. */
export const PRECOS: Record<string, readonly [number, number]> = {
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-sonnet-5-5": [2, 10],
  "claude-opus-5-5": [4, 20],
  "qwen/qwen3.6-35b-a3b": [0.1, 0.9],
};

export interface Uso {
  entrada: number;
  saida: number;
}

export interface Provedor {
  nome: string;
  modelo: string;
  dica: GeradorDica;
  leitor: LeitorDeLetra;
  uso: Uso;
}

export function custo(modelo: string, u: Uso): number | null {
  if (modelo.endsWith(":free")) return 0;
  const p = PRECOS[modelo];
  return p ? (u.entrada * p[0] + u.saida * p[1]) / 1e6 : null;
}

export function criarProvedor(spec: string, chaveOpenRouter?: string): Provedor {
  const [tipo, ...resto] = spec.split(":");
  const modelo = resto.join(":");
  const uso: Uso = { entrada: 0, saida: 0 };
  const somar = (u: Uso) => {
    uso.entrada += u.entrada;
    uso.saida += u.saida;
  };
  if (tipo === "claude") {
    const g = geradorClaude(modelo);
    const dica: GeradorDica = {
      ...(g.prazoMs ? { prazoMs: g.prazoMs } : {}),
      async gerar(p, s) {
        const r = await g.gerar(p, s);
        if (r) somar({ entrada: r.tokensEntrada, saida: r.tokensSaida });
        return r;
      },
    };
    return { nome: spec, modelo, dica, leitor: leitorDeLetra(modeloClaude(modelo, undefined, somar)), uso };
  }
  if (tipo === "openrouter") {
    if (!chaveOpenRouter) throw new Error("falta a chave da OpenRouter (OPENROUTER_KEY ou BENCH_CHAVE_ARQUIVO)");
    const base = { url: "https://openrouter.ai/api/v1/chat/completions", chave: chaveOpenRouter, modelo, corpoExtra: { reasoning: { enabled: false } } };
    const g = geradorProprio({ ...base, maxTokens: 600 });
    const dica: GeradorDica = {
      ...(g.prazoMs ? { prazoMs: g.prazoMs } : {}),
      async gerar(p, s) {
        const r = await g.gerar(p, s);
        if (r) somar({ entrada: r.tokensEntrada, saida: r.tokensSaida });
        return r;
      },
    };
    return { nome: spec, modelo, dica, leitor: leitorDeLetra(modeloProprio({ ...base, maxTokens: 600, aoUsar: somar })), uso };
  }
  throw new Error(`provedor desconhecido: ${spec} (use openrouter:<modelo> ou claude:<modelo>)`);
}

// ---------------------------------------------------------------- leitura: comparação pelo sentido

/** Compara o sentido, não a grafia: tira espaços e delimitadores, troca \cdot por *, \frac{a}{b} por a/b, \sqrt{a} por sqrt(a). */
export function normalizarLeitura(s: string): string {
  let t = String(s);
  for (let i = 0; i < 3; i++) {
    t = t.replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)").replace(/\\sqrt\{([^{}]*)\}/g, "sqrt($1)");
  }
  t = t
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\(cdot|times)|·|×/g, "*")
    .replace(/\\left|\\right/g, "")
    .replace(/\^\{([^{}]*)\}/g, "^$1")
    .replace(/²/g, "^2")
    .replace(/\{,\}/g, ",")
    .replace(/[{}$\s]/g, "")
    .replace(/\./g, ",")
    .toLowerCase();
  // (a)/(b) com a ou b simples volta a a/b, para comparar com o gabarito escrito sem parênteses
  return t.replace(/\(([a-z0-9,]+)\)\/\(([a-z0-9,]+)\)/g, "$1/$2");
}

// ---------------------------------------------------------------- tarefas

interface CasoDica extends PedidoDica {
  id: string;
  modelo: string;
  gabarito: string;
}

const valoresDaLinha = (s: string) => (s.match(/\d+(?:,\d+)?/g) ?? []).map((n) => n.replace(",", "."));

export async function rodarDicas(p: Provedor, casos: CasoDica[]) {
  const saida = [];
  for (const c of casos) {
    const t0 = performance.now();
    let pergunta: string | null = null;
    let erro: string | null = null;
    try {
      const r = await p.dica.gerar(
        { enunciado: c.enunciado, linhas: c.linhas, linha: c.linha, tipoErro: c.tipoErro },
        AbortSignal.timeout(p.dica.prazoMs ?? 20_000),
      );
      pergunta = r?.pergunta ?? null;
    } catch (e) {
      erro = e instanceof Error ? e.message.slice(0, 120) : String(e);
    }
    const ms = Math.round(performance.now() - t0);
    const recusa = pergunta ? motivoRecusa(pergunta, { enunciado: c.enunciado, linhas: c.linhas, gabarito: c.gabarito }) : null;
    // Aponta para o lugar do erro? Aproximação barata: a pergunta cita um número da linha errada.
    const daLinha = valoresDaLinha(c.linhas[c.linha - 1] ?? "");
    const citaLinha = !!pergunta && daLinha.some((v) => valoresDaLinha(pergunta).includes(v));
    saida.push({ id: c.id, modelo: c.modelo, tipoErro: c.tipoErro, pergunta, erro, recusa, citaLinha, ms });
    process.stdout.write(pergunta && !recusa ? "." : recusa ? "r" : "x");
  }
  process.stdout.write("\n");
  return saida;
}

export interface CasoLeitura {
  arquivo: string;
  certo: string;
  enunciado?: string;
  linhasAnteriores?: string[];
}

export async function rodarLeitura(p: Provedor, casos: CasoLeitura[], usarContexto = false, tetoUsd = Infinity) {
  const saida = [];
  for (const c of casos) {
    const gastoAtual = custo(p.modelo, p.uso);
    if (gastoAtual !== null && gastoAtual >= tetoUsd) break;
    const png = new Uint8Array(readFileSync(join(DADOS, "leitura", c.arquivo)));
    const contexto: ContextoLeitura | undefined =
      usarContexto && (c.enunciado || c.linhasAnteriores?.length)
        ? {
            ...(c.enunciado ? { enunciado: c.enunciado } : {}),
            ...(c.linhasAnteriores?.length ? { linhasAnteriores: c.linhasAnteriores } : {}),
          }
        : undefined;
    const t0 = performance.now();
    let lido = "";
    let erro: string | null = null;
    try {
      lido = await p.leitor.lerLinha(png, 0, AbortSignal.timeout(30_000), contexto);
    } catch (e) {
      erro = e instanceof Error ? e.message.slice(0, 120) : String(e);
    }
    const certo = !erro && normalizarLeitura(lido) === normalizarLeitura(c.certo);
    saida.push({ arquivo: c.arquivo, esperado: c.certo, lido, certo, erro, ms: Math.round(performance.now() - t0) });
    process.stdout.write(certo ? "." : "x");
  }
  process.stdout.write("\n");
  return saida;
}

/** Roda as mesmas imagens sem contexto e com contexto (pronto para a fase 3 com TETO_USD). */
export async function rodarLeituraComparacao(p: Provedor, casos: CasoLeitura[], tetoUsd = Infinity) {
  const semContexto = await rodarLeitura(p, casos, false, tetoUsd);
  const comContexto = await rodarLeitura(p, casos, true, tetoUsd);
  return { semContexto, comContexto };
}

// ---------------------------------------------------------------- relatório

const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-");
const media = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

export function resumo(p: Provedor, dicas: Awaited<ReturnType<typeof rodarDicas>> | null, leitura: Awaited<ReturnType<typeof rodarLeitura>> | null) {
  const linhas = [`# Atlas Bench: ${p.nome}`, "", `Data: ${new Date().toISOString().slice(0, 10)}`, ""];
  if (dicas) {
    const geradas = dicas.filter((d) => d.pergunta);
    const aceitas = geradas.filter((d) => !d.recusa);
    const motivos: Record<string, number> = {};
    for (const d of geradas) if (d.recusa) motivos[d.recusa] = (motivos[d.recusa] ?? 0) + 1;
    linhas.push(
      "## Dicas",
      "",
      "| Medida | Valor |",
      "| --- | --- |",
      `| Casos | ${dicas.length} |`,
      `| Dica gerada | ${pct(geradas.length, dicas.length)} |`,
      `| Aceita pelo filtro (chega ao aluno) | ${pct(aceitas.length, dicas.length)} |`,
      `| Recusada por entregar o gabarito | ${geradas.filter((d) => d.recusa === "gabarito").length} |`,
      `| Cita um número da linha errada | ${pct(aceitas.filter((d) => d.citaLinha).length, aceitas.length)} das aceitas |`,
      `| Tempo médio | ${media(dicas.map((d) => d.ms))} ms |`,
      "",
      `Motivos de recusa: ${Object.entries(motivos).map(([k, v]) => `${k} ${v}`).join(", ") || "nenhum"}.`,
      "",
    );
  }
  if (leitura) {
    linhas.push(
      "## Leitura",
      "",
      "| Medida | Valor |",
      "| --- | --- |",
      `| Linhas | ${leitura.length} |`,
      `| Lidas certas | ${pct(leitura.filter((l) => l.certo).length, leitura.length)} |`,
      `| Falhas do provedor | ${leitura.filter((l) => l.erro).length} |`,
      `| Tempo médio | ${media(leitura.map((l) => l.ms))} ms |`,
      "",
      "Erradas:",
      "",
      ...leitura.filter((l) => !l.certo).map((l) => `- ${l.arquivo}: esperado \`${l.esperado}\`, lido \`${l.erro ?? l.lido}\``),
      "",
    );
  }
  const c = custo(p.modelo, p.uso);
  linhas.push("## Custo", "", `${p.uso.entrada} tokens lidos, ${p.uso.saida} gerados; ${c === null ? "preço do modelo desconhecido" : `US$ ${c.toFixed(4)}`}.`, "");
  return linhas.join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const spec = args.find((a) => !a.startsWith("--"));
  if (!spec) throw new Error("diga o provedor: openrouter:<modelo> ou claude:<modelo>");
  const so = args.includes("--so") ? args[args.indexOf("--so") + 1] : null;
  const limite = args.includes("--limite") ? Number(args[args.indexOf("--limite") + 1]) : Infinity;
  const chave = process.env.OPENROUTER_KEY ?? (process.env.BENCH_CHAVE_ARQUIVO ? readFileSync(process.env.BENCH_CHAVE_ARQUIVO, "utf-8").trim() : undefined);
  const p = criarProvedor(spec, chave);

  const casosDica = (JSON.parse(readFileSync(join(DADOS, "dicas.json"), "utf-8")) as (Omit<CasoDica, "tipoErro"> & { tipo_erro: string })[])
    .map((c) => ({
      ...c,
      tipoErro: (c.tipo_erro === "nao_confere" ? "interpretacao" : ["raiz_falsa", "faltou_solucao"].includes(c.tipo_erro) ? null : c.tipo_erro) as TipoErro | null,
    }))
    .slice(0, limite);
  const casosLeituraBase = (JSON.parse(readFileSync(join(DADOS, "leitura", "gabarito.json"), "utf-8")) as CasoLeitura[]).slice(0, limite);
  const contextosMapa = JSON.parse(readFileSync(join(DADOS, "leitura", "contextos.json"), "utf-8")) as Record<string, ContextoLeitura>;
  const casosLeitura: CasoLeitura[] = casosLeituraBase.map((c) => ({ ...c, ...(contextosMapa[c.arquivo] ?? {}) }));
  const tetoUsd = process.env.TETO_USD ? Number(process.env.TETO_USD) : Infinity;

  console.log(`Atlas Bench com ${spec}`);
  const dicas = so && so !== "dicas" ? null : await rodarDicas(p, casosDica);
  const comparacao = so === "leitura-contexto" ? await rodarLeituraComparacao(p, casosLeitura, tetoUsd) : null;
  const leitura = so && so !== "leitura" ? null : await rodarLeitura(p, casosLeitura, args.includes("--com-contexto"), tetoUsd);

  const pasta = join(RESULTADOS, `${new Date().toISOString().slice(0, 10)}-${spec.replace(/[^a-z0-9.-]+/gi, "_")}`);
  mkdirSync(pasta, { recursive: true });
  if (dicas) writeFileSync(join(pasta, "dicas.json"), JSON.stringify(dicas, null, 1));
  if (leitura) writeFileSync(join(pasta, "leitura.json"), JSON.stringify(leitura, null, 1));
  if (comparacao) writeFileSync(join(pasta, "leitura-contexto.json"), JSON.stringify(comparacao, null, 1));
  const texto = resumo(p, dicas, leitura);
  writeFileSync(join(pasta, "resumo.md"), texto);
  console.log(`\n${texto}\nResultado em ${pasta}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
