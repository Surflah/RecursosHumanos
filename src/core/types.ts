export type RegimeFuncional =
  | "AGENTE_POLITICO"   // 1 - Agente Político (Vereadores / Presidente)
  | "ESTATUTARIO"       // 2 - Estatutário (Efetivos)
  | "COMISSIONADO"      // 5 - Comissionados
  | "ESTAGIARIO";       // 7 - Estagiários

export type CategoriaPadrao = "EFETIVO" | "COMISSIONADO" | "POLITICO" | "ESTAGIO";

export interface PadraoVencimento {
  id: string;
  codigo: string;               // "1", "2", "3", "4", "5", "6", "7", "8", "SUB_VER", "SUB_PRES", "ESTAGIO"
  nome: string;                 // Ex: "Padrão 7 — Direção Superior / Assessoria Jurídica"
  categoria: CategoriaPadrao;
  valorBase: number;            // Valor em R$ (ex: 13075.60)
  cargaHorariaSemanalRef: number; // Ex: 30 (ou 10 no Padrão 3)
  cargosVinculados: string;     // Descrição dos cargos vinculados pela Res. 07/2014
  observacao?: string;
  updatedAt?: string;
}

export interface NivelProgressao {
  nivel: number;                // 1 a 15
  romano: string;               // "I" a "XV"
  classeLetra: string;          // "B" a "P"
  tempoAnos: number;            // 0, 2, 4, ... 20
  percentual: number;           // 0, 4.14, 8.44, ... 73.84
}

export interface FuncaoGratificadaConfig {
  codigo: string;               // "FG-01", "FG-02", "FG-03"
  codigoRubrica: string;        // "1106", "63", etc.
  descricao: string;            // "F.G. 1 - LC 76/2019"
  valor: number;                // 2879.09, 1919.36
  setores: string;              // Setores atendidos conforme Arts. 14-16 Res. 07/2014
}

export interface FaixaAuxilioSaude {
  id: number;
  faixaNome: string;            // "0 - 18", "19 a 23", etc.
  idadeMin: number;
  idadeMax: number;
  tetoContribuicao: number;     // Ex: 354.87
}

export interface FaixaInss {
  ordem: number;
  ateValor: number;             // 1621.00, 2902.84, 4354.27, 8475.55
  aliquota: number;             // 7.5, 9, 12, 14
}

export interface FaixaIrrf {
  ordem: number;
  ateValor: number | null;      // null = sem limite (acima de 4664.68)
  aliquota: number;             // 0, 7.5, 15, 22.5, 27.5
  parcelaDeduzir: number;       // 0, 182.16, 394.16, 675.49, 908.73
}

