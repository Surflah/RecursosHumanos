# Estado Atual do Projeto — Recursos Humanos & Folha de Pagamento

- **Última Atualização**: 2026-12-02
- **Fase Atual**: Fase 0 concluída (Análise integral da legislação + Engenharia reversa centesimal da folha `11/2026` + Instalação das Skills e Memória Exclusiva). Aguardando respostas de alinhamento fino do usuário para iniciar implementação, repositório GitHub, deploy na VPS e inclusão no Portal Central.

## Skills Ativas no Projeto (`.agents/skills/`)
1. `rh-folha-memory` (exclusiva de memória persistente deste projeto)
2. `rh-payroll-domain` (regras legais e matemáticas da folha da Câmara de Itapoá)
3. `frontend-excellence` (UI/UX institucional + diretrizes `modern-web-guidance`)
4. `clean-architecture` (Next.js 15 + TypeScript + SQLite `node:sqlite` WAL + Auth JWT `HttpOnly`)
5. `token-economy` (economia de tokens Headroom + Cartographer)

## Infraestrutura Alvo (VPS Câmara Municipal de Itapoá)
- **Servidor VPS**: `ticamitp@177.153.60.71` (chave `~/.ssh/id_ed25519`)
- **Portas ocupadas atualmente na VPS**: `3005` a `3009` -> **Próxima porta livre recomendada**: `3010`
- **Diretório na VPS**: `/var/www/rh` (ou conforme subdomínio confirmado)
- **GitHub**: Conta `Surflah`
- **Portal Central**: `https://sistemas.camaraitapoa.sc.gov.br/` (`/var/www/sistemas/index.html`)
- **Subdomínio DNS**: Pendente de confirmação com o usuário (nenhum subdomínio óbvio propagado ainda em `dns3.kinghost.com.br`).

## Escopo Desta Etapa vs. Próximas Etapas
- **Etapa 1 (Foco Atual)**: Folha de Pagamento Mensal completa (Configuração de Padrões 1–8 e Progressão Funcional I–XV, Configuração de todas as Verbas/Alíquotas/Tabelas INSS-IPESI-IRRF-Aux. Saúde-UPM-FG, Cadastro editável de Efetivos, Comissionados rotativos, Vereadores rotativos e Estagiários, Lançamentos mensais/consignados, Cálculo automático centesimal, Holerites e Resumo Geral).
- **Etapa 2 (Futura)**: Controle de Férias (1/2 constitucional da Câmara/Município conforme Art. 63 LC 44/2014) e 13º Salário (Art. 69–72 LC 44/2014).
