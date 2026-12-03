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

## ADR-004 — Histórico de Portarias por Verba, Auxílio Alimentação (14% Padrão 7), Conferência IPM e Simulador 13º
- **Data**: 2026-12-02
- **Contexto**: Necessidade de auditar/conferir o sistema IPM da Câmara com histórico detalhado de portarias por verba e servidor, alerta prévio para publicação de portarias, vínculo dinâmico do Auxílio Alimentação a `14%` do Padrão 7 e simulação de 1ª e 2ª parcelas do 13º salário.
- **Decisão**:
  1. Vinculado o Auxílio Alimentação (`258`) a `14%` do Padrão 7 por padrão (junto com Capacitação e Formações Acadêmicas, que também incidem sobre o Padrão 7).
  2. Criada a tabela `historico_evolucoes` com sincronização automática bidirecional no cálculo da folha por `competencia_vigencia`, tela por verba (`/verbas`) e dossiê de conferência lado a lado com IPM (`/dossie`).
  3. Adicionados alertas prévios configuráveis (`mesesAntecedenciaAlertaPortaria = 2`) e o motor/tela de simulação do 13º Salário (`src/core/thirteenth-engine.ts` e `/decimo-terceiro`).
- **Impacto**: Rastreabilidade administrativa completa das portarias concedidas e conferência imediata de qualquer divergência com o IPM.

## ADR-005 — Integração e Importação Integral das Portarias e Decretos Legislativos via API Aberta do SAPL
- **Data**: 2026-12-02
- **Contexto**: Solicitação do usuário para buscar diretamente nos dados abertos do SAPL (`https://sapl.itapoa.sc.leg.br/api/schema/swagger-ui/`) todas as portarias do Legislativo e preencher os históricos funcionais.
- **Decisão**:
  1. Extraídas as 908 Portarias (`tipo=6`) e os 564 Decretos Legislativos (`tipo=3`) de `/api/norma/normajuridica/`, lendo o texto integral dos PDFs oficiais para cruzar cada inciso de Anuênio, Progressão, Capacitação, Formações Acadêmicas (Art. 22 Res. 07/2014, incluindo a Portaria de autotutela nº 688/2026), Função Gratificada (`FG-01`/`FG-03`), Posse, Exercício, Nomeação e Exoneração.
  2. Gerado o módulo [`src/core/sapl-portarias-seed.ts`](../../src/core/sapl-portarias-seed.ts) com **354 registros históricos oficiais** contendo nº do ato, data, publicação no DOM/SC, `urlSapl` e `urlPdf` diretos, além de migração automática (`migracao_sapl_portarias_v1`) e sincronizador online em tempo real (`sincronizarPortariasSaplOnline`) acessível em `/verbas`.
  3. Alinhados os meses de aniversário de Progressão Funcional (`mesProgressao`) exatamente às datas das tabelas históricas oficiais das Portarias de 2025/2026.
- **Impacto**: 100% dos históricos de evolução preenchidos com atos reais clicáveis no SAPL/PDF oficial, sem alterar 1 centavo da conferência oficial de `11/2026`.
