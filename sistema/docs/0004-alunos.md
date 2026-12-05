# 0004. Alunos no sistema (fase 1, parte B)

Data: 5 de dezembro de 2026. Situação: aceita.

## Contexto

Com a parte A, adultos entram e organizam turmas. Faltava o aluno, com três exigências: criança não tem (nem deve precisar de) e-mail; o aparelho da escola é compartilhado; e a escola já tem a lista de alunos na planilha da secretaria. Ao mesmo tempo, um aluno com sessão não pode ver nada além de si mesmo.

## Decisão

### Entrada do aluno

- **Código pessoal**, impresso numa folha e entregue pelo professor. Formato `K4P9-7RXH`: 8 caracteres de um alfabeto de 25 símbolos sem os que se confundem (0 e O, 1, I e L, 2 e Z, 5 e S, 8 e B), cerca de 37 bits. Aceita minúsculas, com ou sem hífen e com espaços.
- **Seletor e verificador.** Os 4 primeiros caracteres (seletor) acham o registro; os 4 últimos (verificador) só existem no banco como resumo **scrypt** (algoritmo feito para resumir segredos, que gasta memória de propósito e vem no próprio Node.js) com sal próprio e uma **pimenta**: uma chave do servidor (`AUTH_SEGREDO`) que não fica no banco. Quem copiar o banco sem a chave não consegue testar códigos. O código inteiro nunca é guardado nem registrado; aparece uma única vez, na resposta que gera a folha.
  - O plano dizia Argon2id. Trocamos por scrypt porque vem no Node.js sem biblioteca nativa a mais, e o ganho do Argon2id é pequeno para um segredo que já é aleatório e é protegido pelo bloqueio abaixo.
- **Bloqueio**: 10 erros seguidos no mesmo código o bloqueiam até a escola gerar outro (a turma mostra "Bloqueado"). Código que não existe gasta o mesmo tempo de resposta de um que existe, e a mensagem é a mesma.
- **Limite por endereço de internet**: 150 tentativas a cada 10 minutos. É alto de propósito: uma escola inteira costuma sair por um só endereço, e uma turma entrando junta (com erros de digitação) não pode travar. Quem segura a tentativa em massa é o bloqueio por código.
- **Conta de login sem e-mail de verdade**: `aluno-<identificador>@alunos.invalid` (o final `.invalid` é reservado por norma e nunca recebe nada), com e-mail marcado como verificado, nunca mostrada. O pedido de link por e-mail ignora esses endereços.
- **Sessão curta**, criada por um complemento nosso da Better Auth (`src/login-aluno.ts`), reaproveitando sessão no banco, cookie assinado e limite de tentativas: termina às 23h59 de Brasília do mesmo dia, **não se renova** sozinha e o cookie não tem validade (some ao fechar o navegador). Ao sair, o aplicativo apaga os rascunhos do caderno guardados no aparelho.
- O aluno tirado da escola não entra mais, mesmo com o código.

### Aluno fora da planilha

- **Código da turma** (6 caracteres do mesmo alfabeto), que o professor liga, desliga ou troca. Vence no fim do ano letivo. O aluno digita o código e o nome; o pedido fica numa fila (`auth.pedido_entrada`, no máximo 60 por turma) até o professor **aprovar** (o aluno é criado e o código pessoal aparece na hora) ou **recusar**.

### Planilha da secretaria

- CSV com colunas Nome e Turma (Matrícula opcional), no formato do Excel em português (`;`), do Google Planilhas (`,`) ou com tabulação; acentos e maiúsculas não importam nos nomes das colunas. O aplicativo lê arquivos salvos na codificação antiga do Excel no Windows.
- **Prévia antes de gravar**, linha por linha: novo, entra na turma, já cadastrado ou erro (turma que não existe, nome vazio, linha repetida). Linhas com erro nunca são gravadas.
- **Sem duplicar**: o mesmo aluno é achado pela matrícula ou, sem matrícula, pelo nome na mesma turma. Com o mesmo nome de turma em anos diferentes, vale o ano mais recente.
- Só a direção importa. Até 2.000 alunos por arquivo.

### Regras do banco

- `membros_turma` virou duas tabelas: `app.professores_turma` (quem leciona) e `app.alunos_turma`. Assim a regra "professor vê os alunos da própria turma" consulta outra tabela e não a si mesma.
- A regra de `app.membros` não pode consultar `app.membros`. O servidor confere o papel antes e grava a marca `app.equipe` no pedido (direção ou professor); com ela a pessoa lê os membros da escola, sem ela só a si mesma.
- **Aperto das regras da parte A**, necessário com alunos entrando: o aluno não lê membros, pessoas, convites nem auditoria; convites são só da direção (o convidado vê e aceita o seu); a auditoria só a direção lê; gravar membros: a direção qualquer papel, o professor só alunos.
- As tabelas de antes do login (`auth.codigo_aluno`, `auth.codigo_turma`, `auth.pedido_entrada`) não têm segurança por linha. O servidor só as consulta para uma turma ou um aluno que a pessoa já conseguiu ver pelas regras de `app` (testado em `alunos.test.ts`).
- Auditoria: importação, geração de códigos, código da turma ligado, trocado ou desligado, pedido aprovado ou recusado, e cada entrada de aluno.

### Telas

- Equipe: turma com alunos e situação do código, folha de códigos para imprimir e recortar (só a folha vai para o papel, A4), código da turma, pedidos pendentes; importação da planilha em três passos.
- Aluno: `#/aluno/entrar` (letras grandes, um campo, aviso para sair em computador da escola) e `#/aluno` (turma, problemas do caderno, "Sair" sempre à vista, horário em que a sessão termina).
- Demonstração com roteiro guiado de seis passos (`#/demonstracao`), sem servidor, trocando entre direção, professor e aluno.

## Consequências e riscos conhecidos

- **Bloqueio como forma de atrapalhar**: alguém que acerte um seletor pode errar de propósito e bloquear o código de um aluno. O custo é o professor gerar outro em um toque. Se acontecer de verdade, a saída é a verificação contra robôs (Turnstile) também nesta rota, depois de 3 erros.
- A pimenta é a mesma `AUTH_SEGREDO` do login. Trocar essa chave invalida as sessões e **todos os códigos dos alunos** (a escola gera e imprime de novo).
- A sessão do aluno termina às 23h59 mesmo se a aula for à noite, perto da meia-noite. Aceitável no ensino fundamental; rever para turmas noturnas.
- Ainda não há rota para tirar um aluno da turma ou da escola pela tela (só pelo banco). Entra com "exportar e apagar um aluno" na parte C.
