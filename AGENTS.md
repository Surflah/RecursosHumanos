# Recursos Humanos & Folha de Pagamento — Diretrizes do Agente (Câmara Municipal de Itapoá)

Este arquivo define as regras permanentes do sistema web de **Recursos Humanos e Folha de Pagamento** da Câmara Municipal de Itapoá-SC, garantindo organização arquitetural modular, excelência visual (UI/UX), precisão centesimal nos cálculos legais e economia rigorosa de tokens em todos os prompts.

## 1. Memória Exclusiva e Economia de Tokens
- **Consulta Obrigatória ao Iniciar**: Antes de planejar ou editar qualquer código, ative a skill exclusiva `rh-folha-memory` e leia [`.agents/memory/PROJECT_STATE.md`](.agents/memory/PROJECT_STATE.md) para carregar o estado atual, módulos ativos, infraestrutura e próximos passos.
- **Especificação Completa da Legislação e Folha (`11/2026`)**: Jamais releia integralmente os PDFs extensos (`lc44.pdf`, `SAPL - Câmara Municipal de Itapoá.pdf`, `Recibo MENSAL de Pagamentos 11 2026.pdf`, `Resumo Geral MENSAL 11 2026.pdf`) sem necessidade explícita. Todas as fórmulas exatas, tabelas da LC 76/2019 + LC 219/2026, Anexo V de progressão, Art. 88 (UPM), Art. 93 (Auxílio Saúde), IPESI, INSS 2026 e IRRF 2026 já estão documentados em [`.agents/memory/PAYROLL_RULES_SPEC.md`](.agents/memory/PAYROLL_RULES_SPEC.md).
- **Decisões Arquiteturais e Mudanças de Regra**: Consulte e atualize [`.agents/memory/DECISIONS.md`](.agents/memory/DECISIONS.md) sempre que adicionar novos módulos (ex.: Férias, 13º Salário) ou alterar regras de cálculo, banco, autenticação ou deploy.

## 2. Uso de Skills Modulares (Progressive Disclosure)
Ative sob demanda as skills do projeto em `.agents/skills/` (além das skills globais do Antigravity, especialmente **`modern-web-guidance`** antes de criar/alterar HTML, CSS, formulários, tabelas ou modais):
- `rh-folha-memory`: **Exclusiva para gestão da memória persistente deste projeto** (`.agents/memory/PROJECT_STATE.md`, `DECISIONS.md` e `PAYROLL_RULES_SPEC.md`). Ativar na abertura e no fechamento de cada entrega.
- `rh-payroll-domain`: Regras de cálculo centesimal da Folha de Pagamento da Câmara de Itapoá (Padrões 1–8, Progressão I–XV, Anuênio +2%/ano com mês de aniversário, Adic. Capacitação e Formação sobre Padrão 7, FG-01/FG-03, Gratificação Art. 88 em UPM, Auxílio Saúde Art. 93, Auxílio Alimentação proporcional, IPESI 14% truncado, INSS 2026 progressivo por faixa, IRRF 2026 com redutor Lei 15.270/2025 e consignados).
- `token-economy`: Protocolos Headroom de compressão de contexto, leitura cirúrgica por linhas (`StartLine`/`EndLine`), contenção de saída de terminal e manutenção do [`docs/CODEBASE_MAP.md`](docs/CODEBASE_MAP.md).
- `frontend-excellence`: Design system institucional (paleta Azul-Marinho & Índigo/Esmeralda Institucional, tipografia `Plus Jakarta Sans` + `JetBrains Mono` `tabular-nums`, modais `<dialog>` nativos, validação `:user-invalid` sincronizada com ARIA, tabelas responsivas com `@container` e simulador/auditor de holerite em tempo real).
- `clean-architecture`: Arquitetura modular em Next.js 15 (App Router) + TypeScript estrito + SQLite nativo (`node:sqlite` WAL), motor de cálculo puro e testável em `src/core/payroll-engine.ts`, autenticação `scrypt` + sessão JWT `HttpOnly`, trilha de auditoria (`audit_logs`) e preparação nativa para futuros módulos de Férias e 13º Salário.

## 3. Padrões de Engenharia, Segurança e Infraestrutura
- **Modularidade para Evolução (Férias e 13º)**: Mantenha o motor de cálculo desacoplado de rotas HTTP (`src/core/`), facilitando a futura expansão para Controle de Férias (Art. 60–68 LC 44/2014, adicional de 1/2) e 13º Salário / Gratificação Natalina (Art. 69–72 LC 44/2014).
- **Segurança Estrita de Credenciais**: `.env`, hashes de senha, `JWT_SECRET`, chaves SSH e PATs do GitHub jamais são versionados no Git ou gravados em `.agents/memory/`.
- **Browser Support**: Utilizar recursos Baseline Widely Available nativamente e aplicar fallbacks leves recomendados pelo `modern-web-guidance` (<= 20 linhas, sem dependências pesadas).
- **Infraestrutura VPS**: Produção na VPS `177.153.60.71` (`ticamitp`), Nginx + SSL Let's Encrypt, systemd service dedicado e card integrado no portal central `https://sistemas.camaraitapoa.sc.gov.br/`.
