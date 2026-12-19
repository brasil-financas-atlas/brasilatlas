import { describe, expect, it } from "vitest";
import { pedacosParaFala, roteiroDaLeitura, vozesDoPodcast } from "./podcast";
import { jeitosEscolhidos } from "../aluno/formatos";

describe("podcast da aula", () => {
  it("corta falas longas em pedaços curtos, nas pontuações, e fala as contas por extenso", () => {
    const texto = `${"Uma frase de exemplo sobre juros compostos. ".repeat(12)}Quanto é 25% de R$ 120?`;
    const pedacos = pedacosParaFala(texto);
    expect(pedacos.length).toBeGreaterThan(2);
    expect(pedacos.every((p) => p.length <= 220)).toBe(true);
    expect(pedacos.at(-1)).toContain("25 por cento de 120 reais");
  });

  it("a leitura sem IA vira um trecho por parágrafo", () => {
    const r = roteiroDaLeitura("Frações", "Comece aqui\n\nFração é parte de um todo.\n \nDecimal é outro formato.");
    expect(r.falas.map((f) => f.texto)).toEqual(["Comece aqui", "Fração é parte de um todo.", "Decimal é outro formato."]);
    expect(r.falas.every((f) => f.quem === "Aula")).toBe(true);
  });

  it("usa duas vozes brasileiras quando há; senão a mesma voz com tons diferentes", () => {
    const voz = (nome: string, lang: string) => ({ name: nome, lang }) as SpeechSynthesisVoice;
    const duas = vozesDoPodcast([voz("en", "en-US"), voz("A", "pt-BR"), voz("B", "pt_BR")]);
    expect([duas.Bia.voz?.name, duas.Téo.voz?.name]).toEqual(["A", "B"]);
    const uma = vozesDoPodcast([voz("A", "pt-BR")]);
    expect(uma.Bia.voz).toBe(uma.Téo.voz);
    expect(uma.Bia.tom).not.toBe(uma.Téo.tom);
  });
});

describe("jeitos de estudar", () => {
  it("mostra os escolhidos na ordem, e todos para quem quer testar", () => {
    expect(jeitosEscolhidos("papel ouvir aulas").map((j) => j.valor)).toEqual(["papel", "ouvir"]);
    expect(jeitosEscolhidos("testar").length).toBe(4);
    expect(jeitosEscolhidos(undefined)).toEqual([]);
  });
});
