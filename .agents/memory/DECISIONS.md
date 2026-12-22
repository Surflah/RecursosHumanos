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

## ADR-006 — Controle de Férias e Licença-Prêmio via SAPL, Travamento Legal da Matriz LC 76/2019 e Exclusão de Vereadores do 13º
- **Data**: 2026-12-07
- **Contexto**: Solicitação do usuário para (1) implementar o controle completo de Férias e Licença-Prêmio com regras legais, histórico do SAPL, alertas e anotação de limite pelo RH; (2) tornar não editável a coluna `% Acumulado` da Matriz Salarial de Evolução Funcional (`LC nº 76/2019`); e (3) excluir Vereadores do 13º Salário.
- **Decisão**:
  1. Decodificados os **Arts. 60 a 68** (Férias: aquisitivo 12m = 30d p/ efetivos e comissionados; concessivo 12m; limite máximo anti-dobra de 2 períodos sob pena de pagamento em dobro pelo Art. 67; adicional estatutário de `1/2` = 50% no Art. 63; abono pecuniário de `1/3` = 10d requerido 30d antes no Art. 60 §1º) e **Arts. 106 a 112** da `LC nº 44/2014` (Licença-Prêmio: quinquênio de 5 anos = 90d exclusivo de efetivos, 30d na transição pré-2014 do Art. 106 §1º; parcelável em até 3x com pedido 45d antes; gozo obrigatório antes da aposentadoria pelo Art. 108; pecúnia de até `1/3` = 30d no Art. 110).
  2. Extraídos todos os 215 PDFs de portarias de Férias e Licença-Prêmio do SAPL, gerando [`src/core/ferias-licencas-seed.ts`](../../src/core/ferias-licencas-seed.ts) (`176` períodos aquisitivos/quinquênios reconciliados + `147` concessões oficiais com links `urlSapl` e `urlPdf`), [`src/core/ferias-engine.ts`](../../src/core/ferias-engine.ts), tabelas SQLite `periodos_ferias_licencas` e `historico_ferias_licencas`, endpoint `/api/ferias-licencas` e tela `/ferias-licencas` com edição livre de `dataLimiteAnotadaRh` + `anotacaoLimite`.
  3. Travados os percentuais acumulados de progressão (`0%` a `73,84%`, Art. 2º da LC nº 76/2019) na UI (`/padroes`), na API (`/api/padroes` HTTP 403) e no contexto do banco (`SEED_NIVEIS_PROGRESSAO`).
  4. Excluído o regime `AGENTE_POLITICO` (Vereadores e Presidente) do motor `simularDecimoTerceiro` e da tela `/decimo-terceiro`.
- **Impacto**: Gestão integral de prazos concessivos e saldos de férias/licença-prêmio fiel às portarias do SAPL, blindagem dos percentuais legais de progressão e conformidade constitucional/regimental do 13º salário.

## ADR-007 — Demonstrativo Oficial A4 em PDF e Memória de Cálculo Editável para Processos de Férias e Licença-Prêmio
- **Data**: 2026-12-14
- **Contexto**: O usuário apresentou a planilha oficial utilizada pelo RH nos processos de férias e solicitou evoluir o simulador para manter a mesma clareza matemática (trazendo valores/saldos automaticamente com permissão de editar a base e demais campos, destacando que os dias de férias em si são pagos na folha mensal e não no pagamento avulso de férias) e emitir documento institucional em PDF com brasão da Câmara, data e assinaturas para instruir o processo.
- **Decisão**:
  1. Implementado `calcularDemonstrativoProcessoFerias` em [`src/core/ferias-engine.ts`](../../src/core/ferias-engine.ts) contemplando: composição automática da Remuneração Base por competência (Art. 65 LC 44/2014) com override manual; controle de dias adquiridos, penalidades por faltas injustificadas, suspensões, dias já tirados no histórico do período, dias neste pedido (gozo), dias vendidos (abono pecuniário) e saldo remanescente; linha informativa destacada para o salário pago na folha mensal (sem somar em duplicidade); e memória de pagamento com `Férias 1/2` (50% Art. 63), `Férias Abono Pecuniário` (`Base / 30 × dias vendidos`), `1/3 Abono Pecuniário` (`1/3` sobre o abono), opção de adiantamento de 50% do 13º e seletor de IRRF (folha mensal `R$ 0,00`, cálculo automático 2026 ou manual).
  2. Criado o componente [`src/components/SimuladorDemonstrativoFerias.tsx`](../../src/components/SimuladorDemonstrativoFerias.tsx) com atalhos diretos `📄 PDF / Cálculo` em cada período e portaria de `/ferias-licencas`, layout A4 institucional com brasão da Câmara (`/brasao-camara.png`) e impressão limpa (`@page { size: A4 portrait }` + nomeação automática do arquivo PDF).
