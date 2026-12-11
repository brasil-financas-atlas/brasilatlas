import { useState, type ReactNode } from "react";
import { Figura } from "./comum";

/* Quadro dos tipos de bem: rival ou não, excluível ou não. Tocar num tipo mostra exemplos e o problema de cada um. */

const TIPOS = {
  privado: {
    nome: "Bem privado",
    exemplos: "pão, tênis, corte de cabelo",
    texto: "Quem não paga fica sem, e o que um usa o outro não usa. O mercado funciona bem.",
  },
  comum: {
    nome: "Recurso comum",
    exemplos: "peixes no mar, pasto aberto, água de um rio",
    texto: "Ninguém é barrado, mas o que um tira falta ao outro. Cada um tira demais: é a tragédia dos comuns. Solução: cota, licença ou dono definido.",
  },
  clube: {
    nome: "Bem de clube",
    exemplos: "streaming, TV por assinatura, estrada com pedágio vazia",
    texto: "Dá para cobrar e barrar quem não paga, mas um usuário a mais quase não custa nada. Tende a virar monopólio natural.",
  },
  publico: {
    nome: "Bem público",
    exemplos: "iluminação da rua, defesa nacional, farol",
    texto: "Não dá para barrar quem não paga, e o uso de um não reduz o do outro. Cada um espera o outro pagar: é o problema do carona. Por isso costuma ser pago com imposto.",
  },
} as const;
type Tipo = keyof typeof TIPOS;

export default function Bens({ titulo, legenda, destaque }: { acao?: string; titulo: string; legenda?: ReactNode; destaque?: string | null }) {
  const [tipo, setTipo] = useState<Tipo>("publico");
  const t = TIPOS[tipo];
  const cartao = (k: Tipo) => (
    <button type="button" className="diag-bem" aria-pressed={tipo === k} onClick={() => setTipo(k)}>
      <strong>{TIPOS[k].nome}</strong>
      {TIPOS[k].exemplos}
    </button>
  );
  return (
    <Figura titulo={titulo} legenda={legenda} destaque={destaque} leitura={`${t.nome} (${t.exemplos}): ${t.texto}`}>
      <div className="diag-quadro-bens">
        <span />
        <span className="diag-quadro-bens__eixo">Rival (um usa, falta ao outro)</span>
        <span className="diag-quadro-bens__eixo">Não rival</span>
        <span className="diag-quadro-bens__eixo">Excluível (dá para barrar)</span>
        {cartao("privado")}
        {cartao("clube")}
        <span className="diag-quadro-bens__eixo">Não excluível</span>
        {cartao("comum")}
        {cartao("publico")}
      </div>
    </Figura>
  );
}
