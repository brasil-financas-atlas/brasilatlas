# 0008. Identidade visual "Cerrado do IAguará"

Decidido em 09/12/2026: o design antigo sai inteiro (cores, fontes, faixa azul-marinho com linha amarela, componentes).
Nada dele é reaproveitado. A lógica das telas fica; o que muda é a camada visual e a marcação onde o layout pede.
Escopo: as 22 telas antes do congelamento de 18/12.

## Pesquisa

Sites que o público lê como premium (Brilliant, Nubank, Stripe, Linear) e guias de design de 2026 concordam:
- uma cor-assinatura só, com papel claro, e o resto neutro;
- tipografia com cara própria (Brilliant e Nubank têm fonte feita para a marca), títulos grandes, corpo de 18 a 22 px;
- espaço generoso: o espaço entre os blocos é desenhado, não sobra;
- componentes táteis: o botão do Brilliant tem uma "sola" sólida embaixo e parece apertável;
- consistência vence efeito: poucos raios, poucas sombras, um movimento marcante em vez de vários.

## Assunto, público e trabalho da interface

- **Assunto:** o aluno resolve matemática e matemática financeira num caderno que confere cada linha. O IAguará
  (um lobo-guará) acompanha a jornada.
- **Público:** alunos de 14 a 18 anos de escola pública, professores, e a banca e o público do Demo Day.
- **Trabalho:** fazer o aluno começar a resolver em segundos e sentir que alguém está do lado dele.

## Tokens

### Cor

| Nome | Hex | Papel |
|---|---|---|
| Guará | `#D63E1E` | Cor-assinatura: o pelo do lobo-guará. Botão principal, o IAguará, destaques. Texto só em tamanho grande. |
| Guará escuro | `#A82E12` | Sola do botão, links, texto pequeno sobre branco (contraste 6,4:1). |
| Folha | `#123A2C` | Verde-escuro do cerrado. Cor do texto (no lugar do preto) e das superfícies fortes. |
| Capim | `#F4C542` | Capim seco ao sol. Só em formas e marcas pequenas (realce, conquista), nunca como fundo de página. |
| Névoa | `#EEF2EA` | Verde-acinzentado bem claro. Fundo de seção alternada e de campo. |
| Papel | `#FFFFFF` | Fundo da página. |

Estados (sempre com ícone e texto, nunca só cor):
- certo `#1E7A4C`;
- erro `#B42318`;
- atenção `#8A5300`, sobre um tom claro de capim.

### Tipo

- **Bricolage Grotesque** (variável, OFL, auto-hospedada) para tudo. Títulos com peso 800, largura 85 e espaçamento
  negativo leve. Texto corrido com tamanho óptico pequeno e peso 400. Uma família só, com personalidade nos títulos e
  legibilidade no corpo.
- **Escala** (razão 1,25, base 18 px): 14 / 16 / 18 / 22 / 28 / 35 / 44 / 56 / 72.
  - Corpo com 18 px e altura de linha 1,6.
  - Linhas de no máximo 68 caracteres.
- **Matemática:** KaTeX, como hoje.

### Forma e profundidade

Raio por hierarquia:
- botão em pílula;
- cartão com 24 px;
- campo com 14 px;
- etiqueta com 8 px.

Profundidade sem sombra cinza genérica:
- os botões têm uma sola sólida de 4 px na cor escura do próprio botão, que afunda ao apertar;
- os cartões têm uma borda de 2 px em Folha a 12%.

### Movimento

Um momento orquestrado por tela, e só onde a pessoa age:
- o IAguará muda de expressão;
- a linha conferida ganha o sinal de certo;
- o botão afunda.

`prefers-reduced-motion` desliga tudo.

## O IAguará como centro da identidade

Isto inclui o pedido do IAguará e das perguntas do começo (doc 0007, seção 6).

- **SVG próprio**, desenhado em formas geométricas:
  - orelhas altas;
  - focinho comprido;
  - pelo guará;
  - "capa" preta no pescoço;
  - garganta e dentro das orelhas claros.
