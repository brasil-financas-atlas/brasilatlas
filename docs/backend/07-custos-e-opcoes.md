# Custos para ter usuários de verdade, e o que usar de graça até lá

Estudo feito em 5 de dezembro de 2026. Parte do documento 05 (infraestrutura própria), que continua valendo para os desenhos técnicos e para os preços da AWS em São Paulo lidos na lista oficial. Este documento acrescenta tudo o que **não é servidor** (domínio, e-mail da empresa, segurança, lei, seguro, leitor de letra) e escolhe, peça por peça, a opção mais barata que não prejudica o futuro.

Convenções:
- "Estimativa" quer dizer cálculo nosso, não preço publicado.
- "Conferido" quer dizer que o preço ou a cota foi lido na página do fornecedor ou num resumo de busca de dezembro de 2026 (fontes na seção 9). Preços de terceiros (blogs, corretoras) estão marcados assim.
- Câmbio de referência: R$ 5,50 por dólar. Confira o do dia.

## 1. Resumo em uma página

**Critérios usados para escolher** (pedidos pelo dono):
1. Pagar só pelo que é usado agora, sem comprar capacidade parada.
2. Nada que fique muito caro quando crescer (custo por aluno precisa cair com a escala).
3. Nada fraco contra ataques sérios: dados de menores de idade são o pior tipo de vazamento.
4. Nada que prenda a um fornecedor: as mesmas imagens de contêiner e o mesmo Postgres comum em todas as fases.

**As três fases e quanto custam:**

| Fase | Para quê | Dados reais de alunos? | Custo mensal | Custo único |
| :--- | :--- | :--- | :--- | :--- |
| **A. Testes grátis (agora)** | O dono, a equipe e escolas convidadas experimentarem com dados de mentira | **Não** | **R$ 0** (só o domínio, R$ 40 por ano, se comprado) | Nenhum |
| **B. Piloto sério (1 a 3 escolas)** | Primeiras escolas de verdade | Sim | **cerca de US$ 60 a 85 de nuvem** (de R$ 330 a 470), quase todo coberto por créditos no primeiro ano, **mais cerca de R$ 40 a 80** de e-mail da empresa e gerenciador de senhas | **De R$ 3 mil a 10 mil** (advogado: contratos e textos da lei de dados) (estimativa) |
| **C. Produto vendido (a partir de 3 a 5 escolas pagantes)** | Contratos com exigência de disponibilidade | Sim | US$ 220 a 300 com poucas escolas; US$ 800 a 1.000 com 50 escolas (documento 05), **mais** seguro, plano de proteção e leitor de letra (seção 6) | Teste de invasão, de R$ 5 mil a 25 mil (preço de terceiros), antes do primeiro contrato grande |

**O que pagar agora para ter usuários de verdade:** só o que está na fase B, e só quando a primeira escola real for entrar. Até lá, a fase A não custa nada e roda **o mesmo código** que irá para a produção.

**A única compra recomendada hoje:** o domínio `.com.br` (R$ 40 por ano no Registro.br, preço citado por terceiros). Sem domínio próprio não dá para enviar o e-mail de entrada para qualquer pessoa, nem ligar a proteção da Cloudflare na frente do servidor.

## 2. Por que a página da Cloudflare não mudou (resposta ao ponto 1)

Não é erro. São três motivos somados:

1. **A Cloudflare publica em produção só o `main`.** O trabalho de contas e turmas está no branch `claude/fase-1-contas`, que ainda não foi juntado ao `main`. Branches ganham um endereço de prévia próprio, no formato `claude-fase-1-contas.brasilatlas-org.pages.dev` (o endereço exato aparece no painel do projeto, aba de publicações).
2. **O link "Área da escola" fica escondido** fora do ambiente de desenvolvimento, a não ser que a variável `VITE_COM_ESCOLAS=1` exista na montagem. Isso foi de propósito: sem servidor, a tela não teria como funcionar.
3. **Não existe servidor nem banco publicados.** A Cloudflare Pages só serve arquivos (o site e o caderno). O login, os convites e as turmas precisam do servidor em Node.js e do Postgres, que hoje só rodam no computador de desenvolvimento e nos testes. A seção 4 diz como publicar os dois de graça.

## 3. Tudo o que um produto sério precisa, peça por peça

