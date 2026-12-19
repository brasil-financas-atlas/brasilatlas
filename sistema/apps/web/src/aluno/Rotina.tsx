import { useEffect, useMemo, useRef, useState } from "react";
import Icone from "../caderno/Icone";
import { pedacosParaFala } from "../trilhas/podcast";
import { revisoesDasAulas } from "../simulado/simulado";
import { lerHistorico } from "./historico";
import { lerErrosAula } from "./memoria";
import { DIAS_SEMANA, arquivoIcs, guardarAgenda, lerAgenda, linkGoogleAgenda, resumoDoDia, type Agenda } from "./rotina";

/*
 * "Sua rotina" na Jornada: revisão no tempo certo e modo prova, o resumo do dia para ouvir e a agenda
 * de estudos no Google Agenda ou no calendário do celular. Tudo sem IA e sem sair do aparelho.
 */

export default function Rotina({ proximaAula, tempoSemana }: { proximaAula: string | null; tempoSemana: string | undefined }) {
  const revisoes = useMemo(() => revisoesDasAulas(), []);
  const hoje = revisoes.filter((r) => r.paraHoje).length;
  const amanha = revisoes.filter((r) => r.emDias === 1).length;
  const proximaEm = revisoes.find((r) => !r.paraHoje)?.emDias;

  return (
    <section className="jornada-rotina" aria-labelledby="rotina-titulo">
      <h2 id="rotina-titulo">Sua rotina</h2>
      <div className="jornada-rotina__grade">
        <div className="jornada-cartao rotina-revisao">
          <h3>
            <Icone nome="relogio" tamanho={18} /> Revisão e modo prova
          </h3>
          <p className="jornada-ajuda">
            {hoje
              ? `${hoje === 1 ? "1 questão que você errou volta" : `${hoje} questões que você errou voltam`} hoje. Revisar 1, 3 e 7 dias depois faz lembrar por muito mais tempo.`
              : proximaEm
                ? `Nenhuma revisão para hoje. A próxima volta em ${proximaEm === 1 ? "1 dia" : `${proximaEm} dias`}.`
                : "Errou uma questão numa aula ou no simulado? Ela volta 1, 3 e 7 dias depois, na hora em que você ia esquecer."}
          </p>
          <div className="rotina-acoes">
            {hoje > 0 && (
              <a className="jornada-proximo" href="#/simulado?revisao=1">
                Revisar agora
                <Icone nome="seta" />
              </a>
            )}
            <a className={hoje > 0 ? "jornada-aula" : "jornada-proximo"} href="#/simulado">
              Simulado cronometrado
              {hoje > 0 ? null : <Icone nome="seta" />}
            </a>
          </div>
        </div>

        <ResumoDoDia revisarHoje={hoje} revisarAmanha={amanha} proximaAula={proximaAula} />
      </div>
      <AgendaDeEstudos tempoSemana={tempoSemana} />
    </section>
  );
}

const temVoz = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

function ResumoDoDia(p: { revisarHoje: number; revisarAmanha: number; proximaAula: string | null }) {
  const partes = useMemo(
    () => resumoDoDia({ errosAula: lerErrosAula(), historico: lerHistorico(), revisarHoje: p.revisarHoje, revisarAmanha: p.revisarAmanha, proximaAula: p.proximaAula }),
    [p.revisarHoje, p.revisarAmanha, p.proximaAula],
  );
  const [lendo, setLendo] = useState(false);
  const vez = useRef(0);

  useEffect(
    () => () => {
      vez.current++;
      if (temVoz()) window.speechSynthesis.cancel();
    },
    [],
  );

  const alternar = () => {
    const voz = window.speechSynthesis;
    voz.cancel();
    const minha = ++vez.current;
    if (lendo) {
      setLendo(false);
      return;
    }
    const pedacos = partes.flatMap((t) => pedacosParaFala(t));
    const brasileira = voz.getVoices().find((v) => v.lang.toLowerCase().replace("_", "-") === "pt-br");
    setLendo(true);
    pedacos.forEach((texto, i) => {
      const fala = new SpeechSynthesisUtterance(texto);
      fala.lang = "pt-BR";
      fala.rate = 1;
      if (brasileira) fala.voice = brasileira;
      if (i === pedacos.length - 1) fala.onend = () => vez.current === minha && setLendo(false);
      fala.onerror = () => vez.current === minha && setLendo(false);
      voz.speak(fala);
    });
  };

  return (
    <div className="jornada-cartao rotina-resumo">
      <h3>
        <Icone nome="som" tamanho={18} /> Resumo do dia
      </h3>
      <p className="jornada-ajuda">Meio minuto em áudio com o que você fez hoje, o que revisar e o próximo passo. Bom para ouvir no caminho.</p>
      {temVoz() && (
        <button type="button" className="jornada-proximo rotina-ouvir" aria-pressed={lendo} onClick={alternar}>
          <Icone nome={lendo ? "parar" : "som"} tamanho={18} />
          {lendo ? "Parar" : "Ouvir resumo do dia"}
        </button>
      )}
      <details className="rotina-texto">
        <summary>Ler o resumo</summary>
        {partes.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </details>
    </div>
  );
}

function AgendaDeEstudos({ tempoSemana }: { tempoSemana: string | undefined }) {
  const [agenda, setAgenda] = useState<Agenda>(() => lerAgenda(tempoSemana));
  const mudar = (a: Agenda) => {
    setAgenda(a);
    guardarAgenda(a);
  };
  const detalhe = "Abra brasilatlas.org/#/jornada e siga o próximo passo. Revisão e simulado também contam.";
  const vazia = agenda.dias.length === 0;

  const baixar = () => {
    const url = URL.createObjectURL(new Blob([arquivoIcs(agenda, detalhe)], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "estudos-brasil-atlas.ics";
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="jornada-cartao rotina-agenda">
      <h3>
        <Icone nome="calendario" tamanho={18} /> Agenda de estudos
      </h3>
      <p className="jornada-ajuda">Escolha os dias e o horário. O estudo entra na sua agenda, com lembrete 10 minutos antes.</p>
      <div className="rotina-agenda__campos">
        <div className="rotina-dias" role="group" aria-label="Dias da semana">
          {DIAS_SEMANA.map((d) => (
            <button
              key={d.n}
              type="button"
              aria-pressed={agenda.dias.includes(d.n)}
              onClick={() =>
                mudar({ ...agenda, dias: agenda.dias.includes(d.n) ? agenda.dias.filter((x) => x !== d.n) : [...agenda.dias, d.n].sort() })
              }
            >
              {d.curto}
            </button>
          ))}
        </div>
        <label>
          Horário
          <input type="time" value={agenda.hora} onChange={(e) => /^\d{2}:\d{2}$/.test(e.target.value) && mudar({ ...agenda, hora: e.target.value })} />
        </label>
        <label>
          Duração
          <select value={agenda.minutos} onChange={(e) => mudar({ ...agenda, minutos: Number(e.target.value) })}>
            {[15, 20, 30, 45, 60, 90].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="rotina-acoes">
        <a
          className={`jornada-proximo${vazia ? " rotina-desligado" : ""}`}
          href={vazia ? undefined : linkGoogleAgenda(agenda, detalhe)}
          aria-disabled={vazia}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icone nome="calendario" tamanho={18} />
          Pôr no Google Agenda
        </a>
        <button type="button" className="jornada-aula" disabled={vazia} onClick={baixar}>
          Baixar para o celular (.ics)
        </button>
      </div>
      {vazia && <p className="jornada-ajuda">Escolha pelo menos um dia.</p>}
    </div>
  );
}
