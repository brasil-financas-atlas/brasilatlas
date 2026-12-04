# Infraestrutura para um sistema próprio (sem Supabase)

Pesquisa feita em 4 de dezembro de 2026. Preços em dólares americanos (US$) quando o fornecedor cobra em dólar, e em reais (R$) no caso da Magalu Cloud, que cobra em reais. Quando um número é cálculo nosso, e não preço publicado, está escrito "estimativa". Para comparar reais e dólares usamos R$ 5,50 por dólar apenas como referência: confira o câmbio do dia.

Este documento substitui a recomendação de plataforma do documento 01 (Supabase), que o fundador recusou. Também muda dois pontos dos documentos 02 e 03: a fila de tarefas deixa de ser a do Supabase e passa a ser uma fila nossa dentro do Postgres, e o login deixa de ser o Supabase Auth e passa a ser código nosso com a biblioteca aberta Better Auth (a alternativa já apontada no documento 03).

> **Decisão do dono, 4 de dezembro de 2026.** Ficam documentados os dois desenhos: o **desenho completo** (seção 4.2), para quando a empresa chegar perto desse tamanho, e o **desenho barato de agora** (seção 4.3), com menos garantias, que é o que o piloto usa. Os dois rodam as mesmas imagens de contêiner, o mesmo banco Postgres e os mesmos arquivos de infraestrutura em OpenTofu, só com tamanhos diferentes; a seção 5.2 diz quando e como passar de um para o outro. A leitura da letra não usa o Mathpix: a equipe está construindo um leitor próprio (seção "Leitor próprio" em `02-correcao-com-ia.md`). Onde este documento cita o Mathpix, leia "leitor próprio".

## 1. Resumo e recomendação

**Recomendação principal: AWS (Amazon Web Services, a nuvem da Amazon) na região de São Paulo, usando só peças comuns e trocáveis.** O nosso código roda em contêineres (pacotes padronizados de programa, que rodam em qualquer nuvem) no ECS Fargate; o banco é um Postgres comum gerenciado pelo RDS, com cópias de segurança automáticas; as fotos ficam no S3, o armazenamento de arquivos da AWS; os e-mails saem pelo SES, o serviço de e-mail da AWS, também em São Paulo. Tudo descrito em código com OpenTofu e publicado por GitHub Actions.

- **Por que AWS:** é a única grande nuvem com computação, banco, arquivos **e e-mail** dentro do Brasil, é a mais madura em São Paulo, e o programa de créditos AWS Activate pode cobrir de US$ 1.000 a US$ 200.000, se a aceleradora tiver acordo com a AWS.
- **Custo estimado (produção mais ambiente de testes):** cerca de **US$ 220 a 260 por mês com 1 escola** e **US$ 800 a 1.000 por mês com 50 escolas** (de US$ 0,06 a 0,07 por aluno por mês).
- **Variante mais barata para começar:** a mesma AWS, mas com um único servidor virtual pequeno rodando os mesmos contêineres, e o banco no menor tamanho gerenciado. Cerca de **US$ 80 a 105 por mês**. A passagem para a versão principal não exige mudar o código.
- **Nada de serviço que prenda:** Postgres comum, contêineres comuns, armazenamento compatível com o padrão S3, fila dentro do próprio Postgres. Uma cópia semanal do banco vai para a Magalu Cloud (nuvem brasileira), o que dá uma segunda cópia no Brasil e um caminho de saída pronto.
- **Alternativa igualmente boa:** Google Cloud em São Paulo (Cloud Run e Cloud SQL), se o Google aprovar créditos maiores que a AWS. A decisão final depende de quais créditos a empresa conseguir.

## 2. Como fica o sistema (visão simples)

```
Escola / aluno / professor (navegador ou celular)
        |
        v
Site (Cloudflare Pages, como hoje)  --->  Servidor do produto (nosso código, TypeScript)
                                              |         |            |
                                              v         v            v
                                         Postgres    Fotos (S3)   E-mails (SES)
                                       (RDS, com     São Paulo     São Paulo
                                        a fila de
                                        tarefas)
                                              ^
                    +-------------------------+--------------------------+
                    |                                                    |
     Trabalhador de correção em Python                Computador do fundador (placa de vídeo)
     (SymPy e chamada ao Mathpix),                     busca tarefas pela internet, por conexão
     roda na AWS                                       segura de saída, com uma chave própria;
                                                       nenhuma porta aberta na casa do fundador
```

Pontos de desenho que valem para qualquer fornecedor:

1. **Dois programas nossos, cada um no seu contêiner.** O servidor do produto, em TypeScript (contas, turmas, envios, painel do professor), e o trabalhador de correção, em Python (por causa do SymPy, a biblioteca de álgebra que confere cada linha).
2. **A fila mora no próprio Postgres.** Menos uma peça para manter, e um envio e a sua tarefa são gravados juntos, na mesma operação do banco (se um falha, o outro também falha). Detalhes na seção 3.5.
3. **O computador do fundador não fala direto com o banco.** Ele chama o nosso servidor por conexão segura (HTTPS, o mesmo cadeado do navegador), com uma chave só dele, pede "tem tarefa de dica?" e devolve o resultado. Se a chave vazar, basta trocá-la; a senha do banco nunca sai da nuvem.
4. **Isolamento entre escolas no banco.** O servidor se conecta com um usuário do Postgres que não é o dono das tabelas e, a cada operação, informa ao banco qual escola está sendo atendida. As regras de segurança por linha (já desenhadas no documento 03) usam essa informação. Isso funciona igual em qualquer Postgres, gerenciado ou não.

