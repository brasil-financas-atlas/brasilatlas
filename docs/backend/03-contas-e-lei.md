# Contas de usuário, permissões e o que a lei exige

> **Atualização de 4 de dezembro de 2026.** O dono decidiu não usar o Supabase. As partes legais deste documento continuam valendo. O login passa a ser feito pelo nosso próprio servidor com a biblioteca aberta Better Auth (detalhes em `06-aplicacao-propria.md`), com as mesmas portas de entrada: Google, Microsoft, link por e-mail e código da turma mais código pessoal. A segurança por linha continua no nosso próprio Postgres. A lista de suboperadores deixa de ter o Supabase e passa a ter a nuvem escolhida em `05-infraestrutura-propria.md`.

Pesquisa feita em 4 de dezembro de 2026. **Este documento não é parecer jurídico.** É um levantamento feito para orientar decisões de produto e de tecnologia. Antes de assinar contratos com escolas, publicar a política de privacidade ou abrir o produto para alunos, um advogado com experiência em proteção de dados e em direito educacional deve revisar o contrato com as escolas, o acordo de tratamento de dados (seção 2.5), os termos de uso e o texto pedido aos responsáveis. Preços em dólares americanos (US$), como os fornecedores cobram.

Siglas que aparecem neste documento, cada uma explicada também na primeira vez em que aparece:

| Sigla | Por extenso | O que é |
| :--- | :--- | :--- |
| LGPD | Lei Geral de Proteção de Dados Pessoais (Lei 13.709/2018) | A lei geral brasileira sobre uso de dados pessoais |
| ANPD | Agência Nacional de Proteção de Dados | O órgão federal que fiscaliza a LGPD e o ECA Digital e aplica multas. Virou agência reguladora em fevereiro de 2026 |
| ECA | Estatuto da Criança e do Adolescente (Lei 8.069/1990) | A lei geral de proteção à infância. É ela que define criança (até 12 anos incompletos) e adolescente (de 12 a 18) |
| ECA Digital | Estatuto Digital da Criança e do Adolescente (Lei 15.211/2025) | A lei de 2025 sobre produtos digitais usados por menores de 18 anos |
| CNE | Conselho Nacional de Educação | Órgão do Ministério da Educação que define diretrizes para todas as escolas do país |
| IA | Inteligência artificial | Neste documento, o corretor automático e as dicas geradas por computador |

## 1. Resumo e recomendação

- **Papéis:** a escola é a **controladora** dos dados (decide para que e como os dados dos alunos são usados) e a Brasil Atlas é a **operadora** (trata os dados em nome da escola, só conforme as instruções dela). Isso precisa estar escrito num acordo de tratamento de dados assinado junto com o contrato.
- **Três leis mandam no produto:** a LGPD (artigo 14, dados de menores), o ECA Digital (em vigor desde 17 de março de 2026) e a Resolução CNE/CP nº 1, de 11 de novembro de 2026, sobre IA na educação. As proibições dessa resolução já valem; o resto tem prazo de 12 meses, até novembro de 2027.
- **Regras de produto que a lei impõe:** a IA nunca dá a nota sozinha (o professor lê a resolução inteira e confirma, sem botão de "aprovar todas"); nenhum dado de aluno é usado para treinar modelos de IA; nenhuma publicidade nem perfil comercial; configuração mais protetiva ligada por padrão; alunos do 1º ao 5º ano não conversam com IA que gera texto; do 6º ao 9º ano só com mediação do professor.
- **Login recomendado:** Supabase Auth (o serviço de contas do Supabase, que já é a base escolhida no documento 01), com quatro portas de entrada: Google (inclusive contas Google for Education das escolas), Microsoft, e-mail com link mágico (link de entrada enviado por e-mail, sem senha), e **código da turma mais código pessoal** para aluno sem e-mail. Custo de contas: zero até 50 mil usuários ativos por mês; US$ 25 por mês no plano Pro, que já é necessário por outros motivos.
- **Isolamento entre escolas:** toda tabela leva o identificador da escola, e a segurança por linha do Postgres (regra no próprio banco que esconde as linhas de outra escola) é ligada em todas elas, com registro de auditoria imutável.

## 2. Obrigações legais

Legenda: **[Produto]** é algo a construir no sistema; **[Contrato]** é algo a pôr no papel com a escola; **[Empresa]** é algo que a Brasil Atlas precisa ter internamente.

### 2.1 LGPD, a Lei Geral de Proteção de Dados Pessoais (Lei 13.709/2018)

Ponto que costuma confundir: na lei brasileira, **criança é quem tem menos de 12 anos** (artigo 2º do ECA, o Estatuto da Criança e do Adolescente). O corte de "menor de 14" não aparece na LGPD. O consentimento específico dos pais do artigo 14 se refere a crianças, isto é, menores de 12. Para adolescentes de 12 a 17, vale a regra geral do "melhor interesse".

