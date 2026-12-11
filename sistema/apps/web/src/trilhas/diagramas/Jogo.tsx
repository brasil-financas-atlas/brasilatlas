import { useEffect, useState, type ReactNode } from "react";
import { Botoes, Figura } from "./comum";

/* Jogo 2x2: o aluno testa cada célula (alguém quer trocar?) e vê melhores respostas e equilíbrio de Nash. */

interface Jogo {
  titulo: string;
  linha: string;
  coluna: string;
  estrategias: [string, string];
  /** pagamentos[i][j] = [jogador da linha, jogador da coluna] */
  pagamentos: [[number, number], [number, number]][];
  unidade: string;
  moral: string;
}

export const JOGOS: Record<string, Jogo> = {
  dilema_prisioneiros: {
    titulo: "Dilema dos prisioneiros",
    linha: "Ana",
    coluna: "Beto",
    estrategias: ["Ficar calado", "Delatar"],
    // Anos de prisão, em negativo: mais perto de zero é melhor.
    pagamentos: [
      [
        [-1, -1],
        [-10, 0],
      ],
      [
        [0, -10],
        [-6, -6],
      ],
    ],
    unidade: "anos de prisão (negativo)",
    moral: "Cada um, pensando só em si, delata. Os dois acabam pior do que se tivessem ficado calados.",
  },
  cartel: {
    titulo: "Duas empresas e o cartel",
    linha: "Empresa Arara",
    coluna: "Empresa Buriti",
    estrategias: ["Preço alto", "Preço baixo"],
    pagamentos: [
      [
        [12, 12],
        [3, 16],
      ],
      [
        [16, 3],
        [6, 6],
      ],
    ],
    unidade: "lucro em R$ milhões",
    moral: "O acordo de preço alto dá mais lucro aos dois, mas cada um ganha traindo. Por isso cartéis são instáveis e precisam de punição para durar.",
  },
  coordenacao: {
    titulo: "Jogo de coordenação",
    linha: "Ana",
    coluna: "Beto",
    estrategias: ["Feira", "Parque"],
    pagamentos: [
      [
        [3, 2],
        [0, 0],
      ],
      [
        [0, 0],
        [2, 3],
      ],
    ],
    unidade: "satisfação",
    moral: "Há dois equilíbrios de Nash. Combinar antes, ou uma regra comum, resolve: é o papel de convenções como dirigir do lado direito.",
  },
};

type Celula = [0 | 1, 0 | 1];

/** A célula é melhor resposta para quem joga na linha (comparando a mesma coluna) e na coluna (mesma linha). */
export function melhoresRespostas(j: Jogo) {
  const linha = (i: 0 | 1, k: 0 | 1) => j.pagamentos[i]![k]![0] >= j.pagamentos[1 - i]![k]![0];
  const coluna = (i: 0 | 1, k: 0 | 1) => j.pagamentos[i]![k]![1] >= j.pagamentos[i]![1 - k]![1];
  return { linha, coluna, nash: (i: 0 | 1, k: 0 | 1) => linha(i, k) && coluna(i, k) };
}

export default function DiagramaJogo({
  acao = "dilema_prisioneiros",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const [chave, setChave] = useState(acao in JOGOS ? acao : "dilema_prisioneiros");
  const [escolhida, setEscolhida] = useState<Celula | null>(null);
  const [mostrar, setMostrar] = useState<"nada" | "respostas" | "nash">("nada");

  useEffect(() => {
    if (acao in JOGOS) {
      setChave(acao);
      setEscolhida(null);
      setMostrar("nada");
    }
  }, [acao]);

  const j = JOGOS[chave]!;
  const mr = melhoresRespostas(j);
  const idx = [0, 1] as const;

  let leitura: string;
  if (escolhida) {
    const [i, k] = escolhida;
    const [pl, pc] = j.pagamentos[i]![k]!;
    const querLinha = !mr.linha(i, k);
    const querColuna = !mr.coluna(i, k);
    const partes = [
      querLinha
        ? `${j.linha} ganharia mais trocando para "${j.estrategias[1 - i]}" (${j.pagamentos[1 - i]![k]![0]} em vez de ${pl}).`
        : `${j.linha} não ganha nada trocando.`,
      querColuna
        ? `${j.coluna} ganharia mais trocando para "${j.estrategias[1 - k]}" (${j.pagamentos[i]![1 - k]![1]} em vez de ${pc}).`
        : `${j.coluna} não ganha nada trocando.`,
    ];
    leitura = `${j.linha}: "${j.estrategias[i]}", ${j.coluna}: "${j.estrategias[k]}". ${partes.join(" ")} ${
      !querLinha && !querColuna ? "Ninguém quer mudar sozinho: é um equilíbrio de Nash." : "Não é equilíbrio: alguém quer mudar."
    }`;
  } else if (mostrar === "nash") {
    leitura = j.moral;
  } else {
    leitura = `Toque numa célula para testar: algum dos dois ganharia mais mudando de estratégia sozinho? Pagamentos em ${j.unidade}; o primeiro número é de ${j.linha}, o segundo de ${j.coluna}.`;
  }

  const controles = (
    <>
      <Botoes
        rotulo="Jogo"
        valor={chave}
        aoEscolher={(v) => {
          setChave(v);
          setEscolhida(null);
          setMostrar("nada");
        }}
        opcoes={Object.entries(JOGOS).map(([valor, g]) => ({ valor, rotulo: g.titulo }))}
      />
      <Botoes
        rotulo="Mostrar"
        valor={mostrar}
        aoEscolher={setMostrar}
        opcoes={[
          { valor: "nada", rotulo: "Só a tabela" },
          { valor: "respostas", rotulo: "Melhores respostas" },
          { valor: "nash", rotulo: "Equilíbrio de Nash" },
        ]}
      />
    </>
  );

  return (
    <Figura titulo={titulo} legenda={legenda} leitura={leitura} controles={controles} destaque={destaque}>
      <table className="diag-matriz">
        <caption className="visualmente-oculto">
          {j.titulo}: linhas são as estratégias de {j.linha}, colunas as de {j.coluna}.
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="visualmente-oculto">Estratégias</span>
            </th>
            {idx.map((k) => (
              <th key={k} scope="col">
                {j.coluna}: {j.estrategias[k]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {idx.map((i) => (
            <tr key={i}>
              <th scope="row">
                {j.linha}: {j.estrategias[i]}
              </th>
              {idx.map((k) => {
                const [pl, pc] = j.pagamentos[i]![k]!;
                const marcada = escolhida?.[0] === i && escolhida?.[1] === k;
                const nash = mostrar === "nash" && mr.nash(i, k);
                const vendoRespostas = mostrar !== "nada";
                return (
                  <td key={k}>
                    <button
                      type="button"
                      className={`diag-celula${nash ? " diag-celula--nash" : ""}`}
                      aria-pressed={marcada}
                      aria-label={`${j.estrategias[i]} e ${j.estrategias[k]}: ${j.linha} ${pl}, ${j.coluna} ${pc}${nash ? ", equilíbrio de Nash" : ""}`}
                      onClick={() => setEscolhida([i, k])}
                    >
                      <span className={`diag-pagamento diag-pagamento--linha${vendoRespostas && mr.linha(i, k) ? " diag-pagamento--melhor" : ""}`}>
                        {pl}
                      </span>
                      <span className={`diag-pagamento diag-pagamento--coluna${vendoRespostas && mr.coluna(i, k) ? " diag-pagamento--melhor" : ""}`}>
                        {pc}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Figura>
  );
}
