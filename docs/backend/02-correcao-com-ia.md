# Correção com inteligência artificial: como montar o corretor passo a passo

> **Atualização de 4 de dezembro de 2026.** O sistema não vai usar o Supabase. Onde este documento fala da "fila do Supabase", leia "fila do nosso próprio sistema" (definida em `06-aplicacao-propria.md`); o desenho do fluxo continua o mesmo. Decisões do dono: a máquina do fundador tem placa de jogos de até 32 gigabytes, então o piloto usa um modelo menor (Nemotron Nano ajustado) e não o Super; o piloto atende ensino médio e também do 6º ao 9º ano, com dicas só em atividades abertas pelo professor; o treino do modelo usa só dados públicos ou produzidos pela equipe, sem material de alunos menores.

> **Decisão do dono, 4 de dezembro de 2026: leitor próprio, sem Mathpix.** A leitura da letra será feita por um leitor construído pela própria equipe (trabalho em andamento do fundador, fora deste repositório). Isso mantém as fotos dos alunos fora de empresas no exterior e resolve a pendência 5 da seção 7 para a leitura. O restante do fluxo não muda: o leitor entra na etapa B, entrega texto e fórmulas por linha com uma nota de confiança, e o verificador SymPy continua decidindo se cada linha está certa. Onde este documento recomenda o Mathpix, leia "leitor próprio"; a comparação da seção 3.1 serve como referência de qualidade para testar o nosso. Antes do piloto, o leitor próprio deve passar pela avaliação da fase 0 (seção 5), num conjunto de 200 a 300 soluções escritas à mão por adultos da equipe e professores voluntários.

Pesquisa feita em 4 de dezembro de 2026. Preços em dólares, como as empresas publicam; para reais, use a cotação do dia. Onde um número é estimativa nossa, e não dado publicado, está escrito "estimativa".

## 1. Resumo e recomendação

1. **Ler a letra do aluno com um serviço especializado, não com o modelo próprio.** No piloto, usar o Mathpix (empresa especializada em ler matemática escrita à mão), que custa 0,002 dólar por imagem ou por traçado de caneta: cerca de 2 dólares a cada mil correções. Em paralelo, testar um modelo aberto pequeno (Qwen3-VL de 8 bilhões de parâmetros) para ter um caminho próprio no futuro.
2. **Quem decide se uma linha está certa é um verificador matemático (SymPy, biblioteca gratuita de álgebra), não o modelo de linguagem.** Ele compara cada linha com a anterior e com o gabarito. Assim ele acha a primeira linha onde o raciocínio quebra. O modelo só escreve a dica de uma frase e julga as linhas que o verificador não consegue ler.
3. **O modelo Nemotron dos fundadores entra só como redator de dicas**, rodando no computador do fundador. O computador busca as tarefas numa fila do Supabase, a mesma base de dados que o site já usa, e assim nenhuma porta fica aberta para a internet. Se o computador estiver desligado, a mesma tarefa vai para o Nemotron 3 Super hospedado por terceiros (cerca de 0,5 dólar a cada mil dicas).
4. **Servidor de placa de vídeo alugado só depois do piloto.** Ligado no horário escolar, ele custa por volta de 600 dólares por mês (estimativa). Só compensa por volta de 150 mil correções por mês, ou por decisão estratégica.
5. **Atenção legal, que muda o produto:** a Resolução do Conselho Nacional de Educação de 11 de novembro de 2026 proíbe usar conteúdo de crianças e adolescentes para treinar modelos de inteligência artificial de terceiros, mesmo com autorização. Do 6º ao 9º ano, o aluno só pode usar inteligência artificial generativa em atividade com mediação do professor. A nota final é sempre do professor.

## 2. Etapas do fluxo

```
 Aluno                     Nuvem (site + Supabase)                 Trabalhador (computador do fundador, depois servidor alugado)
 -----                     -----------------------                 ------------------------------------------------------------
 1. Foto da folha   --->   2. Guarda a imagem (armazenamento
    ou escrita na             privado) e cria a tarefa "ler"
    tela                      na fila; confere o limite da escola
                                         |
                                         v
                           3. ................................ --->  4. Leitura: imagem/traçados -> texto + fórmulas por linha
                                                                       (Mathpix; segundo leitor opcional para conferência)
                                         <---------------------------  grava a transcrição
 5. Aluno vê a
    transcrição linha
    por linha e corrige
    o que foi lido errado
    ("confirmar")    --->  6. Cria a tarefa "verificar"
                                         |
                                         v
                           7. ................................ --->  8. Verificador (SymPy): cada linha contra a anterior
                                                                       e contra o gabarito; marca a primeira linha errada
                                                                    9. Modelo (Nemotron): escreve a dica de uma frase
                                                                   10. Filtro: a dica não pode conter a resposta
                                         <---------------------------  grava o resultado
 11. Aluno recebe a  <---  aviso em tempo real
     dica
                           12. Professor vê no painel: linha do erro, tipo de erro,
                               dica enviada; pode corrigir ou contestar o resultado
```

