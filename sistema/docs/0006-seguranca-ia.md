# 0006. Segurança das rotas de inteligência artificial no site

Data: 9 de dezembro de 2026. Situação: aceita.

Este registro descreve a proteção das rotas de inteligência artificial publicadas nas funções da Cloudflare Pages (`/v1/caderno/leitura`, `/v1/caderno/pagina`, `/v1/caderno/dica-teste` e `/v1/provas/modelo`), os limites de custo e o que precisa ser configurado na Cloudflare antes de publicar.

## Contexto

As chaves da Anthropic e da OpenRouter ficam no servidor das funções da Cloudflare Pages. Sem proteção, qualquer pessoa poderia chamar essas rotas de fora do site, enviar corpos gigantes ou gastar o crédito da conta em poucos minutos. Ao mesmo tempo, a vitrine publicada em `brasilatlas.org` hoje deixa o caderno aberto sem conta de entrada, então o bloqueio total por sessão desligaria a leitura de letra no site atual.

## Decisão

1. **Dois modos de acesso no caderno:**
   - **Modo fechado (padrão, sem `IA_ABERTA`):** todas as rotas exigem sessão válida (cookie de sessão conferido no servidor principal ou token de sessão assinado do Supabase conferido pela lista de chaves públicas, com validação de público, emissor e identificador de chave).
   - **Modo aberto (`IA_ABERTA=1`):** apenas as rotas do caderno (`leitura`, `pagina` e `dica-teste`) aceitam visitantes sem sessão. O visitante é identificado pelo resumo criptográfico (SHA-256) do endereço de rede com um sal fixo, nunca pelo endereço em claro. Pedidos sem cabeçalho de origem nem endereço de referência do próprio site recebem resposta 403.
   - **Pré-correção de provas (`/v1/provas/modelo`):** exige sempre sessão de professor ou direção, mesmo com `IA_ABERTA=1`, e aceita apenas os campos fixos da prova (`etapa`, `questao`, `enunciado`, `gabarito`, `resolucao`, `imagens`).
2. **Cotas diárias e teto global em dólar:**
   - Cada pessoa autenticada (ou cada endereço de rede resumido, no modo aberto) tem um limite diário por rota. Ao passar do limite, a rota responde 429.
   - Todas as rotas somam o gasto estimado em dólar no contador diário compartilhado — incluindo leitura de linha e foto de página. Quando um provedor não devolve a contagem de tokens, o sistema estima 1.600 tokens de entrada por imagem mais caracteres de texto divididos por 3, marcando `estimado: true` nos registros. Ao atingir o teto global diário, as rotas respondem 503 até o dia seguinte (horário mundial coordenado).
3. **Privacidade de alunos menores e registros limpos:**
   - Chamadas pela OpenRouter enviam sempre recusa de coleta de dados (`data_collection: "deny"`) e bloqueiam modelos gratuitos (`:free`), Nemotron e DeepInfra.
   - O tamanho do corpo de cada pedido é lido em blocos e interrompido ao passar do limite (resposta 413), sem confiar no cabeçalho enviado pelo cliente.
   - Os registros guardam apenas metadados da chamada (rota, modelo, tempo em milissegundos, tokens, custo e código de resposta), sem texto do aluno, imagem, endereço de rede em claro ou chaves.

## Variáveis de ambiente

