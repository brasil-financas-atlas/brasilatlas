import { useState, type DragEvent } from "react";
import Icone from "../caderno/Icone";
import { Faixa } from "./Faixa";
import { api, ErroServidor, type LinhaImportacao, type ResultadoImportacao } from "./api";
import { emDemonstracao, PLANILHA_EXEMPLO } from "./demonstracao";
import "./escola.css";

/*
 * Importação da planilha da secretaria (direção). Três passos: escolher o arquivo,
 * conferir a prévia (nada é gravado), confirmar. Linhas com erro nunca são gravadas.
 */

const mensagem = (falha: unknown) => (falha instanceof ErroServidor ? falha.message : "Algo deu errado. Tente de novo.");

const RESULTADO: Record<LinhaImportacao["resultado"], string> = {
  novo: "Novo",
  entra_na_turma: "Entra na turma",
  sem_mudanca: "Já cadastrado",
  erro: "Com erro",
};

/**
 * O Excel no Windows costuma salvar CSV na codificação antiga (Windows-1252), e o
 * navegador leria "João" como "Jo�o". Tenta UTF-8; se não servir, usa a antiga.
 */
async function lerArquivo(arquivo: File): Promise<string> {
  const bytes = await arquivo.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export default function ImportarPage() {
  const [csv, setCsv] = useState("");
  const [arquivo, setArquivo] = useState("");
  const [previa, setPrevia] = useState<ResultadoImportacao | null>(null);
  const [feito, setFeito] = useState<ResultadoImportacao | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [arrastando, setArrastando] = useState(false);

  const verPrevia = async (texto: string, nome: string) => {
    setErro("");
    setFeito(null);
    setCsv(texto);
    setArquivo(nome);
    setOcupado(true);
    try {
      setPrevia(await api.importar(texto, false));
    } catch (falha) {
      setPrevia(null);
      setErro(mensagem(falha));
    } finally {
      setOcupado(false);
    }
  };

  const escolher = async (lista: FileList | null) => {
    const f = lista?.[0];
    if (!f) return;
    if (f.size > 1_000_000) {
      setErro("O arquivo passa de 1 MB. Divida a planilha em partes menores.");
      return;
    }
    await verPrevia(await lerArquivo(f), f.name);
  };

  const soltar = async (e: DragEvent) => {
    e.preventDefault();
    setArrastando(false);
    await escolher(e.dataTransfer.files);
  };

  const confirmar = async () => {
    setOcupado(true);
    setErro("");
    try {
      setFeito(await api.importar(csv, true));
      setPrevia(null);
    } catch (falha) {
      setErro(mensagem(falha));
    } finally {
      setOcupado(false);
    }
  };

  const gravaveis = previa ? previa.resumo.novos + previa.resumo.entramNaTurma : 0;

  return (
    <main className="escola-pagina">
      <Faixa
        voltar={{ href: "#/escola", rotulo: "Turmas" }}
        sobretitulo="Alunos"
        titulo="Importar a planilha da secretaria"
        detalhe={<span>Nada é gravado antes de você conferir a prévia.</span>}
      />
      <p className="escola-ajuda">
        Uma planilha salva em CSV (valores separados por vírgula) com as colunas <strong>Nome</strong> e <strong>Turma</strong> (e, se tiver, <strong>Matrícula</strong>).
        No Excel: Arquivo, Salvar como, "CSV". No Google Planilhas: Arquivo, Fazer download, "CSV". As turmas precisam
        existir antes. Importar o mesmo arquivo de novo não duplica ninguém.
      </p>

      {!feito && (
        <label
          className={`escola-soltar surgir${arrastando ? " escola-soltar--ativa" : ""}`}
          style={{ marginTop: "1.25rem", position: "relative" }}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={soltar}
        >
          <Icone nome="enviar" tamanho={28} />
          <strong>{arquivo ? `Arquivo: ${arquivo}` : "Escolha o arquivo ou arraste para cá"}</strong>
          <span className="escola-ajuda">Planilha (CSV), até 2.000 alunos</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => escolher(e.target.files)}
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro ? "importar-erro" : undefined}
          />
        </label>
      )}

      {emDemonstracao() && !previa && !feito && (
        <p style={{ marginTop: ".75rem" }}>
          <button type="button" className="escola-botao escola-botao--secundario" onClick={() => verPrevia(PLANILHA_EXEMPLO, "planilha-exemplo.csv")}>
            <Icone nome="planilha" />
            Usar a planilha de exemplo
          </button>
        </p>
      )}

      {erro && (
        <p id="importar-erro" className="escola-erro" role="alert">
          {erro}
        </p>
      )}
      {ocupado && (
        <div className="esqueleto" role="status" aria-label="Lendo a planilha" style={{ marginTop: "1rem" }}>
          <span />
          <span />
        </div>
      )}

      {previa && !ocupado && (
        <section className="escola-secao surgir" aria-labelledby="previa">
          <h2 id="previa">Prévia: nada foi gravado ainda</h2>
          <Resumo r={previa} />
          <Linhas linhas={previa.linhas} />
          <div className="escola-acoes" style={{ marginTop: "1rem" }}>
            <button type="button" className="escola-botao" disabled={gravaveis === 0} onClick={confirmar}>
              {gravaveis === 0 ? "Nada novo para gravar" : `Gravar ${gravaveis} ${gravaveis === 1 ? "aluno" : "alunos"}`}
            </button>
            {previa.resumo.erros > 0 && (
              <span className="escola-ajuda">
                {previa.resumo.erros} {previa.resumo.erros === 1 ? "linha com erro fica" : "linhas com erro ficam"} de fora.
                Corrija na planilha e importe de novo quando quiser.
              </span>
            )}
          </div>
        </section>
      )}

      {feito && (
        <section className="escola-secao surgir" aria-labelledby="feito" role="status">
          <div className="escola-barra">
            <div>
              <h2 id="feito" style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
                <svg className="conferido" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l5 5 9-10" />
                </svg>
                Planilha importada
              </h2>
              <p className="escola-ajuda">Próximo passo: abra cada turma e gere os códigos para imprimir.</p>
            </div>
            <a className="escola-botao" href="#/escola">
              Ver as turmas
              <Icone nome="seta" />
            </a>
          </div>
          <Resumo r={feito} />
        </section>
      )}
    </main>
  );
}

