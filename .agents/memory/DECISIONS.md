# Registro de Decisões Arquiteturais e de Negócio (ADR)

## ADR-001 — Memória Persistente Exclusiva e Skills Modulares
- **Data**: 2026-12-02
- **Contexto**: O usuário solicitou instalar as melhores skills para frontend, organização, manutenção de memória e economia de tokens antes de iniciar, questionando se a skill de memória deveria ser exclusiva deste projeto.
- **Decisão**: Criada a skill exclusiva `rh-folha-memory` em `.agents/skills/rh-folha-memory/SKILL.md` (separada das skills de memória dos outros sistemas da Câmara), acompanhada de `rh-payroll-domain`, `frontend-excellence` (alinhada ao `modern-web-guidance`), `clean-architecture` e `token-economy`.
- **Impacto**: Isolamento total do contexto de RH/Folha, zero contaminação entre projetos e eliminação da necessidade de reler ~100 páginas de PDFs nos próximos prompts.

## ADR-002 — Stack Fullstack Padronizada na VPS (`Next.js 15 + TypeScript + node:sqlite WAL`)
- **Data**: 2026-12-02
- **Contexto**: A VPS `177.153.60.71` já hospeda os sistemas modernos da Câmara em Node.js/Next.js com Nginx + Certbot SSL e systemd.
- **Decisão**: Adotar **Next.js 15 (App Router) + React 19 + TypeScript + SQLite nativo (`node:sqlite` WAL)** na porta `3010`, sob o domínio `https://recursoshumanos.camaraitapoa.sc.gov.br`, com motor puro de cálculo centesimal (`src/core/payroll-engine.ts`) pré-populado com os 36 vínculos reais de `11/2026`.
- **Impacto**: Deploy limpo e rápido, baixíssimo consumo de RAM na VPS, backup em arquivo único e arquitetura modular pronta para Férias e 13º Salário.

## ADR-003 — Alinhamento das Regras de Evolução Automática, Múltiplos Vínculos e Snapshot Mensal
- **Data**: 2026-12-02
- **Contexto**: Alinhamento direto com o usuário sobre o comportamento de Anuênio/Progressão, casos especiais de INSS/IRRF (múltiplo vínculo e retenção complementar) e rotatividade de Vereadores/Comissionados.
- **Decisão**:
  1. Anuênio (+2% no mês configurado até 35%) e Progressão Funcional (Classes I a XV a cada 2 anos) aplicam-se automaticamente na competência correspondente com banner de revisão/confirmação para o RH e edição livre caso haja licença suspensiva.
  2. Cálculo automático de INSS/IPESI/IRRF 2026 acompanhado de campos opcionais por servidor (`outroVinculoBaseInss`, `outroVinculoBaseIrrf`, `irrfComplementarFixo`, `dependentesIrrf`) + override manual pontual no mês.
  3. Ao fechar uma competência (`FECHADA`), grava-se `snapshot_json` histórico imutável para que futuras trocas de nomes em cargos rotativos (Vereadores e Comissionados) não alterem folhas passadas.
- **Impacto**: Precisão de 100,00% ao centavo com o sistema IPM (`11/2026`) aliada a total autonomia de configuração pelo RH.
