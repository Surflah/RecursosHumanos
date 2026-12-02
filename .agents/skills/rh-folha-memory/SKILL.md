---
name: rh-folha-memory
description: >-
  Exclusive persistent cross-session memory skill for the Recursos Humanos & Folha de Pagamento
  system of Câmara Municipal de Itapoá. Activate at the start of every session or prompt to load
  project state, architectural decisions, and decoded payroll legislation, and at the end of every
  milestone to persist progress into .agents/memory/.
---

# RH-Folha-Memory — Memória Persistente Exclusiva do Projeto

Esta skill é **exclusiva deste projeto (`Recursos Humanos`)** para garantir memória contínua entre sessões e prompts, evitando releitura dos 4 PDFs de legislação/holerites (~100 páginas) e preservando o histórico de parametrizações, mudanças de regras e evolução futura (Férias e 13º Salário).

## Estrutura de Armazenamento (`.agents/memory/`)

1. [`PROJECT_STATE.md`](../../memory/PROJECT_STATE.md):
   - Resumo executivo vivo (~80 linhas máx.): fase atual, módulos ativos, URL/porta da VPS, repositório GitHub e próximos passos.
2. [`PAYROLL_RULES_SPEC.md`](../../memory/PAYROLL_RULES_SPEC.md):
   - Especificação matemática e legal completa decodificada da Resolução nº 07/2014, LC nº 44/2014, LC nº 76/2019, LC nº 219/2026 e dos 36 holerites reais de `11/2026` (conferida ao centavo).
3. [`DECISIONS.md`](../../memory/DECISIONS.md):
   - Registro histórico de decisões arquiteturais e definições do usuário (formato ADR enxuto: Data, Contexto, Decisão e Impacto).

## Protocolo Obrigatório em Todo Prompt

### 1. Na Abertura da Tarefa
1. Leia [`PROJECT_STATE.md`](../../memory/PROJECT_STATE.md) e (após criado o código) [`docs/CODEBASE_MAP.md`](../../../docs/CODEBASE_MAP.md).
2. Quando mexer em verbas, alíquotas, padrões, progressão, IRRF, INSS ou IPESI, consulte [`PAYROLL_RULES_SPEC.md`](../../memory/PAYROLL_RULES_SPEC.md).
3. Consulte [`DECISIONS.md`](../../memory/DECISIONS.md) para respeitar preferências já definidas pelo usuário.

### 2. No Fechamento da Tarefa
1. Atualize [`PROJECT_STATE.md`](../../memory/PROJECT_STATE.md) e [`docs/CODEBASE_MAP.md`](../../../docs/CODEBASE_MAP.md) refletindo rotas, tabelas e componentes criados/alterados.
2. Registre qualquer nova regra de cálculo ou mudança solicitada em [`DECISIONS.md`](../../memory/DECISIONS.md) (e ajuste `PAYROLL_RULES_SPEC.md` se uma regra de folha mudar).

### 3. Regras de Ouro
- **Isolamento Total**: Esta memória pertence exclusivamente ao sistema de RH/Folha; nunca misture estados de outros sistemas da Câmara.
- **Zero Segredos**: Jamais salve PATs do GitHub (`ghp_...`), chaves SSH, senhas em texto puro ou `JWT_SECRET` em arquivos de memória.
- **Concisão**: Mantenha `PROJECT_STATE.md` enxuto e objetivo para máxima economia de tokens.