A ANPD (Agência Nacional de Proteção de Dados) publicou em maio de 2023 o Enunciado CD/ANPD nº 1, que diz que dados de crianças e adolescentes podem ser tratados com qualquer das justificativas legais (as "hipóteses legais") dos artigos 7º e 11 da LGPD, e não só com consentimento, desde que prevaleça o melhor interesse do menor e que isso fique documentado. Na prática, a escola costuma usar: execução do contrato de prestação de serviços educacionais (escola particular), execução de política pública ou cumprimento de obrigação legal (escola pública). Quem escolhe a justificativa é a escola, porque ela é a controladora.

- [ ] **[Produto] Melhor interesse do menor** (artigo 14, caput): cada dado coletado precisa servir ao aprendizado do aluno. Documentar por escrito, campo a campo, por que é necessário.
- [ ] **[Produto] Consentimento dos pais para menores de 12 anos, quando a escola usar consentimento como justificativa** (artigo 14, parágrafo 1º): consentimento específico e em destaque, de pelo menos um dos pais ou do responsável legal. Mesmo que a escola use outra justificativa, recomenda-se ter o fluxo pronto (seção 3.4).
- [ ] **[Produto] Esforço razoável para verificar que quem consentiu é mesmo o responsável** (artigo 14, parágrafo 5º): por exemplo, enviar o pedido só para o contato do responsável que a escola já tem no cadastro dela, nunca para um contato digitado pelo aluno.
- [ ] **[Produto] Publicar quais dados são coletados, para que e como pedir acesso ou exclusão** (artigo 14, parágrafo 2º), em linguagem simples, com versão para o aluno entender (artigo 14, parágrafo 6º).
- [ ] **[Produto] Não condicionar o uso a dados além do estritamente necessário** (artigo 14, parágrafo 4º): nada de pedir telefone, endereço, foto do rosto ou CPF (Cadastro de Pessoas Físicas) do aluno.
- [ ] **[Produto] Direitos do titular** (artigo 18): acesso, correção, exclusão, portabilidade (exportar os dados), informação sobre com quem os dados são compartilhados. Como a Brasil Atlas é operadora, os pedidos chegam pela escola; o sistema precisa ter as ferramentas para a escola atender (exportar e apagar um aluno).
- [ ] **[Produto] Revisão humana de decisões automatizadas** (artigo 20): o aluno pode pedir que uma pessoa revise decisão tomada só por computador. A regra do professor validar toda nota (seção 2.3) já cobre isso.
- [ ] **[Empresa] Registro das operações de tratamento** (artigo 37): planilha que diga quais dados, de quem, para que, onde ficam, por quanto tempo, com quais fornecedores.
- [ ] **[Empresa] Relatório de impacto à proteção de dados** (artigo 38): documento que descreve riscos e medidas de proteção. A ANPD pode exigi-lo, e a resolução do CNE (seção 2.3) o pede para usos de IA de alto risco. Fazer antes do lançamento.
- [ ] **[Contrato] Operador só segue as instruções da escola** (artigo 39).
- [ ] **[Empresa] Encarregado de dados** (artigo 41): pessoa responsável por atender titulares e a ANPD, com nome e contato públicos. Empresas pequenas podem ter dispensa (Resolução CD/ANPD nº 2/2022), mas tratar dados de menores é um dos critérios de "alto risco" que pode afastar essa dispensa. **Confirmar com o advogado;** a recomendação prática é nomear alguém de qualquer forma.
- [ ] **[Produto] Segurança desde o projeto** (artigo 46): criptografia, acesso mínimo, cópias de segurança, registro de auditoria (seção 5).
- [ ] **[Contrato e Empresa] Comunicação de incidentes de segurança** (artigo 48 e Resolução CD/ANPD nº 15/2024): o controlador (a escola) avisa a ANPD e os titulares em até 3 dias úteis. A Brasil Atlas, como operadora, deve avisar a escola imediatamente, e o contrato deve fixar um prazo curto (por exemplo, 24 horas).
- [ ] **[Contrato] Transferência de dados para fora do Brasil** (artigos 33 a 36): se as fotos ou respostas forem enviadas a um serviço de IA com servidores nos Estados Unidos, isso é transferência internacional. A ANPD regulamentou o assunto em 2024 (Resolução CD/ANPD nº 19/2024, com cláusulas-padrão de contrato). **Ponto para o advogado verificar fornecedor por fornecedor.**
- [ ] **[Empresa] Apagar dados ao fim do tratamento** (artigo 16), com as exceções legais (seção 5.4).

### 2.2 ECA Digital, o Estatuto Digital da Criança e do Adolescente (Lei 15.211/2025)

