import { objetivosPorPalavras } from "../../../api/src/objetivos";

/*
 * A frase opcional do começo ("para que é") não é avaliada: só deixa as próximas perguntas já marcadas.
 * A leitura é a regra por palavras-chave, na hora e sem rede. A frase também vai, limpa, para a IA que monta
 * a trilha (minha.ts, pedirEscolhaIA), quando o ano permite.
 */

/** Opções sugeridas pela frase para uma pergunta de acompanhamento (vazio quando a frase não diz nada). */
export function sugestoesDaFrase(perguntaId: string, frase: string): string[] {
  if (!frase.trim()) return [];
  const { objetivos, respostas } = objetivosPorPalavras(frase);
  const tem = (o: string) => (objetivos as string[]).includes(o);
  switch (perguntaId) {
    case "foco_escola": {
      const s: string[] = [];
      if (tem("competicao")) {
        if (respostas.alvo === "obecon" || respostas.alvo === "as_duas") s.push("obecon");
        if (respostas.alvo === "brhsic" || respostas.alvo === "as_duas") s.push("brhsic");
      }
      if (tem("vestibular")) s.push("enem");
      if (tem("escola")) s.push("aulas");
      return s;
    }
    case "foco_mundo": {
      const mapa: Record<string, string> = { politica: "politica", vida: "dinheiro", investir: "investir", curiosidade: "tudo" };
      return objetivos.map((o) => mapa[o]).filter((x): x is string => !!x);
    }
    case "foco_trabalho":
      if (tem("mercado")) return [respostas.area === "gestao" || respostas.area === "analise" ? "gestao" : respostas.area === "ib" ? "ib" : "nao_sei"];
      if (tem("empreender")) return ["negocio"];
      if (tem("politica")) return ["economia"];
      return [];
    default:
      return [];
  }
}
