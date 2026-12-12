import { useState, type FormEvent } from "react";
import { comConta } from "../conta/sessao";
import IAguara from "../design/IAguara";
import { respostaPronta, type IntencaoConversa } from "../../../api/src/conversa-pronta";
import { ehVisual, visualPara, type Visual } from "../../../api/src/visuais";
import Relembre from "./Relembre";
import { Ouvir } from "../voz";
import { dicaPara } from "./dicas";
import type { TipoErro } from "./cas/tipos";

/* Cartão com a dica do primeiro erro: uma pergunta, sem dar a resposta.
   A explicação técnica fica recolhida (é para o professor). */
export default function CartaoDica({
  linha,
  tipo,
  texto,
  titulo,
  contexto,
}: {
  linha: number;
  tipo: TipoErro | null;
  /** Texto vindo do servidor (atividades); sem ele, a dica pronta deste aparelho. */
  texto?: string;
  titulo?: string;
  /** Enunciado e linhas: liga o desenho do conceito e a conversa sobre a dica. */
  contexto?: { enunciado: string; linhas: string[]; ia: boolean };
}) {
  const [explicar, setExplicar] = useState(false);
  const pronta = dicaPara(tipo);
  const dica = texto ?? pronta.dica;
  // A explicação técnica só faz sentido quando há um tipo de erro (a dica de "pedir ajuda" não tem).
  const explicacao = texto && !tipo ? null : pronta.explicacao;
  return (
    <aside className="caderno-dica" aria-label="Dica">
      <div className="caderno-dica__titulo">
        <IAguara expressao="pensando" tamanho={52} />
        <span>{titulo ?? `Dica para a linha ${linha}`}</span>
      </div>
      <p className="caderno-dica__texto">{dica}</p>
      <Ouvir texto={dica} rotulo="Ouvir a dica" />
      {explicacao && (
        <button type="button" className="caderno-link" aria-expanded={explicar} onClick={() => setExplicar((v) => !v)}>
          {explicar ? "Esconder explicação" : "Explicação para o professor"}
        </button>
      )}
      {explicar && explicacao && <p className="caderno-dica__explicacao">{explicacao}</p>}
      {contexto && <Conversa linha={linha} tipo={tipo} dica={dica} contexto={contexto} />}
    </aside>
  );
}

type Troca = { de: "aluno" | "tutor"; texto: string };

const OPCOES: { intencao: IntencaoConversa; rotulo: string }[] = [
  { intencao: "porque", rotulo: "Por que está errado?" },
  { intencao: "nao_entendi", rotulo: "Não entendi a dica" },
  { intencao: "discordo", rotulo: "Acho que minha linha está certa" },
];

/** Desenho do conceito e conversa sobre a dica: o aluno pode questionar o feedback. */
function Conversa({
  linha,
  tipo,
  dica,
  contexto,
}: {
  linha: number;
  tipo: TipoErro | null;
  dica: string;
  contexto: { enunciado: string; linhas: string[]; ia: boolean };
}) {
  const [visual, setVisual] = useState<Visual | null>(() => visualPara(tipo, contexto.enunciado, contexto.linhas));
  const [trocas, setTrocas] = useState<Troca[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const linhaAcima = contexto.linhas[linha - 2];

  const perguntar = async (pergunta: string, intencao: IntencaoConversa) => {
    const limpa = pergunta.trim().slice(0, 300);
    if (!limpa || pensando) return;
    const antes = trocas;
    const comPergunta: Troca[] = [...antes, { de: "aluno", texto: limpa }];
    setTrocas(comPergunta);
    setTexto("");
    let resposta: string | null = null;
    if (contexto.ia) {
      setPensando(true);
      try {
        const r = await fetch("/v1/caderno/dica-conversa", await comConta({
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            enunciado: contexto.enunciado.slice(0, 1000),
            linhas: contexto.linhas.slice(0, 60).map((l) => l.slice(0, 300)),
            linha,
            tipoErro: tipo,
            dica: dica.slice(0, 400),
            pergunta: limpa,
            conversa: antes.slice(-6).map((t) => ({ de: t.de, texto: t.texto.slice(0, 600) })),
          }),
        }));
        if (r.ok) {
          const d = (await r.json()) as { resposta?: string | null; visual?: unknown };
          if (ehVisual(d.visual)) setVisual(d.visual);
          if (typeof d.resposta === "string" && d.resposta) resposta = d.resposta;
        }
      } catch {
        // Sem rede: fica a resposta pronta.
      }
      setPensando(false);
    }
    setTrocas([...comPergunta, { de: "tutor", texto: resposta ?? respostaPronta(tipo, intencao) }]);
  };

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    void perguntar(texto, "nao_entendi");
  };

  return (
    <>
      {visual && <Relembre visual={visual} enunciado={contexto.enunciado} {...(linhaAcima !== undefined ? { linhaAcima } : {})} />}
      <div className="dica-conversa">
        {trocas.map((t, i) => (
          <p key={i} className={`dica-conversa__troca dica-conversa__troca--${t.de}`}>
            <span className="visualmente-oculto">{t.de === "aluno" ? "Você:" : "Tutor:"}</span>
            {t.texto}
          </p>
        ))}
        {pensando && (
          <p className="dica-conversa__troca dica-conversa__troca--tutor" role="status">
            Pensando...
          </p>
        )}
        <div className="dica-conversa__opcoes" role="group" aria-label="Questionar esta dica">
          {OPCOES.map((o) => (
            <button key={o.intencao} type="button" disabled={pensando} onClick={() => void perguntar(o.rotulo, o.intencao)}>
              {o.rotulo}
            </button>
          ))}
        </div>
        {contexto.ia && (
          <>
            <form onSubmit={aoEnviar}>
              <label className="visualmente-oculto" htmlFor={`conversa-dica-${linha}`}>
                Sua pergunta sobre a dica
              </label>
              <input
                id={`conversa-dica-${linha}`}
                maxLength={300}
                value={texto}
                placeholder="Ou pergunte do seu jeito"
                onChange={(e) => setTexto(e.target.value)}
              />
              <button type="submit" className="caderno-botao" disabled={pensando || !texto.trim()}>
                Perguntar
              </button>
            </form>
            <p className="dica-conversa__aviso">Quem responde aqui é uma IA. Ela não dá a resposta: ajuda você a achar o erro.</p>
          </>
        )}
      </div>
    </>
  );
}
