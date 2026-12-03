# Estado Atual do Projeto — Recursos Humanos & Folha de Pagamento

- **Última Atualização**: 2026-12-02
- **Fase Atual**: **Em Produção v1.2 (Online c/ HTTPS + Acervo SAPL Integrado)** — Folha Mensal, Conferência IPM por Funcionário (`/dossie`), Central de Verbas & Histórico Oficial de Portarias do SAPL (`/verbas` — 354 atos oficiais c/ link direto para SAPL e PDF assinado + botão de sincronização online), Padrões & Progressão (`/padroes`), Simulador de 13º Salário 1ª/2ª Parcela (`/decimo-terceiro`) e Alertas Antecipados de Portaria ativos em produção.

## Infraestrutura Ativa (Produção)
- **URL Pública (HTTPS Let's Encrypt)**: `https://recursoshumanos.camaraitapoa.sc.gov.br`
- **Repositório GitHub**: `https://github.com/Surflah/RecursosHumanos`
- **Portal Central**: Card `RH • FOLHA` ativo em `https://sistemas.camaraitapoa.sc.gov.br/`
- **VPS**: `ticamitp@177.153.60.71` • `/var/www/recursoshumanos` • Porta `3010` • `recursoshumanos.service`

## Módulos Entregues e Ativos
1. **Folha de Pagamento Mensal (`/`)**: 36 vínculos + 32 consignados conferidos 100% ao centavo com `11/2026`, alertas no mês e **alertas antecipados (2 meses antes)** para publicação tempestiva das portarias de Anuênio e Progressão.
2. **Raio-X do Servidor & Conferência IPM (`/dossie`)**: Nível atual de cada verba de evolução, fórmula legal aberta de cada rubrica, conferidor centavo a centavo lado a lado com o sistema IPM e histórico consolidado de portarias do servidor.
3. **Gestão por Verba & Histórico de Portarias (`/verbas`)**: Tabela dedicada por verba (Anuênio, Progressão, Capacitação, Graduação, Pós, Mestrado, Doutorado, Técnico, Ensino Médio, FG e Abono) e linha do tempo editável com nº de portaria, data, curso/interstício e vigência que recalcula automaticamente a folha.
4. **Padrões & Progressão (`/padroes`)**: Padrão 7 vinculado automaticamente a Capacitação, Formações Acadêmicas **e Auxílio Alimentação (`14%` do Padrão 7)** + Matriz das 15 classes I–XV + Simulador RGA %.
5. **Simulador de 13º Salário (`/decimo-terceiro`)**: Cálculo de avos (`>= 15 dias`), 1ª parcela (adiantamento 50% s/ descontos), 2ª parcela (INSS/IPESI + IRRF exclusivo 2026), ajustes individuais e encargos patronais.
6. **Servidores & Rotativos (`/servidores`), Configurações (`/configuracoes`) e Impressão A4 (`/imprimir`)**.

## Próximos Passos Planejados
- Módulo de **Controle de Férias** (Art. 60–68 LC 44/2014 — períodos aquisitivos, escala, adicional de `1/2` da remuneração e abono pecuniário de 1/3).