export interface ConfiguracaoGeralFolha {
  // Referência de horas padrão
  horasMensaisPadrao: number;             // 180.00
  // Anuênio (Cód. 12)
  anuenioCodigoRubrica: string;           // "12"
  anuenioIncrementoAnualPct: number;      // 2.00 (% ao ano)
  anuenioTetoPct: number;                 // 35.00 (%)
  // Adicional de Capacitação (Cód. 26 — Art. 22 §3º e Art. 23 Res. 07/2014: sem limite máximo acumulado)
  capacitacaoCodigoRubrica: string;       // "26"
  capacitacaoPadraoBaseCodigo: string;    // "7" (usa valorBase do Padrão 7!)
  capacitacaoPctPorCurso: number;         // 2.00 (% por curso anual de 80h)
  capacitacaoTetoPct: number;             // 0 = Sem teto legal (Art. 23 Res. 07/2014)
  // Adicionais de Formação Acadêmica (Art. 22 §4º — sobre Padrão Base Capacitação)
  formacaoPadraoBaseCodigo: string;       // "7"
  formacaoEnsinoMedioDiretaPct: number;   // 3.00
  formacaoEnsinoMedioIndiretaPct: number; // 3.00
  formacaoTecnicoDiretaPct: number;       // 3.00
  formacaoTecnicoIndiretaPct: number;     // 1.00
  formacaoGraduacaoDiretaPct: number;     // 8.00 (máx 2 cursos = 16%)
  formacaoGraduacaoIndiretaPct: number;   // 3.00
  formacaoPosDiretaPct: number;           // 12.00 (máx 3 cursos = 36%)
  formacaoPosIndiretaPct: number;         // 3.00
  formacaoMestradoDiretaPct: number;      // 16.00
  formacaoMestradoIndiretaPct: number;    // 3.00
  formacaoDoutoradoDiretaPct: number;     // 20.00
  formacaoDoutoradoIndiretaPct: number;   // 3.00
  // Progressão Funcional (Anexo V)
  progressaoIntersticioAnos: number;      // 2 anos
  progressaoEstagioProbatorioAnos: number;// 3 anos
  // Gratificação Participação Comissão Art. 88 (Cód. 1086)
  comissaoValorUpm: number;               // 4.747
  comissaoUpmPorAta: number;              // 40 (-> R$ 189,88 / ata)
  comissaoMaxAtasMes: number;             // 7
  // Auxílio Alimentação (Cód. 258 — Resolução: 14% do Padrão 7)
  auxilioAlimentacaoModo: "PERCENTUAL_PADRAO" | "VALOR_FIXO"; // default "PERCENTUAL_PADRAO"
  auxilioAlimentacaoPadraoCodigo: string; // "7"
  auxilioAlimentacaoPercentual: number;   // 14.00 (% sobre o Padrão 7 = R$ 1.830,58)
  auxilioAlimentacaoValor: number;        // 1830.58 (usado se modo === "VALOR_FIXO")
  // Alertas Antecipados para Publicação de Portaria
  mesesAntecedenciaAlertaPortaria: number;// 2 (avisa 1 a 2 meses antes do aniversário/progressão)
  // Auxílio Saúde Art. 93 (Cód. 187)
  auxilioSaudeRessarcimentoPct: number;   // 50.00
  // Mensalidade Associação (Cód. 120)
  mensalidadeAssociacaoValor: number;     // 30.36
  // Previdência Municipal — IPESI (Cód. 564)
  ipesiAliquotaServidorPct: number;       // 14.00
  ipesiAliquotaPatronalPct: number;       // 15.39
  // INSS Patronal — RGPS
  inssPatronalPct: number;                // 20.00
  inssRatFapPct: number;                  // 1.00
  // IRRF (Cód. 531 — Lei 15.270/2025 vigente em 2026)
  irrfDeduccaoDependente: number;         // 189.59
  irrfDescontoSimplificado: number;       // 607.20
  irrfRedutor2026Ativo: boolean;          // true
  irrfIsencaoRendimentoAte: number;       // 5000.00
  irrfRedutorRendimentoAte: number;       // 7350.00
  irrfRedutorConstante: number;           // 978.62
  irrfRedutorFator: number;               // 0.133145
  // Margem Consignável
  margemConsignavelMaxPct: number;        // 30.00
}

export interface EmprestimoConsignado {
  id: string;
  employeeId: string;
  codigoRubrica: string;        // "139", "1025", "969", "1105", etc.
  descricaoBanco: string;       // "Emprestimo SICREDI", "Emprestimo BB 1", etc.
  valorParcela: number;
  parcelaAtual: number;         // Ex: 31 (na referência base de cadastro)
  totalParcelas: number;        // Ex: 48
  competenciaReferencia: string;// "2026-11" — permite calcular automaticamente a parcela de qualquer mês!
  exibirReferenciaNoRecibo: boolean; // No IPM, cód 139 exibe valor na col Referência e os demais exibem 0,00
  ativo: boolean;
}

export interface RubricaFixaServidor {
  id: string;
  employeeId: string;
  codigoRubrica: string;
  descricao: string;
  tipo: "PROVENTO" | "DESCONTO";
  referencia: number;
  valor: number;
  incidePrevidencia: boolean;
  incideIrrf: boolean;
  ativo: boolean;
}

