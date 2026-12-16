# Especificação Completa das Regras de Cálculo da Folha (Câmara Municipal de Itapoá)

Documento consolidado a partir de:
1. **Resolução Legislativa nº 07/2014** (atualizada até Resolução nº 25/2025 — Estrutura Administrativa e Plano de Carreira).
2. **Lei Complementar nº 44/2014** (atualizada até LC nº 222/2026 — Regime Jurídico Único dos Servidores de Itapoá).
3. **Lei Complementar nº 76/2019** alterada pela **Lei Complementar nº 219, de 19/05/2026** (Tabelas de Padrões e FGs).
4. **Holerites e Resumo Geral Oficial `11/2026`** (36 vínculos conferidos ao centavo: 9 Agentes Políticos, 13 Estatutários, 13 Comissionados, 1 Estagiário; Total Proventos `R$ 418.216,62`, Descontos `R$ 159.172,17`, Líquido `R$ 259.044,45`, Encargos Patronais `R$ 56.813,29`).

---

## 1. Tabela de Padrões de Vencimento (`11/2026` — LC 76/2019 + LC 219/2026)

### A) Quadro Permanente (Efetivos) — Base Inicial (Classe `I / 0,00%`)
| Padrão | Cargos Vinculados (Res. 07/2014 Art. 10) | Valor Base (`180h`) | Observação |
| :--- | :--- | ---: | :--- |
| **Padrão 1** | Copeiro (1 vaga) | `R$ 2.813,57` | Jornada 30h/40h |
| **Padrão 2** | Agente Administrativo I (6 vagas) | `R$ 3.973,58` | Jornada 30h/40h |
| **Padrão 3** | Técnico em Contabilidade (1 vaga) | `R$ 2.848,54` | Ref. 10h semanais; jornada 30h = **multiplicador `3x`** (`R$ 8.545,62`) |
| **Padrão 4** | Agente Administrativo II (2), Agente Legislativo (1) | `R$ 5.712,02` | Jornada 30h/40h |
| **Padrão 8** | Analista de Revisão Textual (1), Analista Jurídico (1), Analista de Controle Interno (1) | `R$ 7.838,82` | Nível Superior |

### B) Quadro de Cargos em Comissão (Rotativos — nomes/ocupantes editáveis)
| Padrão | Cargos Vinculados (Res. 07/2014 Art. 11) | Valor Mensal (`180h`) |
| :--- | :--- | ---: |
| **Padrão 5** | Assessor Parlamentar (9), Assessor da Mesa Diretora (1) | `R$ 3.191,44` |
| **Padrão 6** | Diretor Administrativo (1), Diretor Legislativo (1) | `R$ 9.566,19` |
| **Padrão 7** | Secretário Geral (1), Assessor Jurídico (1) | **`R$ 13.075,60`** *(também é a Base do Art. 22 p/ Capacitação e Formação!)* |

> **Opção de Efetivo em Cargo Comissionado (Art. 19 § único Res. 07/2014)**: Pode optar pela remuneração do cargo comissionado OU pela do cargo efetivo acrescida de 50% do padrão do cargo comissionado investido.

### C) Agentes Políticos (Vereadores — Rotativos, 9 cadeiras) e Estagiários
- **Subsídio Vereador (cód. `3`)**: `R$ 8.625,91` (`180h`)
- **Subsídio Presidente da Câmara (cód. `3`)**: `R$ 10.550,15` (`180h` — ex.: Márcio Puglia em `11/2026` com `120h` = `R$ 7.033,43`)
- **Bolsa Estágio (cód. `1238`)**: `R$ 1.621,00` (`180h`)

---

## 2. Tabela de Progressão Funcional dos Efetivos (Anexo V — Res. 07/2014, Arts. 23–31)
- Ocorre a cada **2 anos** de interstício (1ª após término do estágio probatório, vigência no mês seguinte ao que completar o tempo, suspensa por licenças do Art. 30).
- Fórmula do Vencimento Efetivo (`180h`): `round(valor_padrao * multiplicador_carga * (1 + percentual_classe / 100), 2)`.