## 3. Opções comparadas

### 3.1 Onde rodar os contêineres (computação)

| Opção | Tem São Paulo? | Como funciona | Preço de referência em São Paulo | Avaliação |
| :--- | :--- | :--- | :--- | :--- |
| **AWS ECS Fargate** (recomendada) | Sim | A AWS roda nossos contêineres sem servidor para administrar; um balanceador de carga (peça que distribui os acessos entre cópias do programa) fica na frente | Processador ARM (mais barato): US$ 0,0557 por processador virtual por hora e US$ 0,00612 por gigabyte (GB) de memória por hora. Balanceador: US$ 0,034 por hora, mais uso | Maduro, cobrado por segundo, sobe e desce de tamanho sozinho. O modo "Express" da AWS monta tudo com um comando e não cobra nada a mais |
| AWS App Runner | Sim | Versão simplificada | Não se aplica | **Fechado para novos clientes desde 30 de abril de 2026.** A própria AWS indica o ECS Express Mode no lugar |
| AWS EC2 (servidor virtual) | Sim | Uma máquina virtual que nós administramos | t4g.small (2 processadores, 2 GB): US$ 0,0268 por hora, cerca de US$ 20 por mês; t4g.medium (4 GB): cerca de US$ 39 por mês | Base da variante barata. Exige cuidar de atualizações do sistema |
| Google Cloud Run | Sim (southamerica-east1) | Igual em espírito ao Fargate; pode desligar quando não há acesso | Cobrança por uso: US$ 0,0000336 por processador por segundo ativo e US$ 0,40 por milhão de acessos. Cobrança por instância ligada: US$ 0,0000216 por processador por segundo (cerca de US$ 57 por mês por processador) | Excelente e mais barato com pouco uso, por desligar sozinho. Alternativa forte |
| Azure Container Apps | Sim (Brazil South) | Igual em espírito ao Cloud Run | US$ 0,000024 por processador por segundo ativo; US$ 0,000003 por GB de memória por segundo | Bom, mas sem vantagem clara para nós; ecossistema menos usado por startups brasileiras pequenas |
| Fly.io | Sim (região gru, São Paulo) | Máquinas leves espalhadas pelo mundo | Menor máquina a partir de US$ 2,19 por mês (preço da região mais barata; São Paulo custa mais e não foi confirmado) | Simples e barato, mas empresa menor; armazenamento de fotos em São Paulo não confirmado |
| Magalu Cloud (brasileira) | Sim (br-se1, Sudeste, e br-ne1, Nordeste) | Máquinas virtuais e Kubernetes (sistema para orquestrar muitos contêineres) | Máquina de 2 processadores e 4 GB: R$ 102,99 por mês. Kubernetes: taxa de R$ 110 por mês, mais as máquinas | Preço em reais e dados no Brasil, mas não tem serviço simples de contêineres nem de e-mail; empresa mais nova no ramo |
| Oracle Cloud | Sim (São Paulo) | Máquinas virtuais, com cota gratuita permanente | A cota gratuita só vale na região escolhida no cadastro e costuma faltar capacidade | Não recomendado: risco de falta de capacidade e ecossistema pouco usado por startups |
| Vultr | Sim (São Paulo) | Máquinas virtuais e banco gerenciado | Não levantado em detalhe | Possível para a variante barata, mas sem e-mail e sem armazenamento de arquivos confirmado em São Paulo |
| Render, Railway | **Não** | Plataformas simples | Não se aplica | Só têm Estados Unidos, Europa e Singapura |
| Hetzner, DigitalOcean | **Não** | Máquinas baratas | Não se aplica | Nenhuma localização na América do Sul |

### 3.2 Banco Postgres gerenciado no Brasil

"Gerenciado" quer dizer que o fornecedor cuida de atualizações, cópias de segurança automáticas e troca rápida para uma máquina reserva. O banco continua sendo Postgres comum: nosso desenho de tabelas, nossas regras de segurança por linha, e saída por exportação padrão (`pg_dump`, a ferramenta oficial de exportação do Postgres).