Cada linha diz o que é, quando passa a ser obrigatório, e a escolha para cada fase.

### 3.1 Infraestrutura

| Peça | Quando é obrigatória | Fase A (testes, grátis) | Fase B (piloto) | Fase C (produto) |
| :--- | :--- | :--- | :--- | :--- |
| Site e caderno (arquivos) | Já | Cloudflare Pages, plano grátis (já em uso) | Igual | Igual |
| Servidor do produto (contêiner) | Primeiro usuário | **Google Cloud Run** em São Paulo, dentro da cota grátis mensal (seção 4) | AWS EC2 t4g.small ou t4g.medium em São Paulo, com Caddy (documento 05, seção 4.3): de US$ 20 a 39 | AWS ECS Fargate com balanceador (documento 05, seção 4.2) |
| Banco Postgres | Primeiro usuário | **Neon, plano grátis**, região AWS São Paulo (seção 4) | AWS RDS db.t4g.micro, com cópias automáticas: cerca de US$ 29 | RDS db.t4g.small, depois Multi-AZ (máquina reserva em outro prédio) |
| Segunda cópia do banco, fora do fornecedor principal | Primeiro dado real | Não precisa (dados de mentira) | Exportação semanal criptografada para a Magalu Object Storage (R$ 0,10 por GB): menos de R$ 5 | Igual |
| Fotos dos cadernos | Quando a foto entrar no produto | Cloudflare R2, plano grátis, **só com fotos de mentira** (o R2 não tem região no Brasil) | AWS S3 em São Paulo: menos de US$ 2 | Igual, com apagamento automático aos 90 dias |
| E-mail que envia os links de entrada | Primeiro usuário | **Resend, plano grátis**: 3 mil por mês, 100 por dia (conferido). Usa o SMTP que o servidor já tem: só troca de endereço e senha | Amazon SES em São Paulo: US$ 0,10 por mil e-mails, ou seja, centavos | Igual |
| Domínio e nomes (DNS) | Para enviar e-mail a qualquer pessoa e ligar a proteção | `.com.br` no Registro.br, R$ 40 por ano (preço citado por terceiros). DNS na Cloudflare, grátis | Igual | Igual |
| Certificado do cadeado (HTTPS) | Já | Automático e grátis (Cloudflare, Cloud Run) | Grátis (Caddy obtém sozinho) | Grátis (certificados da AWS) |
| Segredos (senhas, chaves) | Já | Gerenciador de segredos do Google (cota grátis) | AWS Parameter Store, faixa padrão: grátis | Igual ou Secrets Manager (US$ 0,40 por segredo) |
| Publicação automática e testes | Já | GitHub Actions (cota grátis de minutos do plano atual) | Igual | Igual |
| Infraestrutura descrita em código | Fase B | Não precisa (montagem por linha de comando, anotada no repositório) | OpenTofu desde o primeiro dia (documento 05) | Igual |

### 3.2 Observação e operação

| Peça | Fase A | Fase B | Fase C |
| :--- | :--- | :--- | :--- |
| Erros do programa | Sentry, plano grátis: 5 mil erros por mês, 1 usuário (conferido em resumos) | Igual, com filtro que apaga nomes e e-mails antes do envio | Sentry Team (cerca de US$ 26 a 29) quando houver mais de uma pessoa de plantão |
| Aviso de sistema fora do ar | Better Stack, plano grátis: 10 monitores, verificação a cada 3 minutos (conferido) | Igual | Plano pago só se precisar de plantão com ligação telefônica |
| Registros (logs) | Os do próprio Cloud Run (cota grátis) | CloudWatch em São Paulo, 30 dias: cerca de US$ 2 | Igual, maior |
| Aviso de gasto | Orçamento com aviso por e-mail no Google, em US$ 1 | Orçamentos da AWS em 50%, 80% e 100% | Igual |

### 3.3 Segurança contra ataques sérios

O que já existe no código (sem custo): isolamento entre escolas dentro do próprio banco (segurança por linha forçada em todas as tabelas, testada a cada mudança), usuário do banco sem poder de dono, login sem senha (nada para vazar ou adivinhar), link de entrada de uso único e com 15 minutos de validade, guardado só como resumo, cookies que o navegador esconde do JavaScript.