export interface Employee {
  id: string;
  matricula: string;            // Ex: "604095-00"
  nome: string;                 // Editável livremente (especialmente rotativos: Vereadores / Comissionados)
  cpf?: string;
  dataNascimento?: string;
  regime: RegimeFuncional;
  cargo: string;                // Ex: "Analista de Controle Interno", "Assessor Parlamentar", "Vereadores"
  gabineteOuSetor: string;      // Ex: "2 - Controladoria Interna - Câmara de Vereadores"
  centroCusto: string;          // "01.001.026"
  dataAdmissao: string;         // "YYYY-MM-DD"
  dataDesligamento?: string | null;
  banco?: string;
  agencia?: string;
  conta?: string;
  ativo: boolean;

  // Vínculo com Padrão e Carga Horária
  padraoCodigo: string;         // "1".."8", "SUB_VER", "SUB_PRES", "ESTAGIO"
  cargaHorariaSemanal: number;  // Ex: 30 (no Padrão 3 de 10h gera multiplicador 3x automaticamente!)

  // Progressão Funcional (Efetivos — Anexo V)
  nivelProgressao: number;      // 1 (I) a 15 (XV)
  mesProgressao: number | null; // 1..12 (mês que sobe de classe)
  anoProximaProgressao: number | null; // Ex: 2027, 2028

  // Anuênio (Efetivos — Cód. 12)
  anuenioPct: number;           // Ex: 4.00, 12.00, 35.00
  mesAniversarioAnuenio: number | null; // 1..12 (campo selecionável de mês do aumento anual de +2%!)
  anoUltimoAnuenioAplicado: number | null;

  // Capacitação e Formação Acadêmica (Efetivos — sobre Padrão 7)
  capacitacaoPct: number;       // Ex: 2.00, 4.00, 25.00
  formacaoEnsinoMedioPct: number; // Cód. 121 (ex: 0, 1.00, 3.00)
  formacaoTecnicoPct: number;   // Cód. 27 (ex: 0, 1.00, 3.00)
  formacaoGraduacaoPct: number; // Cód. 980 (ex: 0, 8.00, 16.00)
  formacaoPosPct: number;       // Cód. 981 (ex: 0, 12.00, 24.00, 36.00)
  formacaoMestradoPct: number;  // Cód. 982 (ex: 0, 16.00)
  formacaoDoutoradoPct: number; // Cód. 983 (ex: 0, 20.00)

  // Função Gratificada e Opção Cargo Comissionado (Efetivos)
  funcaoGratificadaCodigo: string | null; // null, "FG-01", "FG-03", etc.
  abonoPermanencia: boolean;    // Cód. 1235 (repete valor da Previdência Municipal 564)

  // Benefícios e Descontos Padrão do Cadastro
  recebeAuxilioAlimentacao: boolean; // Cód. 258
  auxilioSaudeModo: "NENHUM" | "FAIXA_50PCT" | "VALOR_FIXO";
  auxilioSaudeFaixaId: number | null;
  auxilioSaudeValorPlanoMensal: number; // Se FAIXA_50PCT, calcula min(50% plano, teto faixa); se VALOR_FIXO, usa valor direto
  mensalidadeAssociacao: boolean;// Cód. 120 (R$ 30,36)
  planoSaudeAspmiTitularValor: number; // Cód. 1082
  planoSaudeDep1Valor: number;  // Cód. 188
  planoSaudeDep2Valor: number;  // Cód. 976
  planoOdontoValor: number;     // Cód. 182

  // Parâmetros Fiscais (INSS / IRRF / Múltiplos Vínculos)
  dependentesIrrf: number;
  forcarDescontoSimplificadoIrrf: boolean;
  outroVinculoBaseInss: number; // Salário de contribuição já tributado em outro vínculo RGPS no mês
  outroVinculoInssRetido: number; // INSS já retido no outro vínculo (ou calculado automaticamente)
  outroVinculoBaseIrrf: number; // Base tributável externa somada para apuração de IRRF no mês
  irrfComplementarFixo: number; // Valor adicional voluntário/ajuste de IRRF mensal

  observacoes?: string;
}