function Resumo({ r }: { r: ResultadoImportacao }) {
  return (
    <div className="escola-numeros">
      <div className="escola-numero escola-numero--destaque">
        <strong>{r.resumo.novos}</strong>
        <span>{r.gravado ? "alunos novos" : "novos"}</span>
      </div>
      <div className="escola-numero">
        <strong>{r.resumo.entramNaTurma}</strong>
        <span>mudam ou entram em turma</span>
      </div>
      <div className="escola-numero">
        <strong>{r.resumo.semMudanca}</strong>
        <span>já cadastrados</span>
      </div>
      <div className={`escola-numero${r.resumo.erros ? " escola-numero--alerta" : ""}`}>
        <strong>{r.resumo.erros}</strong>
        <span>com erro</span>
      </div>
    </div>
  );
}

function Linhas({ linhas }: { linhas: LinhaImportacao[] }) {
  // Erros primeiro: é o que pede atenção.
  const ordem = [...linhas].sort((a, b) => Number(b.resultado === "erro") - Number(a.resultado === "erro") || a.linha - b.linha);
  return (
    <div className="escola-tabela-moldura">
      <table className="escola-tabela">
        <caption className="visualmente-oculto">Prévia das linhas da planilha</caption>
        <thead>
          <tr>
            <th scope="col" className="num">
              Linha
            </th>
            <th scope="col">Nome</th>
            <th scope="col">Turma</th>
            <th scope="col">Resultado</th>
          </tr>
        </thead>
        <tbody>
          {ordem.map((l) => (
            <tr key={l.linha}>
              <th scope="row" className="num">
                {l.linha}
              </th>
              <td>
                <strong>{l.nome || "(sem nome)"}</strong>
                {l.matricula && <span className="escola-ajuda"> · {l.matricula}</span>}
              </td>
              <td>{l.turma}</td>
              <td>
                <span className={`escola-selo escola-selo--${l.resultado}`}>{RESULTADO[l.resultado]}</span>
                {l.erro && <div className="escola-ajuda">{l.erro}</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
