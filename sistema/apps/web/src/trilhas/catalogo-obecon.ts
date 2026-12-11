/*
 * Módulos da trilha OBECON. Escrito à mão (não vem do site antigo). O conteúdo das aulas prontas fica em
 * apps/api/src/obecon/aulas; as outras aparecem como "em produção".
 *
 * Ordem e escolha dos temas: syllabus 2026 da OBECON e contagem das questões das provas de 2024 a 2026
 * (micro é o mais cobrado, depois macro, depois finanças). Detalhes em docs/0009-trilha-obecon.md.
 */
import { AULAS_OBECON } from "../../../api/src/obecon/aulas";
import type { AulaCatalogo, Modulo } from "./tipos";

const prontas = new Map(AULAS_OBECON.map((a) => [a.id, a]));

function aula(id: string, titulo: string): AulaCatalogo {
  const pronta = prontas.get(id);
  const numero = Number(id.split("-")[2]);
  return pronta
    ? { id, numero, titulo: pronta.titulo, estado: "pronta", origem: "obecon", minutosLeitura: pronta.minutosLeitura, formato: "rica" }
    : { id, numero, titulo, estado: "em-producao", origem: "obecon" };
}

export const MODULOS_OBECON: Modulo[] = [
  {
    id: "eco-1",
    materia: "economia",
    numero: 1,
    titulo: "Pensar como economista",
    descricao: "Escassez, escolhas e incentivos: o jeito de raciocinar que a prova cobra em todas as áreas.",
    aulas: [
      aula("eco-1-01", "Escassez e custo de oportunidade"),
      aula("eco-1-02", "Decidir na margem e o custo afundado"),
      aula("eco-1-03", "Vantagem comparativa e comércio"),
      aula("eco-1-04", "Causa ou coincidência: experimentos em economia"),
    ],
  },
  {
    id: "eco-2",
    materia: "economia",
    numero: 2,
    titulo: "Mercados",
    descricao: "Oferta, demanda e o que acontece quando o governo mexe no preço. O assunto mais cobrado da OBECON.",
    aulas: [
      aula("eco-2-01", "Oferta e demanda"),
      aula("eco-2-02", "Impostos, subsídios e preços tabelados"),
      aula("eco-2-03", "Elasticidade"),
    ],
  },
  {
    id: "eco-3",
    materia: "economia",
    numero: 3,
    titulo: "Empresas e concorrência",
    descricao: "De muitas empresas a uma só: preço, lucro e estratégia.",
    aulas: [aula("eco-3-01", "Monopólio, oligopólio e teoria dos jogos"), aula("eco-3-02", "Custos e a decisão de produzir")],
  },
  {
    id: "eco-4",
    materia: "economia",
    numero: 4,
    titulo: "Falhas de mercado",
    descricao: "Quando o mercado sozinho erra a quantidade, e o que governo e contratos podem fazer.",
    aulas: [aula("eco-4-01", "Externalidades e bens públicos"), aula("eco-4-02", "Informação assimétrica")],
  },
  {
    id: "eco-5",
    materia: "economia",
    numero: 5,
    titulo: "Economia comportamental",
    descricao: "As decisões de gente de verdade: vieses, aversão à perda e empurrões.",
    aulas: [aula("eco-5-01", "Vieses, aversão à perda e nudges")],
  },
  {
    id: "eco-6",
    materia: "economia",
    numero: 6,
    titulo: "Medir a economia",
    descricao: "PIB, inflação, desemprego e desigualdade: os números que abrem o noticiário.",
    aulas: [aula("eco-6-01", "PIB, inflação e desigualdade"), aula("eco-6-02", "Desemprego e mercado de trabalho")],
  },
  {
    id: "eco-7",
    materia: "economia",
    numero: 7,
    titulo: "Política econômica",
    descricao: "Juros, moeda, gastos do governo e o que cada um faz com preços e emprego.",
    aulas: [
      aula("eco-7-01", "Banco Central, Selic e inflação"),
      aula("eco-7-02", "Moeda, bancos e crédito"),
      aula("eco-7-03", "Política fiscal e dívida pública"),
      aula("eco-7-04", "Oferta e demanda agregadas"),
    ],
  },
  {
    id: "eco-8",
    materia: "economia",
    numero: 8,
    titulo: "Mundo e longo prazo",
    descricao: "Câmbio, comércio entre países e por que uns países enriquecem e outros não.",
    aulas: [aula("eco-8-01", "Câmbio, tarifas e balança comercial"), aula("eco-8-02", "Crescimento econômico"), aula("eco-8-03", "Instituições e desenvolvimento")],
  },
  {
    id: "eco-9",
    materia: "economia",
    numero: 9,
    titulo: "Finanças na OBECON",
    descricao: "Risco, bolhas e golpes. Complementa as aulas de finanças da trilha BRHSIC.",
    aulas: [aula("eco-9-01", "Bolhas e o mercado eficiente"), aula("eco-9-02", "Pirâmides, Ponzi e fraudes")],
  },
];
