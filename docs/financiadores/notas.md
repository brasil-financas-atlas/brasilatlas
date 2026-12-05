# Notas para os financiadores

Arquivo vivo: cada sessão de trabalho acrescenta aqui o que vale contar a quem financia o projeto (o que ficou pronto, quanto custa, o que precisamos, quais riscos existem). A seção 8 é o registro por data. Os números de custo vêm de `docs/backend/05-infraestrutura-propria.md` e `docs/backend/07-custos-e-opcoes.md`; "estimativa" quer dizer cálculo nosso.

## 1. O que existe hoje (dezembro de 2026)

- **Caderno inteligente de matemática, sem inteligência artificial**, publicado em `brasilatlas.pages.dev`. O aluno resolve linha por linha e o caderno confere cada passo com álgebra simbólica (a biblioteca SymPy, rodando no próprio navegador). Ele aponta o passo errado, reconhece o erro de sinal ao mudar um termo de lado, a solução perdida ou ganha, a raiz falsa, os erros com dinheiro (vírgula, porcentagem, centavos, arredondamento cedo demais) e confere a resposta final. Dá dicas em forma de pergunta, sem entregar a resposta.
- **Contas e turmas das escolas** (pronto e na versão principal): direção e professores entram por um link enviado ao e-mail, sem senha; só entra quem a escola convida; a direção organiza as turmas e põe os professores nelas.
- **Alunos no sistema, sem e-mail e sem senha** (pronto, em revisão para entrar na versão principal): a secretaria manda a planilha que já tem, o sistema mostra uma prévia e grava sem duplicar; cada aluno recebe um código impresso numa folha para recortar; o aluno fora da planilha pede entrada com o código da turma e o professor aprova. Pensado para o computador compartilhado da escola: a sessão do aluno acaba no fim do dia e, ao sair, o aparelho fica limpo.
- **Atividades e painel do professor** (pronto, em revisão): o professor publica uma atividade para a turma; o caderno guarda sozinho o trabalho do aluno, inclusive sem internet, e o aluno continua em outro computador; a resposta certa nunca vai para o aparelho do aluno (a resposta final é conferida no servidor); o painel mostra quem não começou, quem travou e em que erro, os erros mais comuns da turma e a resolução de cada aluno linha por linha.
- **Demonstração guiada no site**, sem servidor e com dados fictícios: em sete passos a pessoa faz o papel da direção, do professor e do aluno. Serve para mostrar o produto em reunião sem depender de nada publicado.
- **Pronto para publicar os testes na internet de graça**, assim que as contas dos fornecedores forem criadas (cerca de meio dia de trabalho).

## 2. Por que a base é sólida (argumentos para quem avalia tecnologia)

- **Isolamento entre escolas dentro do próprio banco de dados**, não só no programa: mesmo com um erro no código, uma escola não consegue ler dados de outra. Testes automáticos tentam furar esse isolamento a cada mudança.
- **Sem senhas para vazar**: entrada por link de uso único, válido por 15 minutos.
- **Proteções contra ataques já no código**: limite de tentativas, verificação contra robôs, servidor escondido atrás da rede da Cloudflare (que absorve ataques de derrubada sem custo), procura automática de senhas esquecidas no código, atualização automática de bibliotecas com falhas conhecidas.
- **Dados no Brasil** (São Paulo) desde o piloto com escolas reais.
- **Sem amarra a fornecedor**: as mesmas peças comuns (contêiner e banco Postgres) rodam no Google, na Amazon ou numa nuvem brasileira. Trocar de fornecedor não exige reescrever o produto.
- **Criança sem e-mail e código que não vaza**: o banco guarda só uma versão embaralhada do código do aluno, misturada com uma chave que não fica no banco; o código bloqueia depois de 10 erros seguidos; aluno com sessão não vê colegas, convites nem registros da escola (garantido pelo banco, não só pelo programa).
- **Resposta certa fora do alcance do aluno**: o gabarito fica numa parte do banco que nenhuma consulta feita em nome de um aluno alcança. Um teste procura o valor da resposta em todas as respostas que o aluno recebe.
- **127 testes automáticos** no servidor e 47 no verificador de matemática, rodando a cada mudança.

## 3. Quanto custa (resumo para conversa)

| Fase | Custo mensal | Custo único |
| :--- | :--- | :--- |
| Testes com dados de mentira (agora) | R$ 0 (domínio: R$ 40 por ano) | Nenhum |
| Piloto com 1 a 3 escolas reais | Cerca de R$ 380 a 540 (nuvem, e-mail da empresa, ferramentas), boa parte coberta por créditos no primeiro ano | Advogado de proteção de dados: R$ 3 mil a 10 mil (estimativa) |
| Produto vendido, 10 escolas (3 mil alunos) | Cerca de US$ 560 a 940 | Teste de invasão por empresa especializada: R$ 5 mil a 25 mil (preço de mercado citado por terceiros); seguro contra incidentes a partir de R$ 1,5 mil por ano |
| 50 escolas (15 mil alunos) | Cerca de US$ 1.300 a 1.900 | |

**Custo por aluno por mês** (estimativa, sem salários): cerca de R$ 1,50 com uma escola, R$ 1,05 a 1,70 com 10 escolas, R$ 0,50 a 0,70 com 50 escolas. O custo por aluno cai com a escala.

**Orçamento de infraestrutura, lei e segurança para os primeiros 12 meses** (estimativa, sem salários da equipe): de **R$ 13 mil a 44 mil**. Composição: piloto por 10 meses (R$ 3,8 mil a 5,4 mil), advogado (R$ 3 mil a 10 mil), teste de invasão (R$ 5 mil a 25 mil), seguro (R$ 1,5 mil a 3 mil), domínio. A faixa larga vem quase toda do teste de invasão; três propostas fecham o número.