| Nível / Classe | Tempo Ref. | Percentual Acumulado sobre Padrão Inicial |
| :--- | :---: | ---: |
| **I (Inicial - B)** | Admissão | `0,00%` |
| **II (C)** | 02 anos | `4,14%` |
| **III (D)** | 04 anos | `8,44%` |
| **IV (E)** | 06 anos | `12,93%` |
| **V (F)** | 08 anos | `17,61%` |
| **VI (G)** | 10 anos | `22,47%` |
| **VII (H)** | 12 anos | `27,54%` |
| **VIII (I)** | 14 anos | `32,82%` |
| **IX (J)** | 16 anos | `38,31%` |
| **X (K)** | 18 anos | `44,04%` |
| **XI (L)** | 20 anos | `50,00%` |
| **XII (M)** | +2 anos | `55,96%` |
| **XIII (N)** | +2 anos | `61,92%` |
| **XIV (O)** | +2 anos | `67,88%` |
| **XV (P - Teto)** | Final | `73,84%` |

---

## 3. Regras Detalhadas de Todas as Verbas de Proventos

1. **Vencimento (`21`) / Subsídio (`3`) / Bolsa Estágio (`1238`)**:
   - Referência padrão mensal = `180,00` horas (`30 dias × 6h`).
   - Proporcional: `round(valor_cheio * (horas_trabalhadas / 180), 2)`.
2. **Anuênio (`12` — Art. 23 Res. 07/2014 & Art. 84 LC 44/2014)**:
   - Aumenta **`+2,00%` a cada ano** de efetivo exercício no Município, limitado ao **teto de `35,00%`**.
   - Cada servidor efetivo tem seu **mês de aniversário do anuênio** configurável (`1` a `12`).
   - Incide sobre o **Vencimento efetivo pago no mês (`21`)**: `round(vencimento_mes * (ref_anuenio / 100), 2)`.
   - Compõe base de Previdência Municipal (IPESI) e IRRF.
3. **Adicional de Capacitação (`26` — Art. 22 §§ 1º–3º e Art. 23 Res. 07/2014)**:
   - **`2,00%` ao ano por cursos de aperfeiçoamento/treinamento com carga horária mínima de 80h** na área de conhecimento com relação direta ao cargo efetivo (`Anexo I`), limitado a **1 concessão por exercício** (comprovantes já utilizados não servem para exercícios futuros e sobras acima de 80h não acumulam — `Art. 22 §3º, I–IV`).
   - **SEM TETO ACUMULADO NA CARREIRA (`Art. 23`)**: A Resolução nº 07/2014 prevê teto percentual global somente para Progressão Funcional (`73,84%`) e Anuênio (`35,00%`), incorporando o Adicional de Capacitação sem limite máximo acumulado (`capacitacaoTetoPct = 0` na configuração padrão; os `25%` vistos em 5 servidores veteranos em `11/2026` decorrem da soma histórica `1%` pré-2015 + `12 × 2%` de 2015 a 2026).
   - **Base de cálculo**: Valor integral do **Padrão 7 (`R$ 13.075,60`)**, proporcional às horas efetivamente trabalhadas no cargo (`horas_vencimento / 180`):
     `round(valor_padrao_7 * (ref_capacitacao / 100) * (horas_vencimento / 180), 2)`.
   - Compõe base de IPESI e IRRF.
4. **Adicionais de Formação Acadêmica (Art. 22 § 4º, I–VI e § 5º Res. 07/2014 — sobre o Padrão 7 — POSSUEM LIMITES ESTRITOS)**:
   - Todos calculados sobre o **Padrão 7 (`R$ 13.075,60`)**, proporcionais a `(horas_vencimento / 180)`:
     - `121` — **Classe A — Ensino Médio** (**máx. 1 curso / teto `3,00%`**): Direta `3%` / Indireta `3%` *(Nota: na folha `11/2026`, Lilian possui ref `1,00%` = `R$ 130,76` por regra adquirida anterior — percentual por servidor é editável)*.
     - `27` — **Classe B — Curso Técnico** (**máx. 1 curso / teto `3,00%`**): Direta `3,00%` (`R$ 392,27`) / Indireta `1,00%` (`R$ 130,76`).
     - `980` — **Classe C — Graduação** (**máx. 2 cursos / teto `16,00%`**, exceto formação exigida para provimento do cargo `inciso I`): Direta `8,00%` (`R$ 1.046,05`) ou 2 cursos `16,00%` (`R$ 2.092,10`) / Indireta `3,00%`.
     - `981` — **Classe D — Especialização / Pós Lato Sensu** (**máx. 3 cursos / teto `36,00%` e máx. 1 curso por ano** `inciso IV`): Direta `12,00%` (`R$ 1.569,07`), `24,00%` (`R$ 3.138,14`), `36,00%` (`R$ 4.707,22`) / Indireta `3,00%`.
     - `982` — **Classe E — Mestrado Stricto Sensu** (**máx. 1 curso / teto `16,00%`**, **somente após conclusão do estágio probatório** `inciso V`, ressalvada reserva do `§5º, IV`): Direta `16,00%` (`R$ 2.092,10`) / Indireta `3,00%`.
     - `983` — **Classe F — Doutorado Stricto Sensu** (**máx. 1 curso / teto `20,00%`**, **somente após conclusão do estágio probatório** `inciso V`): Direta `20,00%` (`R$ 2.615,12`) / Indireta `3,00%`.
   - Prazo máximo de entrega em edital anual: **`10 de novembro`**, com pagamento a partir de **janeiro do exercício subsequente** após homologação pela CAT (`Art. 22 § 5º, I–III`). Todos compõem base de IPESI e IRRF.