O que falta, e quanto custa:

| Controle | Contra o quê | Custo | Quando |
| :--- | :--- | :--- | :--- |
| Cloudflare na frente do servidor (proxy) | Ataques de negação de serviço (enxurrada de acessos para derrubar o sistema): a Cloudflare absorve sem limite em todos os planos, inclusive o grátis (conferido) | Grátis | Assim que houver domínio |
| Regras de firewall de aplicação da Cloudflare | Tentativas conhecidas de invasão (injeção de comandos no banco, e semelhantes) | Grátis: conjunto básico de regras e 5 regras próprias. Plano Pro, de US$ 20 a 25 por mês (valor não confirmado na página oficial), libera o conjunto completo | Grátis já; Pro na fase C |
| Cloudflare Turnstile no formulário "receber link" | Robôs pedindo milhares de links para encher a caixa de alguém e queimar a cota de e-mail | Grátis. A Better Auth tem complemento pronto para o Turnstile | Antes da fase B |
| Limite de tentativas guardado no banco | Hoje o limite de tentativas fica na memória do servidor; com mais de uma cópia do servidor, cada uma conta separado | Grátis (opção da Better Auth) | Antes da fase C (com uma cópia só, o atual basta) |
| Segundo fator de login em **todas** as contas da empresa (GitHub, Cloudflare, Google, AWS, Neon, Resend, registro do domínio) | Roubo de senha do dono, que hoje é o maior risco real | Grátis | **Agora** |
| Gerenciador de senhas da empresa | Senhas repetidas ou guardadas em lugar errado | Bitwarden grátis para uma pessoa; Bitwarden Teams US$ 4 por pessoa por mês (conferido em resumos) | Grátis agora; Teams quando entrar a segunda pessoa |
| Verificação automática de dependências e de segredos no código | Biblioteca com falha conhecida; chave colada no código por engano | Grátis: `pnpm audit` (já em uso), Dependabot e gitleaks (ferramenta aberta) no GitHub Actions | Agora |
| Varredura automática da aplicação (OWASP ZAP, ferramenta aberta) contra o ambiente de testes | Falhas comuns de aplicações web | Grátis | Antes da fase B |
| Teste de invasão feito por empresa especializada | O que ferramentas automáticas não acham (falhas de regra de negócio, como um professor ver turma alheia por um caminho inesperado) | De R$ 5 mil a 12 mil para aplicação simples; de R$ 10 mil a 25 mil com interface de programação e login (preço de terceiros, guia de 2026). Pedir 3 propostas com o mesmo escopo | Antes do primeiro contrato com rede de escolas ou da fase C; muitas escolas particulares e secretarias pedem o relatório |
| Detecção de ameaças da AWS (GuardDuty) | Conta AWS invadida usada para minerar criptomoeda ou copiar dados | Poucos dólares por mês numa conta pequena (estimativa) | Fase B |
| Ensaio de restauração do banco | Cópia de segurança que não restaura | Grátis (horas da equipe) | A cada 3 meses a partir da fase B |

### 3.4 Lei, contratos e empresa

| Peça | Por quê | Custo | Quando |
| :--- | :--- | :--- | :--- |
| Contrato com a escola, incluindo o "contrato de operador" da lei de dados (LGPD, Lei Geral de Proteção de Dados) | A escola é a controladora dos dados dos alunos; nós somos operadores. O contrato diz o que podemos fazer com os dados, por quanto tempo e quais fornecedores usamos | Advogado especializado: de R$ 3 mil a 10 mil para o pacote inicial (contrato, termos de uso, aviso de privacidade, texto aos responsáveis) (estimativa: não achamos tabela pública) | Antes da fase B |
| Encarregado de dados (a pessoa que responde à ANPD, a Autoridade Nacional de Proteção de Dados, e aos titulares) | As regras da ANPD dispensam empresas pequenas de indicar encarregado, **mas a dispensa não vale para tratamento de alto risco**, e dados de crianças e adolescentes podem entrar nessa categoria. Precisa ser confirmado com o advogado | No começo, o próprio dono ou o advogado podem assumir. Serviço terceirizado: preço sob proposta (não achamos tabela pública) | Decidir com o advogado antes da fase B |
| Registro das operações de tratamento e relatório de impacto | Exigidos pela lei para tratamento de alto risco; as escolas e secretarias pedem | Feito pela equipe com revisão do advogado (incluído no pacote acima) | Antes da fase B |
| Seguro contra incidentes cibernéticos | Paga resposta a incidente, avisos aos afetados e defesa em processo | A partir de R$ 1,5 mil por ano para pequenas empresas; algumas corretoras anunciam menos de R$ 3 mil por ano (preço de corretoras, novembro de 2026) | Primeiro contrato pago (fase C) |
| E-mail da empresa no domínio (contato, encarregado, suporte) | Escolas não contratam quem escreve de endereço pessoal; o encarregado precisa de canal público | Google Workspace Business Starter: US$ 7 a 8,40 por pessoa por mês (conferido); em reais, entre R$ 35 e 41 segundo terceiros. Uma pessoa basta no começo | Fase B |
| Conta da nuvem no nome da empresa (com CNPJ) | Créditos de startup, nota fiscal, e para a conta não ficar no nome de uma pessoa | Grátis. Atenção aos impostos sobre serviço contratado do exterior (perguntar ao contador) | Antes da fase B |