- **Quatro expressões:** `atento`, `pensando`, `comemorando`, `orelhas_baixas`. Componente `IAguara`, com `aria-hidden`.
- **Balão:** a fala é texto real ao lado do desenho. Componente `BalaoIAguara`, que leva o selo "IA" quando a fala veio
  do modelo.
- **Onde aparece:**
  - início (abre a página);
  - começar, onde as perguntas viram conversa;
  - jornada;
  - dica do caderno (`pensando`);
  - questão conferida (`comemorando`);
  - telas vazias e de erro (`orelhas_baixas`).
- **Onde não aparece:** na área do professor, que é ferramenta de trabalho. Lá só a cor e a tipografia carregam a marca.

### Perguntas do começo em forma de conversa

`#/comecar` vira uma conversa com o IAguará:
1. uma pergunta por vez, no balão;
2. respostas em botões grandes, que viram a "fala" do aluno à direita;
3. barra de progresso discreta;
4. "voltar" sempre visível.

Do pedido do IAguará entram:
- o objetivo pré-selecionado "Preparação para a BRHSIC" com o campo livre de até 500 caracteres;
- minutos por dia e dias por semana.

A conversão do texto livre em parâmetros (`/v1/trilha/objetivo`) e o cronograma seguem o doc 0007 e não são parte
deste redesenho visual.

## Layout

```
Início
+--------------------------------------------------------------+
| [guará] Brasil Atlas    Começar  Problemas  ...     [Entrar]  |
+--------------------------------------------------------------+
|                                                              |
|  Resolva no caderno.                      /\    /\           |
|  O IAguará confere                       (IAguará grande,    |
|  cada linha.                              em pé sobre uma    |
|                                           linha conferida)   |
|  [ Começar agora ]  Ver problemas                            |
|                                                              |
+--------------------------------------------------------------+
| caderno ao vivo: uma resolução sendo conferida linha a linha |
+--------------------------------------------------------------+
```

Telas internas:
- título grande alinhado à esquerda, uma frase de apoio, e o conteúdo logo abaixo;
- nada de faixa colorida no topo;
- largura de leitura de 72 rem no máximo;
- no celular, menu numa barra inferior com 4 destinos e "Mais".

## Revisão contra o genérico

Comparei o plano com o que sairia para "site educacional premium" qualquer:
- **Fundo:** sem creme e sem terracota (o guará é mais vermelho e mais saturado que o "barro" padrão). O papel é branco
  e a cor do texto é o verde Folha, não o preto.
- **Rótulos:** sem rótulo em caixa alta em cima dos títulos, sem "A · B · C", sem seta no fim dos botões e sem fonte
  monoespaçada em rótulo.
- **Cartões:** sem o kit de cartões iguais com a mesma sombra; os raios mudam com a hierarquia.
- **Ousadia:** gasta num lugar só, o IAguará grande no início. O resto fica quieto.
- **Proibidos:** sem degradê e sem emoji.

## Execução

Na branch `claude/design-cerrado`, a partir de `antigravity/integracao`:

1. Fontes: entra a Bricolage Grotesque. Saem Playfair, Atkinson, Kalam, Caveat e a fonte de símbolos, depois de
   conferir o uso.
2. `src/design/tokens.css` e `base.css` reescritos do zero: reset, escala, botão, campo, cartão, foco e layout.
3. `IAguara.tsx` e `BalaoIAguara.tsx`.
4. Casca do app: cabeçalho, menu, barra inferior no celular e rodapé.
5. Telas, nesta ordem:
   1. início;
   2. caderno (dica, Relembre e conversa);
   3. começar e jornada;
   4. problemas e conceitos;
   5. estudos;
   6. provas;
   7. páginas do aluno;
   8. área da escola;
   9. assistente.

   Cada arquivo `.css` antigo é apagado e escrito de novo.
6. Verificação:
   - `tsc`, vitest e e2e, atualizando seletores de classe nos testes;
   - checagem WCAG AA de contraste;
   - capturas de cada tela em 390 e 1366 px;
   - publicação na prévia com `noindex`.
