# Recursos Humanos & Folha de Pagamento — Câmara Municipal de Itapoá/SC

Sistema web moderno para gestão de Recursos Humanos, Plano de Carreira, Cargos Rotativos e Folha de Pagamento Mensal da Câmara Municipal de Itapoá-SC.

- **Produção**: https://recursoshumanos.camaraitapoa.sc.gov.br
- **Portal Central**: https://sistemas.camaraitapoa.sc.gov.br

## Principais Módulos
1. **Folha de Pagamento Mensal (`/`)**: Cálculo centesimal conforme Resolução nº 07/2014, LC nº 44/2014, LC nº 76/2019 e LC nº 219/2026, com alertas automáticos de aniversário de Anuênio (+2% ao ano até 35%), Progressão Funcional (Classes I a XV), controle automático de parcelas de consignados, impressão de Holerites oficiais A4/PDF e Resumo Geral Analítico com encargos patronais (INSS 20% + FAP 1% e IPESI 15,39%).
2. **Servidores, Comissionados & Vereadores (`/servidores`)**: Ficha completa do quadro efetivo (mês do anuênio selecionável, classe de progressão, adicional de capacitação, formações acadêmicas, FG, auxílio saúde, múltiplos vínculos) e substituição ágil dos cargos rotativos (Vereadores, Presidente da Mesa e Assessores/Diretores).
3. **Padrões & Progressão na Carreira (`/padroes`)**: Tabela dedicada de Padrões (incluindo Padrão 7 base do Art. 22), Matriz visual das 15 classes de evolução e Simulador/Aplicador de Revisão Geral Anual (RGA %).
4. **Configurações de Verbas & Acesso (`/configuracoes`)**: Parametrização individual de todas as verbas, alíquotas, faixas de INSS/IRRF 2026 (Lei 15.270/2025), tetos de Auxílio Saúde (Anexo II), gestão de usuários/senhas e trilha de auditoria.

## Execução Local
```bash
npm install
npm run verify:folha   # Valida 100% dos 36 holerites de 11/2026 ao centavo
npm run dev            # Inicia em http://localhost:3010
```