## 4. O que pedir aos financiadores, além de dinheiro

1. **Créditos de nuvem.** Perguntar se a organização é parceira do **AWS Activate** (até US$ 200 mil em créditos com o código de organização do parceiro) ou do **Google for Startups** (até US$ 200 mil a 350 mil nos níveis maiores, que exigem investimento comprovado). Com isso a infraestrutura fica praticamente paga por 1 a 2 anos.
2. **Indicação de advogado** de proteção de dados e direito educacional, de preferência com experiência em produtos usados por menores de idade.
3. **Escolas para o piloto**: 1 a 3 escolas dispostas a testar, com uma pessoa da direção e um professor de matemática. Ajuda saber quais usam Moodle ou Google Sala de Aula, para a ligação com esses sistemas já nascer testada numa escola de verdade.
4. **Contatos de empresas de teste de invasão** e de corretoras de seguro contra incidentes cibernéticos.

## 5. Riscos que um financiador vai perguntar, e a resposta

| Risco | Resposta |
| :--- | :--- |
| Vazamento de dados de crianças | Isolamento dentro do banco, sem senhas, dados no Brasil, teste de invasão antes do primeiro contrato grande, seguro, contrato com a escola dizendo o que fazemos com os dados |
| Lei de proteção de dados (LGPD) | Advogado antes da primeira escola real; a escola é a dona dos dados e nós operamos por contrato; dados mínimos do aluno (o desenho prevê aluno sem e-mail e sem data de nascimento) |
| Uso de inteligência artificial com menores | O caderno atual não usa inteligência artificial. Quando usar, só fornecedores cujos termos aceitam menores de idade, e nunca usando o conteúdo dos alunos para treinar modelos de terceiros |
| Custo explodir com o crescimento | Custo por aluno cai com a escala (seção 3); pagamos só pelo que usamos; avisos de gasto configurados |
| Dependência de um fornecedor | Peças comuns, trocáveis sem reescrever o produto |
| Equipe pequena operando a infraestrutura | Peças gerenciadas onde importa (banco com cópias automáticas), monitor de queda, testes automáticos em toda mudança |

## 6. Próximos marcos

1. Testes publicados na internet, com escolas de mentira (depende só da criação das contas grátis).
2. Alunos entrando no sistema (pronto em 5 de dezembro de 2026, em revisão).
3. Atividades do professor, caderno guardando o trabalho do aluno e painel da turma (pronto em 5 de dezembro de 2026, em revisão); depois, dica escrita pelo Claude (inteligência artificial da Anthropic), com a álgebra decidindo o que está errado e filtro para nunca entregar a resposta.
4. Ligação com o Moodle (norma aberta LTI 1.3) e com o Google Sala de Aula: a escola não precisa trocar o que já usa.
5. Piloto com a primeira escola real, depois do advogado.
6. Correção no servidor e nota validada pelo professor (fases 2 e 3).
7. Leitor de letra próprio (para o aluno escrever à mão).

## 7. Números para citar

- Testes automáticos: 127 no servidor, 47 no verificador de matemática (dezembro de 2026).
- Código do aluno: 8 caracteres, mais de 150 bilhões de combinações, bloqueio após 10 erros.
- Planilha da secretaria: até 2.000 alunos por arquivo.
- Custo de infraestrutura hoje: R$ 0.
- Tempo para um link de entrada vencer: 15 minutos.

## 8. Registro por data

- **5 de dezembro de 2026.** Contas, convites e turmas prontos e em revisão. Estudo de custos feito: testes de graça agora; piloto por cerca de R$ 380 a 540 por mês. Peças de segurança para publicar os testes prontas e ensaiadas de ponta a ponta. Pendência que trava a publicação dos testes: criar contas grátis (Neon, Google Cloud, Resend) e comprar o domínio.
- **5 de dezembro de 2026 (tarde).** Alunos no sistema: planilha da secretaria, código pessoal impresso, código da turma com aprovação do professor, telas do aluno. Regras de segurança do banco apertadas para quando há alunos com sessão. Demonstração guiada no site. Próximas frentes: acabamento de todas as telas, página de apresentação, ligação com Moodle e Google Sala de Aula. Pedido ao dono: abrir o cadastro do aplicativo no Google (demora semanas para aprovar).
- **5 de dezembro de 2026 (noite).** Página de apresentação nova no site: mostra em movimento o caderno achando o erro e fazendo uma pergunta, sem dar a resposta. Plano da próxima etapa aprovado (documento `docs/backend/09-atividades-painel-e-dicas.md`): atividades, painel do professor e dica escrita pelo Claude. Custo estimado da dica com o modelo menor: menos de 1 centavo de dólar por aluno por mês. Para financiadores: o uso de inteligência artificial é controlado (a álgebra decide o certo e o errado; a máquina só escreve a pergunta; dados de identificação nunca saem; anos iniciais só com dica revisada por pessoas).
- **5 de dezembro de 2026 (fim da noite).** Primeira parte da etapa nova pronta e em revisão: atividades do professor, caderno guardando o trabalho do aluno (também sem internet), resposta final conferida no servidor sem a resposta certa sair de lá, e painel da turma com os erros mais comuns. A troca para a dica escrita pelo Claude já tem lugar no sistema e acontece sem mudar a tela. Pendências do dono para ela: conta na Anthropic e conversa com o advogado.
