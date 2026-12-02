---
name: rh-payroll-domain
description: >-
  Domain rules and cent-exact calculation engine specification for Câmara Municipal de Itapoá
  payroll (Resolução 07/2014, LC 44/2014, LC 76/2019, LC 219/2026, INSS/IPESI/IRRF 2026).
  Activate whenever implementing or modifying payroll formulas, rubricas/verbas, career progression,
  employee cadastre, or monthly payroll closing/payslips.
---

# RH Payroll Domain — Regras de Negócio da Folha (Câmara de Itapoá)

Consulte sempre [`.agents/memory/PAYROLL_RULES_SPEC.md`](../../memory/PAYROLL_RULES_SPEC.md) para os valores vigentes e casos de teste reais de `11/2026`.

## Princípios Essenciais do Domínio
1. **100% Parametrizável pelo Usuário**:
   - Nenhuma alíquota, teto, valor de padrão, UPM, FG, faixa de INSS/IRRF ou tabela de Auxílio Saúde deve ficar "hardcoded" sem tela de edição. Tudo deve residir em tabelas de configuração editáveis no painel com vigência/histórico.
2. **Quatro Regimes Funcionais**:
   - `1 - Agente Político` (Vereadores e Presidente da Câmara — rotativos, nomes/mandatos editáveis, Subsídio cód. `3`, INSS RGPS + Patronal 20% + FAP 1%, IRRF).
   - `2 - Estatutário` (Efetivos — Padrões 1, 2, 3 [10h -> 3x p/ 30h], 4 e 8; Progressão Funcional Classes I a XV; Anuênio; Capacitação; Formação; FG; Art. 88; IPESI 14% truncado + Patronal 15,39%).
   - `5 - Comissionados` (Rotativos, nomes/cargos editáveis — Padrões 5, 6 e 7; Vencimento cód. `21`, Aux. Alimentação, Aux. Saúde opcional, INSS RGPS + Patronal 20% + FAP 1%, IRRF).
   - `7 - Estagiários` (Bolsa Estágio cód. `1238`, sem INSS/IPESI/IRRF, sem encargos patronais).
3. **Proporcionalidade por Horas/Dias (`Referência` base `180,00` horas = 30 dias × 6h)**:
   - Admissões/exonerações no mês, faltas ou auxílio-doença calculam horas proporcionais (`dias * 6`, ex.: 18 dias = `108,00`).
   - Nos efetivos, quando há afastamento parcial (ex.: `174,00`h trabalhadas + `6,00`h Auxílio-doença Art. 118), Vencimento, Anuênio, Capacitação e Formação são proporcionais às horas trabalhadas (`174/180`), e a rubrica `1081` paga os `6/180` da remuneração permanente.
4. **Arredondamento vs. Truncamento (Fidelidade IPM)**:
   - **Previdência Municipal IPESI (cód. `564`)**: `trunc(base_ipesi * 0.14, 2)` (truncado em 2 casas decimais).
   - **INSS RGPS (cód. `528`)**: soma das faixas progressivas truncadas em 2 casas por faixa (`trunc(faixa * aliq, 2)`), respeitando teto e eventual base externa de múltiplo vínculo.
   - **Proventos percentuais (Anuênio, Capacitação, Formação, Progressão)**: arredondamento padrão comercial `round(val, 2)` (`half-up`).
