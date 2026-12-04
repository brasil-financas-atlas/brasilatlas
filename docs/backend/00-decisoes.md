# Sistema próprio da Brasil Atlas: decisões e próximos passos

Resumo de 4 de dezembro de 2026. Junta as conclusões dos relatórios desta pasta, o que o dono já decidiu e o que ainda falta decidir. Os detalhes, números e fontes estão em cada relatório.

| Documento | Assunto | Situação |
| :--- | :--- | :--- |
| `01-plataforma.md` | Comparação que recomendava o Supabase | Substituído: o dono preferiu um sistema próprio |
| `02-correcao-com-ia.md` | Como o corretor lê, confere e dá dicas | Vale, com a fila trocada (nota no topo) |
| `03-contas-e-lei.md` | Contas, permissões e o que a lei exige | Vale, com o login trocado (nota no topo) |
| `04-skills.md` | Skills de programação analisadas com o verificador da NVIDIA | Vale |
| `05-infraestrutura-propria.md` | Onde o sistema roda, custos e crescimento | Vale |
| `06-aplicacao-propria.md` | Como o sistema é construído e o plano em fases | Vale |

## Já decidido pelo dono

1. **Sistema próprio, de alto padrão, sem serviço pronto de terceiros no centro.** Código nosso, peças abertas e portáveis (contêineres, Postgres comum, armazenamento compatível com S3), para poder trocar de nuvem sem reescrever.
2. **A marca não fica vinculada à BRHSIC.** O site só menciona que fizemos a plataforma deles.
3. **Prioridades do sistema:** contas e escolas, correção com inteligência artificial e painel do professor. Conteúdo e simulados vêm depois.
4. **Máquina do fundador:** placa de jogos de até 32 gigabytes. No piloto, as dicas vêm do Nemotron Nano ajustado pela equipe (o Super de 120 bilhões de parâmetros não roda nessa máquina).
5. **Público do piloto:** ensino médio e do 6º ao 9º ano. Para o 6º ao 9º, dicas só em atividades abertas pelo professor, como exige a Resolução do Conselho Nacional de Educação de 11 de novembro de 2026. Turmas do 1º ao 5º ano não usam a inteligência artificial.
6. **Dados de treino do modelo:** só dados públicos ou produzidos pela equipe; nenhum material de aluno menor.

## O desenho recomendado

```
 Navegador do aluno ou professor (aplicativo web instalável, caneta no tablet)
        |  site e aplicativo servidos pela Cloudflare
        v
 Nosso servidor (TypeScript, Hono)  ---- login: Better Auth, dentro do servidor
        |            |
        |            +--> Fotos: armazenamento S3 em São Paulo (apagadas após 90 dias)
        v
 PostgreSQL em São Paulo (dados, segurança por linha por escola, filas)
        ^
        |  tarefas buscadas pelo nosso servidor, por conexão segura de saída
 Trabalhador de correção (Python: leitura da letra e verificador SymPy)
 Trabalhador de dicas (Nemotron Nano no computador do fundador; reserva hospedada)
```

| Camada | Escolha | Por quê |
| :--- | :--- | :--- |
| Linguagem | TypeScript no servidor e no aplicativo; Python só na correção | Uma linguagem para quase tudo; Python onde a matemática e o modelo pedem |
| Servidor | Hono sobre Node.js | Leve, moderno, gera a descrição da interface (OpenAPI) a partir das mesmas regras de validação |
| Banco | PostgreSQL comum, com segurança por linha forçada em toda tabela | O próprio banco impede uma escola de ver dados de outra; testes automáticos provam isso |
| Acesso ao banco | Kysely e migrações em SQL puro (dbmate) | Consultas com tipos conferidos, sem esconder o SQL |
| Login | Better Auth (biblioteca aberta) dentro do nosso servidor | Google, Microsoft, link por e-mail, organizações; tabelas no nosso banco. Mais o módulo nosso de código da turma |
| Filas | pg-boss para tarefas internas; fila de correção dentro do Postgres (pgmq instalado como SQL puro, ou tabela própria) | Sem Redis nem fila de nuvem; tudo no mesmo banco. Os trabalhadores Python buscam tarefas pelo nosso servidor e nunca tocam no banco |
| Tempo real | Server-Sent Events (avisos do servidor para a tela) | Simples e suficiente para "sua correção ficou pronta" |
| Aplicativo web | React com Vite, instalável no tablet, caneta com Pointer Events e perfect-freehand | Rascunho salvo no aparelho; envia quando a conexão volta |
| Nuvem | AWS em São Paulo: contêineres no ECS Fargate, Postgres no RDS, fotos no S3, e-mail no SES | Única grande nuvem com todas as peças dentro do Brasil |
| Começo barato | Uma máquina pequena da AWS com os mesmos contêineres e o menor banco gerenciado | Cerca de US$ 80 a 105 por mês para 1 a 3 escolas; passa para o Fargate sem mudar código |
| Segunda cópia | Cópia semanal criptografada do banco na Magalu Cloud (brasileira) | Outra cópia no Brasil e uma saída pronta da AWS |
| Infraestrutura | OpenTofu (infraestrutura descrita em código) e GitHub Actions com aprovação manual para produção | Ambientes de teste e de produção iguais e reproduzíveis |
| Padrão de segurança | OWASP ASVS 5.0 nível 2 (lista internacional de verificação de segurança de aplicações) e teste de invasão externo antes da primeira escola | Dados de menores pedem o nível de um produto sério |

## Custos estimados

| Fase | Custo por mês | Observação |
| :--- | :--- | :--- |
| Piloto, 1 a 3 escolas (variante barata) | US$ 80 a 105 | Mais o leitor de letra (cerca de US$ 2 a cada mil correções) |
| 1 escola, desenho completo com ambiente de testes | US$ 220 a 260 | |
| 50 escolas (15 mil alunos) | US$ 800 a 1.000 | Cerca de US$ 0,06 por aluno por mês |
| Servidor de placa de vídeo alugado | cerca de US$ 600 | Só compensa perto de 150 mil correções por mês |

Créditos para startups (AWS Activate e Google for Startups) podem cobrir o primeiro ano. Perguntar à Brazil Conference se ela tem código de parceiro: isso pode decidir entre AWS e Google.

## Esforço

De 28 a 41 pessoa-semanas até o painel do professor, ou 6 a 9 meses com 2 ou 3 estudantes em meio período (fases e entregas em `06-aplicacao-propria.md`, seção 8).

## Pendências para o dono

1. **Advogado de proteção de dados e direito educacional**, antes de assinar com a primeira escola. É a pendência que trava as outras.
2. **Nuvem:** AWS (recomendada) ou Google Cloud, conforme os créditos que a empresa conseguir.
3. **Começar pela variante barata** no piloto ou já pelo desenho completo.
4. **Leitor de letra no piloto:** Mathpix (serviço pago, fora do Brasil) ou só o modelo aberto testado por nós. Se Mathpix, confirmar onde guarda as fotos e se não treina com elas.
5. **Prazo de guarda das fotos:** 90 dias (sugerido) ou mais.
6. **Quem cuida das atualizações de segurança** (a Better Auth exige aplicar correções em até 72 horas).
7. **Cadastro do aplicativo no Google e na Microsoft** e o roteiro para a área de tecnologia das escolas liberar o login de alunos menores.
8. **Encarregado de dados da empresa** (pode ser um dos sócios no início).