5. **Funções Gratificadas (`1106` FG-1 e `63` FG-3 — Arts. 14–16 e 19 Res. 07/2014 + LC 76/2019)**:
   - Exclusivas de servidores efetivos:
     - **FG-01 (`1106`)**: `R$ 2.879,09` (Segurança Digital, Licitações e Contratos, Coord. Escola do Legislativo).
     - **FG-03 (`63`)**: `R$ 1.919,36` (Patrimônio, Informática, Contábil-Financeiro, RH, Compras, Apoio Parlamentar, Arquivo, Solenidades, Protocolo Digital, Compilação).
     - *(Suporte configurável também a FG-02 ou outras FGs)*.
   - **Incidência**: **NÃO** incide IPESI (Previdência Municipal), **SIM** incide IRRF!
6. **Gratificação Participação em Comissão (`1086` — Art. 88 LC 44/2014)**:
   - Equivale a **`40 UPM` por ata de presença**, limitado a **7 atas mensais** (`Referência` = nº de atas de `1` a `7`).
   - Valor vigente em `11/2026`: `1 UPM = R$ 4,747` -> **`1 ata (40 UPM) = R$ 189,88`** (`3 atas = 569,64`, `4 = 759,52`, `6 = 1.139,28`, `7 = 1.329,16`).
   - **Incidência**: **NÃO** incide IPESI, **SIM** incide IRRF!
7. **Auxílio Alimentação (`258`)**:
   - Regra da Resolução: **`14,00%` sobre o valor do Padrão 7 (`R$ 13.075,60 × 14% = R$ 1.830,58`)** para Efetivos e Comissionados (Vereadores e Estagiários não recebem). Quando o Padrão 7 é reajustado, o Auxílio Alimentação recalcula automaticamente junto com Capacitação e Formações!
   - Proporcional aos dias/horas trabalhados na admissão/exoneração (`round(valor_cheio * horas / 180, 2)` — ex.: `108h = 1.098,35`, `78h = 793,25`, `72h = 732,23`). Na licença saúde remunerada Art. 118 (Michele), mantém integral (`1.830,58`).
   - **Incidência**: Verba indenizatória — **ISENTA** de INSS, IPESI e IRRF.
8. **Auxílio Saúde (`187` — Art. 93 e Anexo II da LC 44/2014)**:
   - Ressarcimento de **50% do plano pessoal contratado**, limitado ao teto da faixa etária do servidor (Anexo II: `0–18: 145,44`; `19–23: 186,16`; `24–28: 231,25`; `29–33: 274,89`; `34–38: 308,34`; `39–43: 354,87`; `44–48: 399,94`; `49–53: 453,73`; `54–58: 568,61`; `59+: 814,36`), proporcional aos dias trabalhados na admissão (`239,96` = `399,94 * 108/180`).
   - **Incidência**: Verba indenizatória — **ISENTA** de INSS, IPESI e IRRF.
9. **Abono de Permanência (`1235`)**:
   - Equivalente exatamente ao valor descontado de Previdência Municipal (`564`) do servidor elegível (ex.: Maria Inês = `R$ 3.341,19`).
   - **Incidência**: **NÃO** incide IPESI, **SIM** incide IRRF.
