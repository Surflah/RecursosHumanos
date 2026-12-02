# Registro de Decisões Arquiteturais e de Negócio (ADR)

## ADR-001 — Memória Persistente Exclusiva e Skills Modulares
- **Data**: 2026-12-02
- **Contexto**: O usuário solicitou instalar as melhores skills para frontend, organização, manutenção de memória e economia de tokens antes de iniciar, questionando se a skill de memória deveria ser exclusiva deste projeto.
- **Decisão**: Criada a skill exclusiva `rh-folha-memory` em `.agents/skills/rh-folha-memory/SKILL.md` (separada das skills de memória de `Controle Interno`, `Comissoes`, `eventos` e `PautaOnline`), acompanhada de `rh-payroll-domain`, `frontend-excellence` (alinhada ao `modern-web-guidance`), `clean-architecture` e `token-economy`.
- **Impacto**: Isolamento total do contexto de RH/Folha, zero contaminação entre projetos e eliminação da necessidade de reler ~100 páginas de PDFs nos próximos prompts.

## ADR-002 — Stack Fullstack Padronizada na VPS (`Next.js 15 + TypeScript + node:sqlite WAL`)
- **Data**: 2026-12-02
- **Contexto**: A VPS `177.153.60.71` já hospeda os sistemas modernos da Câmara (`controleinterno`, `comissoes`, `eventos`, `pauta`, `emendas`) em Node.js/Next.js com Nginx + Certbot SSL e systemd.
- **Decisão**: Adotar **Next.js 15 (App Router) + React 19 + TypeScript + SQLite nativo (`node:sqlite` WAL)** com motor puro de cálculo centesimal (`src/core/payroll-engine.ts`), pré-populado com os 36 registros reais de `11/2026` validados ao centavo.
- **Impacto**: Deploy limpo e rápido na porta `3010`, baixíssimo consumo de RAM na VPS, backup em arquivo único e expansão imediata para Férias e 13º Salário na próxima etapa.
