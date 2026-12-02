---
name: token-economy
description: >-
  Context compression, surgical file reading, terminal output pruning, and codebase atlas
  navigation (Headroom + Cartographer). Activate throughout development to minimize token
  consumption while keeping reasoning fast and accurate.
---

# Token Economy — Compressão de Contexto & Atlas de Código

Aplica os protocolos **Headroom** (economia de janela de contexto) e **Cartographer** (navegação guiada por mapa) em todos os prompts do projeto **Recursos Humanos**.

## 1. Navegação Guiada por Mapa (`docs/CODEBASE_MAP.md`)
- Consulte [`docs/CODEBASE_MAP.md`](../../../docs/CODEBASE_MAP.md) antes de fazer buscas amplas no código.
- Sempre atualize `docs/CODEBASE_MAP.md` ao criar novos módulos, rotas de API ou tabelas no SQLite.

## 2. Zero Releitura de PDFs Pesados
- Nunca releia integralmente os 4 PDFs da raiz (`lc44.pdf`, `SAPL - Câmara Municipal de Itapoá.pdf`, `Recibo MENSAL de Pagamentos 11 2026.pdf`, `Resumo Geral MENSAL 11 2026.pdf`): consulte primeiro [`.agents/memory/PAYROLL_RULES_SPEC.md`](../../memory/PAYROLL_RULES_SPEC.md).
- Use `read_file` com `StartLine` e `EndLine` para leituras cirúrgicas de código.

## 3. Contenção de Saída de Terminal
- Filtre comandos verbosos (`npm install`, `npm run build`, deploys SSH) com `--silent` ou `| tail -n 35` quando precisar apenas validar sucesso ou inspecionar o erro final.

## 4. Edições Atômicas e Respostas Diretas
- Prefira `edit_file` pontual em vez de reescrever arquivos grandes com `write_file`.
- Referencie arquivos modificados com links clicáveis e resumos objetivos sem duplicar blocos extensos de código no chat.
