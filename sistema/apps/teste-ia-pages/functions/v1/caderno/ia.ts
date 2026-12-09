import { json } from "../../../lib/comum";

/* O caderno pergunta o que está ligado: aqui, leitura e dica, no modo de teste (dica também no caderno livre). */
export const onRequestGet = () => json({ leitura: true, dicaGerada: true, teste: true });