### Etapa A: captura

- **Escrita na tela (caneta ou dedo):** desenhar a área de escrita como uma folha pautada, **uma faixa por linha**. Cada faixa vira um pedido separado de leitura. Isso resolve de graça o problema mais difícil, que é separar as linhas, e melhora muito a leitura. Guardar os traçados (sequência de pontos da caneta) e também uma imagem da faixa.
- **Foto do papel:** cortar a folha, endireitar e aumentar o contraste no próprio celular antes de enviar. Limite de tamanho por foto e uma foto por página.

### Etapa B: leitura (transformar a letra em texto e fórmulas)

- Resultado esperado: uma lista de linhas, cada uma com o texto em português e as fórmulas em LaTeX (a notação de texto que os programas de matemática usam para escrever fórmulas, por exemplo `\frac{a}{b}` para "a sobre b").
- **Regra de ouro: transcrever literalmente, nunca corrigir.** Um estudo de 2026 com mais de 77 mil imagens de escrita à mão (OmniHandwritingOCR) mostrou que modelos gerais de visão e linguagem às vezes "consertam" o erro do aluno, inventam passos intermediários ou pulam símbolos difíceis. Para um corretor, isso é o pior defeito possível: o erro some antes de ser verificado.
- Defesas: (1) instrução explícita de transcrição literal e temperatura zero (sem criatividade); (2) **o aluno confirma a transcrição**, linha por linha, antes da verificação; (3) opcional: dois leitores diferentes e, onde discordarem, a linha aparece destacada para o aluno conferir.
- Cuidados do português: vírgula decimal ("1,05") e ponto de milhar ("1.000"), símbolo de porcentagem, "R$", e palavras como "logo", "então", "juros". O trecho que transforma o texto em matemática precisa tratar isso explicitamente. É uma fonte comum de falso erro.

### Etapa C: verificação linha a linha (determinística, sem modelo de linguagem)

Para cada linha confirmada:

1. **Classificar a linha:** conta numérica ("1000 x 1,05³ = 1157,63"), expressão algébrica, equação, resposta final ou texto livre.
2. **Traduzir para o SymPy** usando o leitor de LaTeX com o motor "Lark". A documentação diz que ele recusa entrada mal formada em vez de ler só metade. O outro leitor do SymPy (`parse_expr`) usa a função `eval` do Python e não deve receber texto do aluno: risco de executar código. Rodar o verificador com limite de tempo (por exemplo 2 segundos por linha) num processo isolado.
3. **Conferir a passagem da linha anterior para a atual:**
   - Conta numérica: calcular os dois lados e comparar com tolerância de arredondamento, proporcional às casas decimais que o aluno escreveu.
   - Reescrita algébrica: testar se a diferença entre as duas expressões simplifica para zero. Se o SymPy não conseguir decidir, sortear valores para as variáveis e comparar os números, como o Coursera faz desde 2012. O teste por números pode, raramente, aceitar algo errado; por isso o resultado nesse caso é "provavelmente equivalente".
   - Equação: conferir se as soluções continuam as mesmas (por exemplo, substituindo a solução do gabarito nas duas linhas).
4. **Comparar com o gabarito:** cada questão cadastrada traz a resposta final, os valores intermediários esperados e uma **lista de erros comuns** daquela matéria. Exemplos: somar taxas em vez de compor juros; calcular o ganho real como "taxa nominal menos inflação" em vez de (1 + taxa) / (1 + inflação) − 1; aplicar a porcentagem sobre a base errada. Quando o valor do aluno bate com um erro comum, a dica já sai certeira.
5. **Achar onde o raciocínio quebra:**
   - A primeira linha cuja passagem falha é "a linha do erro".
   - As linhas seguintes que estão coerentes com o valor errado são marcadas "coerente com o erro anterior", e não como erros novos. Isso é justo com o aluno e útil para o professor.
   - Se todas as passagens estão certas mas a resposta final não bate, o erro está na montagem do problema (primeira linha), e a dica fala da interpretação do enunciado.