- **Impacto**: Substituição integral da planilha manual por um documento oficial padronizado, rastreável e conferido ao centavo (`R$ 7.753,02 + R$ 5.168,68 + R$ 1.722,89 = R$ 14.644,59` sobre base `R$ 15.506,04`) pronto para anexar ao processo administrativo.

## ADR-008 — Módulo de Parecer Contábil e Financeiro (LRF / CRFB) e Gestão Anual de Deferimentos da CAT
- **Data**: 2026-12-16
- **Contexto**: Necessidade de emitir o Parecer Contábil Legislativo de Impacto Orçamentário-Financeiro (seguindo o modelo oficial `Parecer Contábil nº 01/2025` e seus Anexos I, II e III) a partir dos resultados da Comissão de Avaliação de Titulação (CAT), pré-preenchido em 2026 com as Atas `04/2026`, `05/2026` e `06/2026` (`Edital nº 03/2026/CAT`), permitindo entrada manual de dados orçamentários externos (LOA, Duodécimo, RCL, Folha realizada) e seleção de deferimentos por servidor nos exercícios seguintes.
- **Decisão**:
  1. Criados [`src/core/parecer-cat-engine.ts`](../../src/core/parecer-cat-engine.ts) e [`src/core/parecer-cat-seed.ts`](../../src/core/parecer-cat-seed.ts) reproduzindo a metodologia oficial anualizada (`12m c/ RGA + 13º + reflexo de férias = 14,3919x` sobre o Padrão 7) e validando os tetos fiscais de `70%` do Duodécimo (Art. 29-A, §1º CRFB) e `6%` da RCL Municipal (Art. 20, III, "a" LRF).
  2. Persistidos os processos anuais na tabela SQLite `processos_parecer_cat` via `/api/parecer-contabil`, com tela completa em `/parecer-contabil` e renderizador A4 [`src/components/ParecerContabilDocumentView.tsx`](../../src/components/ParecerContabilDocumentView.tsx).
- **Impacto**: Automação completa e auditável da emissão anual do Parecer Contábil de Capacitação e Titulação para 2026/2027 e todos os exercícios futuros.

## ADR-009 — Revisão Integral da Resolução nº 07/2014 (Arts. 22 e 23): Capacitação sem Teto Acumulado × Limites Estritos das Formações Acadêmicas + Assinatura Contábil em Branco
- **Data**: 2026-12-16
- **Contexto**: Ao revisar a `Resolução Legislativa nº 07/2014` compilada (atualizada até a `Resolução nº 25/2025`) e os PDFs oficiais das Portarias `559/2025` e `659/2026` do SAPL, constatou-se que os `25%` exibidos em `11/2026` pelos 5 servidores veteranos representavam `1%` (pré-2015) + `12 × 2%` (2015–2026), e que o **Art. 23 não impõe teto percentual acumulado ao Adicional de Capacitação (`+2%/ano` por 80h)** — impondo tetos apenas à Progressão Funcional (`73,84%`), ao Anuênio (`35,00%`) e mantendo limites estritos às **Formações Acadêmicas (`Art. 22, § 4º, I–V`)**. Adicionalmente, o usuário solicitou deixar os campos de assinatura do Parecer Contábil em branco para preenchimento pelo contador responsável.
- **Decisão**:
  1. Definido `capacitacaoTetoPct = 0` (sem teto acumulado na carreira) em `seed-2026.ts`, `payroll-engine.ts`, `thirteenth-engine.ts`, `parecer-cat-engine.ts` e na migração SQLite idempotente `migracao_res07_limites_art22_art23_v2`, corrigindo ainda as cadeias históricas de Capacitação dos 5 veteranos em `sapl-portarias-seed.ts` (de `23% → 25%` até 2026, gerando `25% → 27%` em 2027).
  2. Mantidos e reforçados **todos os limites legais das Formações Acadêmicas (`Art. 22, § 4º, III–V`)** tanto no motor da folha (`Math.min`) quanto no CAT/Parecer Contábil: Classe A Ensino Médio (`1 curso / 3%`), Classe B Técnico (`1 curso / 3% direta ou 1% indireta`), Classe C Graduação (`2 cursos / 16%`), Classe D Especialização (`3 cursos / 36%` e **máx. 1/ano**), Classe E Mestrado (`1 curso / 16%` + alerta pós-estágio probatório) e Classe F Doutorado (`1 curso / 20%` + alerta pós-estágio probatório).
  3. Deixados em branco `signatarioNome`, `signatarioRegistro` e `signatarioCargo` no `SEED_PROCESSO_CAT_2026_2027` e no documento A4 para assinatura manual ou preenchimento pelo contador designado.