| Opção | São Paulo | Menor opção sensata | Cópias de segurança | Avaliação |
| :--- | :--- | :--- | :--- | :--- |
| **AWS RDS para PostgreSQL** (recomendada) | Sim | db.t4g.micro: US$ 0,034 por hora (cerca de US$ 25 por mês); db.t4g.small: cerca de US$ 50 por mês. Disco: US$ 0,219 por GB por mês | Automáticas, com volta a qualquer momento dentro de até 35 dias. Espaço de cópia grátis até o tamanho do banco; acima disso, US$ 0,095 por GB | Padrão de mercado. Versão "Multi-AZ" (cópia viva em outro prédio de dados da mesma região, com troca automática) custa o dobro |
| AWS Aurora PostgreSQL | Sim | Mais caro no começo | Igual ou melhor | Só para quando o banco ficar grande; compatível com Postgres |
| Google Cloud SQL | Sim | Núcleo compartilhado: cerca de US$ 11,50 por mês (pequeno demais) ou US$ 38 por mês. Dedicado: US$ 45 por processador e US$ 7,67 por GB de memória por mês | Automáticas, com volta a um momento | Equivalente ao RDS. Alta disponibilidade dobra o preço |
| Azure Database for PostgreSQL | Sim (Brazil South) | B1ms: US$ 0,035 por hora (cerca de US$ 26 por mês); B2s: cerca de US$ 102 por mês. Disco: US$ 0,2185 por GB | Automáticas; espaço extra a US$ 0,095 por GB | Equivalente; sem vantagem para nós |
| Magalu DBaaS (banco como serviço) | Sim | Postgres de 1 processador e 4 GB: R$ 94,22 por mês (10 GB de disco incluídos). Alta disponibilidade exige 3 máquinas, cada uma cobrada (por exemplo, 3 x R$ 249,15) | Diárias, com volta a um momento (prazo de guarda não informado na documentação lida) | Disponível para produção desde janeiro de 2026. Boa segunda opção em reais; prazo de guarda das cópias precisa ser confirmado |
| Neon | Sim (AWS São Paulo) | Cobrado por hora de uso, US$ 0,106 por unidade de processamento (documento 01) | Histórico configurável | Bom e barato com pouco uso, mas é um serviço com funções próprias; o fundador quer peças comuns. Fica como opção para bancos de teste |
| Fly.io Managed Postgres | Sim (gru) | Basic: US$ 38 por mês mais US$ 0,28 por GB | Automáticas (prazo não informado) | Possível, mas empresa menor |
| Crunchy Bridge | Não verificado | Não se aplica | Não se aplica | Comprado pela Snowflake em 2025 e sendo incorporado a outro produto; não recomendado agora |
| Postgres rodado por nós numa máquina | Onde quisermos | Custo só da máquina | Nós montamos (por exemplo, com pgBackRest ou WAL-G, ferramentas abertas que enviam cópias contínuas para um armazenamento de arquivos) | Mais barato, mas toda falha de cópia ou de disco é problema nosso. Com dados de menores, não vale o risco em produção. Aceitável só no ambiente de testes |

### 3.3 Armazenamento das fotos (compatível com o padrão S3)

O "padrão S3" é a forma de conversar com armazenamento de arquivos criada pela AWS e copiada por quase todos os fornecedores. Se o nosso código só usar esse padrão, trocar de fornecedor é mudar um endereço e uma chave.

| Opção | No Brasil | Preço do armazenamento | Saída de dados para a internet | Observação |
| :--- | :--- | :--- | :--- | :--- |
| **AWS S3 em São Paulo** (recomendada) | Sim | US$ 0,0405 por GB por mês | US$ 0,15 por GB (primeiros 10 terabytes) | Regra automática apaga fotos com mais de 90 dias; links temporários para envio e leitura |
| Google Cloud Storage | Sim | Cerca de US$ 0,035 por GB por mês (estimativa a partir da tabela por hora) | Não levantado | Equivalente |
| Azure Blob (camada "Hot") | Sim | Cerca de US$ 0,030 a 0,033 por GB por mês | Não levantado | Equivalente |
| Magalu Object Storage | Sim | R$ 0,10 por GB por mês | R$ 0,10 por GB | O mais barato; compatível com S3. **Recomendado como destino da segunda cópia do banco** |
| Cloudflare R2 | **Não** | Barato e sem cobrança de saída | Grátis | Só tem opções na América do Norte, Europa, Ásia e Oceania. Fica para o site, não para fotos de alunos |

### 3.4 E-mail (links de entrada e avisos aos responsáveis)

| Opção | Envio a partir do Brasil | Preço | Observação |
| :--- | :--- | :--- | :--- |
| **Amazon SES em São Paulo** (recomendada) | Sim | US$ 0,10 a cada mil e-mails | Toda conta nova começa em "caixa de areia" (só envia para endereços confirmados) e precisa pedir liberação, região por região |
| Resend | Sim (tem região São Paulo) | Grátis até 3 mil por mês (100 por dia); US$ 20 por mês para 50 mil | Mais fácil de usar; bom plano B. Guarda o histórico por 30 dias |
| Postmark | Não (Estados Unidos) | Não levantado | Excelente entrega, mas dados fora do Brasil |

Qualquer que seja o serviço, configurar no domínio os três registros que provam que o e-mail é legítimo (SPF, DKIM e DMARC, padrões contra falsificação de remetente). Sem eles, os links de entrada caem no lixo eletrônico.

### 3.5 Fila de tarefas e trabalhos em segundo plano

