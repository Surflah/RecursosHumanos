# Estado Atual do Projeto — Recursos Humanos & Folha de Pagamento

- **Última Atualização**: 2026-12-14
- **Fase Atual**: **Em Produção v1.4 (Demonstrativo Oficial A4/PDF de Férias & Licença-Prêmio + Acervo SAPL Integral)** — Folha Mensal (`100,00%` exata com `11/2026`), Conferência IPM por Funcionário (`/dossie`), Central de Verbas & Portarias (`/verbas` — 354 atos oficiais SAPL), Controle de Férias & Licença-Prêmio (`/ferias-licencas` — 176 períodos aquisitivos/concessivos + 147 portarias SAPL, alertas anti-dobra, anotação de limite pelo RH e **Demonstrativo/Memória de Cálculo editável com emissão de PDF A4 institucional com brasão da Câmara**), Padrões & Progressão (`/padroes` — percentuais do Art. 2º da LC nº 76/2019 travados por lei) e Simulador de 13º Salário (`/decimo-terceiro` — exclusivo para Efetivos e Comissionados).

## Infraestrutura Ativa (Produção)
- **URL Pública (HTTPS Let's Encrypt)**: `https://recursoshumanos.camaraitapoa.sc.gov.br`
- **Repositório GitHub**: `https://github.com/Surflah/RecursosHumanos`
- **Portal Central**: Card `RH • FOLHA` ativo em `https://sistemas.camaraitapoa.sc.gov.br/`
- **VPS**: `ticamitp@177.153.60.71` • `/var/www/recursoshumanos` • Porta `3010` • `recursoshumanos.service`

## Módulos Entregues e Ativos
1. **Folha de Pagamento Mensal (`/`)**: 36 vínculos + 32 consignados conferidos 100% ao centavo com `11/2026`, alertas no mês e alertas antecipados (2 meses antes) para publicação tempestiva das portarias de Anuênio e Progressão.
2. **Raio-X do Servidor & Conferência IPM (`/dossie`)**: Nível atual de cada verba de evolução, fórmula legal aberta de cada rubrica, conferidor centavo a centavo com o IPM e atalho direto para Férias & Licença-Prêmio.
3. **Gestão por Verba & Histórico de Portarias (`/verbas`)**: Tabela dedicada por verba e linha do tempo editável com 354 portarias/decretos oficiais do SAPL (`SAPL ↗` e `📄 PDF Oficial`) que recalculam automaticamente a folha.
4. **Controle de Férias & Licença-Prêmio (`/ferias-licencas`)**: Períodos aquisitivos e concessivos (Arts. 60–68 e 106–112 da LC nº 44/2014), 147 concessões importadas do SAPL, alertas automáticos de prazo concessivo e limite anti-dobra (Art. 61 c/c Art. 67), anotação de data limite e observações pelo RH, sincronização online com o SAPL e simulador financeiro (Adicional de `1/2` Art. 63 + Abono `1/3` Art. 60 §1º + Pecúnia LP Art. 110).
5. **Padrões & Progressão (`/padroes`)**: Padrão 7 vinculado automaticamente a Capacitação, Formações Acadêmicas e Auxílio Alimentação (`14%` do Padrão 7) + Matriz das 15 classes I–XV com `% Acumulado` travado por lei (`Art. 2º da LC nº 76/2019`) + Simulador RGA %.
6. **Simulador de 13º Salário (`/decimo-terceiro`)**: Exclusivo para Efetivos e Comissionados (Vereadores/Agentes Políticos excluídos), com cálculo de avos, 1ª e 2ª parcelas, INSS/IPESI, IRRF exclusivo 2026 e encargos patronais.
7. **Servidores & Rotativos (`/servidores`), Configurações (`/configuracoes`) e Impressão A4 (`/imprimir`)**.