- **Vigência:** em vigor desde **17 de março de 2026** (artigo 41-A). Regulamentado pelo Decreto nº 12.880, de 18 de março de 2026. A ANPD é quem fiscaliza e publicou orientações preliminares sobre verificação de idade.
- **Se aplica à Brasil Atlas?** Sim. A lei vale para todo produto ou serviço digital "direcionado a crianças e adolescentes" ou de "acesso provável" por eles (artigo 1º). Uma plataforma de treino para alunos de 14 a 17 anos se encaixa diretamente.
- **Multas:** até 10% do faturamento no Brasil ou até R$ 50 milhões por infração (artigo 35).

Obrigações que se aplicam:

- [ ] **[Produto] Proteção prioritária e melhor interesse** (artigo 3º) e **medidas desde a concepção para prevenir riscos** (artigo 6º).
- [ ] **[Produto] Configuração mais protetiva ligada por padrão** (artigo 7º): perfil do aluno invisível para outros alunos, sem ranking público por padrão, sem chat entre alunos, sem contato de adultos de fora da escola. Se a escola quiser ligar um ranking da turma, que seja escolha explícita do professor, com aviso claro.
- [ ] **[Produto] Ferramentas de supervisão parental acessíveis** (artigos 16 a 18, capítulo "Da supervisão parental"): informar responsáveis sobre riscos e medidas de segurança; permitir que vejam o uso. Proposta mínima: um acesso do responsável, somente leitura, mostrando atividades, tempo de uso e notas validadas pelo professor, e o pedido de exclusão. **Confirmar com o advogado** se, num serviço contratado pela escola, essas ferramentas podem ficar a cargo da escola.
- [ ] **[Produto] Nada de técnicas que manipulam o uso**: o Decreto 12.880 proíbe rolagem infinita e reprodução automática para crianças. Evitar sequências, recompensas e notificações que empurrem o uso por horas.
- [ ] **[Produto] Sem perfil para publicidade** (artigo 22): é proibido usar perfil, análise de emoções ou realidade aumentada ou virtual para direcionar publicidade comercial a menores. A Brasil Atlas não deve ter publicidade nenhuma dentro do produto.
- [ ] **[Produto] Minimização de dados** (artigo 12, parágrafo 1º; artigo 13): dados coletados para verificar idade só podem servir para isso.
- [ ] **[Empresa] Avaliação de impacto à segurança e à saúde de crianças** (Decreto 12.880, artigo 47): identificar e mitigar riscos e publicar um resumo em linguagem clara. Pode ser feita junto com o relatório de impacto da LGPD.
- [ ] **[Produto] Canal de denúncia** (artigo 28) e, em caso de conteúdo de abuso ou exploração, remover e comunicar às autoridades (artigo 27). Relevante porque o aluno envia fotos: uma foto inadequada pode chegar.
- [ ] **[Empresa] Representante legal no Brasil** (artigo 40): a Brasil Atlas já é brasileira; só garantir que o nome e o contato estejam nos termos de uso.

O que **não** se aplica diretamente, com ressalva:

- **Verificação de idade a cada acesso** (artigo 9º) é exigida para conteúdo impróprio para menores. O produto não tem esse conteúdo. A idade (ou a série) vem do cadastro oficial da escola, o que é mais confiável que a autodeclaração.
- **Vincular a conta de menores de 16 anos à de um responsável** (artigo 24) está no capítulo "Das redes sociais". A Brasil Atlas não é rede social, desde que não tenha perfis públicos, seguidores ou mensagens entre alunos. Se um dia tiver, essa regra passa a valer.

### 2.3 Diretrizes do Conselho Nacional de Educação sobre IA na educação

O CNE (Conselho Nacional de Educação) aprovou as diretrizes em 1º de setembro de 2026 (Parecer CNE/CP nº 15/2026). O texto virou a **Resolução CNE/CP nº 1, de 11 de novembro de 2026**, publicada no Diário Oficial da União em 12 de novembro. Ela vale para escolas públicas e privadas. As escolas têm **12 meses** para ajustar políticas e contratos (artigo 46), **mas as proibições do artigo 41 valem desde a publicação**. Como a escola é quem responde, ela vai exigir tudo isto da Brasil Atlas no contrato.

