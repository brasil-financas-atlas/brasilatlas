import type { AulaObecon, Exercicio } from "../tipos.js";
import { aula as eco_2_01 } from "./eco-2-01.js";

/* Aulas OBECON prontas. A ordem aqui não importa: a trilha define a ordem. */
export const AULAS_OBECON: readonly AulaObecon[] = [eco_2_01];

const POR_ID = new Map(AULAS_OBECON.map((a) => [a.id, a]));

export const aulaObecon = (id: string): AulaObecon | undefined => POR_ID.get(id);

export function exercicioObecon(id: string): { aula: AulaObecon; exercicio: Exercicio } | undefined {
  for (const aula of AULAS_OBECON) {
    const exercicio = aula.exercicios.find((e) => e.id === id);
    if (exercicio) return { aula, exercicio };
  }
  return undefined;
}
