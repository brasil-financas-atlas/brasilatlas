import { useMemo, useState } from "react";
import type { PainelAtividade, ResolucaoProfessor, ResumoAtividadeAluno } from "../escola/api";
import Icone from "../caderno/Icone";
import { Conceito } from "../conceitos/Conceito";
import { comentarioParaAluno, montarCronograma, retornoDaTurma } from "./assistente";
import "./assistente.css";

export const Selo = () => (
  <span className="assist-selo">
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" fill="currentColor" />
      <path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="currentColor" />
    </svg>
    Assistente
  </span>
);

export const COMO_FUNCIONA =
  "Montado no seu aparelho a partir dos dados do caderno; nada é enviado. A versão escrita por inteligência artificial entra quando a escola ligar esse recurso.";

/* ---------- Aluno: cronograma da semana ---------- */

const CHAVE_MINUTOS = "atlas.cronograma.minutos";

export function Cronograma({ atividades }: { atividades: ResumoAtividadeAluno[] | null }) {
  const [minutos, setMinutos] = useState(() => Number(localStorage.getItem(CHAVE_MINUTOS)) || 30);
  const agenda = useMemo(() => (atividades ? montarCronograma(atividades, minutos) : []), [atividades, minutos]);
  if (!atividades) return null;
  const mudar = (m: number) => {
    setMinutos(m);
    localStorage.setItem(CHAVE_MINUTOS, String(m));
  };
  return (
    <section className="escola-secao assist" aria-labelledby="cronograma">
      <div className="assist-cabeca">
        <div>
          <Selo />
          <h2 id="cronograma">Seu cronograma da semana</h2>
          <p className="escola-ajuda">Distribuído até o prazo de cada atividade, com folga de um dia. Dias livres ganham um desafio.</p>
        </div>
        <fieldset className="assist-tempo">
          <legend>Tempo por dia</legend>
          {[15, 30, 45, 60].map((m) => (
            <label key={m} className={m === minutos ? "ativo" : undefined}>
              <input type="radio" name="minutos" value={m} checked={m === minutos} onChange={() => mudar(m)} />
              {m} min
            </label>
          ))}
        </fieldset>
      </div>
      <ol className="assist-dias">
        {agenda.map((d) => (
          <li key={d.data.toISOString()} className={d.rotulo === "Hoje" ? "hoje" : undefined}>
            <div className="assist-dia">
              <strong>{d.rotulo}</strong>
              {d.ultimoDiaDe && <span className="assist-prazo">Prazo: {d.ultimoDiaDe.join(", ")}</span>}
            </div>
            <ul>
              {d.itens.map((it, i) => (
                <li key={i} className={`assist-item assist-item--${it.tipo}`}>
                  <a href={it.href}>
                    <span className="assist-item__texto">
                      <b>{it.texto}</b>
                      {it.detalhe && <span>{it.detalhe}</span>}
                    </span>
                    <span className="assist-item__min">{it.minutos} min</span>
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <p className="assist-nota">{COMO_FUNCIONA}</p>
    </section>
  );
}

/* ---------- Professor: retorno da turma ---------- */

export function Copiar({ texto, rotulo, contexto }: { texto: string; rotulo: string; contexto?: string }) {
  const [feito, setFeito] = useState(false);
  return (
    <>
      <button
        type="button"
        className="escola-botao escola-botao--secundario"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(texto);
            setFeito(true);
            setTimeout(() => setFeito(false), 2000);
          } catch {
            setFeito(false);
          }
        }}
      >
        {feito ? "Copiado" : rotulo}
        {contexto && <span className="visualmente-oculto"> {contexto}</span>}
      </button>
      <span className="visualmente-oculto" role="status" aria-live="polite">
        {feito ? "Texto copiado." : ""}
      </span>
    </>
  );
}

/** Imprime só a seção do botão: marca a seção e o corpo da página enquanto a janela de impressão está aberta. */
export function imprimirSecao(origem: HTMLElement) {
  const secao = origem.closest<HTMLElement>(".assist-papel");
  if (!secao) return window.print();
  document.body.classList.add("imprimir-secao");
  secao.classList.add("assist-imprimindo");
  const limpar = () => {
    document.body.classList.remove("imprimir-secao");
    secao.classList.remove("assist-imprimindo");
    window.removeEventListener("afterprint", limpar);
  };
  window.addEventListener("afterprint", limpar);
  window.print();
}

export function RetornoTurma({ painel }: { painel: PainelAtividade }) {
  const r = useMemo(() => retornoDaTurma(painel), [painel]);
  const [mensagem, setMensagem] = useState(r.mensagemTurma);
  const hoje = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  return (
    <section className="escola-secao assist assist-papel" aria-labelledby="retorno">
      <p className="assist-so-papel assist-papel__topo">
        <strong>{painel.atividade.titulo}</strong> · retorno para a aula de {hoje}
      </p>
      <div className="assist-cabeca">
        <div>
          <Selo />
          <h2 id="retorno">Retorno da turma</h2>
          <p className="assist-resumo">{r.resumo}</p>
        </div>
      </div>
      <div className="assist-colunas">
        <div>
          <h3>O que fazer na próxima aula</h3>
          {r.pontos.length === 0 ? (
            <p className="escola-ajuda">Ainda não há resoluções suficientes para sugerir algo.</p>
          ) : (
            <ol className="assist-pontos">
              {r.pontos.map((p) => (
                <li key={p.titulo}>
                  <strong>{p.titulo}</strong>
                  <p>{p.texto}</p>
                  {p.conceito && (
                    <p className="assist-conceito">
                      Explicação pronta para a lousa: <Conceito conceito={p.conceito}>{p.conceito.titulo}</Conceito>
                      <span className="assist-so-papel"> {p.conceito.explicacao} Exemplo: {p.conceito.exemplo}</span>
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
        <div>
          <h3>Vale chamar para conversar</h3>
          {r.chamar.length === 0 ? (
            <p className="escola-ajuda">Ninguém travado nem sem começar.</p>
          ) : (
            <ul className="assist-chamar">
              {r.chamar.map((c) => (
                <li key={c.nome}>
                  <b>{c.nome}</b> {c.motivo}
                </li>
              ))}
            </ul>
          )}
          <h3>Mensagem para a turma</h3>
          <label className="assist-mensagem">
            <span className="visualmente-oculto">Mensagem para a turma. </span>
            <span className="escola-ajuda">Edite antes de mandar no grupo ou ler em sala.</span>
            <textarea rows={5} value={mensagem} onChange={(e) => setMensagem(e.target.value)} />
          </label>
          <p className="assist-so-papel assist-papel__mensagem">{mensagem}</p>
          <div className="assist-acoes">
            <Copiar texto={mensagem} rotulo="Copiar mensagem" />
            <button type="button" className="escola-botao" onClick={(e) => imprimirSecao(e.currentTarget)}>
              <Icone nome="imprimir" />
              Imprimir para a aula
            </button>
            <button type="button" className="escola-botao escola-botao--texto" onClick={() => setMensagem(r.mensagemTurma)}>
              Voltar ao texto sugerido
            </button>
          </div>
        </div>
      </div>
      <p className="assist-nota">{COMO_FUNCIONA}</p>
    </section>
  );
}

/* ---------- Professor: comentário para um aluno (na gaveta) ---------- */

export function ComentarioAluno({ dados }: { dados: ResolucaoProfessor }) {
  const sugerido = useMemo(() => comentarioParaAluno(dados), [dados]);
  const [texto, setTexto] = useState(sugerido);
  return (
    <section className="assist assist--gaveta" aria-labelledby="comentario">
      <Selo />
      <h3 id="comentario">Comentário sugerido para {dados.aluno.nome.split(" ")[0]}</h3>
      <textarea rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Comentário para o aluno" />
      <div className="assist-acoes">
        <Copiar texto={texto} rotulo="Copiar comentário" />
        <button type="button" className="escola-botao escola-botao--texto" onClick={() => setTexto(sugerido)}>
          Voltar ao sugerido
        </button>
      </div>
    </section>
  );
}
