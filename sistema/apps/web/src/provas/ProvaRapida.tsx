import { useState, type FormEvent } from "react";

type Materia = "matematica" | "economia";
type Questao = {
  id: string;
  ordem: number;
  nivel: "fundamental_ii" | "ensino_medio";
  tipo: "objetiva" | "aberta";
  tema: string;
  enunciado: string;
  alternativas: string[] | null;
};
type Situacao = "acertou" | "errou" | "em_branco" | "revisar";
type Resultado = {
  acertos: number;
  totalObjetivas: 20;
  abertasParaRevisar: 5;
  resultados: { id: string; situacao: Situacao }[];
};

const NOME_MATERIA: Record<Materia, string> = { matematica: "Matemática", economia: "Economia" };
const NOME_NIVEL: Record<Questao["nivel"], string> = {
  fundamental_ii: "Ensino Fundamental II",
  ensino_medio: "Ensino Médio",
};
const NOME_SITUACAO: Record<Situacao, string> = {
  acertou: "Acertou",
  errou: "Resposta incorreta",
  em_branco: "Em branco",
  revisar: "Resposta aberta para revisão",
};

async function erroDaResposta(resposta: Response, padrao: string): Promise<Error> {
  const dados = (await resposta.json().catch(() => null)) as { title?: unknown } | null;
  return new Error(typeof dados?.title === "string" ? dados.title : padrao);
}

function mensagemFalha(falha: unknown, padrao: string): string {
  return falha instanceof Error && !(falha instanceof TypeError) && !(falha instanceof SyntaxError) ? falha.message : padrao;
}

