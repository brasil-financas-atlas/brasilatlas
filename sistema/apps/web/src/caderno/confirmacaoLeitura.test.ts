import { describe, expect, it } from "vitest";
import {
  ATRASO_CONFIRMACAO_MS,
  erroOcultoPorConfirmacao,
  estadoVisivelDaLinha,
  linhaComErroPendente,
  precisaConfirmarLeitura,
  type LeituraCaneta,
} from "./confirmacaoLeitura";
import type { Resultado } from "./cas/tipos";

describe("confirmação antes de acusar erro em leitura à caneta", () => {
  const penNormal: LeituraCaneta = { texto: "225 - 5% de 225 = 212,50", suspeita: false, confirmada: false };
  const penConfirmada: LeituraCaneta = { ...penNormal, confirmada: true };
  const penSuspeita: LeituraCaneta = { texto: "250 * 0,9 = 225", suspeita: true, confirmada: false };

  it("linha digitada (sem leitura de caneta) nunca pede confirmação nem oculta erro", () => {
    expect(precisaConfirmarLeitura(undefined, "erro")).toBe(false);
    expect(erroOcultoPorConfirmacao(undefined, "erro")).toBe(false);
    expect(estadoVisivelDaLinha("erro", undefined, "erro")).toBe("erro");
  });

  it("linha à caneta marcada como erro pede confirmação primeiro e oculta o erro até o Sim", () => {
    expect(precisaConfirmarLeitura(penNormal, "erro")).toBe(true);
    expect(erroOcultoPorConfirmacao(penNormal, "erro")).toBe(true);
    expect(estadoVisivelDaLinha("erro", penNormal, "erro")).toBeNull();

    // Depois do Sim: erro aparece e não pede mais confirmação.
    expect(precisaConfirmarLeitura(penConfirmada, "erro")).toBe(false);
    expect(erroOcultoPorConfirmacao(penConfirmada, "erro")).toBe(false);
    expect(estadoVisivelDaLinha("erro", penConfirmada, "erro")).toBe("erro");
  });

  it("linha à caneta normal marcada como ok não pede confirmação", () => {
    expect(precisaConfirmarLeitura(penNormal, "ok")).toBe(false);
    expect(estadoVisivelDaLinha("ok", penNormal, "ok")).toBe("ok");
  });

  it("linha suspeita (leitura_suspeita ou segunda leitura) sempre pede confirmação, mesmo sem erro", () => {
    expect(precisaConfirmarLeitura(penSuspeita, "ok")).toBe(true);
    expect(precisaConfirmarLeitura(penSuspeita, "inicio")).toBe(true);
    expect(precisaConfirmarLeitura(penSuspeita, null)).toBe(true);
    expect(precisaConfirmarLeitura(penSuspeita, "erro")).toBe(true);
    expect(erroOcultoPorConfirmacao(penSuspeita, "erro")).toBe(true);
    expect(erroOcultoPorConfirmacao(penSuspeita, "ok")).toBe(false);
  });

  it("identifica a primeira linha de erro pendente de confirmação para o temporizador", () => {
    const resultado: Resultado = {
      linhas: [
        { linha: 1, estado: "inicio", tipo: null, nota: null, latex: "250 \\cdot 0,9 = 225" },
        { linha: 2, estado: "erro", tipo: "conta", nota: null, latex: "225 - 5\\% = 212,50" },
      ],
      primeiro_erro: 2,
      tipo_erro: "conta",
      final: "nao_confere",
    };
    expect(linhaComErroPendente(resultado, [undefined, penNormal])).toBe(1);
    expect(linhaComErroPendente(resultado, [undefined, penConfirmada])).toBeNull();
    expect(linhaComErroPendente(resultado, [undefined, undefined])).toBeNull();
    expect(ATRASO_CONFIRMACAO_MS).toBeGreaterThanOrEqual(3000);
  });
});
