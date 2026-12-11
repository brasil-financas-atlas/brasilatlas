import { useEffect, useId, useState, type ReactNode } from "react";
import { Botoes, DefHachura, DefSeta, Deslizante, Figura, fmt, useTransicao } from "./comum";
import { demanda, NEUTRO, oferta, presetMercado, resolver, type EstadoMercado, type FamiliaMercado } from "./mercado-modelo";

/* Oferta e demanda interativo: deslocar curvas, imposto e subsídio, preço máximo e mínimo, externalidade, monopólio. */

const L = 420;
const H = 330;
const M = { e: 46, d: 18, t: 16, b: 40 };
const W = L - M.e - M.d;
const HH = H - M.t - M.b;
const QMAX = 10;
const PMAX = 10;
const x = (q: number) => M.e + (q / QMAX) * W;
const y = (p: number) => M.t + (1 - p / PMAX) * HH;

const pts = (lista: [number, number][]) => lista.map(([q, p]) => `${x(q).toFixed(1)},${y(p).toFixed(1)}`).join(" ");

/** Pontos de uma reta P(q) entre q=0 e QMAX. */
function reta(f: (q: number) => number): string {
  return pts([
    [0, f(0)],
    [QMAX, f(QMAX)],
  ]);
}

export default function Mercado({
  acao = "equilibrio",
  titulo,
  legenda,
  destaque,
}: {
  acao?: string;
  titulo: string;
  legenda?: ReactNode;
  destaque?: string | null;
}) {
  const id = useId().replace(/:/g, "");
  const [familia, setFamilia] = useState<FamiliaMercado>(() => presetMercado(acao).familia);
  const [alvo, setAlvo] = useState<EstadoMercado>(() => presetMercado(acao).estado);
  const [comAreas, setComAreas] = useState(true);

  // A ação vem da aula ou da IA: troca o estado e os controles.
  useEffect(() => {
    const p = presetMercado(acao);
    setFamilia(p.familia);
    setAlvo(p.estado);
  }, [acao]);

  const e = useTransicao(alvo as unknown as Record<string, number | boolean | null>) as unknown as EstadoMercado;
  const r = resolver(e);
  const rAlvo = resolver(alvo);
  const original = NEUTRO;
  const deslocou = Math.abs(e.sd) > 0.01 || Math.abs(e.so) > 0.01;
  const mudar = (parcial: Partial<EstadoMercado>) => setAlvo((a) => ({ ...a, ...parcial }));

  const pC = r.pComprador;
  const pV = r.pVendedor;
  const q = r.q;
  const custoSocial = (qq: number) => oferta(e, qq) + e.ext;
  const receitaMarginal = (qq: number) => demanda(e, 0) - 2 * e.bd * qq;

  // Áreas (polígonos) para os excedentes, arrecadação e peso morto.
  const areaConsumidor = pts([
    [0, demanda(e, 0)],
    [q, demanda(e, q)],
    [q, pC],
    [0, pC],
  ]);
  const areaProdutor = pts([
    [0, pV],
    [q, pV],
    [q, oferta(e, q)],
    [0, oferta(e, 0)],
  ]);
  const areaImposto = pts([
    [0, pC],
    [q, pC],
    [q, pV],
    [0, pV],
  ]);
  let areaPerda = "";
  if (familia === "externalidade" && !e.pigou && r.qLivre > r.qOtima + 0.01) {
    areaPerda = pts([
      [r.qOtima, demanda(e, r.qOtima)],
      [r.qLivre, custoSocial(r.qLivre)],
      [r.qLivre, demanda(e, r.qLivre)],
    ]);
  } else if (r.pesoMorto > 0.005 && familia !== "externalidade") {
    const qa = Math.min(q, r.qLivre);
    const qb = Math.max(q, r.qLivre);
    areaPerda = pts([
      [qa, demanda(e, qa)],
      [qb, demanda(e, qb)],
      [qb, oferta(e, qb)],
      [qa, oferta(e, qa)],
    ]);
  }

  const leitura = textoLeitura(familia, alvo, rAlvo);
  const cor = { d: "var(--guara)", s: "var(--folha)", social: "var(--atencao)", rm: "var(--guara-escuro)" };

  const controles = (
    <>
      <Botoes
        rotulo="Experimente"
        valor={familia}
        aoEscolher={(f) => {
          setFamilia(f);
          const inicial: Record<FamiliaMercado, string> = {
            deslocar: "equilibrio",
            imposto: "imposto",
            controle: "preco_maximo",
            externalidade: "externalidade_negativa",
            monopolio: "monopolio",
          };
          setAlvo(presetMercado(inicial[f]).estado);
        }}
        opcoes={[
          { valor: "deslocar", rotulo: "Deslocar curvas" },
          { valor: "imposto", rotulo: "Imposto" },
          { valor: "controle", rotulo: "Tabelar preço" },
          { valor: "externalidade", rotulo: "Externalidade" },
          { valor: "monopolio", rotulo: "Monopólio" },
        ]}
      />
      {familia === "deslocar" && (
        <>
          <Deslizante rotulo="Demanda" valor={alvo.sd} min={-3} max={3} passo={0.5} aoMudar={(v) => mudar({ sd: v })} formatar={sinal} />
          <Deslizante rotulo="Oferta" valor={alvo.so} min={-3} max={3} passo={0.5} aoMudar={(v) => mudar({ so: v })} formatar={sinal} />
        </>
      )}
      {familia === "imposto" && (
        <>
          <Deslizante
            rotulo={alvo.t < 0 ? "Subsídio por unidade" : "Imposto por unidade"}
            valor={alvo.t}
            min={-2}
            max={3}
            passo={0.25}
            aoMudar={(v) => mudar({ t: v })}
            formatar={(v) => `R$ ${fmt(Math.abs(v), 2)}`}
          />
          <Deslizante
            rotulo="Sensibilidade de quem compra"
            valor={1.6 - alvo.bd}
            min={0.2}
            max={1.2}
            passo={0.1}
            aoMudar={(v) => mudar({ bd: 1.6 - v })}
            formatar={(v) => (v < 0.5 ? "baixa" : v > 0.9 ? "alta" : "média")}
          />
          <Deslizante
            rotulo="Sensibilidade de quem vende"
            valor={1.6 - alvo.bo}
            min={0.2}
            max={1.2}
            passo={0.1}
            aoMudar={(v) => mudar({ bo: 1.6 - v })}
            formatar={(v) => (v < 0.5 ? "baixa" : v > 0.9 ? "alta" : "média")}
          />
        </>
      )}
      {familia === "controle" && (
        <>
          <Botoes
            rotulo="Regra do governo"
            valor={alvo.teto !== null ? "teto" : alvo.piso !== null ? "piso" : null}
            aoEscolher={(v) => setAlvo(presetMercado(v === "teto" ? "preco_maximo" : "preco_minimo").estado)}
            opcoes={[
              { valor: "teto", rotulo: "Preço máximo" },
              { valor: "piso", rotulo: "Preço mínimo" },
            ]}
          />
          <Deslizante
            rotulo="Preço fixado"
            valor={alvo.teto ?? alvo.piso ?? 5}
            min={1.5}
            max={8.5}
            passo={0.25}
            aoMudar={(v) => mudar(alvo.teto !== null ? { teto: v } : { piso: v })}
            formatar={(v) => `R$ ${fmt(v, 2)}`}
          />
        </>
      )}
      {familia === "externalidade" && (
        <>
          <Deslizante
            rotulo="Custo para terceiros, por unidade"
            valor={alvo.ext}
            min={0}
            max={3}
            passo={0.25}
            aoMudar={(v) => mudar({ ext: v })}
            formatar={(v) => `R$ ${fmt(v, 2)}`}
          />
          <Botoes
            rotulo="Imposto de Pigou"
            valor={alvo.pigou ? "sim" : "nao"}
            aoEscolher={(v) => mudar({ pigou: v === "sim" })}
            opcoes={[
              { valor: "nao", rotulo: "Sem imposto" },
              { valor: "sim", rotulo: "Cobrar o custo externo" },
            ]}
          />
        </>
      )}
      {familia === "monopolio" && (
        <Botoes
          rotulo="Quem vende"
          valor={alvo.mono ? "mono" : "conc"}
          aoEscolher={(v) => mudar({ mono: v === "mono" })}
          opcoes={[
            { valor: "conc", rotulo: "Muitas empresas" },
            { valor: "mono", rotulo: "Uma só empresa" },
          ]}
        />
      )}
      <label className="diag-marcar">
        <input type="checkbox" checked={comAreas} onChange={(ev) => setComAreas(ev.target.checked)} />
        Mostrar excedentes e perdas
      </label>
    </>
  );

  return (
    <Figura titulo={titulo} legenda={legenda} leitura={leitura} controles={controles} destaque={destaque}>
      <svg viewBox={`0 0 ${L} ${H}`} className="diag-svg" role="img" aria-label={`${titulo}. ${leitura}`}>
        <defs>
          <clipPath id={`area-${id}`}>
            <rect x={M.e} y={M.t} width={W} height={HH} />
          </clipPath>
          <DefSeta id={`seta-${id}`} cor="var(--folha)" />
          <DefSeta id={`setag-${id}`} cor="var(--guara)" />
          <DefHachura id={`hach-${id}`} cor="var(--erro)" />
        </defs>

        {/* Grade e eixos */}
        {[2, 4, 6, 8].map((v) => (
          <g key={v} className="diag-grade">
            <line x1={x(0)} x2={x(QMAX)} y1={y(v)} y2={y(v)} />
            <line x1={x(v)} x2={x(v)} y1={y(0)} y2={y(PMAX)} />
          </g>
        ))}
        <line x1={x(0)} y1={y(0)} x2={x(QMAX) + 4} y2={y(0)} className="diag-eixo" markerEnd={`url(#seta-${id})`} />
        <line x1={x(0)} y1={y(0)} x2={x(0)} y2={y(PMAX) - 4} className="diag-eixo" markerEnd={`url(#seta-${id})`} />
        <text x={x(QMAX)} y={y(0) + 30} textAnchor="end" className="diag-rotulo-eixo">
          Quantidade
        </text>
        <text x={x(0) - 34} y={y(PMAX) + 4} className="diag-rotulo-eixo" transform={`rotate(-90 ${x(0) - 34} ${y(PMAX) + 4})`} textAnchor="end">
          Preço (R$)
        </text>

        <g clipPath={`url(#area-${id})`}>
          {comAreas && (
            <>
              {r.excedenteConsumidor > 0.01 && <polygon points={areaConsumidor} className="diag-area diag-area--consumidor" />}
              {r.excedenteProdutor > 0.01 && <polygon points={areaProdutor} className="diag-area diag-area--produtor" />}
              {Math.abs(r.arrecadacao) > 0.01 && (
                <polygon points={areaImposto} className={`diag-area ${r.arrecadacao > 0 ? "diag-area--imposto" : "diag-area--subsidio"}`} />
              )}
              {areaPerda && <polygon points={areaPerda} fill={`url(#hach-${id})`} className="diag-area--perda" />}
            </>
          )}

          {/* Curvas de antes, apagadas, quando houve deslocamento */}
          {deslocou && (
            <>
              <polyline points={reta((qq) => demanda(original, qq))} className="diag-curva diag-curva--antes" stroke={cor.d} />
              <polyline points={reta((qq) => oferta(original, qq))} className="diag-curva diag-curva--antes" stroke={cor.s} />
            </>
          )}

          {familia === "externalidade" && e.ext > 0.01 && (
            <polyline points={reta(custoSocial)} className="diag-curva diag-curva--social" stroke={cor.social} />
          )}
          {e.mono && <polyline points={reta(receitaMarginal)} className="diag-curva diag-curva--rm" stroke={cor.rm} />}
          {familia === "imposto" && Math.abs(e.t) > 0.01 && (
            <polyline points={reta((qq) => oferta(e, qq) + e.t)} className="diag-curva diag-curva--antes" stroke={cor.s} />
          )}

          <polyline points={reta((qq) => demanda(e, qq))} className="diag-curva" stroke={cor.d} />
          <polyline points={reta((qq) => oferta(e, qq))} className="diag-curva" stroke={cor.s} />

          {/* Linha do preço tabelado */}
          {(e.teto !== null || e.piso !== null) && (
            <line
              x1={x(0)}
              x2={x(QMAX)}
              y1={y((e.teto ?? e.piso) as number)}
              y2={y((e.teto ?? e.piso) as number)}
              className="diag-linha-preco"
            />
          )}

          {/* Guias até os eixos */}
          <line x1={x(q)} x2={x(q)} y1={y(0)} y2={y(Math.max(pC, pV))} className="diag-guia" />
          <line x1={x(0)} x2={x(q)} y1={y(pC)} y2={y(pC)} className="diag-guia" />
          {Math.abs(pC - pV) > 0.01 && <line x1={x(0)} x2={x(q)} y1={y(pV)} y2={y(pV)} className="diag-guia" />}
        </g>

        {/* Seta mostrando o deslocamento da demanda e da oferta */}
        {Math.abs(e.sd) > 0.3 && (
          <line
            x1={x(5.6)}
            y1={y(demanda(original, 5.6))}
            x2={x(5.6 + e.sd * 0.85)}
            y2={y(demanda(original, 5.6))}
            className="diag-seta-desloc"
            stroke={cor.d}
            markerEnd={`url(#setag-${id})`}
          />
        )}
        {Math.abs(e.so) > 0.3 && (
          <line
            x1={x(4.4)}
            y1={y(oferta(original, 4.4))}
            x2={x(4.4 + e.so * 0.85)}
            y2={y(oferta(original, 4.4))}
            className="diag-seta-desloc"
            stroke={cor.s}
            markerEnd={`url(#seta-${id})`}
          />
        )}

        {/* Pontos */}
        <circle cx={x(q)} cy={y(pC)} r={5.5} className="diag-ponto" />
        {Math.abs(pC - pV) > 0.01 && <circle cx={x(q)} cy={y(pV)} r={4.5} className="diag-ponto diag-ponto--vazio" />}

        {/* Rótulos das curvas */}
        <text x={x(9.7)} y={Math.min(y(0) - 6, y(demanda(e, 9.7)) + 20)} textAnchor="end" fill={cor.d} className="diag-nome-curva">
          Demanda
        </text>
        <text x={x(9.7)} y={Math.max(y(PMAX) + 12, y(oferta(e, 9.7)) - 12)} textAnchor="end" fill={cor.s} className="diag-nome-curva">
          {familia === "externalidade" ? "Custo privado" : "Oferta"}
        </text>
        {familia === "externalidade" && e.ext > 0.01 && (
          <text x={x(5.2)} y={Math.max(y(PMAX) + 12, y(custoSocial(5.2)) - 8)} fill={cor.social} className="diag-nome-curva">
            Custo social
          </text>
        )}
        {e.mono && (
          <text x={x(Math.min(5.4, (demanda(e, 0) - 1) / (2 * e.bd)))} y={y(1) - 6} fill={cor.rm} className="diag-nome-curva">
            Receita marginal
          </text>
        )}

        {/* Valores nos eixos */}
        <text x={x(0) - 6} y={y(pC) + 4} textAnchor="end" className="diag-valor">
          {fmt(pC)}
        </text>
        {Math.abs(pC - pV) > 0.15 && (
          <text x={x(0) - 6} y={y(pV) + 4} textAnchor="end" className="diag-valor">
            {fmt(pV)}
          </text>
        )}
        <text x={x(q)} y={y(0) + 15} textAnchor="middle" className="diag-valor">
          {fmt(q)}
        </text>
      </svg>
      {comAreas && <LegendaAreas familia={familia} r={r} />}
    </Figura>
  );
}