| Variável | Padrão | Para que serve |
| --- | --- | --- |
| `IA_ABERTA` | desligada | Com `1`, libera as rotas do caderno sem conta de entrada (usando cotas anônimas por endereço de rede resumido). Nunca abre a rota de provas. |
| `SAL_COTA` | sal fixo no código | Texto secreto somado ao endereço de rede antes do resumo criptográfico das cotas anônimas. |
| `TETO_DIARIO_USD` | `3` | Teto diário global em dólar somado entre todas as rotas; ao atingir, responde 503. |
| `COTA_LEITURA` | `300` | Limite diário de leituras de linha por pessoa autenticada. |
| `COTA_PAGINA` | `20` | Limite diário de fotos de página inteira por pessoa autenticada. |
| `COTA_DICA` | `60` | Limite diário de dicas geradas por pessoa autenticada. |
| `COTA_PROVAS` | `30` | Limite diário de chamadas de pré-correção de provas por professor ou direção. |
| `COTA_ANONIMA_LEITURA` | `120` | Limite diário de leituras de linha por endereço de rede no modo aberto. |
| `COTA_ANONIMA_PAGINA` | `8` | Limite diário de fotos de página inteira por endereço de rede no modo aberto. |
| `COTA_ANONIMA_DICA` | `30` | Limite diário de dicas geradas por endereço de rede no modo aberto. |
| `ORIGENS_PERMITIDAS` | vazio | Origens extras aceitas além do próprio endereço do site, separadas por vírgula. |
| `API_ORIGEM` | vazio | Endereço do servidor principal usado para conferir cookies de sessão. |
| `SEGREDO_REPASSE` | vazio | Segredo compartilhado com o servidor principal na conferência de cookie. |
| `SUPABASE_JWKS_URL` | vazio | Endereço da lista pública de chaves do Supabase para validar tokens de sessão. |
| `SUPABASE_JWT_AUD` | `authenticated` | Valor exigido no campo de público (`aud`) do token do Supabase. |
| `SUPABASE_JWT_ISS` | vazio | Valor exigido no campo de emissor (`iss`) do token do Supabase, quando configurado. |
| `SENHA_PROVAS` | vazio | Senha adicional exigida no cabeçalho `x-senha` para usar a pré-correção de provas. |
| `ANTHROPIC_API_KEY` | vazio | Chave secreta da Anthropic (primeiro motor da cadeia, quando presente). |
| `OPENROUTER_KEY` | vazio | Chave secreta da OpenRouter (usada apenas com modelos pagos e recusa de coleta de dados). |
| `IA_CLAUDE_MODELO` | `claude-haiku-5-5` | Modelo da Anthropic usado no caderno. |
| `IA_MODELO` | `qwen/qwen3.6-35b-a3b` | Modelo principal pago na OpenRouter para o caderno. |
| `IA_MODELO_RESERVA` | vazio | Segundo modelo pago opcional na OpenRouter para o caderno (modelos `:free` são recusados). |
| `PROVAS_CLAUDE_MODELO` | `claude-haiku-5-5` | Modelo da Anthropic usado na pré-correção de provas. |
| `PROVAS_MODELO` | `qwen/qwen3.6-35b-a3b` | Modelo pago na OpenRouter usado na pré-correção de provas. |

## O que a dona do projeto precisa configurar na Cloudflare

1. No painel da Cloudflare, abra **Storage & Databases > KV (armazenamento chave-valor)** e crie um espaço chamado `IA_COTAS`.
2. Abra o projeto **Workers & Pages > `brasilatlas` > Settings > Bindings** e vincule o espaço criado com o nome de variável `IA_COTAS` (em produção e, se desejar, em pré-visualização). Sem esse vínculo, as cotas ficam apenas na memória temporária de cada instância da função.
3. Enquanto o site continuar publicado como vitrine aberta sem servidor de login, defina em **Settings > Environment variables**:
   - `IA_ABERTA` = `1`
   - `SAL_COTA` = uma frase aleatória longa marcada como segredo
   - `TETO_DIARIO_USD` = valor diário máximo desejado (por exemplo, `3`)
4. Quando o servidor de contas estiver no ar, remova `IA_ABERTA` (ou troque para `0`) e configure `API_ORIGEM` e `SEGREDO_REPASSE` (ou `SUPABASE_JWKS_URL` e `SUPABASE_JWT_ISS`).

## O que muda para o aluno

- No uso normal do caderno dentro de `brasilatlas.org`, nada muda na tela: o aluno continua escrevendo com a caneta, tirando foto da folha e pedindo dicas normalmente.
- Se atingir o limite diário do seu aparelho ou conta (resposta 429), o caderno avisa e permite continuar digitando as linhas no teclado; a conferência algébrica continua rodando no próprio aparelho, sem depender do servidor.
- Se o site atingir o teto global diário de custo (resposta 503), a leitura automática de letra e a dica gerada pausam até o dia seguinte, e o caderno segue funcionando com digitação manual e dicas prontas.
- Nenhuma linha ou foto enviada pelo aluno é gravada nos registros do servidor nem enviada a provedores que treinam modelos com esses dados.