| Opção | O que é | Prós | Contras |
| :--- | :--- | :--- | :--- |
| **pg-boss** (recomendada) | Biblioteca aberta de fila para Node.js (o motor do TypeScript no servidor) que guarda as tarefas no Postgres | Novas tentativas com espera crescente, agendamento, prioridades, fila de tarefas que falharam de vez, limite de ritmo. Segundo o próprio projeto, a maior parte das operações pode ser feita direto em SQL (a linguagem de consulta do banco), o que permite ao trabalhador Python usá-la. Exige Node 22.12 ou mais novo e Postgres 13 ou mais novo | Precisamos testar o uso a partir do Python numa prova rápida |
| Graphile Worker | Biblioteca parecida, também para Node.js | Muito rápida; tarefas podem ser criadas direto no banco | Os trabalhadores precisam ser em Node.js; o nosso corretor é Python |
| River | Fila no Postgres feita em Go (outra linguagem de programação) | Muito sólida; aceita inserir tarefas a partir de Python | Trabalhadores em Go; não usamos Go |
| Tabela própria com "SKIP LOCKED" | Uma tabela de tarefas e uma consulta que pega a próxima tarefa livre sem travar as outras | 100% nossa, umas 100 linhas de código, igual em TypeScript e Python | Nós cuidamos de tentativas, prazos e limpeza. **Plano B se o pg-boss não servir bem ao Python** |
| Redis ou Valkey | Banco em memória muito usado para filas | Muito rápido | Mais uma peça para manter e pagar; não precisamos dessa velocidade |
| Amazon SQS | Fila gerenciada da AWS | Sem manutenção | Prende à AWS e separa a tarefa do registro no banco |

Conclusão: a fila no Postgres aguenta com folga o volume de 50 escolas (600 mil envios por mês, alguns por segundo no horário de pico). Redis ou SQS só se o volume crescer muitas vezes além disso.

Observação: a extensão pgmq (fila usada pelo Supabase) não aparece na lista de extensões do RDS que conseguimos ler; por isso não a recomendamos.

### 3.6 Operação: observação, cópias, segredos, infraestrutura como código e publicação

| Tema | Recomendação | Por quê |
| :--- | :--- | :--- |
| Registros (logs) do sistema | CloudWatch em São Paulo (US$ 0,90 por GB recebido; US$ 0,0408 por GB guardado por mês). Guardar 30 dias | Registros podem conter dados de alunos por engano; ficam no Brasil |
| Erros do programa | Sentry: grátis até 5 mil erros por mês; plano Team a US$ 29 por mês | Avisa na hora com o ponto exato do código. **Configurar para apagar dados pessoais antes do envio**, porque o Sentry não fica no Brasil |
| Gráficos e alertas | Começar com os alarmes do CloudWatch. Opcional: Grafana Cloud grátis (10 mil séries de medidas, 50 GB de registros, 14 dias de guarda) | Instrumentar o código com OpenTelemetry (padrão aberto de medição), o que permite trocar de ferramenta sem mexer no código |
| Aviso de sistema fora do ar | Um verificador externo que acessa a página de saúde do servidor a cada minuto | Saber antes da escola |
| Cópias do banco | RDS com cópias automáticas de 14 dias (até 35) e volta a qualquer momento; **mais** uma exportação semanal criptografada (embaralhada com chave) do banco para a Magalu Object Storage | Duas cópias no Brasil, em empresas diferentes. Protege contra erro humano, conta invadida e saída da AWS |
| Cópias das fotos | Versões no S3 por alguns dias e apagamento automático aos 90 dias | Fotos são o dado mais sensível e o de menor valor depois de corrigidas |
| Recuperação de desastre | Meta inicial: perder no máximo 5 minutos de dados e voltar em até 4 horas. Ensaio de restauração a cada 3 meses | Cópia de segurança que nunca foi restaurada é só uma esperança |
| Segredos (senhas, chaves) | AWS Secrets Manager (US$ 0,40 por segredo por mês) ou Parameter Store (gratuito na faixa padrão) | Nada de senha no código nem no GitHub |
| Infraestrutura como código | OpenTofu (versão 1.13), ferramenta aberta da Linux Foundation compatível com o Terraform. Estado guardado num compartimento S3, com a criptografia de estado do próprio OpenTofu | Tudo que existe na nuvem fica descrito em arquivos do repositório; dá para recriar o ambiente inteiro, ou levá-lo a outra nuvem, reescrevendo só esses arquivos |
| Publicação automática | GitHub Actions: testes, montagem da imagem do contêiner, envio ao repositório de imagens da AWS, publicação automática no ambiente de testes, e publicação em produção só com aprovação manual. Login do GitHub na AWS por chave temporária (OpenID Connect, padrão de login entre sistemas), sem senha guardada | Ninguém publica à mão; tudo fica registrado |
| Ambientes | Duas contas AWS separadas: "testes" e "produção", reunidas numa organização AWS. Dados reais de alunos **só** em produção | Um erro no ambiente de testes não alcança dados reais |
| Controle de gastos | Orçamento com aviso por e-mail em 50%, 80% e 100% do valor esperado | Evita surpresa na fatura |

## 4. Custos com premissas

### 4.1 Premissas

