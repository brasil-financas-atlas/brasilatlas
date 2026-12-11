import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Icone from "../caderno/Icone";
import { lerHistorico } from "../aluno/historico";
import { lerCheckin, montarResumo, perguntarTutor, podeTutorIA, tutorLigado, type Troca } from "../aluno/jornada";
import { lerRespostasLocais } from "../aluno/perguntas";
import "../aluno/jornada.css";

/*
 * "Ficou com dúvida?" no fim da aula: o mesmo tutor da jornada (POST /v1/caderno/tutor), com as
 * mesmas regras: só texto, sem dado pessoal, só para o ensino médio (Resolução CNE/CP 1/2026) e só
 * quando a IA está ligada no servidor. A pergunta vai com o nome da aula na frente, para o tutor saber
 * do que se trata; a conversa fica só na tela.
 */

const LIMITE = 300;

export const prefixoDaAula = (titulo: string) => `Sobre a aula "${titulo.slice(0, 80)}": `;

export default function DuvidaAula({ titulo }: { titulo: string }) {
  const resumo = useMemo(() => montarResumo(lerHistorico(), lerRespostasLocais(), lerCheckin()), []);
  const permitido = podeTutorIA(resumo);
  const [ligado, setLigado] = useState<boolean | null>(null);
  const [trocas, setTrocas] = useState<Troca[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const prefixo = prefixoDaAula(titulo);
  const cabe = LIMITE - prefixo.length;

  useEffect(() => {
    let vivo = true;
    void tutorLigado().then((l) => vivo && setLigado(l));
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (trocas.length) fim.current?.scrollIntoView({ block: "nearest" });
  }, [trocas]);

  const sugestoes = [
    `Pode explicar "${titulo}" com outro exemplo?`,
    "Onde eu uso isso na vida real?",
    "Qual é o erro mais comum nesse assunto?",
  ];

  const enviar = async (pergunta: string) => {
    const limpa = pergunta.trim().slice(0, cabe);
    if (!limpa || pensando) return;
    const antes = trocas;
    const comPergunta: Troca[] = [...antes, { de: "aluno", texto: limpa }];
    setTrocas(comPergunta);
    setTexto("");
    setPensando(true);
    const resposta = await perguntarTutor(resumo, prefixo + limpa, antes);
    setTrocas([
      ...comPergunta,
      {
        de: "tutor",
        texto:
          resposta ??
          "Não consegui responder agora. Tente de novo daqui a pouco. Se você ainda não entrou com o código da sua turma, entre pela Área da escola: o IAguará conversa com alunos da turma.",
      },
    ]);
    setPensando(false);
  };

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    void enviar(texto);
  };

  return (
    <section className="jornada-cartao aula-duvida" aria-labelledby="duvida-titulo">
      <h2 id="duvida-titulo">
        <Icone nome="lampada" tamanho={20} />
        Ficou com dúvida? Pergunte ao IAguará
      </h2>
      {ligado === null ? (
        <p className="jornada-ajuda">Vendo se o IAguará está por aqui...</p>
      ) : !permitido ? (
        <p className="jornada-ajuda">
          A conversa com o IAguará é para quem está no ensino médio. Se é o seu caso, conte isso a ele em{" "}
          <a href="#/comecar">Começar</a> (leva três minutos) e volte aqui. Do 6º ao 9º ano, a IA ajuda só nas atividades
          que o professor abrir.
        </p>
      ) : !ligado ? (
        <p className="jornada-ajuda">
          O IAguará com IA ainda não está ligado neste endereço. Enquanto isso, o guia de <a href="#/conceitos">conceitos</a>{" "}
          explica cada assunto.
        </p>
      ) : (
        <>
          <p className="jornada-ajuda">
            Pergunte sobre o que não ficou claro nesta aula. O IAguará explica com outro exemplo e não faz a conta por você.
            A conversa some quando você sai da aula.
          </p>
          <div className="jornada-trocas" aria-live="polite">
            {trocas.map((t, i) => (
              <p key={i} className={`jornada-troca jornada-troca--${t.de}`}>
                <span className="visualmente-oculto">{t.de === "aluno" ? "Você:" : "IAguará:"}</span>
                {t.texto}
              </p>
            ))}
            {pensando && (
              <p className="jornada-troca jornada-troca--tutor jornada-troca--pensando" role="status">
                O IAguará está pensando...
              </p>
            )}
            <div ref={fim} />
          </div>
          {trocas.length === 0 && (
            <div className="jornada-sugestoes">
              {sugestoes.map((s) => (
                <button key={s} type="button" onClick={() => void enviar(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <form className="jornada-form" onSubmit={aoEnviar}>
            <label className="visualmente-oculto" htmlFor="duvida-aula">
              Sua dúvida sobre esta aula
            </label>
            <textarea
              id="duvida-aula"
              rows={2}
              maxLength={cabe}
              value={texto}
              placeholder="Escreva sua dúvida (sem nome nem dados pessoais)"
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void enviar(texto);
                }
              }}
            />
            <button type="submit" className="escola-botao" disabled={pensando || !texto.trim()}>
              <Icone nome="enviar" tamanho={16} />
              Enviar
            </button>
          </form>
        </>
      )}
    </section>
  );
}
