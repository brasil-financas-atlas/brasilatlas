import type { AulaObecon, Exercicio } from "../tipos.js";
import { aula as eco_2_01 } from "./eco-2-01.js";
import { aula as eco_2_02 } from "./eco-2-02.js";
import { aula as eco_3_01 } from "./eco-3-01.js";
import { aula as eco_4_01 } from "./eco-4-01.js";
import { aula as eco_4_02 } from "./eco-4-02.js";
import { aula as eco_5_01 } from "./eco-5-01.js";
import { aula as eco_6_01 } from "./eco-6-01.js";
import { aula as eco_7_01 } from "./eco-7-01.js";
import { aula as car_1_01 } from "./car-1-01.js";
import { aula as pol_1_01 } from "./pol-1-01.js";
import { aula as emp_1_01 } from "./emp-1-01.js";
import { aula as mat_1_01 } from "./mat-1-01.js";
import { aula as mat_1_02 } from "./mat-1-02.js";
import { aula as mat_1_03 } from "./mat-1-03.js";
import { aula as mat_1_04 } from "./mat-1-04.js";
import { aula as mat_1_07 } from "./mat-1-07.js";
import { aula as mat_2_01 } from "./mat-2-01.js";
import { aula as mat_2_02 } from "./mat-2-02.js";
import { aula as mat_2_03 } from "./mat-2-03.js";
import { aula as mat_2_04 } from "./mat-2-04.js";
import { aula as mat_2_05 } from "./mat-2-05.js";

/* Aulas no formato rico prontas (OBECON e objetivos). A ordem aqui não importa: a trilha define a ordem. */
export const AULAS_OBECON: readonly AulaObecon[] = [
  eco_2_01,
  eco_2_02,
  eco_3_01,
  eco_4_01,
  eco_4_02,
  eco_5_01,
  eco_6_01,
  eco_7_01,
  car_1_01,
  pol_1_01,
  emp_1_01,
  mat_1_01,
  mat_1_02,
  mat_1_03,
  mat_1_04,
  mat_1_07,
  mat_2_01,
  mat_2_02,
  mat_2_03,
  mat_2_04,
  mat_2_05,
];

const POR_ID = new Map(AULAS_OBECON.map((a) => [a.id, a]));

export const aulaObecon = (id: string): AulaObecon | undefined => POR_ID.get(id);

export function exercicioObecon(id: string): { aula: AulaObecon; exercicio: Exercicio } | undefined {
  for (const aula of AULAS_OBECON) {
    const exercicio = aula.exercicios.find((e) => e.id === id);
    if (exercicio) return { aula, exercicio };
  }
  return undefined;
}