| Premissa | 1 escola | 50 escolas |
| :--- | :--- | :--- |
| Alunos | 300 | 15.000 |
| Envios por aluno por mês | 40 | 40 |
| Envios por mês | 12.000 | 600.000 |
| Tamanho da foto | 300 kilobytes | 300 kilobytes |
| Fotos novas por mês | 3,6 GB | 180 GB |
| Fotos guardadas (90 dias) | cerca de 11 GB | cerca de 540 GB |
| Saída de fotos para a internet (o Mathpix baixa cada foto uma vez e o professor abre cada foto uma vez) | 7,2 GB | 360 GB |
| E-mails por mês | 2.000 | 100.000 |
| Tamanho do banco | 20 GB de disco reservado | 100 GB de disco reservado |
| Fora da conta | Mathpix, modelo de dicas, computador do fundador, domínio, impostos sobre serviço do exterior | igual |

Mês de 730 horas. Preços da AWS tirados da lista oficial de preços de São Paulo, em dezembro de 2026, sem descontos por compromisso de uso.

### 4.2 Configuração principal (AWS São Paulo, Fargate)

| Item | 1 escola | 50 escolas |
| :--- | :--- | :--- |
| Servidor do produto (TypeScript) | 2 cópias de 0,25 processador e 0,5 GB: **US$ 25** | 3 cópias (sobe até 6 no pico) de 0,5 processador e 1 GB: **US$ 75** |
| Trabalhador de correção (Python) | 1 cópia de 0,5 processador e 1 GB: **US$ 25** | 3 cópias de 1 processador e 2 GB: **US$ 149** |
| Balanceador de carga | **US$ 33** | **US$ 65** |
| Endereços públicos de internet (US$ 0,005 por hora cada) | 5 endereços: **US$ 18** | 8 endereços: **US$ 29** |
| Banco RDS | db.t4g.small, uma máquina, 20 GB: **US$ 55** | db.m7g.large Multi-AZ (8 GB de memória, máquina reserva automática), 100 GB: **US$ 366** |
| Cópia do banco fora da máquina (exportação semanal para a Magalu) | menos de **US$ 1** | cerca de **US$ 10** (estimativa) |
| Fotos no S3 (armazenamento e operações) | **US$ 1** | **US$ 27** |
| Saída de dados para a internet | **US$ 1** | **US$ 54** |
| Registros no CloudWatch | **US$ 2** | **US$ 20** |
| Segredos, repositório de imagens, e-mail SES | **US$ 4** | **US$ 14** |
| Sentry e Grafana | **US$ 0** (planos grátis) | **US$ 29 a 48** |
| **Subtotal produção** | **cerca de US$ 165** | **cerca de US$ 840 a 860** |
| Ambiente de testes (cópias mínimas; banco db.t4g.micro; desligado à noite e nos fins de semana) | **US$ 60 a 100** | **US$ 60 a 100** |
| **Total por mês (estimativa)** | **US$ 220 a 260** | **US$ 800 a 1.000** |
| Custo por aluno por mês | cerca de US$ 0,80 | cerca de US$ 0,06 |

Como baixar a conta de 50 escolas, se preciso:
- Banco db.t4g.medium Multi-AZ (4 GB de memória) em vez de db.m7g.large: cerca de US$ 120 a menos por mês, se as medições mostrarem que basta.
- Compromisso de uso de 1 ano (planos de economia da AWS e instâncias reservadas do RDS): desconto relevante sobre computação e banco, a ser calculado com o uso real.
- Mandar ao Mathpix uma versão reduzida da foto e mostrar ao professor uma miniatura: corta a saída de dados.

### 4.3 Variante mais barata para começar (mesma AWS, um servidor só)

| Item | Valor por mês |
| :--- | :--- |
| Um servidor virtual EC2 t4g.medium (2 processadores, 4 GB) rodando os mesmos dois contêineres e um programa de conexão segura (Caddy, que obtém o certificado do cadeado sozinho), disco de 30 GB e endereço público | **US$ 47** |
| Banco RDS db.t4g.micro, uma máquina, 20 GB, com cópias automáticas | **US$ 29** |
| Fotos no S3, saída de dados, SES, registros | **US$ 3 a 5** |
| Ambiente de testes: servidor t4g.small com Postgres em contêiner (sem dados reais) | **US$ 0 a 26** (zero se for ligado só quando usado) |
| **Total** | **US$ 80 a 105** |

O que se perde em relação à principal: um único servidor (se ele cair, o sistema para até reiniciar, normalmente em minutos); publicação com alguns segundos de interrupção; e o sistema operacional da máquina passa a ser responsabilidade nossa (atualizações automáticas de segurança ligadas). **O banco continua gerenciado, com cópias automáticas**, que é o ponto de qualidade que não se negocia. Serve bem para o piloto com 1 a 3 escolas.

### 4.4 Comparação rápida com outras montagens (1 escola e 50 escolas, estimativas)

| Montagem | 1 escola | 50 escolas | Comentário |
| :--- | :--- | :--- | :--- |
| AWS principal (Fargate e RDS) | US$ 220 a 260 | US$ 800 a 1.000 | Recomendada |
| AWS enxuta (um servidor e RDS) | US$ 80 a 105 | Não indicada | Para o piloto |
| Google Cloud (Cloud Run, que desliga quando parado, e Cloud SQL) | US$ 120 a 200 | US$ 750 a 1.000 | Mais barata no começo por desligar sozinha; empata depois. Alternativa forte se vierem créditos do Google |
| Magalu Cloud (máquina virtual, DBaaS e Object Storage; e-mail pelo SES ou Resend) | cerca de R$ 255 (cerca de US$ 46) | cerca de R$ 1.500 a 1.800 (cerca de US$ 270 a 330), com Kubernetes e banco de 3 máquinas | A mais barata e toda em reais, mas sem créditos de startup grandes, sem serviço simples de contêineres e com menos histórico. Fica como segunda cópia e plano de saída |