export interface LancamentoMensalServidor {
  horasTrabalhadas: number;     // Default 180.00 (ex: 108, 78, 72, 174, 120, 42)
  horasAuxilioDoencaArt118: number; // Default 0 (ex: Michele 6.00h)
  atasComissaoArt88: number;    // Default 0 (0 a 7 atas -> Cód. 1086)
  despesasCoparticipacaoSaude: number; // Cód. 190
  diariasValor: number;         // Cód. 1160 (Provento) e 1161 (Desconto espelhado)
  outroVinculoBaseInssMes?: number | null; // Override pontual no mês (ex: mudança de cargo no mesmo mês)
  outroVinculoBaseIrrfMes?: number | null;
  irrfOverrideManual?: number | null;      // Se preenchido, força o valor exato do IRRF no mês
  inssOverrideManual?: number | null;      // Se preenchido, força o valor exato do INSS/IPESI no mês
  linhasManuais?: LinhaHolerite[];         // Verbas avulsas extras adicionadas no mês
  codigosExcluidosMes?: string[];          // Permite suprimir uma verba automática específica no mês
}

export interface LinhaHolerite {
  codigo: string;
  descricao: string;
  tipo: "PROVENTO" | "DESCONTO";
  referencia: number;
  valor: number;
  incidePrevidencia: boolean;
  incideIrrf: boolean;
  origem: "AUTOMATICO" | "EMPRESTIMO" | "VARIAVEL" | "MANUAL";
}

export interface ResultadoHolerite {
  competencia: string;          // "2026-11"
  employeeId: string;
  matricula: string;
  nome: string;
  cargo: string;
  regime: RegimeFuncional;
  centroCusto: string;
  gabineteOuSetor: string;
  dataAdmissao: string;
  banco?: string;
  agencia?: string;
  conta?: string;
  padraoCodigo: string;
  nivelProgressao: number;
  anuenioPctAplicado: number;
  alertasMes: AlertaEvolucaoMes[];
  linhas: LinhaHolerite[];
  totalProventos: number;
  totalDescontos: number;
  salarioLiquido: number;
  salarioBasePrevidencia: number;
  baseCalculoPatronalRgps: number; // Sem teto para RGPS (Vereadores e Comissionados)
  baseIrrf: number;
  margemConsignavelLimite: number;
  margemConsignavelUsada: number;
}

export interface AlertaEvolucaoMes {
  tipo:
    | "ANUENIO"
    | "PROGRESSAO"
    | "ALERTA_PORTARIA_PREVIA"
    | "PARCELA_FINAL_EMPRESTIMO"
    | "MARGEM_CONSIGNAVEL";
  employeeId: string;
  nome: string;
  descricao: string;
  valorAnterior?: string;
  valorNovo?: string;
  competenciaAlvo?: string;
  portariaRegistrada?: string | null;
}

export type CategoriaEvolucaoVerba =
  | "NOMEACAO_POSSE"
  | "ANUENIO"
  | "PROGRESSAO"
  | "CAPACITACAO"
  | "FORMACAO_ENSINO_MEDIO"
  | "FORMACAO_TECNICO"
  | "FORMACAO_GRADUACAO"
  | "FORMACAO_POS"
  | "FORMACAO_MESTRADO"
  | "FORMACAO_DOUTORADO"
  | "FUNCAO_GRATIFICADA"
  | "COMISSAO_ART88"
  | "AUXILIO_SAUDE"
  | "ABONO_PERMANENCIA";

export interface HistoricoEvolucaoVerba {
  id: string;
  employeeId: string;
  categoria: CategoriaEvolucaoVerba;
  competenciaVigencia: string;  // "YYYY-MM" (mês em que passa a produzir efeito financeiro)
  dataAto: string;              // "YYYY-MM-DD" (data da portaria/homologação)
  numeroPortaria: string;       // Ex: "Portaria nº 722/2026"
  processoOuCurso: string;      // Ex: "Pós-Graduação em Gestão Pública (360h)" ou "Interstício 2024-2026"
  referenciaAnterior: number;   // Ex: 2 (%) ou 1 (Nível I)
  referenciaNova: number;       // Ex: 4 (%) ou 2 (Nível II)
  codigoAuxiliar?: string | null; // Ex: "FG-01", "FG-03" quando categoria === "FUNCAO_GRATIFICADA"
  status: "VIGENTE" | "HISTORICO" | "AGENDADO" | "SUSPENSO";
  observacoes: string;
  urlSapl?: string | null;      // Link direto da norma jurídica no SAPL
  urlPdf?: string | null;       // Link direto do PDF assinado no SAPL
  updatedAt?: string;
}

