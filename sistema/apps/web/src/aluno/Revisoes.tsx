import { useMemo } from "react";
import Icone from "../caderno/Icone";
import { Copiar, Selo, imprimirSecao } from "../assistente/AssistenteTela";
import { dadosDoHistorico, recadoFamilia } from "../assistente/familia";
import { INTERVALOS_DIAS, lerHistorico, nomeDoErro, revisoes, type Registro } from "./historico";
import "../assistente/sala.css";

const quando = (ms: number, hoje: boolean) => {
  if (hoje) return "Hoje";
  const dias = Math.round((ms - new Date(new Date().toDateString()).getTime()) / 86_400_000);
  if (dias === 1) return "Amanhã";
  return new Date(ms).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" });
};

/** Revisões marcadas para 1, 3 e 7 dias depois de cada tipo de erro. */
export function Revisoes({ lista }: { lista: Registro[] }) {
  const { pendentes, concluidas } = useMemo(() => revisoes(lista), [lista]);
  if (pendentes.length === 0 && concluidas.length === 0) return null;
  const hoje = pendentes.filter((r) => r.paraHoje).length;
  return (
    <div className="historico-revisoes" id="revisoes">
      <h3 className="historico-sub">Revisão no tempo certo</h3>
      <p className="escola-ajuda">
        Quem revisa 1, 3 e 7 dias depois de errar lembra por muito mais tempo.{" "}
        {hoje ? `Hoje ${hoje === 1 ? "tem 1 revisão" : `tem ${hoje} revisões`}.` : "Nenhuma revisão para hoje."}
      </p>
      {pendentes.length > 0 && (
        <ul className="revisoes">
          {pendentes.map((r) => (
            <li key={r.tipo} className={r.paraHoje ? "hoje" : undefined}>
              <a href={r.problema ? `#/caderno?problema=${encodeURIComponent(r.problema.id)}` : "#/problemas"}>
                <span className="revisoes__etapas" aria-label={`Revisão ${r.etapa} de ${INTERVALOS_DIAS.length}`} role="img">
                  {INTERVALOS_DIAS.map((_, i) => (
                    <i key={i} className={i < r.etapa - 1 ? "feita" : i === r.etapa - 1 ? "atual" : undefined} />
                  ))}
                </span>
                <span className="revisoes__texto">
                  <b>{nomeDoErro(r.tipo)}</b>
                  <span>{r.problema ? `${r.problema.tema}: ${r.problema.enunciado}` : "Escolha um problema no banco."}</span>
                </span>
                <span className="revisoes__quando">{quando(r.venceEm, r.paraHoje)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {concluidas.length > 0 && (
        <p className="escola-ajuda">
          <Icone nome="conferir" tamanho={14} /> Revisão completa: {concluidas.map((t) => nomeDoErro(t).toLowerCase()).join(", ")}.
        </p>
      )}
    </div>
  );
}

/** Recado da semana para o aluno mostrar ou mandar para a família. */
export function RecadoParaCasa({ nome, lista }: { nome: string; lista?: Registro[] }) {
  const r = useMemo(() => recadoFamilia(dadosDoHistorico(nome, lista ?? lerHistorico())), [nome, lista]);
  const texto = [r.titulo, ...r.paragrafos, `Para conversar em casa: ${r.pergunta}`].join("\n\n");
  return (
    <section className="escola-secao assist assist-papel" aria-labelledby="recado-casa">
      <div className="assist-cabeca">
        <div>
          <Selo />
          <h2 id="recado-casa">Recado para casa</h2>
          <p className="escola-ajuda">O que você praticou nesta semana, em palavras simples, e uma pergunta para conversar com a família.</p>
        </div>
      </div>
      <div className="sala-recado">
        <h3>
          <Icone nome="casa" tamanho={18} /> {r.titulo}
        </h3>
        {r.paragrafos.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p className="sala-recado__pergunta">
          <b>Para conversar em casa:</b> {r.pergunta}
        </p>
      </div>
      <div className="assist-acoes">
        <Copiar texto={texto} rotulo="Copiar recado" />
        <button type="button" className="escola-botao escola-botao--secundario" onClick={(e) => imprimirSecao(e.currentTarget)}>
          <Icone nome="imprimir" />
          Imprimir
        </button>
      </div>
    </section>
  );
}