6. **Estados possíveis por linha:** certa, errada, coerente com erro anterior, não verificável (texto, argumento de probabilidade em palavras), ilegível. "Não verificável" vai para o modelo de linguagem, com selo de "menor confiança" no painel do professor.

### Etapa D: dica de uma frase (modelo de linguagem)

- O modelo recebe: enunciado, linhas confirmadas, linha do erro, tipo de erro encontrado pelo verificador e o erro comum correspondente, se houver. Ele **não decide** se está certo; ele **explica**.
- Formato fixo: uma frase, em português, que aponta o conceito ("Confira se a taxa de juros foi aplicada a cada mês sobre o valor já corrigido") e nunca o número.
- **Filtro depois do modelo (sem inteligência artificial):** extrair números e expressões da dica e recusá-la se contiver a resposta final, o valor correto da linha errada ou forma equivalente. Pesquisas de 2025 e 2026 mostram que tutores baseados em modelos de linguagem vazam a resposta com frequência, principalmente quando o aluno insiste ou manipula a conversa. Por isso, no piloto, **não há conversa livre**: só a dica de uma frase.
- Se a dica for recusada duas vezes, usar uma dica pronta da lista de erros comuns.

### Etapa E: painel do professor

Mostrar por aluno e por questão: linha do erro, tipo de erro, transcrição confirmada pelo aluno, a dica enviada e se ela veio do modelo ou da lista pronta. Botão "discordo" que corrige o resultado e alimenta a lista de erros comuns. A nota é dada pelo professor; o sistema só sugere.

## 3. Comparação de opções, com custos

### 3.1 Leitura de matemática escrita à mão

| Opção | O que é | Qualidade conhecida | Custo | Roda numa placa de vídeo modesta? | Observações |
|---|---|---|---|---|---|
| **Mathpix** (serviço pago) | Empresa especializada em matemática; lê foto e também traçados de caneta | Não encontramos teste independente recente em escrita à mão; é a referência comercial do setor | 0,002 dólar por imagem ou por pedido de traçados; taxa única de ativação de 19,99 dólares; 29 dólares de crédito inicial | Não se aplica (roda na empresa) | Imagens guardadas por 30 dias por padrão; há opção de apagar em até 24 horas, que deve ser ligada |
| **Gemini Flash** (Google, modelo geral) | Modelo geral de visão e linguagem | Bom em geral, mas modelos gerais tendem a "consertar" o aluno | Cerca de 3,4 dólares por mil páginas até 31/12/2026 (estimativa: 2.000 fichas de entrada e 500 de saída por página); o preço dobra em 1/1/2027. Versão "Flash-Lite": cerca de 1,9 dólar por mil | Não se aplica | Na camada gratuita, o Google usa os dados para melhorar produtos: com dados de alunos, só a camada paga |
| **Qwen3-VL 8B** (aberto, licença Apache 2.0, permite uso comercial) | Modelo aberto de visão e linguagem | Melhor nota geral entre os modelos gerais no estudo OmniHandwritingOCR de 2026, à frente de modelos 9 vezes maiores; cai bastante em fórmulas longas de várias linhas | Só a máquina | Sim: cerca de 16 GB (gigabytes) de memória de vídeo no formato completo, 6 a 10 GB em formatos compactados | Caminho para ter leitura própria no futuro; reconhecimento de texto em 32 línguas |
| **PaddleOCR-VL** (aberto, 0,9 bilhão de parâmetros) | Leitor de documentos chinês, treinado também com fórmulas à mão | Forte em documentos; o mesmo estudo viu modelos desse tipo caírem muito em fórmulas à mão misturadas com texto | Só a máquina | Sim, muito leve | Bom candidato para teste, fraco em português misturado com matemática |
| **Nemotron 3.5 Super VL** (NVIDIA, aberto, lançado em 15/10/2026) | Versão com visão (VL quer dizer visão e linguagem) do Nemotron 3 Super: 120 bilhões de parâmetros no total, 12 bilhões ativos por palavra | Nota 68 no teste OCRBench v2 em inglês (teste de leitura de texto em imagens); sem números para escrita à mão | Só a máquina, mas exige máquina grande | **Não.** Mínimo: uma placa RTX PRO 6000, uma H200, duas H100 ou um DGX Spark | Interessante só se os fundadores já tiverem essa máquina: um modelo faria leitura e dica |
| **Reconhecimento por traçados de caneta** | Usa a ordem e a direção dos traços, não a imagem | Mais fácil que foto, porque o computador sabe a ordem em que cada símbolo foi escrito | Mathpix: o mesmo 0,002 dólar por pedido. MyScript (outra empresa do ramo): preço só sob consulta | Não se aplica | O maior banco público de traçados (MathWriting, do Google, 230 mil amostras reais) tem licença **não comercial**: não pode ser usado para treinar o produto |
| Google Cloud Vision e Microsoft Azure (leitura de documentos) | Leitores genéricos | Leem bem letra comum; fórmulas à mão não são o foco (no Azure, fórmula é um adicional pago à parte) | Google: 1,50 dólar por mil imagens | Não se aplica | Não recomendados como leitor principal de matemática |