export interface ParametroIndividual13 {
  employeeId: string;
  avosoverride?: number | null;       // 0 a 12 (null = automático pela data de admissão)
  mesesFgNoAno?: number | null;       // 0 a 12 (proporção de FG no ano — Art. 69 §3º)
  mediaVariaveisMensal?: number;      // Média mensal de verbas variáveis (ex: Art. 88 / HE)
  adiantamento1aParcelaPago?: number | null; // null = 50% automático; 0 = não adiantou (parcela única)
  incluirNaSimulacao?: boolean;
}

export interface LinhaSimulacao13 {
  employeeId: string;
  matricula: string;
  nome: string;
  cargo: string;
  regime: RegimeFuncional;
  dataAdmissao: string;
  avos: number;                       // 1 a 12
  remuneracaoBaseDezembro: number;    // Vencimento + Anuênio + Cap + Formações
  fgProporcional13: number;
  mediaVariaveis13: number;
  brutoIntegral13: number;            // Proporcional aos avos
  valor1aParcelaAdiantamento: number; // 50% (sem descontos)
  basePrevidencia13: number;
  descontoPrevidencia13: number;      // IPESI 14% ou INSS progressivo
  abonoPermanencia13: number;
  baseIrrf13: number;
  descontoIrrf13: number;
  liquido2aParcela: number;
  liquidoTotal13: number;             // 1ª parcela + 2ª parcela líquida
  encargoPatronal13: number;
}

export interface ResumoSimulacao13 {
  ano: number;
  linhas: LinhaSimulacao13[];
  totalFuncionarios: number;
  totalBruto13: number;
  total1aParcela: number;
  totalPrevidenciaServidor13: number;
  totalIrrf13: number;
  totalLiquido2aParcela: number;
  totalLiquidoGeral13: number;
  totalEncargoPatronalInss13: number;
  totalEncargoPatronalIpesi13: number;
  totalEncargosPatronais13: number;
  custoGlobal13ComEncargos: number;
}

export interface ResumoRegimeFolha {
  regime: RegimeFuncional;
  regimeLabel: string;
  quantidadeFuncionarios: number;
  proventosAgrupados: { codigo: string; descricao: string; referenciaTotal: number; valorTotal: number }[];
  descontosAgrupados: { codigo: string; descricao: string; referenciaTotal: number; valorTotal: number }[];
  totalProventos: number;
  totalDescontos: number;
  totalLiquido: number;
  encargos: {
    tipo: "INSS" | "IPESI" | "NENHUM";
    baseCalculo: number;
    partePatronalPct: number;
    partePatronalValor: number;
    fapPct: number;
    fapValor: number;
    totalEncargos: number;
  };
  totalBrutoComEncargos: number;
  totalLiquidoComEncargos: number;
}

export interface ResumoGeralFolha {
  competencia: string;
  porRegime: ResumoRegimeFolha[];
  proventosGerais: { codigo: string; descricao: string; referenciaTotal: number; valorTotal: number }[];
  descontosGerais: { codigo: string; descricao: string; referenciaTotal: number; valorTotal: number }[];
  totalFuncionarios: number;
  totalProventos: number;
  totalDescontos: number;
  totalLiquido: number;
  encargosInssBase: number;
  encargosInssPatronal: number;
  encargosInssFap: number;
  encargosInssTotal: number;
  encargosIpesiBase: number;
  encargosIpesiTotal: number;
  totalEncargosPatronais: number;
  totalGeralBrutoComEncargos: number;
  totalGeralLiquidoComEncargos: number;
  alertasCompetencia: AlertaEvolucaoMes[];
}

export type TipoControleFeriasLicenca = "FERIAS" | "LICENCA_PREMIO";

export type StatusPeriodoFeriasLicenca =
  | "EM_AQUISICAO"
  | "DISPONIVEL"
  | "PARCIAL"
  | "QUITADO"
  | "VENCENDO"
  | "CRITICO_DOBRA";

