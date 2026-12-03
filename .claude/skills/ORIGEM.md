# Origem das skills de revisão

Skills de terceiros copiadas para revisar o código e o design do site. Cada uma foi analisada antes com o SkillSpector, o verificador de skills da NVIDIA (versão 2.13.7, só a análise fixa, sem a etapa de inteligência artificial), em 3 de dezembro de 2026. Os alertas das que ficaram com nota acima de zero foram lidos um a um e eram falsos.

| Skill | Repositório | Versão (commit) | Licença | Nota de risco |
| :--- | :--- | :--- | :--- | :--- |
| code-review | github.com/mattpocock/skills | 58af1d7 | MIT | 0 |
| code-review-excellence | github.com/wshobson/agents | e66c24f | MIT | 0 |
| code-review-and-quality | github.com/addyosmani/agent-skills | 57d90c8 | MIT | 45 (alertas falsos) |
| web-design-guidelines | github.com/vercel-labs/agent-skills | 5a37a63 | MIT | 0 |
| web-quality-audit, core-web-vitals, best-practices, performance, seo | github.com/addyosmani/web-quality-skills | afa8da9 | MIT | 0 a 7 |
| accessibility | github.com/addyosmani/web-quality-skills | afa8da9 | MIT | 68 (alertas falsos) |
| wcag-audit-patterns | github.com/wshobson/agents | e66c24f | MIT | 10 |
| web-perf | github.com/cloudflare/skills | 47dfc2c | Apache 2.0 | 0 |
| emil-design-eng, animation-performance, review-animations | github.com/emilkowalski/skills | f2a50de | MIT | 0, 0, 43 (alertas falsos) |

Em `code-review-and-quality`, os arquivos de `references/shared/` vieram da pasta `references/` da raiz do repositório de origem, para os caminhos citados na skill funcionarem.

Antes de atualizar uma skill, rode o verificador de novo na versão nova:

```bash
skillspector scan .claude/skills/NOME --no-llm
```
