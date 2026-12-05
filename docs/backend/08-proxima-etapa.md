# Próxima etapa: publicar os testes e pôr os alunos no sistema

Plano de 5 de dezembro de 2026. Continua a fase 1 do documento 06 (seção 8). A parte A (adultos, convites, turmas) foi juntada ao `main` pelo pedido de junção 3 do `brasilatlas`.

**Atualização (5 de dezembro de 2026, mais tarde):** a etapa 2 (alunos) ficou pronta no branch `claude/fase-1-contas`, no pedido de junção 6, com as decisões registradas em `sistema/docs/0004-alunos.md`. Diferenças em relação ao plano abaixo: o resumo do código é scrypt com pimenta do servidor, e não Argon2id (vem no Node.js, sem biblioteca nativa); o código tem cerca de 37 bits; o limite por endereço é de 150 tentativas a cada 10 minutos (uma escola inteira sai por um endereço só), e o que segura a tentativa em massa é o bloqueio do código após 10 erros. As novas frentes estão na seção "Depois dos alunos", no fim.

## Visão geral

| Ordem | O quê | Depende de | Tamanho (estimativa) |
| :--- | :--- | :--- | :--- |
| 0 | Juntar o pedido 3 ao `main` | Revisão do dono | Minutos |
| 1 | Publicar os testes na internet (Cloud Run, Neon, Resend, Cloudflare) | Contas grátis criadas pelo dono (`sistema/docs/0003-publicacao-de-testes.md`, passo 1) | Meio dia |
| 2 | **Fase 1, parte B: alunos** | Nada | 3 a 4 pessoa-semanas |
| 3 | Rastreador de erros (Sentry) com filtro de dados pessoais, e monitor de queda | Etapa 1 | Meio dia |

A etapa 2 é a principal e pode começar já, em paralelo com a 1.

## Etapa 2: alunos no sistema (fase 1, parte B)

### O que entrega

1. **Importação da planilha da secretaria.** A direção envia um arquivo CSV (o formato que o Excel e o Google Planilhas exportam), com nome do aluno e turma. O sistema mostra uma prévia ("32 alunos novos, 2 linhas com problema") e só grava depois da confirmação. Importar o mesmo arquivo duas vezes não duplica ninguém.
2. **Código pessoal do aluno, sem e-mail.** Cada aluno recebe um código como `K4P9-27QX`. O banco guarda só uma parte pública (para achar o registro) e o resumo da parte secreta, nunca o código inteiro (desenho "seletor e verificador" do documento 06). A direção ou o professor podem gerar um código novo, que anula o anterior.
3. **Folha de códigos para imprimir**, por turma: nome do aluno, código e instruções curtas, recortável. Página própria para impressão, sem gerar arquivo PDF no servidor.
4. **Entrada do aluno** com o código pessoal, numa tela simples para criança (letras grandes, sem distinguir maiúsculas, aceita com ou sem hífen).
5. **Código da turma com aprovação do professor**, para o aluno que não veio na planilha: o aluno digita o código da turma e o nome; fica "pendente" até o professor aprovar; na aprovação, o sistema mostra o código pessoal para entregar ao aluno.
6. **Professor vê os alunos das próprias turmas** (hoje só a direção vê os vínculos).
7. **Sessão de aluno curta e própria para aparelho compartilhado:** termina no fim do dia letivo, botão "sair" sempre visível, nada de "lembrar de mim"; ao sair, o caderno apaga rascunhos e dados guardados no aparelho.

### Decisões a confirmar no começo

1. **Conta de login do aluno sem e-mail.** A Better Auth exige e-mail em toda conta. Proposta: endereço técnico que nunca recebe nada (`aluno-<identificador>@alunos.invalid`; o final `.invalid` é reservado por norma da internet e não existe), nunca mostrado na tela. A sessão do aluno nasce por um complemento nosso da Better Auth (rota "entrar com código"), reaproveitando sessão, cookie e limite de tentativas que já existem.
2. **Resumo do código pessoal:** Argon2id (algoritmo feito para resumir segredos e resistente a tentativa em massa). Usar o que já vem no Node.js 24, se estável; senão, a biblioteca `@node-rs/argon2`.
3. **Professor vendo os alunos da turma sem regra circular no banco.** A regra de `membros_turma` não pode consultar a própria tabela (o Postgres entra em repetição infinita). Proposta: tabela pequena `app.professores_turma` (quem leciona em qual turma), consultada pela regra de `membros_turma`, mantendo a decisão de não usar funções com poderes do dono.
4. **Dados mínimos do aluno:** nome como a escola escreve e turma. Sem e-mail, sem data de nascimento, sem documento. Número de matrícula opcional, só para a importação reconhecer o mesmo aluno.