Números de referência sobre a dificuldade: num artigo de 2025 (Uni-MuMER), modelos gerais sem treino específico acertaram a fórmula inteira em 46% a 60% dos casos no teste clássico de fórmulas à mão (CROHME). Um modelo pequeno de 3 bilhões de parâmetros, treinado de propósito, chegou a 78% a 82%. Ou seja, ninguém acerta tudo. Por isso a confirmação pelo aluno é obrigatória, e não um enfeite.

**Recomendação para a leitura:** Mathpix como leitor principal no piloto, para traçados e para fotos. Na fase de avaliação, comparar com Qwen3-VL 8B e Gemini Flash num conjunto próprio de 200 a 300 soluções escritas à mão por adultos da equipe e professores voluntários. A escolha final sai dessa comparação, não deste documento.

### 3.2 Verificação: verificador matemático ou modelo de linguagem?

| Critério | Verificador matemático (SymPy) | Modelo de linguagem |
|---|---|---|
| Acerto em contas e álgebra | Muito alto quando consegue ler a linha | Erra contas, e erra com convicção |
| Custo | Praticamente zero (processador comum) | Paga por uso ou por hora de máquina |
| Explicação ao aluno | Não sabe explicar | Bom para explicar |
| Texto livre e raciocínio em palavras | Não lê | Lê, com confiança menor |
| Previsibilidade (mesma entrada, mesma resposta) | Total | Variável |

**Recomendação: combinar os dois.** O verificador vem primeiro e decide o que for conta, expressão ou equação. O modelo explica e só julga o que o verificador não lê, sempre marcado como "menor confiança" para o professor. Uma ferramenta acadêmica com essa mesma ideia (CheckMySteps, Georgia Tech) usa SymPy para conferir cada linha contra a anterior. O Derive, o concorrente citado, diz no site que lê a letra, marca a linha onde o trabalho dá errado e dá dica de uma frase. O site não diz que modelos usa nem se há verificador matemático por trás. A descrição "manda a imagem para modelos gerais via OpenRouter e um verificador simbólico confere cada linha" não aparece nas páginas públicas que lemos.

### 3.3 Onde rodar o modelo dos fundadores

Fatos sobre o modelo (conferidos nas páginas oficiais):

- **Não existe Nemotron de 160 bilhões.** O Nemotron 3 Super (lançado em 11/03/2026) tem 120 bilhões de parâmetros no total e cerca de 12 bilhões ativos por palavra. A versão com visão é o Nemotron 3.5 Super VL (15/10/2026). A família tem ainda o Nemotron 3 Nano (cerca de 32 bilhões no total, 3 bilhões ativos) e o Nemotron 3 Ultra.
- **Português não aparece na lista oficial de línguas do Nemotron 3 Super** (inglês, francês, alemão, italiano, japonês, espanhol e chinês). O treino teve dados em português, mas a qualidade da dica em português precisa ser testada. O ajuste fino dos fundadores deve reforçar isso.
- **Máquina mínima para o Super, segundo a NVIDIA:** uma placa B200 ou um DGX Spark (computador de mesa da NVIDIA com 128 GB de memória). O Super VL também roda numa RTX PRO 6000 (placa profissional de 96 GB). Uma placa de jogos comum (24 a 32 GB) não comporta o Super; comporta o Nano em formato compactado.

Programas para servir o modelo (todos gratuitos, todos expõem a mesma interface que o mundo usa para conversar com modelos):