const sinal = (v: number) => (v === 0 ? "como antes" : v > 0 ? `+${fmt(v)} (aumenta)` : `${fmt(v)} (diminui)`);

function LegendaAreas({ familia, r }: { familia: FamiliaMercado; r: ReturnType<typeof resolver> }) {
  const itens: { classe: string; rotulo: string; valor: number }[] = [
    { classe: "consumidor", rotulo: "Excedente do consumidor", valor: r.excedenteConsumidor },
    { classe: "produtor", rotulo: "Excedente do produtor", valor: r.excedenteProdutor },
  ];
  if (Math.abs(r.arrecadacao) > 0.01)
    itens.push({ classe: r.arrecadacao > 0 ? "imposto" : "subsidio", rotulo: r.arrecadacao > 0 ? "Arrecadação" : "Gasto com subsídio", valor: Math.abs(r.arrecadacao) });
  if (familia === "externalidade") itens.push({ classe: "social", rotulo: "Custo para terceiros", valor: r.custoExterno });
  if (r.pesoMorto > 0.005) itens.push({ classe: "perda", rotulo: "Peso morto", valor: r.pesoMorto });
  return (
    <ul className="diag-legenda-areas" aria-label="Áreas do gráfico">
      {itens.map((i) => (
        <li key={i.classe}>
          <span className={`diag-amostra diag-amostra--${i.classe}`} aria-hidden="true" />
          {i.rotulo}: <strong>{fmt(i.valor, 2)}</strong>
        </li>
      ))}
    </ul>
  );
}

