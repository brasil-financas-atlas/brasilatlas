# Aulas do site antigo no site novo

As aulas escritas continuam sendo editadas no painel do site antigo (atlas-c2i.pages.dev) até o Demo Day.
Estes scripts copiam o que o site antigo **mostra** (texto do repositório `atlas` + edições publicadas no
painel, com fórmulas, tabelas e quadros) para a aba **Trilha BRHSIC** do site novo.

Só o texto das aulas marcadas como **concluída** no painel é publicado, mais as da lista `LIBERADAS` do
`gerar.mjs` (texto pronto, ainda sem a marca). Erros de digitação e de conta achados na importação são ajustados por
`scripts/aulas/correcoes.json`; o gerador avisa quando o painel já foi corrigido e o ajuste sobrou. Aula com vídeo e sem texto pronto
aparece só com o vídeo. As demais aparecem na trilha como "em produção" ou "em breve".

## Rodar de novo (uns 5 minutos)

Precisa do Node 22+ e de uma cópia do repositório antigo (`brasil-financas-atlas/atlas`) atualizada.

1. Suba o espelho do site antigo (ele também baixa o estado do painel):

   ```
   node scripts/aulas/espelho.mjs ../capturas
   ```

2. Abra `http://127.0.0.1:8765/` no navegador, abra o console (F12), cole o conteúdo de
   `scripts/aulas/captura.js` e espere "Terminou sem falhas" (uns 3 minutos).

3. Gere as aulas:

   ```
   node scripts/aulas/gerar.mjs --capturas ../capturas --dados <repo-atlas>/plataforma/src/data
   ```

4. Confira com `git diff --stat` e rode os testes (`pnpm --filter @atlas/web testar`). O teste
   `src/trilhas/trilhas.test.ts` recusa texto com script, estilo embutido ou eventos.

## O que sai

- `apps/web/public/aulas/<id>.json`: texto de cada aula pronta, em blocos de HTML. As fórmulas saem como
  TeX (`<span class="atlas-tex">`) e o KaTeX do site novo desenha na hora.
- `apps/web/src/trilhas/catalogo.gerado.ts`: todos os módulos e aulas, com estado e vídeo.

Ids curtos: `mat-1-04` é Matemática, módulo 1, aula 4; `fin-1-05` é Finanças, módulo 1, aula 5.

## Vídeos

O site toca o MP4 de `/videos/<id>.mp4` (ex.: `/videos/fin-1-04.mp4`), só quando o aluno aperta play.

- **Produção:** os arquivos ficam num bucket R2 ligado ao projeto Pages com o nome `VIDEOS_AULAS`
  (Cloudflare > Workers & Pages > brasilatlas-org > Settings > Bindings > R2 bucket). Quem entrega é
  `functions/videos/[[arquivo]].ts`, na mesma origem do site, com suporte a Range.
- **No computador:** ponha os MP4 em `apps/web/public/videos/` (fica fora do Git) e rode `vite`.
- Enquanto o MP4 não estiver no ar, a página usa o vídeo não listado do YouTube (sem cookies), se houver.

Ao subir um vídeo novo, ponha o id em `scripts/aulas/videos-mp4.json` e rode o gerador de novo.

### Transcrição dos vídeos

Cada vídeo pode ter uma transcrição em `apps/web/public/legendas/<id>.json` (`[{ s, e, t }]`: início, fim e fala, em segundos),
feita no computador com o Whisper e corrigida à mão nas siglas. Depois de pôr ou mudar um arquivo, rode na pasta `sistema`:
`node scripts/aulas/legendas.mjs`. Ele gera a legenda do player (`.vtt`) e a lista das aulas com transcrição. É ela que liga
"O que foi dito no vídeo" e "Perguntar sobre este momento".

## Mudar a trilha

A ordem dos módulos da Trilha BRHSIC completa fica em `apps/web/src/trilhas/trilhas.ts`. Para uma trilha de
outra competição, crie outra `Trilha` com os módulos dela; uma aula pode estar em várias trilhas.

## Texto das aulas para o IAguará

`textos-tutor.mjs` transforma as aulas publicadas (`apps/web/public/aulas/*.json`) em texto puro e grava
`apps/api/src/ia/aulas.gerado.ts`. Quando o aluno pergunta dentro de uma aula, o servidor manda esse texto ao
tutor (até 9.000 caracteres por aula; resumo, tabela e erros comuns entram sempre). O `gerar.mjs` já chama
este script no fim; para rodar sozinho: `node scripts/aulas/textos-tutor.mjs`. O teste da trilha confere que
toda aula aberta tem texto para o tutor, com o mesmo título.