10. **Auxílio-Doença Estatutário (`1081` — Art. 118 LC 44/2014)**:
    - Remunera as horas de licença médica (`horas_licenca / 180`) sobre a soma das verbas permanentes (Vencimento cheio + Anuênio cheio + Capacitação cheia + Formações cheias). Compõe base de IPESI e IRRF.
11. **Diárias (`1160` Provento / `1161` Desconto espelhado)**:
    - Lançadas apenas para registro contábil/demonstrativo no holerite (provento e desconto de igual valor porque já foram pagas via processo de diárias), isentas de INSS, IPESI e IRRF.

---

## 4. Regras Exatas dos Descontos Legais, Consignados e Encargos Patronais

1. **Previdência Municipal — IPESI (`564` — Regime Estatutário)**:
   - **Base IPESI**: `Vencimento (21) + Anuênio (12) + Adic. Capacitação (26) + Formações (121, 27, 980, 981, 982) + Aux. Doença Art. 118 (1081)`. *(Exclui FG, Art. 88, Abono Permanência, Aux. Alimentação, Aux. Saúde, Diárias)*.
   - **Desconto Servidor**: **`14,00%` truncado em 2 casas** (`Math.trunc(base_ipesi * 14) / 100`).
   - **Encargo Patronal IPESI**: **`15,39%`** sobre a soma das bases IPESI (`round(total_base_ipesi * 0.1539, 2)`).
2. **INSS — RGPS (`528` — Agentes Políticos e Comissionados)**:
   - **Tabela Progressiva 2026** (Teto **`R$ 8.475,55`**):
     - Faixa 1: até `R$ 1.621,00` -> `7,5%`
     - Faixa 2: `R$ 1.621,01` até `R$ 2.902,84` -> `9,0%`
     - Faixa 3: `R$ 2.902,85` até `R$ 4.354,27` -> `12,0%`
     - Faixa 4: `R$ 4.354,28` até `R$ 8.475,55` -> `14,0%`
   - Cálculo faixa a faixa com truncamento de centavos (`Math.trunc(valor_faixa * aliq * 100) / 100`). `Referência` exibida = alíquota efetiva (`round(inss / base_prev * 100, 2)`).
   - Suporte a **Múltiplo Vínculo RGPS** (salário já tributado em outra fonte desloca as faixas iniciais e reduz o teto residual — casos reais de Auria e Diógenes em `11/2026`).
   - **Encargo Patronal RGPS**: **`20,00%` Parte Patronal + `1,00%` FAP/RAT** sobre a remuneração bruta tributável integral (sem teto — ex.: Vereadores `69.427,51 * 20% = 13.885,50` + `1% = 694,27`; Comissionados `49.298,82 * 20% = 9.859,76` + `1% = 492,98`).
3. **IRRF (`531` — Tabela Progressiva + Redutor 2026 da Lei 15.270/2025)**:
   - **Rendimento Tributável (`RT`)**: `Proventos Tributáveis` (exclui Aux. Alimentação `258`, Aux. Saúde `187`, Diárias `1160`, Bolsa Estágio `1238`).
   - **Base Exibida (`Base IRRF`)**: `RT - Previdência Oficial (INSS ou IPESI)`.
   - **Dedução mais benéfica**: Compara `Previdência Oficial + (n_dependentes * R$ 189,59)` vs. **Desconto Simplificado Mensal (`R$ 607,20`)** — usa o maior!
   - **Tabela Base**:
     - Até `2.428,80`: Isento
     - `2.428,81` a `2.826,65`: `7,5%` (deduz `182,16`)
     - `2.826,66` a `3.751,05`: `15,0%` (deduz `394,16`)
     - `3.751,06` a `4.664,68`: `22,5%` (deduz `675,49`)
     - Acima de `4.664,68`: `27,5%` (deduz `908,73`)
   - **Redutor 2026 (Lei 15.270/2025)**:
     - Se `RT <= R$ 5.000,00`: Redutor limita o imposto a `R$ 0,00` (isenção total).
     - Se `R$ 5.000,01 <= RT <= R$ 7.350,00`: `redutor = max(0, 978,62 - 0,133145 * RT)`, subtraído do imposto apurado!
     - Acima de `R$ 7.350,00`: redutor `0,00`.
   - Suporte a **IRRF complementar / base externa** por servidor (casos reais: Diógenes, Jonatas, Patrícia).