function textoLeitura(familia: FamiliaMercado, e: EstadoMercado, r: ReturnType<typeof resolver>): string {
  const eq = `preço R$ ${fmt(r.pLivre, 2)} e quantidade ${fmt(r.qLivre, 2)}`;
  switch (familia) {
    case "deslocar": {
      const partes: string[] = [];
      if (e.sd > 0) partes.push("a demanda aumentou (curva para a direita)");
      if (e.sd < 0) partes.push("a demanda diminuiu (curva para a esquerda)");
      if (e.so > 0) partes.push("a oferta aumentou (curva para a direita)");
      if (e.so < 0) partes.push("a oferta diminuiu (curva para a esquerda)");
      return partes.length
        ? `Antes: preço R$ 5,00 e quantidade 5,00. Agora ${partes.join(" e ")}: novo equilíbrio com ${eq}.`
        : `Equilíbrio: ${eq}. Mexa nas curvas para ver o novo equilíbrio.`;
    }
    case "imposto":
      if (Math.abs(e.t) < 0.01) return `Sem imposto: ${eq}.`;
      return e.t > 0
        ? `Imposto de R$ ${fmt(e.t, 2)} por unidade: quem compra paga R$ ${fmt(r.pComprador, 2)}, quem vende fica com R$ ${fmt(r.pVendedor, 2)}. A quantidade cai de ${fmt(r.qLivre, 2)} para ${fmt(r.q, 2)}. Do imposto, R$ ${fmt(r.pComprador - r.pLivre, 2)} sai do bolso de quem compra e R$ ${fmt(r.pLivre - r.pVendedor, 2)} do de quem vende.`
        : `Subsídio de R$ ${fmt(-e.t, 2)} por unidade: quem compra paga R$ ${fmt(r.pComprador, 2)}, quem vende recebe R$ ${fmt(r.pVendedor, 2)}. A quantidade sobe para ${fmt(r.q, 2)}, acima do equilíbrio, e o subsídio custa R$ ${fmt(-r.arrecadacao, 2)} ao governo.`;
    case "controle":
      if (e.teto !== null)
        return e.teto < r.pLivre
          ? `Preço máximo de R$ ${fmt(e.teto, 2)}, abaixo do equilíbrio (R$ ${fmt(r.pLivre, 2)}): querem comprar ${fmt(r.q + r.falta, 2)}, só ${fmt(r.q, 2)} são vendidos. Faltam ${fmt(r.falta, 2)}.`
          : `Preço máximo de R$ ${fmt(e.teto, 2)}, acima do equilíbrio: não muda nada, o mercado já negocia a R$ ${fmt(r.pLivre, 2)}.`;
      if (e.piso !== null)
        return e.piso > r.pLivre
          ? `Preço mínimo de R$ ${fmt(e.piso, 2)}, acima do equilíbrio (R$ ${fmt(r.pLivre, 2)}): querem vender ${fmt(r.q + r.sobra, 2)}, só ${fmt(r.q, 2)} são comprados. Sobram ${fmt(r.sobra, 2)}.`
          : `Preço mínimo de R$ ${fmt(e.piso, 2)}, abaixo do equilíbrio: não muda nada.`;
      return `Equilíbrio: ${eq}.`;
    case "externalidade":
      if (e.ext < 0.01) return `Sem custo para terceiros, o equilíbrio do mercado já é o melhor para a sociedade: ${eq}.`;
      return e.pigou
        ? `Com o imposto de Pigou de R$ ${fmt(e.ext, 2)}, o produtor passa a pagar o custo que jogava nos outros. A quantidade cai para ${fmt(r.q, 2)}, que é a quantidade ótima para a sociedade. Peso morto: zero.`
        : `O mercado produz ${fmt(r.qLivre, 2)}, mas o ótimo para a sociedade é ${fmt(r.qOtima, 2)}. As unidades a mais custam mais à sociedade do que valem para quem compra: peso morto de ${fmt(r.pesoMorto, 2)}.`;
    case "monopolio":
      return e.mono
        ? `Com uma só empresa, ela produz onde a receita marginal encontra o custo marginal: quantidade ${fmt(r.q, 2)} e preço R$ ${fmt(r.pComprador, 2)}, contra ${fmt(r.qLivre, 2)} e R$ ${fmt(r.pLivre, 2)} com concorrência. Peso morto: ${fmt(r.pesoMorto, 2)}.`
        : `Com muitas empresas, o preço vai até o custo marginal: ${eq}.`;
  }
}
