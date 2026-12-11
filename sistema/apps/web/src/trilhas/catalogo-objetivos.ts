/*
 * Módulos dos objetivos que nem a BRHSIC nem a OBECON cobrem: carreira no mercado financeiro, economia e
 * política, e negócio próprio. As aulas prontas ficam em apps/api/src/obecon/aulas (mesmo formato rico).
 */
import { AULAS_OBECON } from "../../../api/src/obecon/aulas";
import type { AulaCatalogo, Modulo } from "./tipos";

const prontas = new Map(AULAS_OBECON.map((a) => [a.id, a]));

function aula(id: string, titulo: string): AulaCatalogo {
  const pronta = prontas.get(id);
  const numero = Number(id.split("-")[2]);
  return pronta
    ? { id, numero, titulo: pronta.titulo, estado: "pronta", origem: "objetivos", minutosLeitura: pronta.minutosLeitura, formato: "rica" }
    : { id, numero, titulo, estado: "em-producao", origem: "objetivos" };
}

export const MODULOS_OBJETIVOS: Modulo[] = [
  {
    id: "car-1",
    materia: "financas",
    numero: 1,
    titulo: "Carreira no mercado financeiro",
    descricao: "O que fazem os bancos de investimento, as gestoras e os analistas, e o que estudar para chegar lá.",
    aulas: [aula("car-1-01", "O que faz um banco de investimento"), aula("car-1-02", "Gestoras, análise e mesa: as outras áreas")],
  },
  {
    id: "pol-1",
    materia: "economia",
    numero: 1,
    titulo: "Economia e política",
    descricao: "Como ler uma proposta econômica, um orçamento público e uma promessa de campanha.",
    aulas: [aula("pol-1-01", "Como avaliar uma proposta econômica"), aula("pol-1-02", "O orçamento do governo por dentro")],
  },
  {
    id: "emp-1",
    materia: "financas",
    numero: 1,
    titulo: "Seu próprio negócio",
    descricao: "Preço, custo, margem e o ponto em que o negócio começa a dar lucro.",
    aulas: [aula("emp-1-01", "Do preço ao lucro: as contas de quem empreende"), aula("emp-1-02", "Caixa, capital de giro e quando pedir empréstimo")],
  },
];