- [ ] **[Produto] A IA nunca dá a nota sozinha.** Correção automática de provas objetivas é "alto risco" e só pode ser auxiliar, sem nota automática sem validação humana "efetiva, prévia, qualificada e documentada" (artigo 40, parágrafo 1º, inciso I). Para respostas que exigem raciocínio e argumentação (o caso de uma resolução de olimpíada), a IA só pode fazer **pré-correção**: o professor precisa **ler a produção inteira** do aluno, e são **proibidas a homologação tácita, a validação em bloco e a mera ratificação do resultado sugerido** (artigo 40, parágrafo 4º; artigo 41, inciso IX). Consequência direta no painel do professor: nada de botão "aprovar todas"; cada entrega mostra a foto original inteira; a nota só passa a valer quando o professor a registra; e fica guardado quem validou e quando.
- [ ] **[Produto] Nenhum dado de aluno para treinar modelos de IA de terceiros** (artigo 15, parágrafo único; artigo 41, inciso XI). Para crianças e adolescentes a proibição é absoluta, mesmo com autorização. Do ponto de vista da escola, a Brasil Atlas é terceira. Também não se deve usar foto ou resposta de aluno para melhorar o próprio corretor. Contratar os serviços de IA (por exemplo, a interface de programação da Anthropic, da OpenAI ou do Google) em modalidade que não treina com os dados enviados e, se possível, sem retenção.
- [ ] **[Produto] Sem publicidade, perfil comercial ou exploração comercial dos dados** (artigos 16, 24 e 41, inciso VII).
- [ ] **[Produto] Proibições absolutas** (artigo 41): pontuação social, reconhecimento de emoções, vigilância contínua, perfil psicológico ou comportamental para classificar ou punir, punição baseada só em detector de texto gerado por IA.
- [ ] **[Produto] Restrições por etapa escolar:**
  - Anos iniciais, do 1º ao 5º ano (artigo 22): é proibido o aluno interagir com IA generativa ou conversacional, mesmo supervisionado. **Desligar dicas geradas por IA para essas séries.** Atividades com correção feita só pelo professor continuam possíveis.
  - Anos finais, do 6º ao 9º ano (artigo 23): IA generativa só em atividade mediada por profissional da educação; é proibido o uso "direto, autônomo, individual ou não supervisionado". **Ponto aberto para o advogado:** dicas geradas por IA enquanto o aluno treina sozinho em casa podem ser vistas como uso autônomo. Alternativas seguras: dicas vindas de um banco revisado por professores (não geradas na hora), ou dicas geradas liberadas só em atividades que o professor abriu e acompanha.
  - Ensino médio: sem restrição específica além das regras gerais.
- [ ] **[Produto] Salvaguardas de alto risco** (artigo 40, parágrafo 2º). Acompanhar erros por aluno ao longo do tempo é "perfilização acadêmica individualizada", também alto risco. Exigências: avaliação prévia de impacto, relatório de impacto à proteção de dados, supervisão humana documentada, rastreabilidade, explicação acessível, possibilidade de contestar e corrigir, monitoramento de erros e vieses.
- [ ] **[Produto] Transparência** (artigo 13): avisar alunos, professores e famílias que há IA, para que serve e quais são os limites. Rótulo visível em toda sugestão da IA ("sugestão automática, a nota é do professor").
- [ ] **[Contrato] Governança, auditoria e responsabilização do fornecedor** (artigo 5º). O glossário anexo pede, para serviços de IA em nuvem: segurança, local e regime jurídico dos dados, confidencialidade, proibição de reutilizar dados educacionais, portabilidade e saída do contrato. Também diz que, se o fornecedor não der informação suficiente para a escola classificar o risco, a escola não pode contratar. **A Brasil Atlas deve entregar à escola uma ficha pronta** com a classificação de risco de cada função.

### 2.4 Dados de alunos e treino de modelos de IA

Resumo das três fontes: não treinar nada com dados de alunos menores. Isso inclui fotos dos cadernos, respostas, erros e comentários dos professores. Se no futuro a empresa quiser melhorar o corretor, as saídas possíveis, todas a validar com o advogado, são: resoluções escritas pela própria equipe ou por adultos contratados; dados de alunos maiores de 18 anos com autorização específica; ou dados totalmente anonimizados (de forma que não seja possível voltar à pessoa, o que é difícil com caligrafia). A caligrafia nunca deve ser usada para identificar o aluno.

### 2.5 O acordo de tratamento de dados com a escola

Documento anexo ao contrato, às vezes chamado de "acordo de processamento de dados". Conteúdo mínimo sugerido, **a ser redigido ou revisado pelo advogado**:

1. Papéis: a escola é controladora e a Brasil Atlas é operadora (artigos 5º, 39 e 42 da LGPD).
2. Objeto e finalidade: só treino e correção de atividades de olimpíada; proibido qualquer outro uso.
3. Tipos de dados e de titulares (seção 5.3) e a justificativa legal escolhida pela escola.
4. Instruções da escola: a Brasil Atlas só trata dados conforme o contrato e as configurações feitas pela escola no painel.
5. Proibições: sem treino de modelos, sem publicidade, sem venda ou compartilhamento, sem perfil comercial.
6. Suboperadores: lista de fornecedores (Supabase, provedor de IA, envio de e-mails), países onde ficam os dados e aviso prévio à escola antes de trocar qualquer um.
7. Transferência internacional e o mecanismo legal usado.
8. Segurança: criptografia, controle de acesso, auditoria, cópias de segurança, testes.
9. Incidentes: aviso à escola em até 24 horas, com o que se sabe; cooperação para a escola cumprir os 3 dias úteis perante a ANPD.
10. Pedidos de titulares: a Brasil Atlas encaminha à escola o que receber diretamente e executa exportação e exclusão em prazo definido (sugestão: 10 dias).
11. IA: classificação de risco por função, validação humana obrigatória da nota, registro de quem validou, canal de contestação, alinhamento com a Resolução CNE/CP nº 1/2026.
12. Prazo de guarda e fim do contrato: exportação dos dados pela escola e exclusão em prazo fixo (seção 5.4), com declaração de exclusão.
13. Auditoria: a escola pode pedir evidências (relatórios, questionário de segurança).
14. Responsabilidades e limites de responsabilidade.

