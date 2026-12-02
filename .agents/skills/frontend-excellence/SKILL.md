---
name: frontend-excellence
description: >-
  Institutional UI/UX design system for Recursos Humanos & Folha de Pagamento (Câmara Municipal de
  Itapoá), combining Navy/Indigo/Emerald executive aesthetics, Plus Jakarta Sans + JetBrains Mono
  tabular numbers, native <dialog> modals, :user-invalid ARIA-synced validation, and @container
  responsive payroll tables. Activate whenever building or refining any UI page or component.
---

# Frontend Excellence — Sistema de RH & Folha (Câmara de Itapoá)

Antes de implementar qualquer interface HTML/CSS/JS, aplique os padrões oficiais do **`modern-web-guidance`** consolidados abaixo.

## 1. Identidade Visual Institucional (RH & Folha)
- **Paleta Executiva (CSS Custom Properties)**:
  - Superfícies: `--bg-app: #f4f7fb` | `--bg-surface: #ffffff` | `--bg-sidebar: #071326` | `--bg-sidebar-hover: #0f2342`
  - Marca & Acento RH: `--brand-600: #2563eb` | `--brand-700: #1d4ed8` | `--emerald-600: #059669` (Proventos/Líquido) | `--rose-600: #e11d48` (Descontos) | `--amber-600: #d97706` (Alertas de Anuênio/Progressão no mês)
  - Texto & Bordas: `--ink-900: #0f172a` | `--ink-600: #475569` | `--ink-400: #94a3b8` | `--border: #e2e8f0`
- **Tipografia & Precisão Numérica**:
  - `Plus Jakarta Sans` para títulos, menus, badges e textos.
  - `JetBrains Mono` com `font-variant-numeric: tabular-nums` obrigatório em todos os valores monetários (`R$`), percentuais/referências, matrículas (`604095-00`) e CPFs, garantindo alinhamento vertical perfeito nas colunas de holerite.

## 2. Padrões Obrigatórios (`modern-web-guidance`)
- **Formulário de Login (`/login`)**:
  - `<form>` semântico real, `<label for="...">` explícito, `autocomplete="username"` + `spellcheck="false"` no login/e-mail, `autocomplete="current-password"` na senha, botão `<button type="button">` de Mostrar/Ocultar senha, `required` e permissão total para colar senha.
- **Validação Pós-Interação (`:user-invalid`)**:
  - Usar `:is(:user-invalid, .user-invalid-fallback)` com ícone + mensagem textual clara (nunca apenas cor), dicas de formato *acima* do `<input>`, `aria-invalid="false"` inicial e vínculo dinâmico de `aria-describedby` apenas enquanto inválido.
- **Modais Nativos (`<dialog>`)**:
  - Abrir com `dialog.showModal()` via `ref` (sem `role="dialog"` ou `aria-modal` redundantes), `aria-labelledby` apontando para o título, `overscroll-behavior: contain` no modal e backdrop.
- **Tabelas de Folha Responsivas (`@container`)**:
  - Envolver tabelas em `.table-wrapper` (`container-type: inline-size; overflow: auto; tabindex="0"; role="region"` com `aria-labelledby`), `<thead>` e `<tbody> th` sticky no desktop, e transformação em cards empilhados com rótulos `::before` via CSS variables em `@container (width < 640px)`.
- **UX Especialista de Folha de Pagamento**:
  - Destaque automático de **Aniversariantes de Anuênio** e **Progressões do Mês** ao abrir a competência (`MM/AAAA`).
  - **Pré-visualização ao vivo do Holerite Oficial** (espelhando fielmente Vencimentos, Descontos, Base IRRF, Base Previdência e Líquido) enquanto o RH edita rubricas ou parâmetros do servidor.