4. **Outros Descontos Recorrentes / Variáveis**:
   - `120` Mensalidade Associação (`R$ 30,36` configurável, adesão por servidor).
   - `182` Desconto Plano Odontológico (`R$ 52,36`).
   - `1082` Plano Saúde ASPMI (titular, conforme faixa/plano), `188` Dependente Pl. Saúde 1, `976` Dependente Pl. Saúde 2, `190` Despesas/Coparticipação Pl. Saúde.
   - Empréstimos Consignados com controle de parcela `[atual/total]` (`139`, `1025`, `1032`, `1058`, `1066` Sicredi; `969`, `985` BB; `1105`, `1133`, `1200` Acredicoop), respeitando margem consignável de 30% (Art. 21 § único Res. 07/2014).

---

## 6. Férias, Licença-Prêmio e 13º Salário (`LC nº 44/2014` e `LC nº 76/2019`)

1. **Férias (`Arts. 60 a 68 da LC nº 44/2014`)**:
   - **Abrangência**: Servidores Efetivos (`ESTATUTARIO`) e Comissionados (`COMISSIONADO`). Vereadores (`AGENTE_POLITICO`) não possuem férias estatutárias.
   - **Período Aquisitivo (Art. 60)**: 12 meses de exercício = `30 dias` de férias.
   - **Período Concessivo & Limite Anti-Dobra (Arts. 61 e 67)**: Janela ordinária nos 12 meses subsequentes ao término do aquisitivo. É proibida a acumulação de mais de **2 períodos** (`Art. 61`); completar o 3º período aquisitivo sem usufruir o 1º obriga o pagamento **em dobro** (`Art. 67`, limite máximo = `fimAquisitivo + 24 meses`).
   - **Adicional de Férias (Art. 63)**: **`1/2` (`50%`) da remuneração**, pago até 2 dias antes do início do gozo (`1/3` no Art. 64 aplica-se somente ao Magistério).
   - **Abono Pecuniário (Art. 60 §1º)**: Conversão facultativa de **`1/3` (`10 dias`)** em pecúnia indenizatória, desde que requerida com pelo menos **30 dias** de antecedência.

2. **Licença-Prêmio por Assiduidade (`Arts. 106 a 112 da LC nº 44/2014`)**:
   - **Abrangência**: Exclusiva de servidores titulares de cargo efetivo (`ESTATUTARIO`, `Art. 106 caput`).
   - **Período Aquisitivo — Quinquênio (Art. 106)**: A cada **5 anos** de efetivo serviço público municipal = **`90 dias`** de licença remunerada (`30 dias` na regra de transição do `§1º` para quinquênios fechados antes de `12/09/2014` sem pedido anterior; cada 3 faltas injustificadas no ano reduzem 30 dias conforme `§2º`).
   - **Concessão e Limite Legal (Art. 108)**: Usufruível a qualquer tempo mediante requerimento com **45 dias** de antecedência (`§1º`), parcelável em **até 3 períodos** (`§1º`), despacho/concessão em até **180 dias** (`§2º`), limite simultâneo de `1/5` dos servidores do setor (`§3º`), e **obrigatoriamente gozada integralmente antes da aposentadoria** (`Art. 108 caput`, ressalvada indenização na inativação pelo `Art. 111`).
   - **Conversão em Pecúnia (Art. 110)**: Até **`1/3` (`30 dias`)** por quinquênio a título de indenização.

3. **13º Salário / Gratificação Natalina (`Arts. 69 a 72 da LC nº 44/2014`)**:
   - Devido exclusivamente aos servidores **Efetivos (`ESTATUTARIO`)** e **Comissionados (`COMISSIONADO`)**. **Vereadores (`AGENTE_POLITICO`) e Estagiários (`ESTAGIARIO`) não recebem 13º Salário**.

4. **Imutabilidade Legal da Matriz de Progressão (`Art. 2º da LC nº 76/2019`)**:
   - Os percentuais acumulados das 15 classes (`I/B = 0%`, `II/C = 4,14%`, `III/D = 8,44%`, ..., `XV/P = 73,84%`) são fixados em lei complementar e bloqueados contra edição manual na interface e na API.
