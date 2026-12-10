import type { ReactNode } from "react";
import IAguara, { type Expressao } from "./IAguara";

/*
 * Fala do IAguará: o desenho à esquerda e o texto num balão. A fala é texto de verdade (leitor de tela lê).
 * `ia` marca a fala que veio do modelo; sem ela, é texto pronto da equipe.
 */
export default function BalaoIAguara({
  expressao = "atento",
  ia = false,
  tamanho = 64,
  escuro = false,
  vivo = false,
  children,
}: {
  expressao?: Expressao;
  ia?: boolean;
  tamanho?: number;
  escuro?: boolean;
  /** Anuncia a troca de fala para o leitor de tela (conversa). */
  vivo?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`balao${escuro ? " balao--escuro" : ""}`}>
      <IAguara key={expressao} expressao={expressao} tamanho={tamanho} />
      <div className="balao__fala" aria-live={vivo ? "polite" : undefined}>
        {ia && (
          <span className="balao__ia" title="Resposta escrita por uma IA">
            IA
          </span>
        )}
        {children}
      </div>
    </div>
  );
}