export interface PeriodoControleFeriasLicenca {
  id: string;
  employeeId: string;
  tipo: TipoControleFeriasLicenca;
  inicioAquisitivo: string;          // "YYYY-MM-DD"
  fimAquisitivo: string;             // "YYYY-MM-DD"
  inicioConcessivo: string;          // "YYYY-MM-DD"
  fimConcessivoIdeal: string | null; // "YYYY-MM-DD" (+12m p/ Férias; null p/ Licença-Prêmio)
  dataLimiteLegal: string | null;    // "YYYY-MM-DD" (+24m limite máx anti-dobra Art. 61/67 p/ Férias)
  textoLimiteLegal: string;          // Regra legal do limite (Arts. 61/67 ou Art. 108 LC 44/2014)
  dataLimiteAnotadaRh?: string | null; // Data limite anotada/combinada pelo RH ("YYYY-MM-DD")
  anotacaoLimite?: string;           // Observação/anotação do RH sobre limite ou programação
  diasDireito: number;               // 30 (Férias ou LP pré-2014 Art. 106 §1º) ou 90 (LP quinquênio Art. 106)
  diasGozados: number;
  diasConvertidosPecunia: number;
  diasSaldo: number;
  status: StatusPeriodoFeriasLicenca;
  observacoes?: string;
  updatedAt?: string;
}

export interface RegistroPortariaFeriasLicenca {
  id: string;
  employeeId: string;
  periodoId?: string | null;
  tipo: TipoControleFeriasLicenca;
  numeroPortaria: string;            // Ex: "Portaria nº 736/2026"
  dataAto: string;                   // "YYYY-MM-DD"
  inicioAquisitivo: string;          // "YYYY-MM-DD"
  fimAquisitivo: string;             // "YYYY-MM-DD"
  inicioGozo: string;                // "YYYY-MM-DD"
  fimGozo: string;                   // "YYYY-MM-DD"
  diasGozo: number;                  // Dias de afastamento efetivo
  diasPecunia: number;               // Dias convertidos em pecúnia (até 10d Férias / 30d LP)
  saldoRemanescenteAposAto?: number | null;
  antecipacao13?: boolean;
  vinculoAnterior?: boolean;
  status: "VIGENTE" | "RETIFICADA" | "HISTORICO";
  processoOuResumo: string;
  observacoes: string;
  urlSapl?: string | null;
  urlPdf?: string | null;
  updatedAt?: string;
}

export interface AlertaFeriasLicenca {
  id: string;
  employeeId: string;
  matricula: string;
  nome: string;
  cargo: string;
  regime: RegimeFuncional;
  periodoId: string;
  tipo: TipoControleFeriasLicenca;
  severidade: "CRITICO" | "ATENCAO" | "PLANEJAMENTO";
  titulo: string;
  descricao: string;
  diasSaldo: number;
  inicioAquisitivo: string;
  fimAquisitivo: string;
  fimConcessivoIdeal?: string | null;
  dataLimiteLegal?: string | null;
  dataLimiteAnotadaRh?: string | null;
  anotacaoLimite?: string;
}

export interface SimulacaoFinanceiraFeriasLicenca {
  employeeId: string;
  matricula: string;
  nome: string;
  cargo: string;
  regime: RegimeFuncional;
  remuneracaoBaseMensal: number;
  diasFeriasGozo: number;
  diasFeriasAbonoPecuniario: number;
  valorAdicionalMeioFerias: number;
  valorAbonoPecuniarioFerias: number;
  totalExtraBrutoFerias: number;
  diasLicencaPremioPecunia: number;
  valorIndenizacaoLicencaPremio: number;
}

export type TipoSolicitacaoCat =
  | "CAPACITACAO"
  | "ENSINO_MEDIO"
  | "TECNICO"
  | "GRADUACAO"
  | "POS_GRADUACAO"
  | "MESTRADO"
  | "DOUTORADO"
  | "RESERVA_DIREITO_FUTURO";

export type SituacaoJulgamentoCat = "DEFERIDO" | "EM_DILIGENCIA" | "INDEFERIDO";