### 4.5 Créditos para startups

| Programa | Valor | Requisitos principais | Relevância para a Brasil Atlas |
| :--- | :--- | :--- | :--- |
| AWS Activate Founders | Começa em US$ 1.000, pode chegar a US$ 5.000 | Empresa sem investimento externo, antes da rodada "Série B", fundada há menos de 10 anos, conta AWS paga | Pedir já. Cobre de 4 a 12 meses da variante enxuta ou da principal com 1 escola |
| AWS Activate Portfolio | Até US$ 200.000 | Código de organização ("Org ID") de um parceiro oficial da AWS: aceleradora, investidor anjo ou fundo | **Perguntar à organização da AI4Good Brazil Conference se ela é parceira do Activate.** Se for, a infraestrutura fica praticamente paga por 1 a 2 anos |
| Google for Startups Cloud Program | "Start": US$ 2.000 (empresa com até 2 anos e produto funcionando); "Scale" e "Scale AI": US$ 200.000 a 350.000 em 2 anos | Os níveis maiores exigem investimento comprovado, de "pré-semente" até "Série A" | Se a empresa receber investimento ou entrar numa aceleradora parceira do Google, os créditos do Google podem superar os da AWS. É o principal motivo para manter o Google como alternativa |
| Microsoft for Startups | Até US$ 5.000 em créditos Azure por conta própria (começa com US$ 1.000; validade de 90 dias, segundo a página de ajuda); cerca de US$ 100.000 por indicação de investidor parceiro | Empresa com produto de software próprio | Menos útil: não escolhemos o Azure. Os créditos também cobrem GitHub Actions, se a conta for ligada ao Azure |

Não encontramos, nas fontes lidas, ligação oficial entre a AI4Good Brazil Conference e os programas da AWS, do Google ou da Microsoft. Isso precisa ser perguntado diretamente à organização.

## 5. Caminho de crescimento

| Fase | Quando | O que muda | Custo aproximado |
| :--- | :--- | :--- | :--- |
| 0. Piloto | Agora, 1 a 3 escolas | Variante enxuta: um servidor EC2 com os dois contêineres, RDS db.t4g.micro, S3, SES. OpenTofu e GitHub Actions desde o primeiro dia | US$ 80 a 105 por mês |
| 1. Primeiro contrato pago | 3 a 10 escolas, ou primeira escola que exigir disponibilidade | Mesmas imagens de contêiner passam para o ECS Fargate com balanceador de carga (2 cópias do servidor). Banco sobe para db.t4g.small. Conta AWS separada para testes. **Nenhuma mudança no código** | US$ 220 a 300 por mês |
| 2. Rede de escolas | 10 a 50 escolas | Banco Multi-AZ (máquina reserva automática), aumento automático de cópias no horário de aula, compromisso de uso de 1 ano, painel de medidas e alertas para quem estiver de plantão | US$ 500 a 1.000 por mês |
| 3. Acima de 50 escolas | 15 mil a 100 mil alunos | Banco maior ou Aurora PostgreSQL; RDS Proxy ou PgBouncer (programas que dividem conexões do banco); tabelas de envios divididas por mês; réplica só de leitura para relatórios; servidor de placa de vídeo próprio para dicas (documento 02) | Crescimento aproximadamente proporcional ao número de alunos, com custo por aluno caindo |

Se a empresa precisar sair da AWS em qualquer fase: as imagens de contêiner rodam no Cloud Run, no Azure ou na Magalu sem alteração; o banco sai por exportação padrão do Postgres (e já existe uma cópia semanal na Magalu); as fotos saem por qualquer ferramenta compatível com o padrão S3; e só os arquivos do OpenTofu precisam ser reescritos.

### 5.1 Regras para não ficar preso a um fornecedor

1. O código fala com o banco só por Postgres comum, sem recursos exclusivos do RDS.
2. O código fala com as fotos só pelo padrão S3, com endereço e chaves configuráveis.
3. E-mail atrás de uma camada nossa ("enviar e-mail"), que hoje usa o SES e amanhã pode usar o Resend.
4. Fila dentro do Postgres, não num serviço da nuvem.
5. Medições pelo padrão aberto OpenTelemetry.
6. Toda a infraestrutura descrita em OpenTofu, no repositório.
7. Nada de funções exclusivas da nuvem (como Lambda) no caminho principal do produto.

### 5.2 Do desenho barato ao completo sem reescrever

O desenho barato é o completo "encolhido". Para a passagem ser só uma troca de configuração, o desenho barato já nasce assim:

