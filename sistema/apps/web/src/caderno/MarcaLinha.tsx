
/* Marca ao lado de cada linha do caderno. Só SVG, sem emoji. */

export type EstadoMarca = 'ok' | 'erro' | 'erro_depois' | 'aviso' | 'indeciso' | 'ilegivel' | 'inicio' | 'vazia';

const ROTULOS: Record<Exclude<EstadoMarca, 'vazia'>, string> = {
  ok: 'Linha certa',
  erro: 'Primeiro erro',
  erro_depois: 'Também não confere',
  aviso: 'Atenção',
  indeciso: 'Não deu para conferir',
  ilegivel: 'Não deu para ler',
  inicio: 'Ponto de partida',
};

const CORES: Record<Exclude<EstadoMarca, 'vazia'>, string> = {
  ok: '#047857',
  erro: '#B91C1C',
  erro_depois: '#B91C1C',
  aviso: '#B45309',
  indeciso: '#64748B',
  ilegivel: '#64748B',
  inicio: '#64748B',
};

function Desenho({ estado }: { estado: EstadoMarca }) {
  switch (estado) {
    case 'ok':
      return <polyline points="5 12.5 10 17.5 19 7" />;
    case 'erro':
    case 'erro_depois':
      return (
        <>
          <line x1="6" y1="6" x2="18" y2="18" />
          <line x1="18" y1="6" x2="6" y2="18" />
        </>
      );
    case 'aviso':
      return (
        <>
          <path d="M12 3.5 21.5 20h-19z" />
          <line x1="12" y1="10" x2="12" y2="14" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </>
      );
    case 'inicio':
      return <circle cx="12" cy="12" r="3.5" />;
    default:
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.5a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.6" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </>
      );
  }
}

export default function MarcaLinha({ estado }: { estado: EstadoMarca | null }) {
  if (!estado || estado === 'vazia') return <span className="caderno-marca" aria-hidden="true" />;
  const rotulo = ROTULOS[estado];
  return (
    <span className="caderno-marca" title={rotulo}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke={CORES[estado]}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        role="img"
        aria-label={rotulo}
      >
        <Desenho estado={estado} />
      </svg>
    </span>
  );
}
