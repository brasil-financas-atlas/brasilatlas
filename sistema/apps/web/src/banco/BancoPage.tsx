import { useEffect, useState } from "react";
import Icone from "../caderno/Icone";
import { ComConceitos } from "../conceitos/Conceito";
import { api, type Turma } from "../escola/api";
import { COM_ESCOLAS, destinoEscola, ESCOLA_VISIVEL } from "../escola/acesso";
import { emDemonstracao } from "../escola/estadoDemonstracao";
import { Faixa } from "../escola/Faixa";
import { MeuHistorico } from "../aluno/HistoricoTela";
import { PROBLEMAS } from "../problemas";
import { useRevelar } from "../movimento";
import { conceitosDe, filtrar, FILTRO_VAZIO, type Filtro } from "./filtro";
import { FiltroBarra } from "./FiltroBarra";
import "../escola/escola.css";
import "./banco.css";

/*
 * Banco de problemas: todos os problemas prontos, com busca, tema e nível.
 * Qualquer um resolve no caderno; quem é da escola escolhe alguns e monta uma atividade para a turma.
 */

export default function BancoPage() {
  const [filtro, setFiltro] = useState<Filtro>(FILTRO_VAZIO);
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const lista = filtrar(filtro);
  const raiz = useRevelar<HTMLElement>([filtro]);
  const desafios = PROBLEMAS.filter((p) => p.nivel === "desafio").length;

  // A demonstração continua inteira para quem tem o link, mesmo com a área da escola escondida.
  const montaAtividade = ESCOLA_VISIVEL || emDemonstracao();

  const alternar = (id: string) =>
    setEscolhidos((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]));

  return (
    <main className="escola-pagina escola-pagina--larga banco" ref={raiz}>
      <Faixa
        sobretitulo="Banco de problemas"
        titulo={montaAtividade ? "Problemas prontos para praticar e passar à turma" : "Problemas prontos para praticar"}
        detalhe={
          <span>
            {PROBLEMAS.length} problemas, {desafios} de desafio. Cada linha da resolução é conferida, e o gabarito nunca
            aparece para o aluno.
          </span>
        }
        atalhos={[
          { rotulo: "Ver os problemas", icone: "grade", alvo: "banco-lista", destaque: true },
          { rotulo: "Onde eu mais erro", icone: "alerta", alvo: "historico" },
          { rotulo: "Guia de conceitos", icone: "lampada", href: "#/conceitos" },
          { rotulo: "Caderno livre", icone: "caderno", href: "#/caderno" },
        ]}
      />

      <MeuHistorico />

      <section className="escola-secao" aria-labelledby="banco-lista">
        <h2 id="banco-lista">Problemas</h2>
        <FiltroBarra filtro={filtro} mudar={setFiltro} total={lista.length} />
        {lista.length === 0 ? (
          <div className="escola-cartao banco-vazio">
            <Icone nome="grade" tamanho={24} />
            <p>Nenhum problema com esses filtros.</p>
            <button type="button" className="escola-botao escola-botao--secundario" onClick={() => setFiltro(FILTRO_VAZIO)}>
              Limpar os filtros
            </button>
          </div>
        ) : (
          <ul className="banco-grade">
            {lista.map((p, i) => {
              const marcado = escolhidos.includes(p.id);
              return (
                <li
                  key={p.id}
                  className={`banco-cartao revelar${p.nivel === "desafio" ? " banco-cartao--desafio" : ""}${marcado ? " banco-cartao--marcado" : ""}`}
                  style={{ ["--i" as string]: i % 6 }}
                >
                  <div className="banco-cartao__topo">
                    <span className="banco-cartao__tema">{p.tema}</span>
                    {p.nivel === "desafio" && <span className="caderno-desafio">Desafio</span>}
                  </div>
                  <p className="banco-cartao__texto">
                    <ComConceitos texto={p.enunciado} />
                  </p>
                  {conceitosDe(p).length > 0 && (
                    <ul className="banco-cartao__conceitos" aria-label="Conceitos">
                      {conceitosDe(p).map((c) => (
                        <li key={c.id}>{c.titulo}</li>
                      ))}
                    </ul>
                  )}
                  <div className="banco-cartao__acoes">
                    <a className="escola-botao" href={`#/caderno?problema=${encodeURIComponent(p.id)}`}>
                      <Icone nome="caderno" />
                      Resolver
                      <span className="visualmente-oculto">
                        : {p.tema} — {p.enunciado}
                      </span>
                    </a>
                    {montaAtividade && (
                    <label className="banco-escolher">
                      <input type="checkbox" checked={marcado} onChange={() => alternar(p.id)} />
                      <span>
                        Escolher para atividade
                        <span className="visualmente-oculto">
                          : {p.tema} — {p.enunciado}
                        </span>
                      </span>
                    </label>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {montaAtividade && escolhidos.length > 0 && <MontarAtividade escolhidos={escolhidos} limpar={() => setEscolhidos([])} />}
    </main>
  );
}

export function motivoSemTurmaParaAtividade(turmas: readonly Pick<Turma, "leciona">[]): "so_professor" | "sem_turmas" | null {
  const disponiveis = turmas.filter((x) => x.leciona !== false);
  if (disponiveis.length > 0) return null;
  return turmas.length > 0 ? "so_professor" : "sem_turmas";
}

/** Barra presa embaixo: escolher a turma e abrir o editor com os problemas já colocados. */
function MontarAtividade({ escolhidos, limpar }: { escolhidos: string[]; limpar: () => void }) {
  const [turmas, setTurmas] = useState<Turma[] | null>(null);
  const [motivoSemTurma, setMotivoSemTurma] = useState<"so_professor" | "sem_turmas" | null>(null);
  const [semAcesso, setSemAcesso] = useState(false);
  const [turma, setTurma] = useState("");

  useEffect(() => {
    let vivo = true;
    api
      .turmas()
      .then(({ turmas: t }) => {
        if (!vivo) return;
        const disponiveis = t.filter((x) => x.leciona !== false);
        setMotivoSemTurma(motivoSemTurmaParaAtividade(t));
        setTurmas(disponiveis);
        setTurma(disponiveis[0]?.id ?? "");
      })
      .catch(() => vivo && setSemAcesso(true));
    return () => {
      vivo = false;
    };
  }, []);

  const destino = `#/escola/atividade?turma=${encodeURIComponent(turma)}&problemas=${encodeURIComponent(escolhidos.join(","))}`;

  return (
    <div className="banco-montar" role="region" aria-label="Montar atividade">
      <strong role="status" aria-live="polite">
        {escolhidos.length === 1 ? "1 problema escolhido" : `${escolhidos.length} problemas escolhidos`}
      </strong>
      {semAcesso ? (
        <span className="banco-montar__aviso">
          {COM_ESCOLAS ? (
            <>
              Para passar à turma, <a href={destinoEscola()}>entre na área da escola</a> ou abra a{" "}
              <a href="#/demonstracao">demonstração</a>.
            </>
          ) : (
            <>
              Para passar à turma, <a href={destinoEscola()}>abra a demonstração da escola</a>.
            </>
          )}
        </span>
      ) : turmas === null ? (
        <span className="banco-montar__aviso">Procurando suas turmas...</span>
      ) : turmas.length === 0 ? (
        <span className="banco-montar__aviso">
          {motivoSemTurma === "so_professor" ? (
            <>
              Só o professor da turma cria atividades.{" "}
              <a href={destinoEscola()}>{COM_ESCOLAS ? "Voltar à área da escola" : "Entrar como professor na demonstração"}</a>.
            </>
          ) : COM_ESCOLAS ? (
            <>
              Crie uma turma na <a href={destinoEscola()}>área da escola</a> primeiro.
            </>
          ) : (
            <>
              Crie uma turma na <a href={destinoEscola()}>demonstração da escola</a> primeiro.
            </>
          )}
        </span>
      ) : (
        <>
          <label className="banco-montar__turma">
            <span className="visualmente-oculto">Turma</span>
            <select value={turma} onChange={(e) => setTurma(e.target.value)}>
              {turmas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </label>
          <a className="escola-botao banco-montar__ir" href={destino}>
            <Icone nome="mais" />
            Criar atividade
          </a>
        </>
      )}
      <button type="button" className="escola-botao--texto" onClick={limpar}>
        Limpar
      </button>
    </div>
  );
}
