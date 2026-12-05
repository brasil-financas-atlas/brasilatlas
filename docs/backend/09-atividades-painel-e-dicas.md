# Próxima etapa: atividades, painel do professor e dicas do Claude

Escrito em 5 de dezembro de 2026, depois da conversa com o dono. Substitui a frente E da tabela "Depois dos alunos" do documento 08. As decisões marcadas como **decidido** foram tomadas pelo dono e não devem ser reabertas sem falar com ele.

## Por que esta etapa agora

O aluno já entra com o código, mas o caderno não guarda nada no servidor e o professor não vê o que a turma fez. A página de apresentação promete o painel do professor como "em construção". Sem atividades guardadas, a ligação com o Moodle também não teria nota nenhuma para devolver. Esta etapa não depende de nada do dono, até o passo 2.

## Decisões do dono

1. **Decidido.** A conferência das linhas continua sendo feita pela álgebra (o verificador simbólico, `cas.py`), no aparelho do aluno, uma vez só. O painel lê o que foi guardado e não refaz a conta.
2. **Decidido.** O gabarito nunca vai para o aparelho do aluno. A resposta final é conferida no servidor, que devolve só "confere" ou "não confere".
3. **Decidido.** O painel mostra indicação, não nota. A nota oficial fica para a fase de correção no servidor (fase 2 do documento 06).
4. **Decidido.** Dica escrita pelo Claude enquanto o aluno resolve, com as regras da seção "Passo 2".
5. **Decidido.** Ordem: primeiro guardar a resolução e fazer o painel (passo 1); depois as dicas do Claude (passo 2). Até o dono criar a conta na Anthropic e falar com o advogado, o caderno usa as dicas prontas, e a troca acontece sem mudar a tela.

## Passo 1: atividades, resolução guardada e painel (2 a 3 pessoa-semanas)

### O que entrega

1. **O professor cria uma atividade** para uma turma: título, abertura, prazo e questões. Cada questão vem dos problemas prontos ou é escrita por ele, sempre com a resposta certa. A atividade pode ser salva como rascunho e publicada depois.
2. **O aluno vê "Para fazer"** na tela inicial dele (`#/aluno`), com o que está aberto, o que vence logo e o que já foi conferido.
3. **O caderno guarda sozinho** enquanto o aluno escreve: as linhas, o resultado da conferência de cada linha (certa, errada, tipo de erro) e as dicas mostradas. Sem internet, guarda no aparelho e envia quando voltar. No dia seguinte, em outro computador, o aluno continua de onde parou.
4. **Resposta final conferida no servidor**: quando o aluno marca "terminei", o servidor compara o valor final com o gabarito (números com tolerância de centavo, conjunto de soluções nas equações) e devolve só "confere" ou "não confere".
5. **Painel do professor por turma**:
   - grade de alunos por questões, com quatro situações: não começou, fazendo, conferida, travou num erro;
   - os erros mais comuns da turma, por questão ("9 alunos: sinal ao mudar de lado, questão 2");
   - a resolução de cada aluno, linha por linha, com a linha errada marcada e as dicas que ele viu, na ordem e com o horário.
6. **Demonstração** com uma atividade e o painel preenchidos com dados fictícios.
7. **Rota única de dica** (`POST /v1/aluno/dica`): o caderno pede a dica ao servidor, que neste passo devolve sempre a dica pronta do tipo de erro. No passo 2 a mesma rota passa a poder devolver a dica do Claude. É isso que permite trocar sem mudar a tela.

### Banco (nova migração)

Todas as tabelas com `escola_id` e segurança por linha forçada, como as anteriores.

| Tabela | Campos principais | Quem lê | Quem grava |
| :--- | :--- | :--- | :--- |
| `atividades` | turma, autor, título, situação (rascunho, publicada, encerrada), abre em, fecha em, dica gerada permitida (sim ou não) | professor da turma, direção; aluno da turma só publicadas | professor da turma |
| `questoes` | atividade, ordem, enunciado, gabarito | professor e direção; o aluno lê pela rota própria, **sem a coluna gabarito** (permissão por coluna no banco, não só no código) | professor da turma |
| `resolucoes` | questão, aluno, linhas (lista com texto e resultado), versão, situação, primeira linha errada, tipo do primeiro erro, final (confere, não confere, sem resposta), atualizada em | o próprio aluno, professor da turma, direção | o próprio aluno |
| `dicas_mostradas` | resolução, linha, tipo de erro, texto, origem (pronta ou gerada), modelo, recusada pelo filtro, mostrada em | o próprio aluno, professor da turma, direção | só o servidor |

- **Gravação sem perder trabalho**: cada envio leva o número da versão que o aparelho tinha. Se o servidor já tem uma versão mais nova (o aluno abriu em dois computadores), recusa com "conflito" e o caderno mostra as duas para o aluno escolher. Um envio repetido por internet ruim não duplica nem volta atrás.
- **Tamanho**: no máximo 60 linhas por resolução e 300 caracteres por linha, conferidos no banco.
- **Resultado vindo do aparelho**: como o resultado das linhas é calculado no aparelho, um aluno com conhecimento técnico pode alterá-lo. Para indicação no painel isso é aceitável (ele só engana a si mesmo); para nota não seria, e por isso a nota fica para a correção no servidor (decisão 3). O painel deixa isso dito numa linha.

### Servidor

