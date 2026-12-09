import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Icone, { type NomeIcone } from "../caderno/Icone";
import { Conceito } from "../conceitos/Conceito";
import { conceitoPorId } from "../conceitos/conceitos";

/*
 * Vitrine dos recursos do assistente, separados por quem usa: aluno, professor e escola.
 * Cada cartão traz uma miniatura do que aparece de verdade na tela, com dados de exemplo.
 */

function Termo({ id, children }: { id: string; children: ReactNode }) {
  const c = conceitoPorId(id);
  return c ? <Conceito conceito={c}>{children}</Conceito> : <>{children}</>;
}

type Recurso = { icone: NomeIcone; titulo: string; texto: string; mini?: ReactNode; link?: [string, string] };
type Publico = { id: string; nome: string; frase: string; recursos: Recurso[] };

const PUBLICOS: Publico[] = [
  {
    id: "aluno",
    nome: "Aluno",
    frase: "Estuda no ritmo certo, revisa o que errou e leva a conversa para casa.",
    recursos: [
      {
        icone: "relogio",
        titulo: "Cronograma da semana",
        texto: "O aluno diz quanto tempo tem por dia. As questões são distribuídas até o prazo, com um dia de folga.",
        mini: (
          <ol className="ap-mini-semana" aria-label="Exemplo de cronograma">
            <li className="hoje">
              <b>Hoje</b>
              <span>Juros: questões 1 e 2</span>
            </li>
            <li>
              <b>Amanhã</b>
              <span>Juros: questão 3</span>
            </li>
            <li className="desafio">
              <b>Quinta</b>
              <span>Desafio: tabela Price</span>
            </li>
          </ol>
        ),
        link: ["#/demonstracao", "Ver o cronograma do aluno de exemplo"],
      },
      {
        icone: "calendario",
        titulo: "Revisão no tempo certo",
        texto: "Errou o sinal hoje? A revisão volta amanhã, depois em 3 dias e em 7, sempre com um problema diferente.",
        mini: (
          <ol className="ap-mini-revisao" aria-label="Exemplo de revisões">
            <li className="feita">
              <b>1 dia</b>
              <span>Feita</span>
            </li>
            <li className="atual">
              <b>3 dias</b>
              <span>Hoje</span>
            </li>
            <li>
              <b>7 dias</b>
              <span>Segunda</span>
            </li>
          </ol>
        ),
        link: ["#/problemas", "Ver no histórico do banco"],
      },
      {
        icone: "som",
        titulo: "Ouvir em voz alta",
        texto: "Enunciado, dica e explicação podem ser ouvidos, com reais, porcentagens e potências lidos do jeito que se fala.",
        mini: (
          <p className="ap-mini-ouvir">
            <span className="ap-mini-ouvir__botao">
              <Icone nome="som" tamanho={16} /> Ouvir o enunciado
            </span>
            <span>"1000 vezes 1,01 elevado a 24"</span>
          </p>
        ),
        link: ["#/caderno?problema=juros-compostos-2", "Experimentar no caderno"],
      },
      {
        icone: "lampada",
        titulo: "Conceito na hora da dúvida",
        texto: "",
        mini: (
          <p className="ap-mini-texto">
            Palavras difíceis nos problemas viram um link. Experimente: o que é <Termo id="tabela-price">tabela Price</Termo>,{" "}
            <Termo id="taxa-equivalente">taxa equivalente</Termo> ou <Termo id="rendimento-real">rendimento real</Termo>?
          </p>
        ),
        link: ["#/conceitos", "Abrir o guia de conceitos"],
      },
      {
        icone: "casa",
        titulo: "Recado para casa",
        texto: "Um resumo da semana em linguagem simples e uma pergunta do dia a dia para conversar com a família.",
        mini: (
          <blockquote className="ap-mini-comentario">
            Na próxima compra parcelada que virem, somem juntos as parcelas e comparem com o preço à vista.
          </blockquote>
        ),
        link: ["#/demonstracao", "Ver na área do aluno de exemplo"],
      },
    ],
  },
  {
    id: "professor",
    nome: "Professor",
    frase: "Sabe quem precisa de ajuda agora e chega na próxima aula com o plano pronto.",
    recursos: [
      {
        icone: "alerta",
        titulo: "Aviso cedo",
        texto: "Quem travou em várias questões, viu muitas dicas ou ainda não começou com o prazo perto aparece no topo do painel.",
        mini: (
          <ul className="ap-mini-aviso" aria-label="Exemplo de avisos">
            <li className="agora">
              <span>Agora</span> Bruno travou em 2 questões
            </li>
            <li>
              <span>Atenção</span> Elisa ainda não começou
            </li>
          </ul>
        ),
        link: ["#/demonstracao", "Ver no painel de exemplo"],
      },
      {
        icone: "calendario",
        titulo: "Plano da próxima aula",
        texto: "Cinquenta minutos montados a partir do erro que mais apareceu: aquecimento, conceito, exemplo, grupos e pergunta de saída.",
        mini: (
          <ol className="ap-mini-plano" aria-label="Exemplo de plano de 50 minutos">
            {[
              [5, "Aquecimento"],
              [10, "Conceito"],
              [10, "Exemplo"],
              [20, "Grupos"],
              [5, "Saída"],
            ].map(([m, t]) => (
              <li key={t} style={{ flexGrow: m as number }}>
                <b>{m}</b>
                <span>{t}</span>
              </li>
            ))}
          </ol>
        ),
        link: ["#/demonstracao", "Ver o plano de exemplo"],
      },
      {
        icone: "turma",
        titulo: "Grupos pelo tipo de erro",
        texto: "A turma separada pelo erro em que cada aluno mais travou, com tarefa e problemas para cada grupo.",
        mini: (
          <ul className="ap-mini-grupos" aria-label="Exemplo de grupos">
            <li className="erro">
              <b>Sinal ao mudar de lado</b> Bruno, Igor
            </li>
            <li className="erro">
              <b>Porcentagem</b> Júlia
            </li>
            <li className="ok">
              <b>Terminaram: desafio</b> Rafaela
            </li>
          </ul>
        ),
        link: ["#/demonstracao", "Ver os grupos de exemplo"],
      },
      {
        icone: "lampada",
        titulo: "Retorno da turma",
        texto: "O que revisar, quem chamar para conversar e uma mensagem pronta para a turma, para imprimir ou copiar.",
        mini: (
          <div className="ap-mini-retorno" aria-label="Exemplo de retorno">
            <p>
              <b>Revisar:</b> sinal ao mudar de lado (questão 3). 2 alunos travaram.
            </p>
            <p className="chamar">
              <b>Chamar:</b> Bruno, Elisa
            </p>
          </div>
        ),
        link: ["#/demonstracao", "Ver o painel com o retorno"],
      },
      {
        icone: "enviar",
        titulo: "Comentário para cada aluno",
        texto: "Na resolução de um aluno, um comentário sugerido que o professor edita e copia.",
        mini: (
          <blockquote className="ap-mini-comentario">
            Bruno, na questão 2, olhe de novo a linha 3: o caderno apontou sinal ao mudar de lado.
          </blockquote>
        ),
        link: ["#/demonstracao", "Ver na resolução de exemplo"],
      },
    ],
  },
  {
    id: "escola",
    nome: "Escola",
    frase: "A coordenação vê o que a escola já trabalhou e onde os alunos travam, por habilidade da Base Nacional.",
    recursos: [
      {
        icone: "barras",
        titulo: "Relatório por habilidade",
        texto: "As atividades de todas as turmas ligadas às habilidades da Base Nacional Comum Curricular (o documento oficial do que cada ano deve aprender), com o que ainda não foi trabalhado.",
        mini: (
          <ul className="ap-mini-hab" aria-label="Exemplo de relatório">
            <li>
              <b>EF09MA05</b>
              <span className="trilho">
                <span style={{ width: "72%" }} />
              </span>
              <small>72%</small>
            </li>
            <li>
              <b>EF07MA18</b>
              <span className="trilho">
                <span style={{ width: "45%" }} />
              </span>
              <small>45%</small>
            </li>
            <li className="vazia">
              <b>EM13MAT303</b>
              <span className="ainda">Ainda não trabalhada</span>
            </li>
          </ul>
        ),
        link: ["#/demonstracao", "Ver o relatório de exemplo"],
      },
      {
        icone: "casa",
        titulo: "Recados para as famílias",
        texto: "Um recado por aluno, pronto para imprimir e mandar na agenda. As perguntas falam de preços e compras, nunca da renda da família.",
        link: ["#/demonstracao", "Ver os recados de exemplo"],
      },
      {
        icone: "planilha",
        titulo: "Começar no mesmo dia",
        texto: "A secretaria importa a planilha que já tem, imprime a folha de códigos e convida os professores.",
        link: ["#ap-escola", "Ver como a escola começa"],
      },
    ],
  },
];

