# 0001. Fundações do sistema

Data: 4 de dezembro de 2026. Situação: aceita.

## Contexto

O dono quer um sistema próprio, de alto padrão, sem serviço pronto de terceiros no centro. Os dados são de alunos, muitos menores de idade, de escolas diferentes. Vazamento entre escolas é o pior erro possível.

## Decisão

- Postgres comum com segurança por linha **forçada** em toda tabela; o servidor usa um papel sem poderes de dono; o escopo (escola e pessoa) é gravado por transação na função `comEscopo`.
- Sem escopo, nenhuma linha aparece: o erro é "não mostrou nada", nunca "mostrou a escola errada".
- Um teste do catálogo lê as definições do banco e falha se uma tabela nova vier sem regras.
- Servidor em TypeScript com Hono, Kysely e Zod; migrações em SQL puro com dbmate.
- Pessoas existem uma vez só e entram nas escolas como membros, com papel (direção, professor, aluno, responsável).
- Criar escolas e pessoas não é permissão do papel do servidor: fica com rotinas administrativas e com o login (fase 1).
- Login fica para a fase 1 (Better Auth). Até lá, toda rota protegida responde 401, e os testes usam sessões falsas injetadas.

## Consequências

- Toda tabela nova custa algumas linhas a mais de SQL, e o teste do catálogo cobra isso.
- Consultas que precisem ver mais de uma escola (relatórios da própria Brasil Atlas) terão um papel separado, com auditoria, em decisão própria.