### 3.5 Leitor de letra e, depois, inteligência artificial

| Opção | Custo | Quando faz sentido |
| :--- | :--- | :--- |
| Computador do fundador, com placa de vídeo, buscando tarefas no servidor (desenho do documento 05) | Só energia | Testes e piloto, enquanto o volume é pequeno e um atraso de minutos é aceitável |
| Placa de vídeo alugada por segundo, desligada quando não há tarefa (por exemplo, RunPod "serverless") | Cobrança por segundo; trabalhadores a partir de US$ 0,58 por hora na classe de 16 GB (conferido na página do produto). Exemplo para 50 escolas: 600 mil envios por mês, 2 segundos de placa cada, cerca de 330 horas, de US$ 190 a 330 por mês (estimativa) | Fase C, ou antes se o computador do fundador virar gargalo. As fotos saem do Brasil: cláusula no contrato com a escola, foto sem nome do aluno, apagamento imediato no fornecedor |
| Máquina com placa de vídeo na AWS em São Paulo (g4dn e semelhantes) | Bem mais cara por hora, mas dados ficam no Brasil | Se um contrato exigir que nada saia do país |

O custo da placa de vídeo é o item que mais cresce com o número de alunos. Medir o tempo real por envio no piloto antes de escolher.

## 4. A montagem grátis para testes, passo a passo

Regra que não se negocia: **nenhum dado real de aluno nesta montagem.** Ela existe para o dono, a equipe e escolas convidadas verem o produto funcionando, com nomes e turmas de mentira. Os fornecedores grátis não têm garantia de disponibilidade, e alguns (R2, Sentry) ficam fora do Brasil.

```
Navegador
   |
   v
Cloudflare Pages (site, caderno e telas da escola)  --  repassa /api e /v1 -->  Google Cloud Run, São Paulo
   (grátis)                                                                       (nosso servidor, mesma imagem
                                                                                    de contêiner da produção)
                                                                                     |             |
                                                                                     v             v
                                                                               Neon, São Paulo   Resend (SMTP)
                                                                               (Postgres 18)     e-mail de entrada
```

### 4.1 Por que cada escolha

| Peça | Escolha | Cota grátis (conferida) | Por que esta e não outra |
| :--- | :--- | :--- | :--- |
| Servidor | Google Cloud Run, região `southamerica-east1` (São Paulo) | 2 milhões de acessos por mês e uma cota mensal de processamento (de 180 mil a 240 mil segundos de processador, conforme o modo de cobrança). São Paulo aparece na lista de regiões da cota grátis | Roda **a mesma imagem de contêiner** que irá para a AWS, sem mudar uma linha. Desliga sozinho quando ninguém usa. As alternativas grátis exigiriam reescrever partes do servidor (Cloudflare Workers não roda o envio de e-mail por SMTP nem o banco do mesmo jeito) ou não têm Brasil (Render) |
| Banco | Neon, plano grátis, região `aws-sa-east-1` | 1 GB por projeto, 100 horas de processamento por mês, desliga após 5 minutos parado; ao passar da cota, recusa gravações em vez de cobrar | É Postgres comum, em São Paulo, com Postgres 18 disponível desde maio de 2026. Nossas migrações, papéis e regras de segurança por linha rodam iguais. Primeira consulta após parado demora um pouco mais |
| E-mail | Resend, plano grátis | 3 mil por mês, 100 por dia | Fala SMTP, que o servidor já usa (`SMTP_URL`). Exige domínio verificado para enviar a qualquer endereço: sem domínio, só para o e-mail do próprio dono da conta |
| Proteção | Cloudflare na frente, Turnstile no formulário de link | Grátis | As mesmas peças da produção |
| Erros e queda | Sentry grátis e Better Stack grátis | Seção 3.2 | As mesmas da fase B |

