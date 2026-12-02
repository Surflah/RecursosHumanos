---
name: clean-architecture
description: >-
  Modular Next.js 15 + TypeScript + SQLite (node:sqlite WAL) architecture, pure cent-exact payroll
  engine, scrypt + JWT HttpOnly authentication, AuditLog trail, and VPS deploy standards for
  Recursos Humanos. Activate when building backend APIs, database schema, auth, or VPS deployment.
---

# Clean Architecture & Infraestrutura — Recursos Humanos

## 1. Stack Tecnológica (Padrão VPS Câmara de Itapoá)
- **Fullstack**: **Next.js 15 (App Router)** + **React 19** + **TypeScript estrito** (mesmo ecossistema leve e comprovado dos demais sistemas na VPS `177.153.60.71`).
- **Banco de Dados**: **SQLite nativo (`node:sqlite` com `PRAGMA journal_mode = WAL` e `foreign_keys = ON`)** em `data/rh-folha.db` — zero dependências nativas C++ externas, transações ACID instantâneas para cálculo de folha inteira e backup em arquivo único.
- **Autenticação & Segurança**: Hash `scryptSync` + `timingSafeEqual` (`node:crypto`) + cookie `HttpOnly` assinado `HS256` (`jose`, `SameSite=Lax`, `Secure` em produção) validado em `src/middleware.ts`.
- **Exportação Oficial**: Geração de Holerites Individuais e Resumo Geral Mensal em HTML de impressão vetorial A4 / PDF (`pdf-lib`) e exportação CSV/Excel para contabilidade.

## 2. Organização Modular (Pronta para Férias e 13º Salário)
```text
src/
├── core/
│   ├── types.ts               # Contratos TypeScript (Servidor, Padrão, Verba, Competência, Holerite)
│   ├── payroll-engine.ts      # Motor puro e determinístico de cálculo da folha (testável contra 11/2026)
│   └── seed-2026.ts           # Dados iniciais oficiais da Câmara (Padrões LC 219/2026, INSS/IRRF 2026, quadro)
├── lib/
│   ├── session-token.ts       # JWT Edge-compatible (jose)
│   ├── password.ts            # Hash e verificação scrypt
│   └── formatters.ts          # Moeda BRL, competência MM/AAAA, CPF, datas pt-BR
├── services/
│   ├── db.ts                  # SQLite WAL + migrações idempotentes + seed seguro
│   ├── payroll-service.ts     # Fechamento/reabertura de competência, avanço de anuênio/parcelas, auditoria
│   └── audit.ts               # Trilha de auditoria de alterações salariais e parâmetros
├── app/
│   ├── login/page.tsx         # Login institucional
│   ├── (protected)/           # Shell autenticado (Dashboard, Folha Mensal, Servidores/Vereadores, Padrões & Carreira, Configurações de Verbas/Tabelas, Relatórios/Holerites)
│   └── api/                   # Rotas REST organizadas por domínio
└── components/                # Componentes UI modulares
```