- Professor: criar, editar, publicar e encerrar atividade; listar atividades da turma; painel da turma; resolução de um aluno.
- Aluno: listar "para fazer"; abrir questão (sem gabarito); salvar resolução; terminar (conferência da resposta final); pedir dica.
- Auditoria: atividade publicada, encerrada; professor abriu a resolução de um aluno.

### Testes

- Isolamento: aluno não vê atividade de outra turma nem resolução de outro aluno; professor não vê turma em que não dá aula; o gabarito não aparece em nenhuma resposta para o aluno (teste que procura o valor em todas as rotas do aluno).
- Versão: dois envios com a mesma versão, o segundo é recusado; envio repetido idêntico é aceito sem duplicar.
- Conferência final: valores com vírgula, R$, porcentagem e equações com mais de uma solução.

## Passo 2: dica escrita pelo Claude (1 a 1,5 pessoa-semana)

### Regras (decididas pelo dono)

- **A álgebra decide se a linha está certa ou errada.** O Claude só escreve a pergunta, adaptada ao que o aluno escreveu, quando ele erra ou pede ajuda.
- **A chamada ao Claude sai do servidor**, nunca do aparelho do aluno. A chave fica nos segredos da plataforma, nunca no código.
- **Para o Claude vão só** as linhas da conta, o tipo de erro e o enunciado. Nunca o nome do aluno, a turma ou a escola. Um teste confere o pedido montado.
- **Filtro antes de mostrar.** A dica é recusada, e no lugar dela aparece a dica pronta, quando:
  - contém o gabarito ou o valor final certo;
  - contém um sinal de igual ou uma conta montada (seria a linha corrigida);
  - contém um número que não está no enunciado nem nas linhas do aluno;
  - não termina em pergunta, ou passa de 280 caracteres.
- **Modelo**: começa com o Claude Haiku 5.5 (`claude-haiku-5-5`). A troca pelo Claude Sonnet 5.5 (`claude-sonnet-5-5`) é só a variável `DICAS_MODELO` no servidor.
- **Limites**: por aluno por hora (proposta: 10), por escola por mês (cota) e um interruptor geral `DICAS_IA=desligado`, que é o estado inicial.
- **Registro**: tudo o que o Claude escreveu, inclusive o que o filtro recusou, fica em `dicas_mostradas`, e o professor vê no painel.
- **Regras por idade** (pela etapa da turma, que já existe no banco):
  - o professor liga ou desliga a dica gerada em cada atividade;
  - anos finais (6º ao 9º ano): a dica gerada só aparece com a atividade aberta;
  - anos iniciais (1º ao 5º ano): só dica pronta, sempre, sem opção de ligar;
  - ensino médio: quando o professor ligar.

### Como a chamada é feita

- Biblioteca oficial da Anthropic para Node.js (`@anthropic-ai/sdk`), chamada pela rota de dica.
- Resposta em formato fixo (saída estruturada: um campo `pergunta`), para não depender de recortar texto.
- Pensamento do modelo no nível mais baixo de esforço (`effort: "low"`): é uma pergunta curta, e isso reduz custo e espera.
- Instruções fixas (o que é uma boa pergunta, o que nunca dizer, exemplos por tipo de erro) no início do pedido, sempre iguais, para aproveitar o cache de pedidos da Anthropic quando o texto passar do tamanho mínimo.
- Tempo máximo de 6 segundos; se passar, aparece a dica pronta. Toda falha do Claude (recusa, limite, queda) cai na dica pronta, e o aluno nunca fica sem dica.

### Custo estimado

Preços da Anthropic em dólar por milhão de unidades de texto (tokens; um token é mais ou menos 4 letras): Haiku 5.5 cobra 0,10 de entrada e 0,50 de saída; Sonnet 5.5 cobra 2 e 10. Uma dica usa cerca de 1.500 tokens de entrada e 300 de saída.

| Modelo | Por dica | 30 dicas por aluno por mês | Escola com 500 alunos, por mês |
| :--- | :--- | :--- | :--- |
| Haiku 5.5 | cerca de US$ 0,0003 | cerca de US$ 0,009 | cerca de US$ 4,50 |
| Sonnet 5.5 | cerca de US$ 0,006 | cerca de US$ 0,18 | cerca de US$ 90 |

São estimativas nossas, não medidas; o passo 2 mede o custo real e o grava por escola.

### Antes de ligar

- Conjunto de teste com cerca de 100 linhas erradas reais (dos tipos que o verificador reconhece), com a dica pronta de cada uma. Mede: quantas dicas o filtro recusa, quantas entregam a resposta mesmo passando pelo filtro (lidas por uma pessoa), custo e tempo. Só liga com a taxa de entrega de resposta em zero nesse conjunto.
- Professor voluntário lê 30 dicas geradas e diz se usaria cada uma.

### Pendências do dono para o passo 2

1. Criar a conta na Anthropic (console da plataforma) e pôr a chave nos segredos do servidor. Nunca enviar a chave por mensagem.
2. Advogado: envio das linhas de criança para um serviço fora do Brasil (transferência internacional na lei de proteção de dados), texto para a escola e para os responsáveis, e se vale pedir à Anthropic a opção de não guardar os pedidos.
3. Aprovar os limites propostos (10 dicas por aluno por hora; cota por escola).

## Depois desta etapa

1. Ligação com o Moodle (frente C do documento 08): o aluno abre a atividade de dentro do Moodle já identificado, e a situação da resolução volta para lá.
2. Google Sala de Aula (frente D), depois do cadastro do aplicativo no Google.
3. Correção no servidor (fase 2 do documento 06), que transforma a indicação em nota.