**Por que repassar pelo Cloudflare Pages:** o cookie de login só é aceito se o servidor estiver no mesmo endereço do site. Uma função pequena do próprio Pages (cota grátis de 100 mil acessos por dia, conferida) repassa `/api` e `/v1` para o Cloud Run. Com domínio próprio, a alternativa é `app.` e `api.` no mesmo domínio.

### 4.2 Passos (cerca de meio dia de trabalho)

Ações do dono (contas e cartões; nenhuma chave deve ser colada no chat):
1. Ligar o segundo fator de login em todas as contas que já existem (GitHub, Cloudflare, Google).
2. Criar a conta grátis do Neon e um projeto em `aws-sa-east-1` com Postgres 18.
3. Criar um projeto no Google Cloud com cobrança ligada (o Cloud Run exige cartão mesmo na cota grátis) e **um orçamento de US$ 1 com aviso por e-mail**.
4. Comprar o domínio no Registro.br (recomendado) e criar a conta do Resend com esse domínio.

Ações da equipe técnica (código, depois que as contas existirem):
1. Rodar as migrações no Neon e criar o usuário de login do servidor (`atlas_api_login`), como já é feito localmente.
2. Publicar a imagem do servidor no Cloud Run com no máximo 1 cópia (por causa do limite de tentativas na memória), segredos no gerenciador do Google.
3. Criar as funções de repasse no Pages e ligar `VITE_COM_ESCOLAS=1` só na prévia.
4. Rodar `criar-escola` com uma escola de mentira.
5. Ligar o Turnstile, o Sentry e o monitor de queda.

### 4.3 Quando sair de cada peça grátis

| Peça grátis | Sair quando (o que vier primeiro) | Para onde | Mudança no código |
| :--- | :--- | :--- | :--- |
| Qualquer peça da fase A | **Primeira escola real** | Fase B (AWS São Paulo) | Nenhuma: mesmas imagens, mesmas migrações, só endereços e segredos |
| Neon grátis | Banco passa de 1 GB; ou 100 horas de processamento acabam antes do fim do mês | Neon pago para testes, ou um Postgres em contêiner na máquina de testes da AWS (documento 05) | Nenhuma |
| Cloud Run grátis | Fatura passa de US$ 1 por dois meses | Manter (o custo é proporcional ao uso) ou máquina de testes da AWS | Nenhuma |
| Resend grátis | Passa de 100 e-mails por dia | Amazon SES | Nenhuma (os dois falam SMTP) |
| Sentry grátis | Passa de 5 mil erros por mês, ou entra a segunda pessoa de plantão | Sentry Team | Nenhuma |
| Better Stack grátis | Precisa de aviso por ligação telefônica | Plano pago | Nenhuma |
| Cloudflare grátis | Contrato exige regras completas de firewall, ou ataque real que o conjunto básico não segura | Cloudflare Pro | Nenhuma |
| Computador do fundador para o leitor | Fila de leitura com mais de alguns minutos de atraso no horário de aula | Placa de vídeo por segundo (seção 3.5) | Nenhuma (o trabalhador busca tarefas do mesmo jeito) |

## 5. O piloto sério (fase B) em detalhe

