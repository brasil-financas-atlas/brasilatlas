import { useMemo } from "react";
import type { PainelAtividade } from "../escola/api";
import Icone from "../caderno/Icone";
import { Conceito } from "../conceitos/Conceito";
import { COMO_FUNCIONA, Copiar, Selo, imprimirSecao } from "./AssistenteTela";
import { avisosCedo, gruposPorErro, planoDeAula } from "./sala";
import { dadosDoPainel, recadoFamilia } from "./familia";
import "./assistente.css";
import "./sala.css";

const hojeExtenso = () => new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

/* ---------- Aviso cedo: quem precisa de ajuda agora ---------- */

export function AvisoCedo({ painel, hrefAluno }: { painel: PainelAtividade; hrefAluno: (pessoaId: string) => string }) {
  const avisos = useMemo(() => avisosCedo(painel), [painel]);
  if (avisos.length === 0) return null;
  const agora = avisos.filter((a) => a.nivel === "agora");
  return (
    <section className="escola-secao sala-aviso" aria-labelledby="aviso-cedo">
      <div className="sala-aviso__cabeca">
        <Icone nome="alerta" tamanho={22} />
        <div>
          <h2 id="aviso-cedo">Aviso cedo</h2>
          <p className="escola-ajuda">
            {agora.length
              ? `${agora.length === 1 ? "1 aluno precisa" : `${agora.length} alunos precisam`} de conversa ainda nesta aula.`
              : "Ninguém em situação urgente. Vale acompanhar estes alunos."}
          </p>
        </div>
      </div>
      <ul className="sala-aviso__lista">
        {avisos.map((a) => (
          <li key={a.pessoaId} className={`sala-aviso__item sala-aviso__item--${a.nivel}`}>
            <span className="sala-aviso__nivel">{a.nivel === "agora" ? "Agora" : "Atenção"}</span>
            <span className="sala-aviso__texto">
              <b>{a.nome}</b> {a.motivos.join("; ")}
            </span>
            <a className="escola-botao--texto" href={hrefAluno(a.pessoaId)} aria-label={`Ver a resolução de ${a.nome}`}>
              Ver resolução
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Plano da próxima aula ---------- */

export function PlanoDaAula({ painel }: { painel: PainelAtividade }) {
  const plano = useMemo(() => planoDeAula(painel), [painel]);
  let inicio = 0;
  return (
    <section className="escola-secao assist assist-papel sala-plano" aria-labelledby="plano-aula">
      <p className="assist-so-papel assist-papel__topo">
        <strong>{painel.atividade.titulo}</strong> · plano de aula para {hojeExtenso()}
      </p>
      <div className="assist-cabeca">
        <div>
          <Selo />
          <h2 id="plano-aula">Plano da próxima aula</h2>
          <p className="assist-resumo">{plano.foco}</p>
        </div>
        <div className="assist-acoes">
          <button type="button" className="escola-botao" onClick={(e) => imprimirSecao(e.currentTarget)}>
            <Icone nome="imprimir" />
            Imprimir o plano
          </button>
        </div>
      </div>
      <ol className="sala-linha">
        {plano.etapas.map((e) => {
          const de = inicio;
          inicio += e.minutos;
          return (
            <li key={e.titulo} style={{ ["--min" as string]: e.minutos }}>
              <span className="sala-linha__tempo">
                {de}–{inicio} min
              </span>
              <div className="sala-linha__corpo">
                <strong>{e.titulo}</strong>
                <p>{e.texto}</p>
                {e.conceito && (
                  <p className="assist-conceito">
                    Explicação pronta para a lousa: <Conceito conceito={e.conceito}>{e.conceito.titulo}</Conceito>
                    <span className="assist-so-papel"> {e.conceito.explicacao} Exemplo: {e.conceito.exemplo}</span>
                  </p>
                )}
                {e.problema && (
                  <p className="sala-problema">
                    <span>{e.problema.enunciado}</span>
                    <a className="assist-nao-papel" href={`#/caderno?problema=${encodeURIComponent(e.problema.id)}`}>
                      Abrir no caderno para projetar
                    </a>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="sala-saida">
        <strong>Pergunta de saída</strong>
        <p>{plano.perguntaDeSaida}</p>
      </div>
      <p className="assist-nota">{COMO_FUNCIONA}</p>
    </section>
  );
}

/* ---------- Grupos pelo tipo de erro ---------- */

export function GruposDaTurma({ painel, turmaId }: { painel: PainelAtividade; turmaId: string | null }) {
  const grupos = useMemo(() => gruposPorErro(painel), [painel]);
  if (painel.alunos.length === 0) return null;
  return (
    <section className="escola-secao assist" aria-labelledby="grupos">
      <Selo />
      <h2 id="grupos">Grupos pelo tipo de erro</h2>
      <p className="escola-ajuda">Cada aluno entra no grupo do erro em que mais travou. Cada grupo recebe uma tarefa e problemas que treinam aquele ponto.</p>
      <ul className="sala-grupos">
        {grupos.map((g) => (
          <li key={g.chave} className={`sala-grupo sala-grupo--${g.chave}`}>
            <div className="sala-grupo__topo">
              <h3>{g.titulo}</h3>
              <span>{g.alunos.length === 1 ? "1 aluno" : `${g.alunos.length} alunos`}</span>
            </div>
            <p className="sala-grupo__nomes">{g.alunos.join(", ")}</p>
            <p className="sala-grupo__tarefa">{g.tarefa}</p>
            {g.problemas.length > 0 && (
              <>
                <ul className="sala-grupo__problemas">
                  {g.problemas.map((x) => (
                    <li key={x.id}>
                      <a href={`#/caderno?problema=${encodeURIComponent(x.id)}`}>{x.tema}</a>
                    </li>
                  ))}
                </ul>
                {turmaId && (
                  <a
                    className="escola-botao escola-botao--secundario sala-grupo__acao"
                    href={`#/escola/atividade?turma=${encodeURIComponent(turmaId)}&problemas=${g.problemas.map((x) => encodeURIComponent(x.id)).join(",")}`}
                  >
                    <Icone nome="mais" />
                    Criar atividade para este grupo
                    <span className="visualmente-oculto">: {g.titulo}</span>
                  </a>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Recados para as famílias ---------- */

export function RecadosFamilias({ painel }: { painel: PainelAtividade }) {
  const recados = useMemo(() => dadosDoPainel(painel).map((d) => ({ nome: d.nome, ...recadoFamilia(d) })), [painel]);
  if (recados.length === 0) return null;
  const texto = (r: (typeof recados)[number]) => [r.titulo, ...r.paragrafos, `Para conversar em casa: ${r.pergunta}`].join("\n\n");
  return (
    <section className="escola-secao assist assist-papel sala-recados" aria-labelledby="recados">
      <div className="assist-cabeca">
        <div>
          <Selo />
          <h2 id="recados">Recados para as famílias</h2>
          <p className="escola-ajuda">
            Um recado curto por aluno, em linguagem simples, com uma pergunta para conversarem em casa. Revise antes de mandar.
          </p>
        </div>
        <div className="assist-acoes">
          <button type="button" className="escola-botao" onClick={(e) => imprimirSecao(e.currentTarget)}>
            <Icone nome="imprimir" />
            Imprimir todos ({recados.length})
          </button>
        </div>
      </div>
      <ul className="sala-recados__lista">
        {recados.map((r) => (
          <li key={r.nome} className="sala-recado">
            <p className="assist-so-papel sala-recado__escola">{painel.atividade.titulo} · {hojeExtenso()}</p>
            <h3>
              <Icone nome="casa" tamanho={18} /> {r.titulo}
            </h3>
            {r.paragrafos.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="sala-recado__pergunta">
              <b>Para conversar em casa:</b> {r.pergunta}
            </p>
            <div className="assist-acoes">
              <Copiar texto={texto(r)} rotulo="Copiar recado" contexto={`de ${r.nome}`} />
            </div>
          </li>
        ))}
      </ul>
      <p className="assist-nota">
        Nenhum dado sai do aparelho para montar os recados. As perguntas falam de preços e compras do dia a dia, nunca da renda da família.
      </p>
    </section>
  );
}