## 3. Fluxo de cadastro e login recomendado

### 3.1 Entrada da escola

1. A Brasil Atlas cria a escola no sistema depois do contrato assinado (sem autocadastro de escola, para evitar escolas falsas) e convida o **administrador da escola** por e-mail.
2. O administrador aceita os termos e o acordo de tratamento de dados, informa o encarregado de dados da escola e escolhe as configurações: quais formas de login os alunos usam, se haverá acesso para responsáveis, se o consentimento dos responsáveis será pedido pelo sistema.
3. O administrador cria as **turmas** (nome, série, ano letivo) ou envia uma **planilha da secretaria** com alunos e turmas.
4. O administrador convida os **professores** por e-mail e os associa às turmas.

### 3.2 Entrada dos alunos: duas formas

- **Planilha enviada pela escola (preferida):** colunas mínimas: nome, turma, série e, opcionais, e-mail institucional e contato do responsável. O sistema gera um **código pessoal** para cada aluno e uma folha para o professor imprimir e entregar. Como a série vem da escola, o sistema já sabe se o aluno está nos anos iniciais, nos anos finais ou no ensino médio, e aplica as regras da seção 2.3 sem perguntar idade.
- **Código da turma:** o professor mostra o código da turma; o aluno entra com Google, Microsoft ou e-mail e digita o código; ele fica **pendente** até o professor aprovar, para evitar intrusos. Útil para escolas que não querem enviar planilha.

Data de nascimento: só pedir se a escola for usar consentimento para menores de 12 anos. Para o resto, a série basta (minimização de dados).

### 3.3 Formas de login

| Quem | Forma recomendada | Observação |
| :--- | :--- | :--- |
| Administrador e professor | Google ou Microsoft (conta da escola), ou e-mail com link mágico | Exigir confirmação em duas etapas para administradores numa fase seguinte |
| Aluno com conta da escola | "Entrar com Google" ou "Entrar com Microsoft" | Muitas redes distribuem contas Google for Education ou Microsoft aos alunos. Em contas Google for Education de menores de 18, **o administrador de tecnologia da escola precisa liberar o aplicativo da Brasil Atlas** no console do Google, senão o aluno fica bloqueado. Na Microsoft, algumas escolas exigem que o administrador aprove o aplicativo uma vez. Incluir isso no roteiro de implantação |
| Aluno com e-mail próprio | E-mail com link mágico | Evita senha esquecida |
| Aluno sem e-mail | Código da turma + código pessoal (por exemplo, `MAT7B` e `K4P9-27QX`) | O sistema cria internamente uma conta sem e-mail real. O professor pode gerar um código novo se o aluno perder o seu. Limitar tentativas para impedir adivinhação |

Evitar login por SMS: custa caro e exige o telefone do aluno, que é dado desnecessário.

### 3.4 Responsáveis e consentimento

Como a escola é a controladora, quem decide se haverá consentimento é ela. O sistema deve oferecer:

1. **Aviso para todos os responsáveis** (sempre): texto curto, preparado pela escola com modelo da Brasil Atlas, explicando o uso de IA, quais dados, por quanto tempo e como pedir exclusão. Atende à transparência do artigo 14, parágrafo 6º, da LGPD e do artigo 13 da Resolução do CNE.
2. **Consentimento pelo sistema** (opcional, configurado pela escola; obrigatório se a escola usar consentimento como justificativa para menores de 12):
   - A escola informa o e-mail do responsável na planilha (nunca o aluno).
   - O responsável recebe um link, confirma um código enviado ao mesmo contato, lê o texto e marca "concordo", ou "não concordo".
   - O sistema guarda quem, quando, qual versão do texto e por qual canal. Pode ser revogado a qualquer momento.
   - Enquanto não houver consentimento, o aluno fica bloqueado nas funções que dependem dele, e a escola é avisada.
   - Alternativa em papel: a escola coleta a assinatura e o professor marca "consentimento em papel arquivado pela escola" no sistema.
3. **Acesso do responsável** (opcional): o mesmo link dá acesso somente leitura ao andamento do aluno (seção 2.2).

### 3.5 Papéis e o que cada um pode fazer