| Regra desde o primeiro dia | Por quê |
| :--- | :--- |
| O servidor e o trabalhador saem como imagens de contêiner publicadas no repositório de imagens da AWS (ECR) | O Fargate roda as mesmas imagens; nada é instalado à mão na máquina |
| Nenhum dado fica no disco da máquina: banco no RDS, fotos no S3, segredos no gerenciador de segredos | A máquina pode ser destruída e recriada a qualquer momento |
| O servidor não guarda sessão na memória; tudo fica no banco | Permite várias cópias atrás de um balanceador |
| As tarefas de fundo ficam na fila dentro do Postgres | Várias cópias do trabalhador dividem a fila sem mudança |
| A infraestrutura está em OpenTofu, com um módulo por peça e o tamanho como variável | A passagem é trocar o módulo "uma máquina" pelo módulo "Fargate e balanceador" |
| Endereço do sistema atrás de um nome de domínio nosso, com o certificado do cadeado renovado automaticamente | A troca de máquina para balanceador é só mudar para onde o nome aponta |
| Verificação de saúde (`/saude`) e registros em formato padronizado desde já | O balanceador e os alarmes usam o mesmo caminho |

**Quando passar para o desenho completo** (o que vier primeiro):

1. Uma escola exige disponibilidade em contrato (por exemplo, sistema no ar durante todo o horário de aula).
2. Mais de 5 escolas ou mais de 1.500 alunos ativos.
3. O processador da máquina passa de 60% em média no horário de aula por duas semanas seguidas.
4. O sistema caiu mais de uma vez num mês por falha da máquina.

**Como passar** (cerca de um dia de trabalho, sem mudar código): criar o ambiente de testes separado; aplicar o módulo do Fargate com balanceador apontando para as mesmas imagens; subir o banco de `db.t4g.micro` para `db.t4g.small` (alguns minutos fora do ar, feito à noite); apontar o domínio para o balanceador; desligar a máquina antiga uma semana depois.

## 6. Riscos

| Risco | Gravidade | Como reduzir |
| :--- | :--- | :--- |
| Regra de segurança por linha mal escrita deixar uma escola ver dados de outra | Alta | Testes automáticos que tentam ler dados de outra escola, rodando em toda publicação; usuário do banco do servidor sem poder de dono das tabelas |
| Fotos e textos saindo do Brasil pelo Mathpix (Estados Unidos) e, se usada, pela reserva de dicas hospedada por terceiros | Alta | Cláusula no contrato com a escola informando esses fornecedores; enviar ao Mathpix só a foto, sem nome do aluno; prazo de apagamento no fornecedor |
| Ferramentas de erro e medidas (Sentry, Grafana) fora do Brasil receberem dados pessoais | Média | Filtro que apaga nomes, e-mails e textos antes do envio; registros completos só no CloudWatch em São Paulo |
| Equipe pequena operar a própria infraestrutura | Média | Peças gerenciadas onde importa (banco, fila no banco, contêineres gerenciados), alarmes simples, guia escrito de "o que fazer se cair", ensaio de restauração a cada 3 meses |
| Conta AWS invadida ou apagada por engano | Alta | Login com segundo fator obrigatório; nenhuma chave permanente; contas separadas para testes e produção; cópia semanal do banco fora da AWS (Magalu) |
| Fatura acima do esperado (saída de dados, registros em excesso, ambiente esquecido ligado) | Média | Orçamentos com aviso; desligar o ambiente de testes fora do horário; revisar a fatura mensalmente |
| Câmbio: a AWS cobra em dólar | Média | Créditos de startup no começo; compromisso de uso quando o volume estiver estável; Magalu, que cobra em reais, como plano de saída |
| E-mail de entrada cair no lixo eletrônico | Média | Registros SPF, DKIM e DMARC no domínio; pedir a liberação do SES (saída da "caixa de areia") com antecedência; Resend como reserva |
| AWS tem uma só região no Brasil | Baixa | Máquina reserva em outro prédio de dados da mesma região (Multi-AZ) e cópia semanal na Magalu, também no Brasil. Copiar as cópias para outra região da AWS tiraria os dados do país |
| Serviço da nuvem ser descontinuado (como aconteceu com o App Runner em 2026) | Baixa a média | Usar só peças centrais e comuns (contêiner, Postgres, padrão S3) |

## 7. Pendências para o dono

1. **Aprovar a recomendação:** AWS São Paulo, começando pela variante enxuta e passando para a principal no primeiro contrato pago.
2. **Perguntar à AI4Good Brazil Conference** se ela é parceira do AWS Activate (tem "Org ID") ou do Google for Startups. A resposta pode mudar a escolha entre AWS e Google.
3. **Abrir a conta AWS no nome da empresa** (com CNPJ), ligar o segundo fator de login e pedir o Activate Founders. Verificar como será a cobrança (cartão internacional ou fatura no Brasil) e os impostos sobre serviço contratado do exterior.
4. **Confirmar o prazo de guarda das fotos** (este documento usa 90 dias) com as escolas e com o advogado (documento 03).
5. **Definir quem recebe os alertas** quando o sistema cair, e em que horário.
6. **Domínio de e-mail:** escolher o endereço que envia os links de entrada (por exemplo, `nao-responda@` no domínio da empresa) e liberar a configuração SPF, DKIM e DMARC.
7. **Contrato com o Mathpix:** confirmar onde as fotos ficam, por quanto tempo, e se servem para treinar modelos (a Resolução do Conselho Nacional de Educação proíbe usar conteúdo de alunos para treinar modelos de terceiros; documento 03).
8. **Abrir conta na Magalu Cloud** só para a cópia semanal do banco (custo de poucos reais por mês).

