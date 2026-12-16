# Atlas do Código (`CODEBASE_MAP.md`) — Recursos Humanos & Folha de Pagamento

Mapa arquitetural do sistema da **Câmara Municipal de Itapoá-SC** (`https://recursoshumanos.camaraitapoa.sc.gov.br`).

## 1. Domínio Central e Motor de Cálculo (`src/core/`)
- [`src/core/types.ts`](../src/core/types.ts): Contratos TypeScript de todos os regimes (`AGENTE_POLITICO`, `ESTATUTARIO`, `COMISSIONADO`, `ESTAGIARIO`), Padrões, Progressão Funcional, Configurações de Verbas, Empréstimos Consignados, Lançamentos Mensais, Holerites e Resumo Geral.
- [`src/core/payroll-engine.ts`](../src/core/payroll-engine.ts): Motor puro e determinístico de cálculo centesimal da folha (`calcularHoleriteServidor`, `consolidarResumoGeralFolha`, `avaliarEvolucaoServidorNaCompetencia`, `resolverEmployeeComHistoricoNaCompetencia`, `obterValorAuxilioAlimentacaoCheio`).
- [`src/core/thirteenth-engine.ts`](../src/core/thirteenth-engine.ts): Motor de cálculo e simulação de 1ª e 2ª parcelas do 13º salário e encargos patronais (Arts. 69–72 LC 44/2014, exclusivo para Efetivos e Comissionados).
- [`src/core/ferias-engine.ts`](../src/core/ferias-engine.ts): Motor de prazos aquisitivos/concessivos, limite anti-dobra, reconciliação automática de saldos, alertas e simulação financeira de Férias (Arts. 60–68 LC 44/2014, adicional de 1/2 e abono 1/3) e Licença-Prêmio (Arts. 106–112 LC 44/2014).
- [`src/core/seed-2026.ts`](../src/core/seed-2026.ts): Tabelas oficiais de 2026 (LC 76/2019 + LC 219/2026, Anexo V Res. 07/2014, Anexo II LC 44/2014, INSS/IRRF 2026) + os 36 vínculos e 32 consignados reais de `11/2026`.
- [`src/core/sapl-portarias-seed.ts`](../src/core/sapl-portarias-seed.ts): Acervo curado de 354 Portarias e Decretos Legislativos oficiais de evolução funcional extraídos do SAPL.
- [`src/core/ferias-licencas-seed.ts`](../src/core/ferias-licencas-seed.ts): Acervo oficial de 176 períodos aquisitivos/concessivos e 147 concessões de Férias e Licença-Prêmio extraídas das Portarias do SAPL com links diretos para norma e PDF assinado.
- [`src/core/parecer-cat-engine.ts`](../src/core/parecer-cat-engine.ts) & [`src/core/parecer-cat-seed.ts`](../src/core/parecer-cat-seed.ts): Motor de cálculo de impacto orçamentário-financeiro trienal (LRF Arts. 16–20 e CRFB Art. 29-A), controle de tetos individuais (Art. 22 Res. 07/2014) e seed oficial das Atas nº 04, 05 e 06/2026 (`Edital 03/2026/CAT`).

## 2. Persistência SQLite WAL & Utilitários (`src/services/` e `src/lib/`)
- [`src/services/db.ts`](../src/services/db.ts): Banco SQLite nativo (`node:sqlite` WAL) em `data/rh-folha.db` com tabelas `users`, `settings`, `padroes_vencimento`, `employees`, `emprestimos`, `rubricas_fixas`, `competencias`, `lancamentos_mensais` e `audit_logs`.
- [`src/lib/password.ts`](../src/lib/password.ts): Hash e verificação de senha com `scryptSync` + `timingSafeEqual`.
- [`src/lib/session-token.ts`](../src/lib/session-token.ts) & [`src/lib/api-auth.ts`](../src/lib/api-auth.ts): Sessão JWT `HS256` em cookie `HttpOnly` (`cm_itapoa_rh_session`).
- [`src/lib/formatters.ts`](../src/lib/formatters.ts): Formatação monetária `pt-BR`, competência `MM/AAAA` e nomes de meses.
- [`src/middleware.ts`](../src/middleware.ts): Proteção de todas as rotas autenticadas e redirecionamento para `/login`.