| Papel | Pode |
| :--- | :--- |
| Equipe Brasil Atlas (suporte) | Nada nos dados dos alunos por padrão. Acesso temporário só com pedido da escola, registrado na auditoria |
| Administrador da escola | Turmas, professores, planilha, configurações, exportar e apagar dados, ver auditoria da escola |
| Coordenador (opcional) | Ver todas as turmas da escola, sem alterar configurações |
| Professor | Suas turmas: alunos, listas, correções, notas, dicas |
| Aluno | Suas próprias entregas, correções validadas e dicas |
| Responsável | Somente leitura dos dados do próprio filho ou filha |

## 4. Comparação de soluções de login

"Usuário ativo por mês" é quem entrou pelo menos uma vez no mês. Para referência: 50 escolas com 300 alunos cada dão cerca de 15 mil usuários ativos.

| Critério | Supabase Auth | Better Auth (biblioteca própria) | Clerk | Auth0 | Firebase Auth | Cloudflare Access |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Custo | Grátis até 50 mil ativos/mês; no Pro (US$ 25/mês) 100 mil inclusos, depois US$ 0,00325 por ativo | Grátis (código aberto); paga só o banco e a hospedagem | Grátis até 50 mil "usuários retidos" (quem volta 24 horas depois de criar a conta); depois US$ 0,02 cada; Pro US$ 25/mês | Grátis até 25 mil ativos e só 5 organizações; plano para empresas a partir de US$ 150/mês para 500 ativos | Grátis até 50 mil ativos; depois tabela do Google Cloud | Feito para funcionários; cobra por usuário |
| Google (inclusive Google for Education) | Sim | Sim | Sim | Sim | Sim | Sim |
| Microsoft | Sim | Sim | Sim (confirmar na documentação) | Sim | Sim | Sim |
| Link mágico | Sim | Sim (extensão) | Sim | Sim | Sim | Não se aplica |
| Aluno sem e-mail (código) | Possível com função própria no servidor | Possível (extensão de nome de usuário, ou função própria) | Possível, com mais esforço | Possível, com mais esforço | Possível com função própria | Não |
| Escolas como organizações, com papéis | Feito no nosso banco (seção 5); simples com Postgres | Extensão de organizações pronta, com papéis, convites e times (turmas) | Pronto: 100 organizações grátis, depois US$ 1 cada; papéis personalizados pedem complemento de US$ 100/mês | Pronto nos planos para empresas | Feito à mão | Não |
| Login único da escola por protocolo corporativo (para redes grandes) | US$ 0,015 por ativo, 50 inclusos | Extensão pronta, grátis | 1 conexão inclusa, depois US$ 75/mês cada | 3 a 5 conexões nos planos para empresas | 50 ativos grátis, depois pago | Sim |
| Dados no Brasil | Sim, região São Paulo | Onde estiver o banco | Não informado na página de preços | Contratos maiores | Configurável | Não se aplica |
| Integra com a segurança por linha do banco | Nativo | Exige montar | Exige montar | Exige montar | Não (outro tipo de banco) | Não |

**Conclusão:**

- **Supabase Auth (recomendado):** já faz parte da base escolhida no documento 01, guarda as contas em São Paulo junto com os dados e conversa direto com a segurança por linha do banco. O código pessoal do aluno é uma função pequena no servidor. Custo de contas praticamente zero no tamanho atual.
- **Better Auth:** a melhor alternativa se um dia a empresa sair do Supabase. Tem organizações, convites, turmas e login único prontos e é grátis, mas a equipe passa a cuidar de segurança de sessões e atualizações.
- **Clerk e Auth0:** bons produtos, porém mais caros no modelo de escolas como organizações, com dados fora do Brasil por padrão e um segundo lugar onde ficam dados de menores.
- **Firebase Auth:** só faz sentido com o resto do Firebase, que foi descartado no documento 01.
- **Cloudflare Access:** serve para proteger ferramentas internas da equipe (por exemplo, um painel de suporte), não para alunos.

## 5. Modelo de dados proposto

### 5.1 Tabelas

Todas as tabelas com dados de escola levam `escola_id`, mesmo quando daria para descobrir a escola por outra tabela. Isso deixa a regra de isolamento simples e rápida.