export default function ProvaRapida() {
  const [materia, setMateria] = useState<Materia | null>(null);
  const [questoes, setQuestoes] = useState<Questao[]>([]);
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [corrigindo, setCorrigindo] = useState(false);
  const [erro, setErro] = useState("");

  const gerar = async (e: FormEvent) => {
    e.preventDefault();
    if (!materia || carregando) return;
    setErro("");
    setResultado(null);
    setCarregando(true);
    try {
      const resposta = await fetch("/v1/provas-rapidas", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ materia, semente: crypto.randomUUID() }),
      });
      if (!resposta.ok) throw await erroDaResposta(resposta, "Não foi possível gerar a prova.");
      const dados = (await resposta.json()) as { questoes?: Questao[] };
      if (!Array.isArray(dados.questoes) || dados.questoes.length !== 25) {
        throw new Error("O banco não retornou uma prova válida. Tente novamente.");
      }
      setQuestoes(dados.questoes);
      setRespostas({});
    } catch (falha) {
      setErro(mensagemFalha(falha, "Não foi possível gerar a prova. Verifique a conexão e tente novamente."));
    } finally {
      setCarregando(false);
    }
  };

  const finalizar = async (e: FormEvent) => {
    e.preventDefault();
    if (!materia || corrigindo || resultado) return;
    setErro("");
    setCorrigindo(true);
    try {
      const resposta = await fetch("/v1/provas-rapidas/resultado", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          materia,
          questoes: questoes.map((q) => {
            const resposta = respostas[q.id] ?? "";
            return { id: q.id, resposta: q.tipo === "aberta" ? (resposta.trim() ? "respondida" : "") : resposta };
          }),
        }),
      });
      if (!resposta.ok) throw await erroDaResposta(resposta, "Não foi possível conferir a prova.");
      const dados = (await resposta.json()) as Resultado;
      if (!Array.isArray(dados.resultados) || dados.resultados.length !== 25) {
        throw new Error("O servidor retornou um resultado inválido. Tente novamente.");
      }
      setResultado(dados);
    } catch (falha) {
      setErro(mensagemFalha(falha, "Não foi possível conferir a prova. Verifique a conexão e tente novamente."));
    } finally {
      setCorrigindo(false);
    }
  };

  const novaProva = () => {
    setQuestoes([]);
    setRespostas({});
    setResultado(null);
    setErro("");
  };

  return (
    <section className="provas-painel provas-rapida" aria-labelledby="provas-rapida-titulo">
      <h2 id="provas-rapida-titulo">Prova Rápida</h2>
      <p className="provas-rapida__introducao">
        Escolha uma matéria para gerar 25 questões variadas, entre Ensino Fundamental II e Ensino Médio: 20 objetivas e 5 abertas.
        As respostas abertas ficam neste aparelho e precisam de revisão do professor.
      </p>

      {questoes.length === 0 && (
        <form className="provas-rapida__escolha" onSubmit={gerar}>
          <fieldset>
            <legend>Escolha a matéria</legend>
            {(["matematica", "economia"] as const).map((opcao) => (
              <label key={opcao}>
                <input
                  type="radio"
                  name="prova-rapida-materia"
                  value={opcao}
                  checked={materia === opcao}
                  onChange={() => setMateria(opcao)}
                />
                {NOME_MATERIA[opcao]}
              </label>
            ))}
          </fieldset>
          <button className="escola-botao" type="submit" disabled={!materia || carregando}>
            {carregando ? "Gerando prova..." : "Gerar prova"}
          </button>
        </form>
      )}

      {questoes.length > 0 && materia && (
        <form className="provas-rapida__formulario" onSubmit={finalizar}>
          <p className="provas-rapida__materia">
            {NOME_MATERIA[materia]} · {questoes.length} questões
          </p>
          {questoes.map((q) => {
            const situacao = resultado?.resultados.find((r) => r.id === q.id)?.situacao;
            return (
              <fieldset
                key={q.id}
                className={`provas-rapida__questao${situacao ? ` provas-rapida__questao--${situacao}` : ""}`}
                disabled={corrigindo || resultado !== null}
                aria-describedby={situacao ? `prova-rapida-status-${q.id}` : undefined}
              >
                <legend>
                  Questão {q.ordem} <span>{NOME_NIVEL[q.nivel]} · {q.tema}</span>
                </legend>
                <p>{q.enunciado}</p>
                {q.tipo === "objetiva" && q.alternativas ? (
                  <div className="provas-rapida__alternativas">
                    {q.alternativas.map((alternativa, i) => {
                      const letra = String.fromCharCode(65 + i);
                      return (
                        <label key={letra}>
                          <input
                            type="radio"
                            name={`prova-rapida-${q.id}`}
                            value={letra}
                            checked={respostas[q.id] === letra}
                            onChange={() => setRespostas((atual) => ({ ...atual, [q.id]: letra }))}
                          />
                          <strong>{letra})</strong> {alternativa}
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <label className="provas-rapida__resposta-aberta">
                    Sua resposta (máximo de 1.000 caracteres)
                    <textarea
                      value={respostas[q.id] ?? ""}
                      maxLength={1000}
                      rows={3}
                      onChange={(e) => setRespostas((atual) => ({ ...atual, [q.id]: e.target.value }))}
                    />
                  </label>
                )}
                {situacao && (
                  <span id={`prova-rapida-status-${q.id}`} className="provas-rapida__status">
                    {NOME_SITUACAO[situacao]}
                  </span>
                )}
              </fieldset>
            );
          })}

          {resultado && (
            <div className="provas-rapida__resultado" role="status">
              <h3>Resultado</h3>
              <p>
                Você acertou <strong>{resultado.acertos} de {resultado.totalObjetivas}</strong> questões objetivas.
              </p>
              <p>
                As {resultado.abertasParaRevisar} questões abertas não entram na pontuação automática e devem ser avaliadas pelo professor.
                As respostas não foram armazenadas pelo sistema.
              </p>
            </div>
          )}

          {erro && <p className="provas-falha" role="alert">{erro}</p>}
          <div className="provas-acoes">
            {!resultado && (
              <button className="escola-botao" type="submit" disabled={corrigindo}>
                {corrigindo ? "Conferindo..." : "Finalizar e ver resultado"}
              </button>
            )}
            {resultado && (
              <button className="escola-botao escola-botao--secundario" type="button" onClick={novaProva}>
                Fazer outra prova
              </button>
            )}
          </div>
        </form>
      )}
      {erro && questoes.length === 0 && <p className="provas-falha" role="alert">{erro}</p>}
    </section>
  );
}