- **Impacto**: Conformidade absoluta com a Resolução nº 07/2014: os 10 deferimentos de Capacitação do Edital 03/2026 (`+2%` cada = `+20%`) + 2 Especializações (`+24%`) apuram exatamente `R$ 82.800,65` anualizados em 2027 sem distorções nem quebra dos tetos acadêmicos.

## ADR-010 — Portal Central com Login Único SSO Somente Visualização (`camara_portal_sso`) para os 9 Sistemas da VPS
- **Data**: 2026-12-16
- **Contexto**: O usuário solicitou proteger `https://sistemas.camaraitapoa.sc.gov.br/` com área de login configurável para demonstração, permitindo que um visitante autenticado no portal visualize qualquer um dos 9 sistemas da VPS em modo somente leitura, sem alterar os logins normais dos servidores.
- **Decisão**:
  1. Implantado o serviço Node.js/SQLite `sistemas.service` (`/var/www/sistemas-portal/server.mjs` na porta `3011` atrás de Nginx + Let's Encrypt), emitindo o cookie `camara_portal_sso` (JWT HMAC-SHA256 com `Domain=.camaraitapoa.sc.gov.br`, `HttpOnly`, `Secure`, `SameSite=Lax`), trilha de auditoria e painel administrativo via `<dialog>` para criar/ativar/desativar contas de visitante com validade opcional e troca de senha com revogação imediata (`token_version`).
  2. Integrado o modo `VIEWER` somente visualização no projeto **Recursos Humanos & Folha** ([`src/lib/session-token.ts`](../../src/lib/session-token.ts), [`src/lib/api-auth.ts`](../../src/lib/api-auth.ts), [`src/middleware.ts`](../../src/middleware.ts) e [`src/components/AppShell.tsx`](../../src/components/AppShell.tsx)) e nos demais 8 sistemas da VPS (`controleinterno`, `eventos`, `pauta`, `emendas`, `comissoes`, `veiculo` PHP, `diariasapp` Django+React via `/portal-sso.html` + `/api/portal-sso/exchange/` e `sgad`/Itapoá Sign Django+Docker via `/portal-sso.html` + `/api/portal-sso/exchange/`), bloqueando quaisquer requisições não-GET (`POST`/`PUT`/`PATCH`/`DELETE`) com HTTP `403`.
- **Impacto**: Experiência de navegação direta em todos os 9 aplicativos a partir de um único login de demonstração no Portal Central, mantendo 100% intactos os fluxos nativos de login (Google OAuth, senha ou CPF) e blindando todas as bases de dados contra escrita por visitantes.

## ADR-011 — Reconciliador Automático de PDF "Recibos de Pagamento" da IPM na Conferência (`/dossie`)
- **Data**: 2026-12-22
- **Contexto**: O usuário precisava enviar diretamente o PDF mensal de Recibos de Pagamento gerado pelo sistema IPM (ex.: 37 páginas de `12/2026`), visualizar **todas as diferenças uma a uma** entre o previsto pelo sistema e o PDF da IPM, e confirmar individualmente quais ajustes aplicar para alinhar o sistema ao PDF oficial.
- **Decisão**:
  1. Criado o motor puro [`src/core/ipm-pdf-reconciler.ts`](../../src/core/ipm-pdf-reconciler.ts) com `parseIpmRecibosText` (sobre saída `pdftotext -layout` normalizando soft-hyphens `\u00AD`, separando `Vencimentos` × `Descontos` pela posição X das colunas e validando cada recibo contra `Total Vencimentos`, `Total Descontos` e `Salário Líquido`) e `compararIpmComSistema`.
  2. Criada a rota [`src/app/api/conferencia-ipm/route.ts`](../../src/app/api/conferencia-ipm/route.ts): upload `multipart/form-data` **100% somente leitura** (zero escrita no banco até confirmação explícita) e ação `aplicar_ajustes` que aplica em ordem segura (configuração global UPM, novos servidores, desligamentos, alterações cadastrais, consignados e lançamentos mensais mesclados atomicamente), gravando trilha `CONFERENCIA_IPM_PDF` em `audit_logs` e recomparando automaticamente ao final.
  3. Criado o componente [`src/components/ImportadorConferenciaIpm.tsx`](../../src/components/ImportadorConferenciaIpm.tsx) integrado como aba principal em [`/dossie`](../../src/app/(protected)/dossie/page.tsx), exibindo KPIs, alterações globais detectadas (ex.: UPM Art. 88), tabela linha a linha com checkboxes individuais e confirmação por servidor ou em lote. Impostos (`INSS`/`IPESI` e `IRRF`) ficam desmarcados por padrão quando o servidor também possui divergências de proventos/horas/cadastro, evitando overrides desnecessários antes do recálculo automático.
- **Impacto**: Conferência mensal de folha inteira (37 servidores) reduzida a segundos, com rastreabilidade centavo a centavo (`0` recibos inconsistentes no PDF real `12/2026`) e controle humano explícito antes de cada alteração.

## ADR-012 — Alertas Mensais Automáticos por E-mail de Portarias do RH (Sincronização Prévia SAPL + Auditoria Retroativa)
- **Data**: 2026-12-22
- **Contexto**: O usuário solicitou que, além dos alertas exibidos na tela inicial (`/`), o sistema dispare todo início de mês um e-mail de `controleinterno@camaraitapoa.sc.gov.br` para `anapaula@camaraitapoa.sc.gov.br` e `elisama@camaraitapoa.sc.gov.br` (com campos editáveis para alterar/adicionar endereços), sincronizando o SAPL antes do envio e destacando explicitamente portarias passadas que **não foram localizadas no SAPL**.
- **Decisão**:
  1. Aprimorado `sincronizarPortariasSaplOnline` em [`src/services/db.ts`](../../src/services/db.ts) para paginar ano atual e anterior na API do SAPL e separar corretamente `PROGRESSAO` × `ANUENIO` (antes ambos caíam em `ANUENIO`).
  2. Criado [`src/core/portarias-alertas-email.ts`](../../src/core/portarias-alertas-email.ts) auditando meses anteriores (tolerância `±1` mês no histórico SAPL), mês atual e janela antecipada, com texto explícito **"Não localizada no SAPL"** sempre que não encontrada.
  3. Criado [`src/services/email-sender.ts`](../../src/services/email-sender.ts) usando **Gmail REST API OAuth2** (`fetch` nativo, zero dependências extras) com escopo restrito `gmail.send` em token separado (`GMAIL_SEND_TOKEN_PATH`), reaproveitando o `credentials.json` já existente na VPS (`GMAIL_OAUTH_CREDENTIALS_PATH`).
  4. Criadas as rotas [`src/app/api/alertas-email/route.ts`](../../src/app/api/alertas-email/route.ts) e [`src/app/api/alertas-email/cron/route.ts`](../../src/app/api/alertas-email/cron/route.ts) (protegida por `x-cron-secret` com `timingSafeEqual` e liberada no `middleware.ts`), além do painel [`src/components/ConfiguracaoAlertasEmailPanel.tsx`](../../src/components/ConfiguracaoAlertasEmailPanel.tsx) em **Configurações → Alertas por E-mail (Portarias)** (`/configuracoes`).
  5. Configurado cron diário às `08:00` (`America/Sao_Paulo`) na VPS que verifica `ativo`, `diaAtual >= diaEnvioMes` e `ultimoEnvioCompetencia !== competenciaAtual` (garantindo um único disparo automático por mês).
- **Impacto**: Automação proativa da confecção e publicação de portarias de Anuênio e Progressão Funcional com conferência automática no SAPL.

## ADR-013 — Leitura Inteligente por IA (Gemini) das Portarias de Férias e Licença-Prêmio do SAPL
- **Data**: 2026-12-22
- **Contexto**: A sincronização automática de Férias e Licença-Prêmio em `sincronizarFeriasLicencasSaplOnline` atribuía mecanicamente `diasGozo = 30`, `diasPecunia = 0` e sobrescrevia portarias do seed em conflito de ID, gerando distorções nos saldos quando a portaria era fracionada (10/15/20 dias), apenas pecúnia ou revogação.
- **Decisão**:
  1. Criado [`src/services/ferias-ia-parser.ts`](../../src/services/ferias-ia-parser.ts) que baixa o PDF oficial da portaria no SAPL, extrai o texto via `pdftotext -layout` (com fallback multimodal `inlineData` PDF para escaneados), consulta Gemini (`gemini-flash-latest` / `gemini-flash-lite-latest`, `temperature: 0.1`, JSON estruturado) com as regras da LC nº 44/2014 e fallback determinístico regex. Extrai `diasGozo`, `diasPecunia`, `inicioGozo`, `fimGozo`, `inicioAquisitivo`, `fimAquisitivo`, `periodoIdSugerido`, `saldoRemanescenteAposAto`, `antecipacao13`, `status` (`VIGENTE`/`RETIFICADA`) e `resumoIa`.
  2. Atualizado `sincronizarFeriasLicencasSaplOnline` em [`src/services/db.ts`](../../src/services/db.ts) para usar `ON CONFLICT(id) DO NOTHING` no seed (preservando ajustes manuais/IA), paginar ano atual e anterior no SAPL e analisar cada nova portaria com IA antes de reconciliar saldos. Criada `reanalisarPortariasFeriasComIA` e exposta via `acao: "reanalisar_ia"` em [`src/app/api/ferias-licencas/route.ts`](../../src/app/api/ferias-licencas/route.ts).
  3. Adicionados em [`/ferias-licencas`](../../src/app/(protected)/ferias-licencas/page.tsx) os botões **"🔄 Sincronizar SAPL (c/ IA)"**, **"🤖 Reanalisar Recentes c/ IA"** e **"🤖 IA"** individual por portaria com PDF.
- **Impacto**: Elimina lançamentos mecânicos de `30 dias`, garantindo apuração precisa de gozo, abono pecuniário, períodos aquisitivos, antecipação de 13º e saldo remanescente.

## ADR-014 — Extensão da Leitura por IA (Gemini) para Todas as Portarias de Carreira e Verbas (`/verbas`)
- **Data**: 2026-12-22
- **Contexto**: Após validar a leitura por IA em Férias/Licença-Prêmio (`10/10` exatas na VPS), o usuário solicitou estender o mesmo leitor inteligente para todos os tipos de portarias de pessoal (Anuênio, Progressão Funcional, Capacitação, Formações Acadêmicas, Função Gratificada, Abono de Permanência e Nomeação/Posse/Exoneração).
- **Decisão**:
  1. Criado [`src/services/evolucoes-ia-parser.ts`](../../src/services/evolucoes-ia-parser.ts) com `pdftotext -layout` + fallback multimodal `inlineData` PDF + Gemini (`gemini-flash-lite-latest` → `gemini-flash-latest` com retentativa 429) e fallback regex. Extrai `categoria`, `competenciaVigencia` real (inclusive efeitos retroativos *"a contar de..."*), `referenciaAnterior`/`referenciaNova`, `codigoAuxiliar` (FG-01/FG-03), `processoOuCurso`, `status` e `resumoIa`.
  2. Integrado em `sincronizarPortariasSaplOnline` em [`src/services/db.ts`](../../src/services/db.ts) (preservando edições manuais/IA com `ON CONFLICT(id) DO NOTHING` no seed e pulando URLs já cadastradas para zero desperdício de cota). Como o cron mensal do e-mail de alertas chama essa função, ele também passa a usar IA automaticamente.
  3. Criada `reanalisarEvolucoesSaplComIA` + `acao: "reanalisar_ia"` em [`src/app/api/evolucoes/route.ts`](../../src/app/api/evolucoes/route.ts) + botões em [`/verbas`](../../src/app/(protected)/verbas/page.tsx).
- **Impacto**: Leitura unificada por IA para todas as portarias do SAPL (Férias, Licença-Prêmio, Anuênio, Progressão, Capacitação, Formação, FG e Nomeações).
