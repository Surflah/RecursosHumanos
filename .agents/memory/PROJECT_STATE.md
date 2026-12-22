# Estado Atual do Projeto — Recursos Humanos & Folha de Pagamento

- **Última Atualização**: 2026-12-22
- **Fase Atual**: **Em Produção v1.8 (Alertas Mensais por E-mail de Portarias c/ Sync SAPL + Reconciliador Automático de PDF IPM em `/dossie` + Parecer Contábil & Financeiro LRF/CAT)** — Folha Mensal (`100,00%` exata com `11/2026`), Alertas Mensais por E-mail (`/configuracoes`), Conferência IPM com Upload de PDF (`/dossie`), Central de Verbas & Portarias (`/verbas` — 354 atos SAPL), **Parecer Contábil & Titulações CAT (`/parecer-contabil`)**, Controle de Férias & Licença-Prêmio (`/ferias-licencas`), Padrões & Progressão (`/padroes`) e Simulador de 13º Salário (`/decimo-terceiro`).

## Infraestrutura Ativa (Produção)
- **URL Pública (HTTPS Let's Encrypt)**: `https://recursoshumanos.camaraitapoa.sc.gov.br`
- **Repositório GitHub**: `https://github.com/Surflah/RecursosHumanos`
- **Portal Central**: Card `RH • FOLHA` ativo em `https://sistemas.camaraitapoa.sc.gov.br/` (protegido pelo Portal Unificado SSO `sistemas.service` na porta `3011` com acesso em modo `VIEWER` somente leitura nos 9 sistemas)
- **VPS**: `ticamitp@177.153.60.71` • `/var/www/recursoshumanos` • Porta `3010` • `recursoshumanos.service`

## Módulos Entregues e Ativos
1. **Folha de Pagamento Mensal (`/`)**: 36 vínculos + 32 consignados conferidos 100% ao centavo com `11/2026`, alertas no mês e alertas antecipados (2 meses antes) para publicação tempestiva das portarias de Anuênio e Progressão.
2. **Raio-X do Servidor & Conferência IPM (`/dossie`)**: Upload automático do PDF **"Recibos de Pagamento" da IPM** (`pdftotext -layout` -> comparação linha a linha sem alterar o banco até confirmação individual de cada diferença, detecção de UPM global, novos/ausentes, horas, comissões, diárias, coparticipação, cadastro, consignados e verbas avulsas) + Raio-X individual com fórmula legal aberta e atalho para Férias & Licença-Prêmio.
3. **Gestão por Verba & Histórico de Portarias (`/verbas`)**: Tabela dedicada por verba e linha do tempo editável com 354+ portarias/decretos oficiais do SAPL (`SAPL ↗`, `📄 PDF Oficial` e **leitura inteligente por IA Gemini** para Anuênio, Progressão, Capacitação, Formações, FG, Abono de Permanência e Nomeações, integrada ao e-mail mensal de alertas).
4. **Controle de Férias & Licença-Prêmio (`/ferias-licencas`)**: Períodos aquisitivos e concessivos (Arts. 60–68 e 106–112 da LC nº 44/2014), **leitura inteligente por IA (Gemini) dos PDFs oficiais do SAPL** (`diasGozo`, `diasPecunia`, gozo, período aquisitivo, saldo remanescente e 13º), alertas anti-dobra, anotação de prazo limite pelo RH e simulador financeiro em PDF.
5. **Padrões & Progressão (`/padroes`)**: Padrão 7 vinculado automaticamente a Capacitação, Formações Acadêmicas e Auxílio Alimentação (`14%` do Padrão 7) + Matriz das 15 classes I–XV com `% Acumulado` travado por lei (`Art. 2º da LC nº 76/2019`) + Simulador RGA %.
6. **Simulador de 13º Salário (`/decimo-terceiro`)**: Exclusivo para Efetivos e Comissionados (Vereadores/Agentes Políticos excluídos), com cálculo de avos, 1ª e 2ª parcelas, INSS/IPESI, IRRF exclusivo 2026 e encargos patronais.
7. **Servidores & Rotativos (`/servidores`), Configurações (`/configuracoes` — inclui aba Alertas por E-mail de Portarias c/ sync SAPL e Gmail API OAuth2) e Impressão A4 (`/imprimir`)**.