| Programa | Para quem | Observação |
|---|---|---|
| **vLLM** | Padrão do mercado, aberto | Suporte oficial desde o dia do lançamento do Nemotron 3.5 Super VL; receita pronta da NVIDIA. **Recomendado.** |
| **SGLang** | Alternativa aberta, rápida | Tem imagem pronta para o Nemotron 3.5 Super |
| **NVIDIA NIM** (NVIDIA Inference Microservices, pacotes prontos da NVIDIA) | Empresas que querem pacote fechado | O mais fácil de ligar, mas o uso em produção exige licença paga da NVIDIA (NVIDIA AI Enterprise); confirmar com a NVIDIA |
| llama.cpp / LM Studio | Computador pessoal | Bom para testes no computador do fundador; pior para atender várias escolas ao mesmo tempo |

Custos (premissas da estimativa: cada correção usa uma chamada ao modelo com cerca de 2.000 fichas de entrada e 600 de saída, contando um raciocínio curto; "ficha" é o pedaço de palavra que os modelos contam para cobrar):

| Opção | Preço publicado | Por mil correções (estimativa) | Ligar do zero (início a frio) | Comentário |
|---|---|---|---|---|
| Computador do fundador | Só energia | Quase zero | Nenhum, se ficar ligado | Depende de o computador estar ligado e com internet |
| Nemotron 3 Super hospedado (OpenRouter, intermediário que revende vários provedores; provedor DeepInfra) | 0,06 a 0,11 dólar por milhão de fichas de entrada; 0,32 a 0,60 de saída | 0,3 a 0,6 dólar | Nenhum | Ótimo como reserva. Não é o modelo ajustado dos fundadores. Exige contrato de tratamento de dados (ver riscos) |
| RunPod, servidor dedicado RTX PRO 6000 | 2,69 dólares por hora (nuvem segura); 1,69 (nuvem comunitária, máquinas de terceiros, não recomendada com dados de alunos) | Ligado só no horário escolar (cerca de 220 horas por mês): cerca de 590 dólares por mês. Ligado sempre: cerca de 1.960 por mês | Minutos ao religar (carregar dezenas de GB) | Preço fixo por hora, ocioso ou não |
| RunPod, sob demanda (desliga sozinho quando não há uso) | RTX PRO 6000: 3,69 dólares por hora de uso | Paga só o tempo ligado | Primeira chamada depois de ocioso pode levar minutos (estimativa, modelo grande) | Bom para volume baixo e irregular, se a espera inicial for aceitável |
| Modal (sob demanda, cobra por segundo) | RTX PRO 6000: 3,39 dólares por hora; H100: 4,29; L40S: 1,99. Escolher região custa de 1,15 a 1,75 vez mais | Como acima | Igual ao RunPod sob demanda | 30 dólares por mês de crédito grátis; programa de créditos para startups |
| AWS em São Paulo (Amazon Web Services, a nuvem da Amazon) | Única nuvem grande com placa H100 em São Paulo, segundo levantamento de 2026; cerca de 6,88 dólares por placa-hora nos Estados Unidos, mais caro em São Paulo | Mais caro de todos | Minutos | Só se uma escola exigir dados no Brasil. Google Cloud em São Paulo só tem placas T4, fracas demais para o Super |

**Conta de equilíbrio (estimativa):** com o serviço hospedado a cerca de 4 dólares por mil correções (leitura com Mathpix mais dica), um servidor alugado de 590 dólares por mês só empata perto de 150 mil correções por mês. Abaixo disso, servidor próprio é decisão estratégica (usar o modelo próprio, controlar os dados), não economia.

**Latência:** do Brasil até servidores no leste dos Estados Unidos são cerca de 110 milissegundos de ida e volta. É irrelevante num fluxo de fila em que a correção leva segundos.

### 3.4 O computador do fundador no piloto: túnel ou fila?

- **Recomendado: o computador busca o trabalho (fila).** Um programa no computador do fundador pergunta à fila do Supabase "tem tarefa?", processa e grava o resultado. A conexão sai do computador para a internet. **Nenhuma porta fica aberta e nenhum túnel é necessário.** Se o computador desligar, as tarefas esperam na fila ou vão para a reserva.
- **Alternativa: Cloudflare Tunnel** (gratuito, e o site já está na Cloudflare). O programa `cloudflared` cria uma ligação de saída até a Cloudflare e publica o modelo num endereço como `modelo.brasilatlas...`. É obrigatório proteger esse endereço com Cloudflare Access e um "token de serviço": um par de chaves que só o trabalhador conhece, enviado em dois cabeçalhos de cada chamada. Sem isso, qualquer pessoa na internet usaria a placa do fundador. Não usar o "túnel rápido" (endereço temporário trycloudflare.com): ele não tem garantia de funcionamento e serve só para testes.