| Item | Mensal | Observação |
| :--- | :--- | :--- |
| EC2 t4g.small em São Paulo (cerca de US$ 0,027 por hora, conferido em agregadores) com disco de 20 GB e endereço público | US$ 25 a 28 | Subir para t4g.medium (cerca de US$ 47 com disco) quando o leitor de letra ou o corretor em Python também rodarem nela |
| RDS db.t4g.micro, 20 GB, cópias automáticas de 14 dias | cerca de US$ 29 | O ponto de qualidade que não se negocia (documento 05) |
| S3, SES, CloudWatch, GuardDuty | US$ 5 a 10 | |
| Cópia semanal na Magalu | menos de R$ 5 | |
| **Total da nuvem** | **cerca de US$ 60 a 85** (de R$ 330 a 470) | |
| Domínio | R$ 3,33 (R$ 40 por ano) | |
| Google Workspace, uma pessoa | cerca de R$ 35 a 41 | |
| Bitwarden | R$ 0 (uma pessoa) a US$ 4 por pessoa | |
| Sentry, Better Stack, Cloudflare, GitHub | R$ 0 | Planos grátis |
| **Total mensal** | **cerca de R$ 380 a 540** | |
| Custo único: advogado (contrato de operador, termos, aviso de privacidade, decisão sobre o encarregado) | De R$ 3 mil a 10 mil (estimativa) | Antes da primeira escola |

**Créditos que cobrem a nuvem no primeiro ano:**
- Plano grátis da AWS para contas novas: US$ 100 na abertura e até mais US$ 100 usando serviços, válido por até 6 meses (conferido). Atenção: no plano grátis a AWS **fecha a conta** ao fim dos 6 meses se ela não passar para paga, com 90 dias para recuperar. Passar para conta paga logo que a primeira escola real entrar.
- AWS Activate Founders: de US$ 1.000 a 5.000, exige conta paga (documento 05).
- Somados, cobrem de 12 a 18 meses da fase B (estimativa).

## 6. Custo em escala (para conferir que nada fica caro demais)

| | 1 escola (300 alunos) | 10 escolas (3 mil) | 50 escolas (15 mil) |
| :--- | :--- | :--- | :--- |
| Nuvem (documento 05) | US$ 60 a 85 (fase B) | US$ 250 a 350 (fase C inicial, estimativa) | US$ 800 a 1.000 |
| Leitor de letra em placa alugada | US$ 0 (computador do fundador) | US$ 40 a 70 (estimativa) | US$ 190 a 330 (estimativa) |
| Cloudflare Pro, Sentry Team, Workspace para 3 pessoas, Bitwarden | cerca de US$ 7 | cerca de US$ 90 | cerca de US$ 110 |
| Seguro (rateado por mês) | US$ 0 | US$ 25 a 45 | US$ 45 a 90 (estimativa: cresce com o limite contratado) |
| Teste de invasão anual (rateado por mês) | US$ 0 | US$ 150 a 380 | US$ 150 a 380 |
| **Total por mês (estimativa)** | **cerca de US$ 70 a 95** | **cerca de US$ 560 a 940** | **cerca de US$ 1.300 a 1.900** |
| **Por aluno por mês** | cerca de US$ 0,27 (R$ 1,50) | cerca de US$ 0,19 a 0,31 (R$ 1,05 a 1,70) | cerca de US$ 0,09 a 0,13 (R$ 0,50 a 0,70) |

O custo por aluno cai com a escala, como pedido. Os itens que mais pesam em 50 escolas são o banco com máquina reserva e a placa de vídeo do leitor; os dois têm caminhos de desconto (compromisso de uso de 1 ano na AWS; leitor mais leve ou foto reduzida).

## 7. O que foi descartado e por quê

| Opção | Motivo |
| :--- | :--- |
| Supabase | Recusado pelo dono (documento 05). |
| Cloudflare Workers para o servidor | Grátis e rápido, mas exigiria reescrever o envio de e-mail e o acesso ao banco, e o código deixaria de ser o mesmo da produção. Prende à Cloudflare. |
| Render, Railway, Fly.io para testes | Render e Railway não têm Brasil; o Fly.io não tem plano grátis permanente para novos clientes (a confirmar, se um dia interessar). |
| Oracle Cloud grátis | Falta de capacidade frequente e cota só na região do cadastro (documento 05). |
| Neon ou Cloud Run para os dados reais do piloto | Funcionariam, mas o dono decidiu pela AWS São Paulo com banco gerenciado e cópias automáticas (documento 05). Manter uma só plataforma de produção reduz o trabalho de segurança. |
| Cloudflare R2 para fotos reais | Sem região no Brasil. |
| Comprar máquina reservada ou plano anual agora | Seria pagar por capacidade parada. Só com o uso medido, na fase C. |
| Plano pago da Cloudflare, Sentry ou monitor agora | Os planos grátis cobrem o volume da fase A e da fase B. |

