import { useEffect, useState } from "react";
import { PERFIL } from "../../../api/src/perguntas-iniciais";
import { guardarAno, lerRespostasLocais } from "../aluno/perguntas";
import "./aviso-ia.css";

/*
 * Por que o IAguará não conversa: dito com clareza, com o que continua funcionando e com um jeito
 * de corrigir o ano ali mesmo. A regra é a Resolução CNE/CP 1/2026 (Conselho Nacional de Educação):
 * do 6º ao 9º ano, IA generativa só em atividade com mediação do professor; nunca uso autônomo.
 */

export type MotivoSemIA = "sem_ano" | "ano_sem_ia" | "desligada";

const OPCOES_ANO = PERFIL.find((p) => p.id === "ano")?.opcoes ?? [];
const rotuloAno = (v: string | undefined) => OPCOES_ANO.find((o) => o.valor === v)?.rotulo ?? v ?? "";

/** Avisa as telas que o ano mudou (o aviso some ou muda sem recarregar). */
export const EVENTO_ANO = "atlas:ano";

export function useAnoMudou(aoMudar: () => void) {
  useEffect(() => {
    window.addEventListener(EVENTO_ANO, aoMudar);
    return () => window.removeEventListener(EVENTO_ANO, aoMudar);
  }, [aoMudar]);
}

function EscolherAno({ rotulo, botao }: { rotulo: string; botao: string }) {
  const atual = lerRespostasLocais()?.entrada.perfil.ano ?? "";
  const [ano, setAno] = useState(atual);
  return (
    <form
      className="aviso-ia__ano"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ano || ano === atual) return;
        guardarAno(ano);
        window.dispatchEvent(new Event(EVENTO_ANO));
      }}
    >
      <label>
        {rotulo}
        <select value={ano} onChange={(e) => setAno(e.target.value)}>
          <option value="" disabled>
            Escolha
          </option>
          {OPCOES_ANO.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="bt bt--secundario" disabled={!ano || ano === atual}>
        {botao}
      </button>
    </form>
  );
}

const O_QUE_FUNCIONA =
  "Continua com você: as explicações prontas da equipe, os desenhos com “E se...?”, selecionar um trecho para ouvir, ver o conceito ou guardar a dúvida para o professor, e o caderno, que confere as suas contas sem IA.";

export default function AvisoSemIA({ motivo, compacto = false }: { motivo: MotivoSemIA | null; compacto?: boolean }) {
  if (!motivo) return null;
  const ano = lerRespostasLocais()?.entrada.perfil.ano;
  if (motivo === "desligada") {
    return (
      <div className="aviso-ia" role="note">
        <p className="aviso-ia__titulo">O IAguará está sem IA agora</p>
        <p>Pode ser manutenção ou o limite do dia. As explicações prontas, os desenhos e o caderno funcionam normalmente.</p>
      </div>
    );
  }
  if (motivo === "sem_ano") {
    return (
      <div className="aviso-ia" role="note">
        <p className="aviso-ia__titulo">O IAguará precisa saber o seu ano</p>
        <p>A conversa com IA é liberada por lei a partir do ensino médio.</p>
        <EscolherAno rotulo="Em que ano você está?" botao="Guardar" />
      </div>
    );
  }
  return (
    <div className="aviso-ia" role="note">
      <p className="aviso-ia__titulo">Por que o IAguará não conversa com você aqui</p>
      <p>
        Você marcou {rotuloAno(ano)}. Pela Resolução CNE/CP 1/2026, do Conselho Nacional de Educação, do 6º ao 9º ano a IA que
        escreve respostas só pode ser usada em atividade com o professor junto. A regra vale para todas as escolas do país.
      </p>
      {!compacto && <p>{O_QUE_FUNCIONA}</p>}
      <EscolherAno rotulo="Marcou o ano errado?" botao="Corrigir" />
    </div>
  );
}