## 4. Orquestração: fila, tempos limite, tentativas e teto de custo

Peças (todas já disponíveis no que o site usa: Cloudflare e Supabase):

- **Armazenamento:** cesto privado no Supabase. Endereços temporários para envio e leitura, nunca públicos. Apagar as imagens depois de um prazo combinado com a escola (por exemplo, 90 dias).
- **Tabela `correcoes`:** um registro por envio, com estado (`aguardando_leitura`, `lendo`, `aguardando_confirmacao`, `verificando`, `pronta`, `falhou`), escola, aluno, questão, custo gasto e versões dos componentes usados (leitor, verificador, modelo). As versões permitem explicar ao professor por que um resultado saiu de certo jeito.
- **Fila:** Supabase Queues. É uma fila dentro do próprio banco de dados, com garantia de entrega: uma mensagem fica invisível para os outros trabalhadores enquanto um a processa. Alternativa: Cloudflare Queues (até 10 mil operações por dia no plano gratuito; 3 tentativas por padrão; fila de mensagens mortas).
- **Trabalhador:** um programa em Python (por causa do SymPy) que lê a fila, chama o leitor, roda o verificador, chama o modelo, aplica o filtro de dica e grava o resultado.
- **Aviso ao aluno:** Supabase Realtime, que avisa a tela quando o registro muda. Consultar a cada poucos segundos serve como plano B.

Regras:

1. **Uma chave única por envio** (resumo da imagem mais aluno mais questão). Se o aluno clicar duas vezes ou a tarefa for repetida, não se cobra nem se processa de novo.
2. **Tempos limite:** leitura 30 segundos; verificação 5 segundos por linha; modelo 30 segundos. A janela de invisibilidade na fila deve ser maior que a soma, por exemplo 2 minutos.
3. **Tentativas:** até 3, com espera crescente (5 s, 30 s, 2 min). Depois disso, estado `falhou`. O professor vê, e o aluno recebe "não conseguimos corrigir agora; seu professor foi avisado".
4. **Reserva:** se o computador do fundador não pegar uma tarefa em 60 segundos, ela vai para o Nemotron hospedado. Só fazer isso se o contrato com a escola permitir esse fornecedor.
5. **Teto de custo por escola:** tabela `limites_escola` com cota mensal de correções e de dólares. Conferir **antes** de pôr na fila. Avisar a escola ao chegar em 80% e bloquear novos envios em 100%, com mensagem clara. Limite por aluno (por exemplo, 30 envios por hora) contra abuso.
6. **Registro:** cada etapa grava duração, custo e erro. Um painel simples mostra tempo médio, taxa de falha e gasto por escola.

## 5. Plano em fases

### Fase 0: avaliação (2 a 4 semanas)

- Montar o conjunto de teste: 200 a 300 soluções de questões reais, escritas à mão por adultos da equipe e professores voluntários, em papel e na tela. Não usar material de alunos menores para treino (ver riscos).
- Comparar leitores (Mathpix, Qwen3-VL 8B, Gemini Flash) em: linhas lidas sem erro, erros do aluno "consertados" pelo leitor, tempo e custo.
- Construir o verificador e a lista de erros comuns das 4 matérias (porcentagem, juros compostos, inflação e ganho real, álgebra e probabilidade básicas).
- Medir quantas dicas do modelo dos fundadores passam no filtro de "não revelar a resposta".

### Fase 1: piloto com o computador do fundador (1 a 3 escolas, 1 a 2 meses)

- Leitura: Mathpix, com apagamento de imagens em 24 horas ligado.
- Verificação: SymPy no trabalhador.
- Dica: modelo dos fundadores no computador do fundador, buscando tarefas na fila. Reserva: Nemotron 3 Super hospedado.
- Começar pelo **ensino médio**. Do 6º ao 9º ano, só em atividade conduzida pelo professor. Do 1º ao 5º ano, não usar.
- Professor revisa os resultados no painel. Medir a taxa de "discordo" do professor.
- Custo esperado: dezenas de dólares por mês em serviços (estimativa para até 10 mil correções).

### Fase 2: servidor de placa de vídeo alugado

Ir para esta fase quando acontecer um destes: o computador do fundador falhar com frequência; o volume passar de algumas dezenas de milhares de correções por mês; ou uma escola exigir contrato com fornecedor de nuvem formal.