## 8. Pendências para o dono, em ordem

1. **Agora, grátis:** ligar o segundo fator de login em todas as contas; instalar um gerenciador de senhas.
2. **Agora, R$ 40 por ano:** comprar o domínio `.com.br`.
3. **Agora, grátis:** criar as contas do Neon, do Google Cloud (com orçamento de US$ 1) e do Resend, para a equipe montar a fase A.
4. **Antes da primeira escola real:** contratar o advogado (seção 3.4); abrir a conta AWS da empresa e pedir o Activate Founders; Google Workspace para o endereço de contato.
5. **Antes do primeiro contrato com rede de escolas:** teste de invasão (3 propostas) e seguro (cotação com corretora, informando faturamento e limite desejado).
6. **Perguntar à AI4Good Brazil Conference** se ela é parceira do AWS Activate ou do Google for Startups (pendência do documento 05; pode zerar a nuvem por 1 a 2 anos).

## 9. Fontes

Consultadas por resumos de busca em 5 de dezembro de 2026 (os números de terceiros estão marcados no texto):

- Neon, cotas do plano grátis: https://neon.com/faqs/free-plan-limits-and-quotas e https://neon.com/docs/introduction/plans
- Neon, regiões (São Paulo, `aws-sa-east-1`): https://neon.com/docs/introduction/regions e https://neon.com/docs/changelog/2025-02-28
- Neon, Postgres 18 disponível: https://neon.com/docs/changelog/2026-05-01
- Cloudflare Workers e Pages Functions, preços e limites: https://developers.cloudflare.com/workers/platform/pricing/ e https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare, planos, firewall de aplicação e proteção contra negação de serviço: https://www.cloudflare.com/plans/ , https://developers.cloudflare.com/waf/ e https://www.cloudflare.com/lp/pg-security/
- Google Cloud Run, preços e cota grátis: https://cloud.google.com/run/pricing
- Resend, preços e regiões: https://resend.com/pricing e https://resend.com/docs/dashboard/domains/regions
- AWS, plano grátis para contas novas: https://aws.amazon.com/free/faqs/ e https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan
- AWS EC2 t4g.small em São Paulo (agregador): https://www.devzero.io/instances/aws/regions/sa-east-1
- Sentry, preços: https://sentry.io/pricing/
- Better Stack, monitor grátis: https://betterstack.com/uptime
- RunPod, preços: https://www.runpod.io/serverless-api e https://docs.runpod.io/serverless/pricing
- Google Workspace, edições e preços: https://knowledge.workspace.google.com/admin/getting-started/editions/business-editions?hl=pt-BR e https://www.eesel.ai/pt/blog/google-workspace-pricing
- Bitwarden e 1Password, preços: https://www.capterra.com/p/210695/Bitwarden/pricing/ e https://1password.com/teams/pricing
- Domínio `.com.br` (preço citado por terceiros): https://www.locaweb.com.br/blog/produtos/registro-de-dominio/registro-de-dominio-importancia-para-empresas/ e https://www.homehost.com.br/blog/registro-de-dominios/quanto-custa-um-dominio
- Teste de invasão no Brasil (preço de terceiros): https://www.freelasemcrise.com.br/quanto-cobrar/pentest-teste-seguranca e https://www.startupdefense.io/pt-br/blog/quanto-custa-um-pentest
- Seguro cibernético para pequenas empresas (corretoras): https://cqcs.com.br/noticia/seguro-cibernetico-saiba-quando-pmes-precisam-e-as-exigencias-das-apolices/ e https://cqcs.com.br/noticia/com-ataques-acelerados-por-ia-seguro-cibernetico-ganha-importancia-para-pmes/
- Encarregado de dados terceirizado: https://confidata.com.br/blog/dpo-interno-vs-externo-dpo-as-a-service

Não verificado e a confirmar antes de contratar: preço exato do Cloudflare Pro (US$ 20 ou 25), preço oficial do Workspace em reais, preço por segundo de placas específicas no RunPod, e a regra da ANPD sobre encarregado para dados de crianças (com o advogado).
