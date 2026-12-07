import { useId } from "react";
import { temas, type Filtro, type Nivel } from "./filtro";

const NIVEIS: { valor: Nivel; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "basico", rotulo: "Básicos" },
  { valor: "desafio", rotulo: "Desafios" },
];

/** Busca, nível e tema. Cada mudança devolve o filtro inteiro novo. */
export function FiltroBarra({ filtro, mudar, total }: { filtro: Filtro; mudar: (f: Filtro) => void; total: number }) {
  const id = useId();
  return (
    <div className="banco-filtro">
      <div className="banco-filtro__linha">
        <label className="banco-busca" htmlFor={id}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" strokeLinecap="round" />
          </svg>
          <span className="visualmente-oculto">Buscar problema</span>
          <input
            id={id}
            type="search"
            value={filtro.busca}
            placeholder="Buscar: inflação, cartão, logaritmo..."
            onChange={(e) => mudar({ ...filtro, busca: e.target.value })}
          />
        </label>
        <div className="banco-nivel" role="group" aria-label="Nível">
          {NIVEIS.map((n) => (
            <button
              key={n.valor}
              type="button"
              aria-pressed={filtro.nivel === n.valor}
              onClick={() => mudar({ ...filtro, nivel: n.valor })}
            >
              {n.rotulo}
            </button>
          ))}
        </div>
      </div>
      <div className="banco-temas" role="group" aria-label="Tema">
        <button type="button" aria-pressed={filtro.tema === null} onClick={() => mudar({ ...filtro, tema: null })}>
          Todos os temas
        </button>
        {temas().map((t) => (
          <button
            key={t.tema}
            type="button"
            aria-pressed={filtro.tema === t.tema}
            onClick={() => mudar({ ...filtro, tema: filtro.tema === t.tema ? null : t.tema })}
          >
            {t.tema} <span className="banco-temas__n">{t.quantos}</span>
          </button>
        ))}
      </div>
      <p className="banco-total" role="status">
        {total === 1 ? "1 problema" : `${total} problemas`}
      </p>
    </div>
  );
}
