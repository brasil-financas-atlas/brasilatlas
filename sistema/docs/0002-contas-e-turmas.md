# 0002. Contas, convites e turmas (fase 1, parte A)

Data: 5 de dezembro de 2026. Situação: aceita.

## Contexto

O caderno funciona sozinho no aparelho, mas tudo o que vem depois (atividades do professor, correção no servidor, painel) precisa saber quem é a pessoa, em qual escola e em quais turmas. A fase 1 foi dividida em três partes; esta é a parte A, a única que não depende de nada do dono: login de adultos, convites e turmas.

## Decisão

- **Login por link enviado ao e-mail**, sem senha, com a Better Auth (versão 1.7.29). O link vale 15 minutos e uma vez só; o banco guarda só o resumo dele. Telemetria da Better Auth desligada.
- **Sem cadastro aberto.** A conta de login nasce quando a escola convida (ou quando a equipe cria a escola com `criar-escola`). Para um e-mail sem conta nenhum link é enviado, e a resposta é igual, para não revelar quem tem conta.
- **Convite é a única porta de entrada de adultos.** Só a direção convida. Quem foi convidado entra com o link e aceita o convite na tela; a pessoa nasce no primeiro convite aceito e é a mesma em todas as escolas. Aceitar exige o e-mail verificado igual ao do convite. Não há código no convite: o link de entrada já prova que a pessoa é dona do e-mail.
- **Tabelas de login no esquema `auth`**, com nomes em português e identificadores gerados pelo Postgres. Sem segurança por linha (não há escola nelas), acessíveis só ao papel do servidor. E-mails sempre em minúsculas (a Better Auth procura assim).
- **Escola escolhida fica na sessão** (`auth.sessao.escola_id`) e é conferida contra `app.membros` a cada pedido.
- **Duas novas variáveis do pedido**, gravadas pelo servidor a partir da sessão: a conta (`app.usuario_id`) e o e-mail verificado (`app.email`). Com elas, e **só quando não há escola no pedido**, a pessoa vê a si mesma, as próprias escolas e os próprios convites (`comConta`). Com uma escola no pedido, vale só a regra da escola: nem a participação da própria pessoa em outra escola aparece.
- **Nenhuma função com poderes do dono** (`security definer`): tudo passa pelas regras por linha.
- **Turmas:** direção e professores criam; a direção vê todas; o professor vê as suas. O professor que cria uma turma entra nela; só a direção põe outro professor numa turma.

## Fica para depois

- Parte B: alunos (código da turma com aprovação, código pessoal, planilha da secretaria). Junto, o professor passar a ver os alunos da própria turma, o que pede uma regra sem referência circular entre `turmas` e `membros_turma`.
- Parte C: Google e Microsoft (depende do cadastro do aplicativo nos dois, pendência do dono), exportar e apagar um aluno, aviso aos responsáveis.
- Serviço de e-mail de produção (pendência do dono). No ambiente local os e-mails vão para o Mailpit.
- Limite de tentativas guardado no banco quando houver mais de uma máquina do servidor (hoje fica na memória).

## Consequências

- O aplicativo web e o servidor precisam estar no mesmo endereço (o cookie de sessão é do próprio endereço). No ambiente local o Vite repassa `/api` e `/v1` para o servidor. A vitrine publicada na Cloudflare Pages só tem o caderno e não mostra o link "Área da escola".
- As rotas da Better Auth (`/api/auth/...`) não aparecem no `openapi.json`.
