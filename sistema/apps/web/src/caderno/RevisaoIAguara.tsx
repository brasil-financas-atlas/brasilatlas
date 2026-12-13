import { useState } from "react";
import { tutorIAPermitido } from "../../../api/src/jornada";
import { lerRespostasLocais } from "../aluno/perguntas";
import { comConta } from "../conta/sessao";
import IAguara from "../design/IAguara";

/*
 * Revisão do raciocínio sob pedido. As contas já foram conferidas e estão certas; o aluno pede ao IAguará
 * para olhar se a montagem responde ao enunciado (fórmula, dados, unidade, o que a pergunta pede).
 * Só sob pedido, para custar pouco, e só no ensino médio (Resolução CNE/CP 1/2026), como o resto da IA.
 * A resposta é uma pergunta ou "não achei nada estranho"; nunca a resposta nem uma nota.
 */

type Fase = { tipo: "parado" } | { tipo: "pensando" } | { tipo: "pergunta"; texto: string } | { tipo: "nada" } | { tipo: "entrar" } | { tipo: "falhou" };

export default function RevisaoIAguara({ enunciado, linhas }: { enunciado: string; linhas: string[] }) {
  const [fase, setFase] = useState<Fase>({ tipo: "parado" });
  if (!tutorIAPermitido(lerRespostasLocais()?.entrada.perfil ?? {})) return null;

  const pedir = async () => {
    setFase({ tipo: "pensando" });
    const preenchidas = linhas.filter((l) => l.trim());
    try {
      const r = await fetch(
        "/v1/caderno/dica-teste",
        await comConta({
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            enunciado: enunciado.slice(0, 1000),
            linhas: preenchidas.slice(0, 60).map((l) => l.slice(0, 300)),
            linha: Math.min(60, Math.max(1, preenchidas.length)),
            tipoErro: null,
            revisao: true,
          }),
        }),
      );
      if (r.status === 401) return setFase({ tipo: "entrar" });
      if (!r.ok) return setFase({ tipo: "falhou" });
      const d = (await r.json()) as { texto: string | null; semProblema?: boolean };
      setFase(d.semProblema || !d.texto ? { tipo: "nada" } : { tipo: "pergunta", texto: d.texto });
    } catch {
      setFase({ tipo: "falhou" });
    }
  };

  if (fase.tipo === "parado" || fase.tipo === "pensando") {
    return (
      <p className="caderno-revisao">
        <button type="button" className="caderno-link" onClick={pedir} disabled={fase.tipo === "pensando"}>
          {fase.tipo === "pensando" ? "O IAguará está lendo..." : "IAguará, confere se o meu raciocínio responde ao enunciado?"}
        </button>
      </p>
    );
  }

  return (
    <aside className="caderno-dica caderno-revisao-cartao" aria-label="Olhar do IAguará">
      <IAguara expressao={fase.tipo === "nada" ? "comemorando" : "atento"} tamanho={40} />
      <p>
        {fase.tipo === "pergunta" && fase.texto}
        {fase.tipo === "nada" && "Não achei nada estranho na montagem. Releia a pergunta do enunciado uma última vez antes de seguir."}
        {fase.tipo === "falhou" && "Não deu para o IAguará olhar agora. Tente de novo daqui a pouco."}
        {fase.tipo === "entrar" && (
          <>
            Para o IAguará olhar o raciocínio, <a href={`#/conta?volta=${encodeURIComponent(location.hash)}`}>entre na sua conta</a>.
          </>
        )}
      </p>
    </aside>
  );
}