### Segurança

- Código pessoal com cerca de 40 bits de aleatoriedade (mais de um trilhão de combinações), sem letras que confundem (O e 0, I e 1).
- Limites: no máximo 10 tentativas por turma a cada 15 minutos e por endereço de internet; código bloqueado após erros seguidos, com aviso ao professor.
- Código da turma pode ser desligado pelo professor e vence no fim do ano letivo.
- Toda importação, geração de código, aprovação e entrada de aluno fica na auditoria.
- Aluno nunca vê outro aluno; testes por papel garantem isso.

### Arquivos principais (previsão)

- `sistema/banco/migracoes/2026121xxxxxxx_alunos.sql`: `codigos_aluno`, `professores_turma`, código da turma, sessões de aluno, regras por linha.
- `sistema/apps/api/src/codigos.ts` (gerar, resumir e conferir códigos), `src/rotas/alunos.ts`, `src/rotas/importacao.ts`, complemento de login por código em `src/autenticacao.ts`.
- `sistema/apps/web/src/escola/`: telas de importação, alunos da turma, folha de códigos, aprovação de pendentes; `src/aluno/EntrarAlunoPage.tsx`.

### Como vamos saber que está pronto

- Testes do servidor:
  - código certo entra, código errado não, código anulado não;
  - bloqueio após erros seguidos;
  - professor da turma 1 não vê alunos da turma 2;
  - aluno não vê colega;
  - importação repetida não duplica;
  - planilha com linha ruim não grava nada até a confirmação.
- Teste no navegador (Playwright): direção importa a planilha, imprime a folha, aluno entra com o código, sai, e o aparelho fica limpo; aluno pelo código da turma, professor aprova.
- Os testes de isolamento entre escolas cobrem as tabelas novas sozinhos (a lista vem do catálogo do banco).
- Critério do documento 06: uma escola de teste é configurada do zero sem ajuda da equipe.

## Depois dos alunos: as próximas frentes

O dono pediu que o site funcione também como vitrine para convencer escolas, com acabamento profissional (bem feito, sem ser sem graça e sem animação chamativa), e que o sistema converse com o que as escolas já usam.

| Frente | O que entrega | Depende de | Tamanho (estimativa) |
| :--- | :--- | :--- | :--- |
| A. Acabamento de todas as telas | Mesma linguagem visual nas telas novas (já feitas) levada ao caderno, à página de apresentação, às telas da escola, aos e-mails, aos estados vazios, de erro e de carregamento; revisão de acessibilidade e de Chromebook e celular; página de segurança e privacidade para a escola ler | Nada | 1 a 2 pessoa-semanas |
| B. Página de apresentação | Página inicial que explica o produto para a direção e a secretaria de educação, com a demonstração guiada como chamada principal | Textos e números aprovados pelo dono | 1 pessoa-semana |
| C. Moodle e semelhantes (LTI 1.3) | Norma aberta de ligação entre plataformas de ensino: o aluno abre o caderno de dentro do Moodle já identificado, e a nota volta para o Moodle. Testável aqui com um Moodle em contêiner | Nada para construir e testar; a escola cadastra a ferramenta no Moodle dela | 2 a 3 pessoa-semanas |
| D. Google Sala de Aula | Importar turmas e alunos da Sala de Aula (em vez da planilha) e publicar atividades lá | Cadastro do aplicativo no Google e verificação dos escopos pelo Google (pendência do dono; pode levar semanas) | 2 pessoa-semanas depois da aprovação |
| E. Caderno ligado à conta do aluno | Resoluções guardadas no servidor, abre a fase 2 (correção no servidor) e o painel do professor | Nada | 2 a 3 pessoa-semanas |

Ordem sugerida: A e C em paralelo (nenhuma depende do dono), o dono abre já o cadastro no Google para D, depois E.

**Atualização (5 de dezembro de 2026, noite):** a página de apresentação (frente B) ficou pronta. O dono escolheu a frente E como próxima, com dicas escritas pelo Claude; o plano detalhado e as decisões estão em `09-atividades-painel-e-dicas.md`.

## O que fica para depois desta etapa

- Fase 1, parte C: Google e Microsoft, exportar e apagar um aluno, aviso aos responsáveis (depende do cadastro do aplicativo no Google e na Microsoft e do advogado).
- Ligar o caderno à conta do aluno (guardar as resoluções no servidor), que abre a fase 2 (correção no servidor).
- Produção na AWS São Paulo, na entrada da primeira escola real (documento 07).
