# Estado Atual do Projeto — Recursos Humanos & Folha de Pagamento

- **Última Atualização**: 2026-12-02
- **Fase Atual**: **Em Produção (Online c/ HTTPS)** — Etapa 1 (Folha de Pagamento Mensal, Padrões & Carreira, Cargos Rotativos, Configurações de Verbas e Impressão Oficial) 100% entregue, validada ao centavo contra `11/2026`, publicada no GitHub, implantada na VPS e integrada ao Portal Central.

## Infraestrutura Ativa (Produção)
- **URL Pública (HTTPS Let's Encrypt)**: `https://recursoshumanos.camaraitapoa.sc.gov.br`
- **Repositório GitHub**: `https://github.com/Surflah/RecursosHumanos`
- **Portal Central**: Card `RH • FOLHA` ativo em `https://sistemas.camaraitapoa.sc.gov.br/` (`/var/www/sistemas/index.html` — 9 sistemas ativos)
- **VPS**: `ticamitp@177.153.60.71` • Diretório `/var/www/recursoshumanos` • Porta interna `3010` • Serviço `systemd` `recursoshumanos.service` • Nginx `/etc/nginx/sites-available/recursoshumanos`
- **Banco de Dados**: SQLite WAL nativo (`node:sqlite`) em `data/rh-folha.db`

## Módulos Entregues e Ativos
1. **Folha de Pagamento Mensal (`/`)**:
   - Pré-populada com os **36 vínculos reais** e **32 empréstimos consignados** de `11/2026` batendo 100% ao centavo (`R$ 418.216,62` proventos, `R$ 159.172,17` descontos, `R$ 259.044,45` líquido, `R$ 56.813,29` encargos patronais).
   - Abertura de novas competências (`12/2026`, `01/2027`...), fechamento com snapshot imutável, exportação CSV, editor interativo de variáveis do mês e alertas automáticos de aniversário de **Anuênio (+2%)**, **Progressão Funcional (I–XV)** e parcelas finais de consignados.
2. **Servidores, Comissionados & Vereadores (`/servidores`)**:
   - Edição rápida dos cargos rotativos (Vereadores, Presidente da Câmara, Secretário Geral, Diretores e Assessores) e ficha completa dos Efetivos (seleção do mês do Anuênio, classe/mês/ano de progressão, capacitação, formações, FG, auxílio saúde, múltiplos vínculos e consignados).
3. **Padrões & Progressão na Carreira (`/padroes`)**:
   - Tabela dedicada de Padrões (`1` a `8`, Subsídios e Bolsa Estágio), Matriz visual das 15 classes de progressão (`0%` a `73,84%`) e Simulador/Aplicador de RGA % em lote.
4. **Configurações de Verbas, Alíquotas e Acesso (`/configuracoes`)**:
   - Campos individuais para todas as regras (Anuênio, Capacitação sobre Padrão 7, Formações, FGs, Art. 88 UPM, Auxílio Alimentação, Auxílio Saúde Anexo II, IPESI, INSS 2026, IRRF 2026 c/ Redutor Lei 15.270/2025, Logins/Senhas e Auditoria).
5. **Impressão Oficial A4 / PDF (`/imprimir`)**:
   - Emissão individual ou em lote dos Holerites Oficiais e do Relatório Resumo Geral Analítico.

## Próximos Passos Planejados (Etapa 2)
- Implementar **Controle de Férias** (Art. 60–68 LC 44/2014 — adicional de `1/2` da remuneração, períodos aquisitivos/concessivos e conversão de 1/3 em abono pecuniário).
- Implementar **13º Salário / Gratificação Natalina** (Art. 69–72 LC 44/2014 — adiantamento e fechamento anual proporcional com médias variáveis).