## 3. Endpoints REST (`src/app/api/`)
- [`src/app/api/auth/login/route.ts`](../src/app/api/auth/login/route.ts), [`logout/route.ts`](../src/app/api/auth/logout/route.ts), [`me/route.ts`](../src/app/api/auth/me/route.ts): Autenticação de usuários.
- [`src/app/api/users/route.ts`](../src/app/api/users/route.ts): Criação de contas de acesso e redefinição de senhas.
- [`src/app/api/folha/route.ts`](../src/app/api/folha/route.ts): Cálculo da competência `AAAA-MM`, lançamentos variáveis do mês, abertura, fechamento com snapshot imutável e reabertura.
- [`src/app/api/employees/route.ts`](../src/app/api/employees/route.ts): CRUD de servidores efetivos, comissionados/vereadores rotativos, estagiários, empréstimos consignados e rubricas fixas.
- [`src/app/api/padroes/route.ts`](../src/app/api/padroes/route.ts): CRUD de padrões de vencimento, percentuais de progressão funcional (I–XV) e simulador/aplicador de RGA %.
- [`src/app/api/config/route.ts`](../src/app/api/config/route.ts): Configuração individual de cada verba, FGs, Auxílio Saúde, INSS, IPESI, IRRF e auditoria.
- [`src/app/api/evolucoes/route.ts`](../src/app/api/evolucoes/route.ts): CRUD do histórico de evoluções e portarias por verba e servidor, com recálculo imediato na folha.
- [`src/app/api/decimo-terceiro/route.ts`](../src/app/api/decimo-terceiro/route.ts): Simulação anual de 1ª e 2ª parcelas do 13º salário.
- [`src/app/api/ferias-licencas/route.ts`](../src/app/api/ferias-licencas/route.ts): Gestão de períodos aquisitivos/concessivos, anotação de prazo limite pelo RH, portarias de Férias/Licença-Prêmio e sincronização ao vivo com o SAPL.
- [`src/app/api/parecer-contabil/route.ts`](../src/app/api/parecer-contabil/route.ts): Persistência dos processos anuais da Comissão de Avaliação de Titulação (CAT) e parâmetros orçamentários do Parecer Contábil LRF.

## 4. Páginas e Componentes de Interface (`src/app/` e `src/components/`)
- [`src/app/login/page.tsx`](../src/app/login/page.tsx): Tela institucional de login (`/login`).
- [`src/components/AppShell.tsx`](../src/components/AppShell.tsx): Layout autenticado com barra lateral responsiva.
- [`src/components/FolhaMensalClient.tsx`](../src/components/FolhaMensalClient.tsx): Painel principal da folha mensal (`/`), alertas automáticos de Anuênio/Progressão, editor do mês + preview do holerite e Resumo Geral Analítico.
- [`src/components/OfficialPayslipView.tsx`](../src/components/OfficialPayslipView.tsx): Renderizador fiel do Recibo de Pagamento da Câmara Municipal de Itapoá.
- [`src/components/SimuladorDemonstrativoFerias.tsx`](../src/components/SimuladorDemonstrativoFerias.tsx): Simulador interativo (automático + editável) e gerador do Documento Oficial A4 em PDF de Memória de Cálculo para processos de Férias e Licença-Prêmio.
- [`src/components/ParecerContabilDocumentView.tsx`](../src/components/ParecerContabilDocumentView.tsx) & [`src/app/(protected)/parecer-contabil/page.tsx`](../src/app/(protected)/parecer-contabil/page.tsx): Gestão de deferimentos CAT por servidor, parâmetros externos LOA/Duodécimo/RCL e emissão oficial em PDF A4 do Parecer Contábil Legislativo com Anexos I, II e III (`/parecer-contabil`).
- [`src/app/(protected)/servidores/page.tsx`](../src/app/(protected)/servidores/page.tsx): Gestão de servidores efetivos, cargos rotativos (vereadores/comissionados) e consignados (`/servidores`).
- [`src/app/(protected)/padroes/page.tsx`](../src/app/(protected)/padroes/page.tsx): Página dedicada de Padrões de Vencimento, Matriz de Progressão I–XV e Simulador RGA (`/padroes`).
- [`src/app/(protected)/configuracoes/page.tsx`](../src/app/(protected)/configuracoes/page.tsx): Parametrização de cada verba/alíquota, usuários e auditoria (`/configuracoes`).
- [`src/app/(protected)/imprimir/page.tsx`](../src/app/(protected)/imprimir/page.tsx): Impressão A4 limpa / Exportação PDF de Holerites e Resumo Geral (`/imprimir`).
- [`src/app/(protected)/verbas/page.tsx`](../src/app/(protected)/verbas/page.tsx): Central de Gestão por Verba e Histórico de Portarias (`/verbas`).
- [`src/app/(protected)/dossie/page.tsx`](../src/app/(protected)/dossie/page.tsx): Raio-X individual do servidor, fórmulas abertas e conferidor lado a lado com IPM (`/dossie`).
- [`src/app/(protected)/decimo-terceiro/page.tsx`](../src/app/(protected)/decimo-terceiro/page.tsx): Simulador completo do 13º salário — 1ª parcela adiantamento e 2ª parcela fechamento (`/decimo-terceiro`).
- [`src/app/(protected)/ferias-licencas/page.tsx`](../src/app/(protected)/ferias-licencas/page.tsx): Central completa de Férias & Licença-Prêmio — alertas anti-dobra, ficha de períodos com anotação de limite pelo RH, portarias SAPL e simulador financeiro (`/ferias-licencas`).

## 5. Scripts e Infraestrutura (`scripts/` e `deploy/`)
- [`scripts/verify-11-2026.ts`](../scripts/verify-11-2026.ts): Auditoria automatizada que valida os 36 holerites e o Resumo Geral de `11/2026` ao centavo (`npm run verify:folha`).
- [`scripts/set-admin-password.ts`](../scripts/set-admin-password.ts): Utilitário CLI para redefinição segura da senha admin.
- [`deploy/recursoshumanos.service`](../deploy/recursoshumanos.service), [`deploy/nginx-recursoshumanos.conf`](../deploy/nginx-recursoshumanos.conf) e [`deploy-vps.sh`](../deploy-vps.sh): Automação de deploy na VPS (`177.153.60.71`, porta `3010`, SSL Let's Encrypt).
