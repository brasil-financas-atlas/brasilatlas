# Site da empresa Brasil Atlas

Vitrine para escolas: o que a Brasil Atlas oferece (plataforma de treinamento, corretor passo a passo e painel do professor), com demonstrações que o visitante testa sozinho.

Esta pasta é provisória: o site vai para um repositório próprio assim que ele for criado. Ela não mexe no site da BRHSIC Academy, que fica na raiz deste repositório.

## O que tem aqui

| Arquivo | Para que serve |
| :--- | :--- |
| `index.html` | A página inteira, seção por seção |
| `estilo.css` | Cores, fontes e layout. As cores da marca ficam no começo do arquivo |
| `script.js` | Menu do celular, demonstração do corretor, turma de exemplo e equipe |
| `obrigado.html` | Página mostrada depois que a escola envia o formulário |
| `functions/api/contato.js` | Recebe o formulário e grava o pedido no banco de dados |
| `supabase/contatos_escolas.sql` | Cria a tabela dos pedidos (rodar uma vez no Supabase) |
| `img/logo.svg` | Logotipo em vetor (contorno em amarelo e verde chapados, sem degradê) |
| `img/simbolo.svg` | Versão só com o mapa, para tamanhos pequenos e ícone da aba |
| `fontes/` | Playfair Display, a fonte do logotipo, hospedada no próprio site |

## Publicar na Cloudflare

Site estático, sem etapa de construção. No painel da Cloudflare, em Workers & Pages, crie um projeto do Pages ligado a este repositório com:

- Pasta raiz (root directory): `site-empresa`
- Comando de construção: nenhum
- Pasta de saída: `.`

Para o formulário funcionar, configure em Settings, Variables and Secrets:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_KEY` (marcar como secreta)

E rode `supabase/contatos_escolas.sql` no editor de SQL do Supabase.

## Ainda provisório

- Fotos: tiradas do Picsum, um serviço de fotos livres para exemplo. Trocar por fotos reais.
- Equipe: nomes e fotos a preencher em `script.js`.
- Números: conferir antes de divulgar.
- Corretor e painel: demonstração com exemplos prontos. A correção de verdade entra quando o modelo estiver no ar.

## Regras do projeto

Sem emojis e sem gradientes (degradês). Ícones só em SVG.