export default function Recursos() {
  const [ativo, setAtivo] = useState(0);
  const abas = useRef<(HTMLButtonElement | null)[]>([]);
  const publico = PUBLICOS[ativo]!;

  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const mover = { ArrowRight: 1, ArrowLeft: -1 }[e.key as "ArrowRight" | "ArrowLeft"];
    let novo: number | null = mover ? (ativo + mover + PUBLICOS.length) % PUBLICOS.length : null;
    if (e.key === "Home") novo = 0;
    if (e.key === "End") novo = PUBLICOS.length - 1;
    if (novo === null) return;
    e.preventDefault();
    setAtivo(novo);
    abas.current[novo]?.focus();
  };

  return (
    <div className="ap-recursos">
      <div className="ap-recursos-abas" role="tablist" aria-label="Recursos por pessoa" onKeyDown={teclado}>
        {PUBLICOS.map((p, i) => (
          <button
            key={p.id}
            ref={(el) => {
              abas.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`ap-aba-${p.id}`}
            aria-selected={i === ativo}
            aria-controls={i === ativo ? `ap-painel-${p.id}` : undefined}
            tabIndex={i === ativo ? 0 : -1}
            onClick={() => setAtivo(i)}
          >
            {p.nome}
            <small>{p.recursos.length} recursos</small>
          </button>
        ))}
      </div>
      <div key={publico.id} className="ap-recursos-painel" role="tabpanel" id={`ap-painel-${publico.id}`} aria-labelledby={`ap-aba-${publico.id}`}>
        <p className="ap-recursos-frase">{publico.frase}</p>
        <div className="ap-recursos-grade">
          {publico.recursos.map((r, i) => (
            <article key={r.titulo} className="ap-assist-cartao ap-recurso" style={{ ["--i" as string]: i }}>
              <span className="ap-recurso-icone">
                <Icone nome={r.icone} tamanho={22} />
              </span>
              <h3>{r.titulo}</h3>
              {r.texto && <p>{r.texto}</p>}
              {r.mini}
              {r.link && (
                <a className="ap-link" href={r.link[0]}>
                  {r.link[1]}
                </a>
              )}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