| Tabela | Campos principais | Observação |
| :--- | :--- | :--- |
| `escolas` | id, nome, tipo (pública ou privada), rede, configurações, prazo de guarda, situação do contrato | |
| `pessoas` | id, id da conta de login (pode ser vazio para aluno ainda sem login), nome de exibição | Uma pessoa pode estar em mais de uma escola |
| `membros_escola` | escola_id, pessoa_id, papel (administrador, coordenador, professor, aluno) | Papel na escola |
| `turmas` | id, escola_id, nome, série, etapa (anos iniciais, anos finais, ensino médio), ano letivo, código da turma | A etapa liga ou desliga funções de IA |
| `membros_turma` | turma_id, escola_id, pessoa_id, papel (professor ou aluno), situação (pendente ou ativo) | |
| `codigos_aluno` | pessoa_id, escola_id, resumo criptográfico do código, criado em, revogado em | Nunca guardar o código em texto puro |
| `responsaveis` | id, escola_id, nome, contato (criptografado) | |
| `aluno_responsavel` | aluno_id, responsavel_id, escola_id | |
| `consentimentos` | id, escola_id, aluno_id, responsavel_id, finalidade, versão do texto, resultado, canal, data, data de revogação | Nunca apagar uma linha: revogação é nova informação |
| `listas` | id, escola_id, turma_id, autor, título, dicas permitidas (sim ou não), prazo | "Lista" ou "atividade" |
| `questoes` | id, lista_id, escola_id, enunciado, resolução de referência | |
| `entregas` | id, escola_id, questao_id, aluno_id, foto (caminho no armazenamento), enviada em, situação (aguardando IA, aguardando professor, validada) | |
| `linhas_entrega` | id, entrega_id, escola_id, ordem, texto reconhecido, posição na foto | |
| `erros` | id, linha_id, escola_id, tipo, explicação, origem (IA ou professor), aceito pelo professor (sim, não, pendente) | Sugestão da IA nunca vale sem o professor |
| `dicas` | id, escola_id, entrega_id ou questao_id, texto, origem (banco revisado ou IA), mostrada em | Registrar tudo que a IA mostrou ao aluno |
| `avaliacoes_professor` | id, entrega_id, escola_id, professor_id, nota, comentário, leu a resolução inteira (confirmado), validado em, versão da sugestão da IA | Prova da validação humana exigida pelo CNE |
| `contestacoes` | id, avaliacao_id, escola_id, aluno_id, motivo, resposta, situação | Canal de contestação |
| `auditoria` | id, escola_id, quem, papel, ação, tabela, id do registro, quando, de onde | Só inserção (seção 5.3) |
| `pedidos_titular` | id, escola_id, titular, tipo (acesso, correção, exclusão, exportação), recebido em, concluído em | |

### 5.2 Isolamento entre escolas

Camada principal: **segurança por linha do Postgres** (no Supabase, "row level security"), ligada em todas as tabelas.

- Uma função no banco, `minhas_escolas(papel)`, devolve as escolas em que a pessoa logada tem aquele papel. Cada tabela recebe regras do tipo "só enxerga linhas cuja `escola_id` está em `minhas_escolas()`". Por cima disso: professor só vê turmas em `membros_turma` e aluno só vê as próprias entregas.
- Gravações sensíveis (nota final, exclusão de aluno, importação de planilha, login por código) passam por funções no servidor que conferem permissão de novo e escrevem na auditoria.
- A chave de serviço do Supabase, que ignora todas as regras, fica só no servidor e nunca no navegador ou no aplicativo.
- Índice em `escola_id` em todas as tabelas, para as regras não deixarem o sistema lento.
- Fotos no armazenamento em pastas `escola_id/turma_id/entrega_id`, com regra equivalente. Os links das fotos expiram em minutos.
- **Testes automáticos de isolamento:** criar duas escolas de teste e provar, a cada mudança no código, que um professor da escola A não lê nada da escola B. É o teste mais importante do sistema.

### 5.3 Registro de auditoria

- Registrar: login, falha de login, importação de planilha, mudança de papel, validação de nota, visualização de foto por adulto, exportação, exclusão, acesso de suporte da Brasil Atlas.
- Não registrar o conteúdo (fotos, respostas), só quem fez o quê, quando e de onde.
- A tabela só aceita inserções: ninguém, nem o administrador, consegue editar ou apagar.
- Registros de acesso guardados por pelo menos 6 meses, como exige o Marco Civil da Internet (Lei 12.965/2014, artigo 15) para empresas que oferecem aplicações na internet.

### 5.4 Guarda e exclusão de dados

Sugestão inicial, a confirmar com a escola e o advogado:

| Dado | Prazo sugerido |
| :--- | :--- |
| Fotos das entregas | Até o fim do ano letivo seguinte, ou menos se a escola quiser |
| Texto reconhecido, erros, dicas, notas validadas | Enquanto durar o contrato. A escola pode exportar a qualquer momento |
| Registros de acesso e auditoria | 6 meses no mínimo (registros de acesso); auditoria de notas e consentimentos por 5 anos, para defesa em eventual processo |
| Consentimentos | Enquanto durar o tratamento, mais 5 anos |
| Fim do contrato | 60 dias para a escola exportar; depois exclusão total e declaração escrita. As cópias de segurança expiram em até 30 dias |
| Pedido de exclusão de um aluno | Executado em até 10 dias depois do pedido da escola. Apaga fotos e dados pessoais; mantém só o registro de auditoria de que houve exclusão |

Pelo artigo 16 da LGPD, dados podem ser mantidos depois do fim do tratamento para cumprir obrigação legal ou se forem anonimizados para uso exclusivo do controlador (aqui, a escola, não a Brasil Atlas).

