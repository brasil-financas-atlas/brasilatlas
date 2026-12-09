import { useEffect, useState } from "react";
import Icone from "../caderno/Icone";
import { irParaPasso, passoDoRoteiro, trocarPapel } from "./demonstracao";

/*
 * Roteiro guiado da demonstração: conta, em poucos passos, como uma escola põe os alunos
 * no sistema. Cada passo leva à tela certa no papel certo (direção, professor ou aluno).
 * Fica num cartão fixo no canto, que pode ser recolhido.
 */

interface Passo {
  papel: "Direção" | "Professor" | "Aluno" | null;
  titulo: string;
  texto: string;
  acao?: { rotulo: string; ir: () => void };
}

const ir = (hash: string, papel?: "direcao" | "professor") => {
  if (papel) trocarPapel(papel);
  // O número do passo no endereço força a tela a recarregar ao trocar de papel.
  window.location.hash = `${hash}${hash.includes("?") ? "&" : "?"}passo=${passoDoRoteiro() ?? 0}`;
};

const PASSOS_GUIADOS: Passo[] = [
  {
    papel: "Direção",
    titulo: "A secretaria manda a planilha",
    texto:
      'Use a planilha de exemplo e confira a prévia antes de gravar. Uma linha cita uma turma que não existe, de propósito: ela fica de fora e o resto entra. Importar de novo não duplica ninguém.',
    acao: { rotulo: "Abrir a importação", ir: () => ir("#/escola/importar", "direcao") },
  },
  {
    papel: "Direção",
    titulo: "Códigos para imprimir e recortar",
    texto:
      'Na turma 9º B (que já tem alunos cadastrados), toque em "Gerar códigos". Sai uma folha pronta para imprimir, um cartão por aluno. O sistema guarda só uma versão embaralhada de cada código.',
    acao: { rotulo: "Abrir a turma 9º B", ir: () => ir("#/escola/turma?id=demo-t2", "direcao") },
  },
  {
    papel: "Aluno",
    titulo: "O aluno entra com o código",
    texto:
      "Letras grandes, aceita minúsculas e sem hífen. A sessão termina no fim do dia ou ao sair, e sair apaga os rascunhos do aparelho: o próximo aluno do mesmo computador começa do zero.",
    acao: { rotulo: "Abrir a tela do aluno", ir: () => ir("#/aluno/entrar") },
  },
  {
    papel: "Professor",
    titulo: "Quem não veio na planilha",
    texto:
      'Como professor, ligue o código da turma. Depois, na tela do aluno, toque em "Ainda não tenho código" e peça para entrar. Volte à turma e aprove: o aluno recebe o código pessoal na hora.',
    acao: { rotulo: "Abrir a turma como professor", ir: () => ir("#/escola/turma?id=demo-t1", "professor") },
  },
  {
    papel: "Professor",
    titulo: "O painel da atividade",
    texto:
      "Uma revisão já está publicada no 9º B. Veja quem travou e em que erro, os erros mais comuns da turma e, tocando no nome de um aluno, a resolução linha por linha com as dicas que ele viu.",
    acao: { rotulo: "Abrir o painel", ir: () => ir("#/escola/painel?id=demo-at1", "professor") },
  },
  {
    papel: null,
    titulo: "O que vem a seguir",
    texto:
      "A dica escrita por inteligência artificial, adaptada ao que o aluno escreveu, e a ligação com o Moodle e com o Google Sala de Aula (turmas, alunos e atividades vindos do sistema que a escola já usa).",
  },
];

export const PASSOS: Passo[] = [
  {
    papel: null,
    titulo: "Como os alunos entram no sistema",
    texto: `Em ${PASSOS_GUIADOS.length + 1} passos você faz o papel da direção, do professor e do aluno. Sem e-mail de aluno, sem senha para esquecer, e cada escola só enxerga os próprios dados.`,
    acao: { rotulo: "Abrir a escola", ir: () => ir("#/escola", "direcao") },
  },
  ...PASSOS_GUIADOS,
];

export default function RoteiroDemonstracao() {
  const [passo, setPasso] = useState(passoDoRoteiro);
  const [recolhido, setRecolhido] = useState(false);

  useEffect(() => {
    const aoMudar = () => setPasso(passoDoRoteiro());
    window.addEventListener("atlas-roteiro", aoMudar);
    return () => window.removeEventListener("atlas-roteiro", aoMudar);
  }, []);

  // Em tela estreita o cartão cobriria a tela do passo: ao ir para ela, recolhe.
  const estreita = () => window.matchMedia("(max-width: 560px)").matches;
  const agir = (acao: () => void) => {
    acao();
    if (estreita()) setRecolhido(true);
  };

  if (passo === null) return null;
  const atual = PASSOS[Math.min(passo, PASSOS.length - 1)]!;
  const ultimo = passo >= PASSOS.length - 1;

  if (recolhido) {
    return (
      <button type="button" className="roteiro roteiro--recolhido" onClick={() => setRecolhido(false)}>
        <Icone nome="mapa" />
        Roteiro {passo + 1} de {PASSOS.length}
      </button>
    );
  }

  return (
    <aside className="roteiro" aria-label="Roteiro da demonstração" aria-live="polite">
      <div className="roteiro-topo">
        <span className="roteiro-etapa">
          Passo {passo + 1} de {PASSOS.length}
          {atual.papel && <span className="roteiro-papel">{atual.papel}</span>}
        </span>
        <button type="button" className="roteiro-icone" onClick={() => setRecolhido(true)} aria-label="Recolher o roteiro">
          <Icone nome="fechar" tamanho={16} />
        </button>
      </div>
      <div className="roteiro-progresso" aria-hidden="true">
        {PASSOS.map((_, i) => (
          <span key={i} className={i <= passo ? "feito" : ""} />
        ))}
      </div>
      <div key={passo} className="surgir">
        <h2>{atual.titulo}</h2>
        <p>{atual.texto}</p>
      </div>
      <div className="roteiro-acoes">
        {passo > 0 && (
          <button
            type="button"
            className="escola-link"
            onClick={() => {
              const anterior = passo - 1;
              irParaPasso(anterior);
              const acao = PASSOS[anterior]?.acao;
              if (acao) agir(acao.ir);
            }}
          >
            Voltar
          </button>
        )}
        {atual.acao && (
          <button type="button" className="escola-botao escola-botao--secundario" onClick={() => agir(atual.acao!.ir)}>
            {atual.acao.rotulo}
          </button>
        )}
        {ultimo ? (
          <button type="button" className="escola-botao" onClick={() => irParaPasso(null)}>
            Concluir
          </button>
        ) : (
          <button
            type="button"
            className="escola-botao"
            onClick={() => {
              const proximo = passo + 1;
              irParaPasso(proximo);
              const acao = PASSOS[proximo]?.acao;
              if (acao) agir(acao.ir);
            }}
          >
            {passo === 0 ? "Começar" : "Próximo"}
            <Icone nome="seta" />
          </button>
        )}
      </div>
    </aside>
  );
}