## 8. Fontes

Páginas e tabelas efetivamente lidas nesta pesquisa:

- Lista oficial de preços da AWS para São Paulo, em formato de dados (Fargate, S3, SES, balanceador de carga, EC2 e discos, RDS, CloudWatch, Secrets Manager, endereços públicos, transferência de dados):
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECS/current/sa-east-1/index.json
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/sa-east-1/index.json
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonSES/current/sa-east-1/index.json
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSELB/current/sa-east-1/index.json
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/sa-east-1/index.json
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRDS/current/sa-east-1/index.json
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonCloudWatch/current/sa-east-1/index.json
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSSecretsManager/current/sa-east-1/index.json
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/sa-east-1/index.json
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSDataTransfer/current/sa-east-1/index.json
- Fechamento do App Runner e migração para o ECS Express Mode: https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html
- Créditos AWS Activate: https://aws.amazon.com/startups/credits
- Preços do Cloud Run (tabela de São Paulo): https://cloud.google.com/run/pricing
- Preços do Cloud SQL (tabela de São Paulo): https://cloud.google.com/sql/pricing
- Preços do Cloud Storage: https://cloud.google.com/storage/pricing
- Google for Startups Cloud Program: https://cloud.google.com/startup
- Preços do Azure em Brazil South (Container Apps, PostgreSQL, Blob), pela interface pública de preços: https://prices.azure.com/api/retail/prices
- Uso de créditos do Microsoft for Startups: https://learn.microsoft.com/en-us/microsoft-for-startups/benefits/azure
- Regiões do Fly.io: https://docs.fly.io/reference/regions
- Fly.io Managed Postgres: https://docs.fly.io/mpg
- Preços do Fly.io: https://docs.fly.io/about/pricing
- Regiões do Render: https://render.com/docs/regions
- Regiões do Railway: https://docs.railway.com/reference/deployment-regions
- Localizações da Hetzner: https://docs.hetzner.com/cloud/general/locations/
- Regiões da DigitalOcean: https://docs.digitalocean.com/platform/regional-availability/
- Página de preços da Magalu Cloud: https://magalu.cloud/precos/
- Tabela de preços da Magalu Cloud usada pela calculadora do site (região Sudeste): https://api.magalu.cloud/sku/v0/skus?region=br-se1
- Visão geral do DBaaS da Magalu: https://docs.magalu.cloud/docs/dbaas/overview
- Preços do DBaaS da Magalu: https://docs.magalu.cloud/docs/dbaas/prices
- Regiões do Neon: https://neon.com/docs/introduction/regions
- Localização de dados do Cloudflare R2: https://developers.cloudflare.com/r2/reference/data-location/
- Regiões do Resend: https://resend.com/docs/dashboard/domains/regions
- Preços do Resend: https://resend.com/pricing
- pg-boss: https://pgboss.io/
- Graphile Worker: https://worker.graphile.org/docs
- River: https://riverqueue.com/docs
- Preços do Grafana Cloud: https://grafana.com/pricing/
- Preços do Sentry: https://sentry.io/pricing/
- OpenTofu: https://opentofu.org/

Consultadas apenas pelos resumos de busca (não abertas por inteiro):

- Anúncio do ECS Express Mode (sem custo adicional, até 25 serviços num balanceador): https://aws.amazon.com/about-aws/whats-new/2025/11/announcing-amazon-ecs-express-mode
- SES disponível em São Paulo e regras da "caixa de areia": https://aws.amazon.com/about-aws/whats-new/2020/04/amazon-ses-is-now-available-in-the-canada-central-eu-london-and-south-america-sao-paulo-regions e https://docs.aws.amazon.com/ses/latest/DeveloperGuide/regions.html
- Cópias automáticas do RDS (até 35 dias) e cópia para outra região: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReplicateBackups
- Extensões disponíveis no RDS para PostgreSQL: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.FeatureSupport.Extensions.html
- DBaaS da Magalu disponível para produção (janeiro de 2026): https://tiinside.com.br/en/13/01/2026/magalu-cloud-lanca-produtos-de-infraestrutura-em-nuvem/
- Provedor da Magalu para Terraform: https://registry.terraform.io/providers/MagaluCloud/mgc
- Cota gratuita da Oracle Cloud (só na região de cadastro): https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm
- Banco gerenciado da Vultr com São Paulo na lista de locais: https://www.vultr.com/products/managed-databases/
- Oferta do Microsoft for Startups por indicação de investidor: https://learn.microsoft.com/en-us/startups/application
- Compra da Crunchy Data pela Snowflake: https://snowflake.com/en/news/press-releases/snowflake-acquires-crunchy-data-to-bring-enterprise-ready-postgres-offering-to-the-ai-data-cloud/
- Postmark sem servidores fora dos Estados Unidos: https://postmarkapp.com/euprivacy
- Programa de aceleração do Google no Brasil: https://startup.google.com/intl/pt-br/programs/accelerator/brazil/
