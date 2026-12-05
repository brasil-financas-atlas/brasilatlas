# 0005. Atividades, resolução guardada e painel do professor (passo 1)

Data: 5 de dezembro de 2026. Situação: aceita.

Plano completo e decisões do dono em `../../docs/backend/09-atividades-painel-e-dicas.md`. Este registro conta o que foi feito no passo 1 e o que mudou em relação ao plano.

## Contexto

O aluno já entrava com o código, mas o caderno não guardava nada no servidor e o professor não via o que a turma fez. O dono decidiu: a conferência das linhas continua no aparelho do aluno (pela álgebra, uma vez só); o gabarito nunca vai para o aparelho do aluno; o painel mostra indicação, não nota; e a dica do Claude entra depois, sem mudar a tela.

## Decisão

### Banco (`banco/migracoes/20261208120000_atividades.sql`)

- `app.atividades` (turma, autor, título, situação rascunho, publicada ou encerrada, abertura, prazo, dica gerada permitida) e `app.questoes` (ordem de 1 a 30, tema, enunciado).
- **O gabarito fica fora de `app`**, no esquema `privado` (`privado.gabaritos`), como o `auth`: sem segurança por linha e sem acesso para ninguém além do papel do servidor. O plano falava em permissão por coluna; trocamos por tabela à parte porque assim nenhuma consulta de `app`, por engano, consegue trazer o gabarito. O servidor só lê o gabarito de uma questão que a pessoa já conseguiu ver pelas regras de `app`.
- `app.resolucoes`: uma por aluno e questão, com as linhas (no máximo 60 e 40 mil bytes, conferido no banco), versão, primeira linha errada, tipo do erro, resposta final e tentativas. Só o próprio aluno grava, e só com a atividade publicada e dentro da janela de abertura e prazo (regra no banco, não só no código).
- `app.dicas_mostradas`: cada dica que o aluno viu, com origem (pronta ou gerada), modelo e se o filtro recusou. Já preparada para o passo 2.
- Regras de quem vê: direção vê tudo da escola; professor só as turmas em que leciona (`app.leciona`); aluno só atividades publicadas da própria turma (`app.estuda`) e só as próprias resoluções.

### Servidor (`src/rotas/atividades.ts`)

- Professor: criar, editar (só rascunho), publicar, encerrar e reabrir, apagar (só rascunho), painel e resolução de um aluno.
- Aluno: "para fazer", abrir a atividade (sem gabarito), guardar a resolução, terminar e pedir dica.
- **Guardar sem perder trabalho**: cada envio leva a versão que o aparelho tinha. Versão velha recebe "conflito" com o que está no servidor. O mesmo envio repetido (internet ruim) é aceito sem duplicar nem voltar atrás.
- **Resposta final** (`src/conferencia.ts`): números do jeito brasileiro (R$ 2.420,00; 7,69%; −5; 3/4), só o lado direito de cada igualdade, soluções como conjunto e tolerância pelas casas do gabarito (7,6923 confere com 7,69; 7,7 não). Devolve só "confere" ou "não confere". No máximo 20 tentativas por questão.
- **Rota única de dica**: hoje sempre a dica pronta do tipo de erro (`src/dicas-prontas.ts`, o mesmo texto que o caderno livre usa). No passo 2 esta rota passa a poder devolver a dica do Claude, sem mudar o aplicativo.
- Auditoria: atividade criada, publicada, editada, encerrada e apagada; professor abriu a resolução de um aluno.

### Aplicativo

- Professor: seção "Atividades" na turma; editor (`#/escola/atividade`) com problemas prontos ou escritos, resposta certa marcada "só você vê", rascunho ou publicar; painel (`#/escola/painel`) com números da turma, erros mais comuns, grade de alunos por questão (não começou, fazendo, travou e em que erro, não confere, conferida), atualização sozinha a cada 30 segundos e gaveta com a resolução linha por linha e as dicas que o aluno viu, com horário.
- Aluno: "Para fazer" na tela inicial, com o progresso por questão e o prazo; página da atividade (`#/aluno/atividade`); caderno em modo atividade (`#/caderno?atividade=...&questao=...`).
- **Caderno em modo atividade** (`src/caderno/guardar.ts`):
  - guarda sozinho depois de uma pausa de pouco mais de um segundo, e na hora ao conferir, pedir dica ou terminar;
  - tudo vai primeiro para o aparelho; sem internet, fica pendente e é reenviado quando a conexão volta;
  - os envios saem um de cada vez, para não gerar conflito falso;
  - se outro aparelho gravou antes, mostra a resolução de lá e o aluno escolhe qual manter;
  - ao sair, tenta enviar o que ficou pendente e avisa antes de apagar o que não chegou;
  - atividade encerrada abre só para leitura.
- Demonstração: atividade fictícia no 9º B com seis alunos em situações diferentes, e um passo novo no roteiro guiado.

## Consequências e riscos conhecidos

- **O resultado das linhas vem do aparelho.** Um aluno com conhecimento técnico pode alterá-lo; só engana a si mesmo, porque o painel é indicação. A nota fica para a correção no servidor (fase 2 do documento 06). O painel diz isso numa linha.
- Linhas que o aluno ainda não conferiu são guardadas como "não deu para conferir"; o painel mostra "fazendo". Se ele mexer numa linha depois de um erro, o painel deixa de mostrar "travou" até ele conferir de novo.
- Os erros mais comuns são contados pelas dicas mostradas (cada aluno uma vez por erro e questão). Aluno que errou e não conferiu não entra na conta.
- Datas de abertura e prazo são digitadas no horário do aparelho do professor e mostradas no horário de Brasília.
- Questões de uma atividade publicada não mudam. Para corrigir um enunciado, o professor encerra e cria outra.
- Falta: tirar um aluno de uma atividade, exportar as resoluções e a ligação com o Moodle (a situação de cada aluno voltar para lá).
