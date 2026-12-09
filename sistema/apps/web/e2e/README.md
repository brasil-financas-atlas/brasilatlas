# Testes de ponta a ponta (Playwright)

Esta pasta testa o aplicativo web compilado (`construir`) servido por `vite preview`, sem servidor de backend.

## Como rodar

Instale o navegador Chromium do Playwright uma vez:

```bash
npx --yes pnpm@12.26.0 --filter @atlas/web exec playwright install chromium
```

Rode a suíte completa (faz `tsc --noEmit`, `vite build`, sobe `vite preview` e executa os testes):

```bash
npx --yes pnpm@12.26.0 --filter @atlas/web run testar:e2e
```

## Pyodide e tempos limites

O verificador simbólico do caderno (`#/caderno`) e o corretor de provas (`#/provas`) baixam o Pyodide e pacotes Python (`sympy`, `micropip` e `antlr4-python3-runtime`) da CDN (`cdn.jsdelivr.net`) na primeira carga dentro do Web Worker. Por isso:

- os testes precisam de acesso à internet na primeira execução para baixar os arquivos da CDN;
- `playwright.config.ts` usa tempo limite folgado (`180 s` por teste, `workers: 1`) para não falhar em conexões mais lentas nem baixar o Pyodide em paralelo.

## O que a suíte confere

1. `#/` carrega sem erros de console nem estouro horizontal em `375 px` e `1280 px`.
2. `#/caderno?problema=desconto-sucessivo` no modo teclado: resolução certa linha a linha devolve `confere`; `225 - 5% = 220` marca a linha 2 com erro e mostra a dica pronta.
3. `#/conceitos` carrega o KaTeX sob demanda e renderiza as fórmulas.
4. `#/demonstracao` percorre o roteiro guiado do começo ao fim sem erros.
5. `#/provas` sem servidor mostra a mensagem de erro/indisponibilidade e libera o formulário sem travar.