## 6. Pendências para o dono decidir

1. **Contratar um advogado** para redigir ou revisar contrato, acordo de tratamento de dados, termos de uso, política de privacidade e os textos para responsáveis. Esta é a pendência que trava todas as outras.
2. **Quem será o encarregado de dados** da Brasil Atlas (pode ser um dos sócios no início).
3. **Dicas por IA para o 6º ao 9º ano:** banco de dicas revisado (mais seguro, mais trabalho) ou dicas geradas só em atividades abertas pelo professor? E aceitar ou não alunos dos anos iniciais (1º ao 5º ano), que não podem usar a IA.
4. **Consentimento dos responsáveis:** oferecer o fluxo digital desde o início ou começar só com o aviso e o papel arquivado pela escola?
5. **Acesso do responsável** (somente leitura): construir no lançamento ou depois?
6. **Fornecedor de IA:** qual será usado, se trata os dados fora do Brasil e se oferece garantia contratual de não treinar e não reter dados. Isso precisa constar na lista de suboperadores.
7. **Prazos de guarda** da seção 5.4: aceitar a sugestão ou ajustar.
8. **Ranking entre alunos:** existirá? Se sim, desligado por padrão e só dentro da turma.
9. **Confirmar a região** do projeto Supabase (pendência já registrada no documento 01).
10. **Roteiro de implantação para a área de tecnologia da escola:** liberar o aplicativo no console do Google ou da Microsoft para alunos menores de 18.

## 7. Fontes

Páginas lidas nesta pesquisa:

- Lei 15.211/2025, ECA Digital, texto oficial: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15211.htm
- Lei 13.709/2018, LGPD, texto oficial: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm
- Resolução CNE/CP nº 1, de 11 de novembro de 2026, texto integral (cópia em PDF mantida pela Associação Brasileira de Mantenedoras de Ensino Superior): https://abmes.org.br/arquivos/legislacoes/legislacoes-2026-11-12-369a065e.pdf
- Reportagem sobre as diretrizes do CNE: https://canaltech.com.br/inteligencia-artificial/o-que-muda-com-nova-regra-do-governo-que-proibe-ia-de-corrigir-redacoes-e-provas/
- Agência Gov, regras do ECA Digital: https://agenciagov.ebc.com.br/noticias/202608/eca-digital-conheca-as-regras-de-protecao-de-criancas-e-adolescentes-no-ambiente-online
- Data Privacy Brasil, análise do Decreto 12.880/2026 e das orientações da ANPD sobre verificação de idade: https://www.dataprivacybr.org/wp-content/uploads/2026/03/DPBR_20260324_Analise-dos-atos-normativos-de-implementacao-do-ECA-Digital.pdf
- Preços do Supabase: https://supabase.com/pricing
- Preços do Clerk: https://clerk.com/pricing
- Preços do Auth0: https://auth0.com/pricing
- Preços do Firebase: https://firebase.google.com/pricing
- Better Auth, organizações: https://www.better-auth.com/docs/plugins/organization
- Better Auth, login único: https://www.better-auth.com/docs/plugins/sso
- Better Auth, nome de usuário: https://www.better-auth.com/docs/plugins/username
- Cloudflare Zero Trust (Access): https://www.cloudflare.com/plans/zero-trust-services/

Vistas apenas pelo resumo da busca (não abertas por inteiro):

- Entrada em vigor do ECA Digital (Agência Senado): https://www12.senado.leg.br/noticias/materias/2026/03/17/eca-digital-para-protecao-on-line-de-criancas-e-adolescentes-entra-em-vigor
- Decreto 12.880/2026: https://www2.camara.leg.br/legin/fed/decret/2026/decreto-12880-18-marco-2026-798813-publicacaooriginal-178481-pe.html
- ANPD, orientações preliminares sobre aferição de idade: https://www.gov.br/anpd/pt-br/assuntos/eca-digital/mecanismos-confiaveis-de-afericao-de-idade-orientacoes-preliminares.pdf
- Enunciado CD/ANPD nº 1/2023 sobre dados de crianças e adolescentes (resumo de escritório): https://www.mayerbrown.com/pt/insights/publications/2023/05/brazilian-anpd-publishes-statement-on-youth-data-processing
- Resolução CD/ANPD nº 15/2024 sobre comunicação de incidentes: https://www.mattosfilho.com.br/unico/regulamento-incidente-seguranca/
- Google Workspace for Education, aplicativos de terceiros para menores de 18: https://support.google.com/a/answer/13288950

Não verificados diretamente e citados de conhecimento prévio, para o advogado confirmar: Resolução CD/ANPD nº 2/2022 (agentes de pequeno porte), Resolução CD/ANPD nº 19/2024 (transferência internacional), artigo 15 do Marco Civil da Internet (guarda de registros por 6 meses) e o preço do Google Identity Platform acima de 50 mil usuários.