- RunPod (nuvem segura) ou Modal com vLLM, numa RTX PRO 6000 ou H100, ligado no horário escolar e desligado à noite. Sob demanda, se o volume for irregular.
- AWS em São Paulo só se uma escola ou rede exigir dados no Brasil.
- Manter o serviço hospedado como reserva.

### Fase 3: leitura própria (opcional, depois)

Ajustar um leitor aberto (Qwen3-VL 8B ou similar) para a letra brasileira e para as questões da Brasil Atlas. Só com dados que podem ser usados: escritos por adultos com autorização, gerados artificialmente ou de bancos com licença comercial. O MathWriting, banco do Google, não serve, porque proíbe uso comercial.

## 6. Riscos

| Risco | Gravidade | Como reduzir |
|---|---|---|
| **Treinar com dados de alunos menores.** A Resolução CNE/CP nº 1/2026 (CNE/CP: Conselho Nacional de Educação, Conselho Pleno) (art. 15, parágrafo único, e art. 41, inciso XI) proíbe usar conteúdo de crianças e adolescentes para treinar modelos de inteligência artificial de terceiros, sem exceção. Para a escola, a Brasil Atlas é um terceiro. A proibição vale desde a publicação (12/11/2026). | Alta | Não treinar com nada de alunos menores. Contrato com a escola dizendo isso. Confirmar com advogado se "terceiros" alcança o modelo da própria Brasil Atlas. Até lá, tratar como proibido |
| **Uso direto por alunos do fundamental.** Do 1º ao 5º ano, nenhuma interação com inteligência artificial generativa, nem com professor ao lado (art. 22). Do 6º ao 9º ano, só em atividade pedagógica com mediação de profissional da educação; uso individual e sem supervisão é proibido (art. 23) | Alta | Modo "atividade em sala" para o 6º ao 9º ano, aberto e fechado pelo professor. Para esse público, considerar só dicas da lista pronta (sem modelo generativo). Validar com advogado |
| **Inteligência artificial como avaliadora.** A nota é sempre do professor (art. 14 e art. 40). Dica formativa sem efeito na nota é "risco moderado" (art. 39); se passar a influenciar nota, vira "alto risco", com avaliação de impacto e validação humana documentada | Média | Painel deixa claro que é sugestão. Nada de nota automática. Botão de contestação. Registro das aplicações e comunicação às famílias (art. 13 e art. 39, parágrafo 2º) |
| **Leitor "conserta" o erro do aluno** | Alta para a qualidade | Transcrição literal, confirmação pelo aluno, segundo leitor opcional, medir na Fase 0 |
| **Dica revela a resposta** | Média | Uma frase só, sem conversa, filtro determinístico, dicas prontas de reserva |
| **Falso erro por notação brasileira** (vírgula decimal, porcentagem, arredondamento) | Média | Normalização explícita e tolerância de arredondamento; casos de teste para cada formato |
| **Dados de alunos fora do Brasil** (Mathpix, Google, RunPod, Modal, OpenRouter estão no exterior). A Lei Geral de Proteção de Dados exige base legal e, para transferência internacional, cláusulas contratuais padrão aprovadas pela Autoridade Nacional de Proteção de Dados | Média | Contratos de tratamento de dados com cada fornecedor; mandar só a imagem, sem nome do aluno; apagamento rápido; listar fornecedores no contrato com a escola |
| **Lei Geral de Proteção de Dados (art. 14) e Estatuto Digital da Criança e do Adolescente** (Lei 15.211/2025, em vigor desde 17/03/2026; multas de até 10% do faturamento) | Média | Contas de menores ligadas à escola; sem publicidade nem perfil comercial (também proibido pela resolução, art. 16 e art. 24); revisão jurídica antes do piloto |
| **Computador do fundador fora do ar** | Média no piloto | Fila mais reserva hospedada; aviso automático quando o trabalhador some |
| **Português fraco no Nemotron** | Média | Testar na Fase 0; ajuste fino com textos em português escritos pela equipe |
| **Custo descontrolado** | Baixa com teto | Teto por escola e por aluno, conferido antes da fila |

## 7. Pendências para o dono decidir

