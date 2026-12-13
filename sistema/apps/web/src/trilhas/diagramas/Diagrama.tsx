import type { ReactNode } from "react";
import type { IdDiagrama } from "../../../../api/src/obecon/diagramas";
import Balanca from "./Balanca";
import Bens from "./Bens";
import Inflacao from "./Inflacao";
import Investimentos from "./Investimentos";
import Juros from "./Juros";
import Jogo from "./Jogo";
import Limoes from "./Limoes";
import Lorenz from "./Lorenz";
import Mercado from "./Mercado";
import Pib from "./Pib";
import Porcentagem from "./Porcentagem";
import PontoEquilibrio from "./PontoEquilibrio";
import Prospect from "./Prospect";
import Reta from "./Reta";
import Fracoes from "./Fracoes";
import Selic from "./Selic";
import "./diagramas.css";

/* Escolhe o desenho pelo id da lista fechada. A ação define o estado inicial. */

const COMPONENTES = {
  mercado: Mercado,
  jogo: Jogo,
  limoes: Limoes,
  prospect: Prospect,
  lorenz: Lorenz,
  pib: Pib,
  selic: Selic,
  bens: Bens,
  equilibrio: PontoEquilibrio,
  juros: Juros,
  inflacao: Inflacao,
  porcentagem: Porcentagem,
  balanca: Balanca,
  investimentos: Investimentos,
  reta: Reta,
  fracoes: Fracoes,
} satisfies Record<IdDiagrama, unknown>;

export default function Diagrama({
  id,
  acao,
  titulo,
  legenda,
  destaque,
}: {
  id: IdDiagrama;
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const C = COMPONENTES[id];
  return <C acao={acao} titulo={titulo} legenda={legenda} destaque={destaque} />;
}