export interface ItemRequerimentoCat {
  id: string;
  employeeId: string;
  tipo: TipoSolicitacaoCat;
  percentualSolicitado: number;
  cargaHoraria: number;
  cursosDescricao: string;
  referenciaAtaProtocolo: string;
  situacao: SituacaoJulgamentoCat;
  observacaoComissao: string;
  overridePercentualAtual?: number | null;
}

export type ModoReflexoFeriasParecer =
  | "COMPLETO_COM_ABONO"   // 1/2 Art. 63 + Abono 1/3 + 1/3 s/ Abono (17/18 = 94,4444% — metodologia Parecer 01/2025)
  | "APENAS_MEIO_ART63"    // 1/2 Art. 63 (50,00%)
  | "SEM_REFLEXO_FERIAS";  // Apenas 12 meses + 13º

export interface ParametrosOrcamentariosParecer {
  numeroParecer: string;
  anoBaseRealizado: number;
  anoImpacto1: number;
  dataEmissao: string;
  referenciaProcessoCat: string;
  leiPpa: string;
  leiLdo: string;
  leiLoa: string;
  dotacoesOrcamentarias: string;
  normaIndiceAno1: string;
  normaIndiceAno2: string;
  normaIndiceAno3: string;

  incluirEmDiligenciaNaEstimativa: boolean;
  modoReflexoFerias: ModoReflexoFeriasParecer;
  mesesAntesRevisaoAno1: number;
  overrideValorPadrao7Base?: number | null;

  // Anexo I — Exercício Base Realizado (Jan–Dez / LRF Art. 18 §2º)
  gastosFolhaAnoBase: number;
  gastoPatronalInssAnoBase: number;
  gastoPatronalIpesiAnoBase: number;

  // Projeções de Folha para os 3 Exercícios (LRF Art. 16, I)
  indiceRevisaoAno1Pct: number;
  indiceRevisaoAno2Pct: number;
  indiceRevisaoAno3Pct: number;

  aumentoRevisaoGeralAno1: number;
  progressoesAnueniosAno1: number;
  feriasVencidasExerciciosAnterioresAno1: number;
  licencaPremioAVencerAno1: number;
  novasVagasDescricaoAno1: string;
  novasVagasValorAno1: number;
  estimativaPatronalAno1: number;

  overrideAumentoRevisaoAno2?: number | null;
  estimativaPatronalAno2: number;

  overrideAumentoRevisaoAno3?: number | null;
  estimativaPatronalAno3: number;

  // Anexo II — Duodécimo (CRFB Art. 29-A, §1º — Limite 70%)
  duodecimoAno1: number;
  overrideDuodecimoAno2?: number | null;
  overrideDuodecimoAno3?: number | null;

  // Anexo III — Receita Corrente Líquida do Município (LRF Art. 20, III, "a" — Limite 6%)
  rclMunicipioAno1: number;
  overrideRclMunicipioAno2?: number | null;
  overrideRclMunicipioAno3?: number | null;

  // Assinatura e observações finais
  notaComplementarParecer: string;
  signatarioNome: string;
  signatarioRegistro: string;
  signatarioCargo: string;
}

export interface ProcessoParecerCat {
  id: string;
  titulo: string;
  anoProcesso: number;
  anoVigenciaFinanceira: number;
  statusProcesso: "EM_ELABORACAO" | "EMITIDO";
  parametros: ParametrosOrcamentariosParecer;
  itens: ItemRequerimentoCat[];
  updatedAt?: string;
}

export interface ConfiguracaoAlertasEmail {
  ativo: boolean;
  remetenteEmail: string;
  remetenteNome: string;
  destinatarios: string[];
  copiaCc: string[];
  diaEnvioMes: number;
  horaEnvio: string;
  mesesRetroativosVerificacaoSapl: number;
  mesesAntecedencia: number;
  enviarMesmoSemPendencias: boolean;
  ultimoEnvioCompetencia: string | null;
  ultimoEnvioEm: string | null;
  ultimoEnvioStatus: "OK" | "ERRO" | null;
  ultimoEnvioResumo: string | null;
}