1. **Qual é a máquina do fundador** (modelo da placa de vídeo e memória)? Se não for RTX PRO 6000, DGX Spark ou equivalente, o modelo de 120 bilhões não roda nela. Nesse caso, a dica no piloto vem do Nano ajustado ou do Super hospedado.
2. **Os fundadores estão ajustando o Super, o Super VL ou o Nano?** Isso define se um só modelo pode ler e dar dica.
3. **Com que dados o modelo está sendo treinado?** Se houver qualquer material de alunos menores, é preciso parar e falar com advogado (Resolução CNE/CP nº 1/2026).
4. **Público do piloto:** só ensino médio? Ou também 6º ao 9º ano em modo de atividade conduzida pelo professor?
5. **Aceitar fornecedores no exterior** (Mathpix, OpenRouter, RunPod ou Modal) com contrato de dados, ou exigir tudo no Brasil (mais caro, com menos opções)?
6. **Prazo de guarda das imagens** (sugestão: 90 dias, depois só a transcrição sem nome).
7. **Teto de custo por escola** e o que acontece ao atingir: bloquear ou cobrar a mais.
8. **Contratar revisão jurídica** da resolução do Conselho Nacional de Educação e do Estatuto Digital antes de assinar com a primeira escola.

## 8. Fontes (páginas efetivamente lidas)

Regulação

- Resolução CNE/CP nº 1, de 11/11/2026 (texto integral): https://abmes.org.br/arquivos/legislacoes/legislacoes-2026-11-12-369a065e.pdf
  Observação: o parecer que deu origem a ela (CNE/CP nº 15/2026) foi aprovado em 1º/09/2026. As regras valem pela resolução, publicada em 12/11/2026. As escolas têm 12 meses para se adaptar, mas as proibições do art. 41 valem desde já.
- Estatuto Digital da Criança e do Adolescente em vigor: https://www12.senado.leg.br/noticias/materias/2026/03/17/eca-digital-para-protecao-on-line-de-criancas-e-adolescentes-entra-em-vigor

Leitura de escrita à mão

- OmniHandwritingOCR (2026), estudo de leitura de escrita à mão: https://arxiv.org/pdf/2608.18586
- HMER-Bench (2026), estudo de fórmulas à mão complexas: https://proceedings.mlr.press/v306/jiang26bg.html
- Uni-MuMER, números do teste CROHME: https://arxiv.org/html/2505.23566v3
- MathWriting (Google), banco de traçados: https://arxiv.org/abs/2404.10690 e licença em https://github.com/google-research/google-research/tree/master/mathwriting
- Preços Mathpix: https://mathpix.com/pricing/api
- Qwen3-VL 8B: https://huggingface.co/Qwen/Qwen3-VL-8B-Instruct
- Preços Gemini: https://aistudio.google.com/docs/pricing

Nemotron e serviço do modelo

- Nemotron 3 Super (máquina mínima, línguas, licença): https://huggingface.co/nvidia/NVIDIA-Nemotron-3-Super-120B-A12B-NVFP4
- Nemotron 3.5 Super VL: https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-NVFP4
- Anúncio do Nemotron 3.5 Super VL: https://developer.nvidia.com/blog/nvidia-nemotron-3-5-super-vl-powers-specialized-agents-with-multimodal-reasoning
- Família Nemotron 3: https://research.nvidia.com/labs/nemotron/Nemotron-3/
- vLLM e Nemotron 3.5 Super VL: https://vllm.ai/blog/2026-10-15-nemotron-3-5-super-vl-vllm
- Nemotron 3 Super hospedado: https://openrouter.ai/nvidia/nemotron-3-super-120b-a12b
- Preços RunPod: https://www.runpod.io/pricing
- Preços Modal: https://modal.com/pricing
- Placas de vídeo na América Latina (levantamento de um fornecedor, usar com cautela): https://www.spheron.network/blog/gpu-cloud-brazil-mexico-latin-america-2026/

Verificação e dicas

- Coursera, verificação simbólica e numérica: https://blog.coursera.org/x-y-is-equivalent-to-y-x-launching/
- SymPy, leitura de LaTeX e alerta de segurança: https://docs.sympy.org/latest/modules/parsing.html
- Vazamento de respostas em tutores (2026): https://arxiv.org/abs/2604.18660

Orquestração e túnel

- Supabase Queues: https://supabase.com/docs/guides/queues
- Cloudflare Queues, preços: https://developers.cloudflare.com/queues/platform/pricing/
- Cloudflare Tunnel: https://developers.cloudflare.com/tunnel/get-started/
- Cloudflare Access, tokens de serviço: https://developers.cloudflare.com/cloudflare-one/identity/service-tokens/

Concorrente

- Derive: https://derivenotes.com e https://derivenotes.com/support
