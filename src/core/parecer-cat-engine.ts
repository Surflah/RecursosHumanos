import {
  ConfiguracaoGeralFolha,
  Employee,
  ItemRequerimentoCat,
  ProcessoParecerCat,
  TipoSolicitacaoCat,
} from "./types";
import { PayrollContextTables, round2 } from "./payroll-engine";

export interface MetaTipoCat {
  tipo: TipoSolicitacaoCat;
  labelCurto: string;
  labelParecerAnexo: string;
  percentualPadrao: number;
  tetoMaximoPct: number;
  geraImpactoImediato: boolean;
}

export function obterCatalogoTiposCat(config: ConfiguracaoGeralFolha): Record<TipoSolicitacaoCat, MetaTipoCat> {
  return {
    CAPACITACAO: {
      tipo: "CAPACITACAO",
      labelCurto: "Adicional de Capacitação (+2% / 80h)",
      labelParecerAnexo: "Novas capacitações - 2%*",
      percentualPadrao: config.capacitacaoPctPorCurso || 2,
      tetoMaximoPct: config.capacitacaoTetoPct || 25,
      geraImpactoImediato: true,
    },
    ENSINO_MEDIO: {
      tipo: "ENSINO_MEDIO",
      labelCurto: "Formação — Ensino Médio (+3%)",
      labelParecerAnexo: "Novo ensino médio - 3%*",
      percentualPadrao: config.formacaoEnsinoMedioDiretaPct || 3,
      tetoMaximoPct: 3,
      geraImpactoImediato: true,
    },
    TECNICO: {
      tipo: "TECNICO",
      labelCurto: "Formação — Curso Técnico (+3%)",
      labelParecerAnexo: "Novos técnicos - 3%*",
      percentualPadrao: config.formacaoTecnicoDiretaPct || 3,
      tetoMaximoPct: 3,
      geraImpactoImediato: true,
    },
    GRADUACAO: {
      tipo: "GRADUACAO",
      labelCurto: "Formação — Graduação (+8%)",
      labelParecerAnexo: "Novas graduações - 8%*",
      percentualPadrao: config.formacaoGraduacaoDiretaPct || 8,
      tetoMaximoPct: 16, // Máx. 2 cursos (Art. 22 §4º Classe C)
      geraImpactoImediato: true,
    },
    POS_GRADUACAO: {
      tipo: "POS_GRADUACAO",
      labelCurto: "Titulação — Especialização / Pós (+12%)",
      labelParecerAnexo: "Novas especializações - 12%*",
      percentualPadrao: config.formacaoPosDiretaPct || 12,
      tetoMaximoPct: 36, // Máx. 3 cursos (Art. 22 §4º Classe D)
      geraImpactoImediato: true,
    },
    MESTRADO: {
      tipo: "MESTRADO",
      labelCurto: "Titulação — Mestrado (+16%)",
      labelParecerAnexo: "Novos mestrados - 16%*",
      percentualPadrao: config.formacaoMestradoDiretaPct || 16,
      tetoMaximoPct: 16, // Máx. 1 curso (Art. 22 §4º Classe E)
      geraImpactoImediato: true,
    },
    DOUTORADO: {
      tipo: "DOUTORADO",
      labelCurto: "Titulação — Doutorado (+20%)",
      labelParecerAnexo: "Novos doutorados - 20%*",
      percentualPadrao: config.formacaoDoutoradoDiretaPct || 20,
      tetoMaximoPct: 20, // Máx. 1 curso (Art. 22 §4º Classe F)
      geraImpactoImediato: true,
    },
    RESERVA_DIREITO_FUTURO: {
      tipo: "RESERVA_DIREITO_FUTURO",
      labelCurto: "Reserva de Direito (Formação em Andamento — após conclusão)",
      labelParecerAnexo: "Reserva de direito futuro (sem impacto imediato)",
      percentualPadrao: 0,
      tetoMaximoPct: 0,
      geraImpactoImediato: false,
    },
  };
}

export function obterPercentualAtualDoServidorPorTipo(
  emp: Employee | undefined,
  tipo: TipoSolicitacaoCat
): number {
  if (!emp) return 0;
  switch (tipo) {
    case "CAPACITACAO":
      return emp.capacitacaoPct || 0;
    case "ENSINO_MEDIO":
      return emp.formacaoEnsinoMedioPct || 0;
    case "TECNICO":
      return emp.formacaoTecnicoPct || 0;
    case "GRADUACAO":
      return emp.formacaoGraduacaoPct || 0;
    case "POS_GRADUACAO":
      return emp.formacaoPosPct || 0;
    case "MESTRADO":
      return emp.formacaoMestradoPct || 0;
    case "DOUTORADO":
      return emp.formacaoDoutoradoPct || 0;
    default:
      return 0;
  }
}

export interface LinhaItemCalculadoCat {
  item: ItemRequerimentoCat;
  matricula: string;
  nomeServidor: string;
  cargoServidor: string;
  tipoLabel: string;
  tetoLegalPct: number;
  percentualAtual: number;
  percentualNovoComTeto: number;
  acrescimoEfetivoPct: number;
  atingiuOuMantemTetoSemAumento: boolean;
  consideradoNaEstimativaFinanceira: boolean;
  impactoMensalInicial: number;
  impactoMensalPosRevisao: number;
  impactoAnualizadoTotal: number;
  reflexoPatronalIpesiAnual: number;
}

export interface LinhaResumoCategoriaAnexoI {
  tipo: TipoSolicitacaoCat;
  categoriaLabel: string;
  quantidadeComImpacto: number;
  quantidadeManutencaoTeto: number;
  percentualUnitarioPadrao: number;
  somaPercentualEfetivo: number;
  impactoMensalTotal: number;
  impactoAnualTotal: number;
}

export interface ResultadoParecerContabilCat {
  valorPadrao7Base: number;
  fatorAnualizacao: number;
  fatorFeriasAplicado: number;
  mesesAntesRevisao: number;
  mesesPosRevisao: number;

  linhasItens: LinhaItemCalculadoCat[];
  resumoCategoriasAnexoI: LinhaResumoCategoriaAnexoI[];

  qtdTotalRequerimentos: number;
  qtdDeferidos: number;
  qtdEmDiligencia: number;
  qtdIndeferidos: number;
  qtdComImpactoFinanceiroNovo: number;
  qtdManutencaoTeto25: number;
  qtdReservaDireitoFuturo: number;

  impactoMensalInicialCat: number;
  impactoAnualCatFolha: number;
  impactoAnualCatPatronalIpesi: number;
  pctImpactoCatSobreFolhaAnoBase: number;

  // Anexo I — Exercício Base Realizado
  gastosFolhaAnoBase: number;
  gastoPatronalInssAnoBase: number;
  gastoPatronalIpesiAnoBase: number;
  gastoPatronalTotalAnoBase: number;
  totalDespesaPessoalAnoBase: number;

  // Projeção Ano 1 (Vigência)
  ano1: number;
  aumentoTotalFolhaAno1: number;
  somaProgressoesFeriasVencidasELpAno1: number;
  previsaoFolhaAno1: number;
  estimativaPatronalAno1: number;
  totalGastosPessoalAno1: number;

  // Projeção Ano 2
  ano2: number;
  baseRecorrenteFolhaParaAno2: number;
  aumentoRevisaoAno2: number;
  previsaoFolhaAno2: number;
  estimativaPatronalAno2: number;
  totalGastosPessoalAno2: number;

  // Projeção Ano 3
  ano3: number;
  aumentoRevisaoAno3: number;
  previsaoFolhaAno3: number;
  estimativaPatronalAno3: number;
  totalGastosPessoalAno3: number;

  // Anexo II — Limite Constitucional 70% Duodécimo (Art. 29-A §1º CRFB)
  duodecimoAno1: number;
  duodecimoAno2: number;
  duodecimoAno3: number;
  impactoDuodecimoAno1Pct: number;
  impactoDuodecimoAno2Pct: number;
  impactoDuodecimoAno3Pct: number;
  margemDisponivelDuodecimoAno1: number;
  dentroLimiteDuodecimo70: boolean;

  // Anexo III — Limite LRF 6% RCL (Arts. 19 e 20, III, "a" LC 101/2000)
  rclAno1: number;
  rclAno2: number;
  rclAno3: number;
  impactoRclAno1Pct: number;
  impactoRclAno2Pct: number;
  impactoRclAno3Pct: number;
  margemDisponivelRcl6Ano1: number;
  statusFiscalLrf: "REGULAR" | "ALERTA_90" | "PRUDENCIAL_95" | "EXCEDIDO";
  dentroLimiteLrf6: boolean;

  parecerFavoravel: boolean;
}

export function calcularParecerContabilCat(
  processo: ProcessoParecerCat,
  employees: Employee[],
  tables: PayrollContextTables
): ResultadoParecerContabilCat {
  const { parametros, itens } = processo;
  const catalogo = obterCatalogoTiposCat(tables.config);
  const empMap = new Map(employees.map((e) => [e.id, e]));

  const padrao7Sistema =
    tables.padroes.find((p) => p.codigo === "7")?.valorBase || 13075.6;
  const valorPadrao7Base =
    parametros.overrideValorPadrao7Base !== null &&
    parametros.overrideValorPadrao7Base !== undefined &&
    parametros.overrideValorPadrao7Base > 0
      ? round2(parametros.overrideValorPadrao7Base)
      : padrao7Sistema;

  const mesesAntesRevisao = Math.max(
    0,
    Math.min(12, Math.round(parametros.mesesAntesRevisaoAno1 ?? 4))
  );
  const mesesPosRevisao = 12 - mesesAntesRevisao;
  const fatorRga1 = 1 + (Number(parametros.indiceRevisaoAno1Pct || 0) / 100);

  const fatorFeriasAplicado =
    parametros.modoReflexoFerias === "COMPLETO_COM_ABONO"
      ? 0.5 + 1 / 3 + 1 / 9 // 17/18 = 0.9444444 (metodologia oficial Parecer Contábil 01/2025)
      : parametros.modoReflexoFerias === "APENAS_MEIO_ART63"
      ? 0.5
      : 0;

  // Ex.: 4 * 1 + (8 + 1 [13º] + 17/18 [Férias]) * 1.045 = 14.39194444
  const fatorAnualizacao =
    mesesAntesRevisao * 1 + (mesesPosRevisao + 1 + fatorFeriasAplicado) * fatorRga1;

  // Controla evolução acumulada por (employeeId + tipo) dentro do mesmo processo p/ respeitar rigorosamente o teto legal
  const pctAcumuladoPorServidorTipo = new Map<string, number>();

  const linhasItens: LinhaItemCalculadoCat[] = [];
  let qtdDeferidos = 0;
  let qtdEmDiligencia = 0;
  let qtdIndeferidos = 0;
  let qtdComImpactoFinanceiroNovo = 0;
  let qtdManutencaoTeto25 = 0;
  let qtdReservaDireitoFuturo = 0;

  for (const item of itens) {
    const emp = empMap.get(item.employeeId);
    const meta = catalogo[item.tipo];

    if (item.situacao === "DEFERIDO") qtdDeferidos++;
    else if (item.situacao === "EM_DILIGENCIA") qtdEmDiligencia++;
    else qtdIndeferidos++;

    const entraNoCalculo =
      item.situacao === "DEFERIDO" ||
      (parametros.incluirEmDiligenciaNaEstimativa && item.situacao === "EM_DILIGENCIA");

    const chaveAcum = `${item.employeeId}::${item.tipo}`;
    const pctBaseServidor =
      item.overridePercentualAtual !== null && item.overridePercentualAtual !== undefined
        ? Number(item.overridePercentualAtual)
        : pctAcumuladoPorServidorTipo.has(chaveAcum)
        ? pctAcumuladoPorServidorTipo.get(chaveAcum)!
        : obterPercentualAtualDoServidorPorTipo(emp, item.tipo);

    let pctNovo = pctBaseServidor;
    let acrescimoEfetivoPct = 0;
    let atingiuOuMantemTetoSemAumento = false;

    if (!meta.geraImpactoImediato) {
      if (entraNoCalculo) qtdReservaDireitoFuturo++;
    } else if (entraNoCalculo) {
      const solicitado = Number(item.percentualSolicitado ?? meta.percentualPadrao);
      pctNovo = Math.min(meta.tetoMaximoPct, round2(pctBaseServidor + solicitado));
      acrescimoEfetivoPct = Math.max(0, round2(pctNovo - pctBaseServidor));
      pctAcumuladoPorServidorTipo.set(chaveAcum, pctNovo);

      if (acrescimoEfetivoPct === 0 && solicitado > 0) {
        atingiuOuMantemTetoSemAumento = true;
        qtdManutencaoTeto25++;
      } else if (acrescimoEfetivoPct > 0) {
        qtdComImpactoFinanceiroNovo++;
      }
    }

    const impactoMensalExato = valorPadrao7Base * (acrescimoEfetivoPct / 100);
    const impactoMensalInicial = round2(impactoMensalExato);
    const impactoMensalPosRevisao = round2(impactoMensalExato * fatorRga1);
    const impactoAnualizadoTotal = round2(impactoMensalExato * fatorAnualizacao);
    const reflexoPatronalIpesiAnual = round2(
      impactoAnualizadoTotal * ((tables.config.ipesiAliquotaPatronalPct || 15.39) / 100)
    );

    linhasItens.push({
      item,
      matricula: emp?.matricula || "—",
      nomeServidor: emp?.nome || item.employeeId,
      cargoServidor: emp?.cargo || "Servidor Efetivo",
      tipoLabel: meta.labelCurto,
      tetoLegalPct: meta.tetoMaximoPct,
      percentualAtual: pctBaseServidor,
      percentualNovoComTeto: pctNovo,
      acrescimoEfetivoPct,
      atingiuOuMantemTetoSemAumento,
      consideradoNaEstimativaFinanceira: entraNoCalculo && acrescimoEfetivoPct > 0,
      impactoMensalInicial,
      impactoMensalPosRevisao,
      impactoAnualizadoTotal,
      reflexoPatronalIpesiAnual,
    });
  }

  // Agrupamento por Categoria p/ Tabela do Anexo I (igual ao Parecer 01/2025)
  const ordemTipos: TipoSolicitacaoCat[] = [
    "CAPACITACAO",
    "ENSINO_MEDIO",
    "TECNICO",
    "GRADUACAO",
    "POS_GRADUACAO",
    "MESTRADO",
    "DOUTORADO",
  ];

  const resumoCategoriasAnexoI: LinhaResumoCategoriaAnexoI[] = [];
  for (const tp of ordemTipos) {
    const meta = catalogo[tp];
    const linhasDoTipo = linhasItens.filter((l) => l.item.tipo === tp);
    const comImpacto = linhasDoTipo.filter((l) => l.consideradoNaEstimativaFinanceira);
    const manutTeto = linhasDoTipo.filter((l) => l.atingiuOuMantemTetoSemAumento);
    if (comImpacto.length === 0 && manutTeto.length === 0) continue;

    const somaPct = round2(
      comImpacto.reduce((acc, l) => acc + l.acrescimoEfetivoPct, 0)
    );
    const mensalTot = round2(
      comImpacto.reduce((acc, l) => acc + l.impactoMensalInicial, 0)
    );
    // Soma exata estilo planilha para evitar acúmulo de centavos intermediários
    const anualTot = round2(
      valorPadrao7Base * (somaPct / 100) * fatorAnualizacao
    );

    resumoCategoriasAnexoI.push({
      tipo: tp,
      categoriaLabel: meta.labelParecerAnexo,
      quantidadeComImpacto: comImpacto.length,
      quantidadeManutencaoTeto: manutTeto.length,
      percentualUnitarioPadrao: meta.percentualPadrao,
      somaPercentualEfetivo: somaPct,
      impactoMensalTotal: mensalTot,
      impactoAnualTotal: anualTot,
    });
  }

  const impactoMensalInicialCat = round2(
    resumoCategoriasAnexoI.reduce((acc, c) => acc + c.impactoMensalTotal, 0)
  );
  const impactoAnualCatFolha = round2(
    resumoCategoriasAnexoI.reduce((acc, c) => acc + c.impactoAnualTotal, 0)
  );
  const impactoAnualCatPatronalIpesi = round2(
    impactoAnualCatFolha * ((tables.config.ipesiAliquotaPatronalPct || 15.39) / 100)
  );

  // Anexo I — Exercício Base Realizado
  const gastosFolhaAnoBase = round2(Number(parametros.gastosFolhaAnoBase || 0));
  const gastoPatronalInssAnoBase = round2(Number(parametros.gastoPatronalInssAnoBase || 0));
  const gastoPatronalIpesiAnoBase = round2(Number(parametros.gastoPatronalIpesiAnoBase || 0));
  const gastoPatronalTotalAnoBase = round2(
    gastoPatronalInssAnoBase + gastoPatronalIpesiAnoBase
  );
  const totalDespesaPessoalAnoBase = round2(
    gastosFolhaAnoBase + gastoPatronalTotalAnoBase
  );

  const pctImpactoCatSobreFolhaAnoBase =
    gastosFolhaAnoBase > 0
      ? round2((impactoAnualCatFolha / gastosFolhaAnoBase) * 100)
      : 0;

  // Ano 1 (Vigência)
  const ano1 = Number(parametros.anoImpacto1 || parametros.anoBaseRealizado + 1);
  const ano2 = ano1 + 1;
  const ano3 = ano1 + 2;

  const somaProgressoesFeriasVencidasELpAno1 = round2(
    Number(parametros.progressoesAnueniosAno1 || 0) +
      Number(parametros.feriasVencidasExerciciosAnterioresAno1 || 0) +
      Number(parametros.licencaPremioAVencerAno1 || 0)
  );

  const aumentoTotalFolhaAno1 = round2(
    Number(parametros.aumentoRevisaoGeralAno1 || 0) +
      impactoAnualCatFolha +
      somaProgressoesFeriasVencidasELpAno1 +
      Number(parametros.novasVagasValorAno1 || 0)
  );

  const previsaoFolhaAno1 = round2(gastosFolhaAnoBase + aumentoTotalFolhaAno1);
  const estimativaPatronalAno1 = round2(Number(parametros.estimativaPatronalAno1 || 0));
  const totalGastosPessoalAno1 = round2(previsaoFolhaAno1 + estimativaPatronalAno1);

  // Ano 2 (exclui despesas não recorrentes de férias vencidas/LP quitadas no Ano 1, igual ao modelo!)
  const naoRecorrentesAno1 = round2(
    Number(parametros.feriasVencidasExerciciosAnterioresAno1 || 0) +
      Number(parametros.licencaPremioAVencerAno1 || 0)
  );
  const baseRecorrenteFolhaParaAno2 = round2(
    Math.max(0, previsaoFolhaAno1 - naoRecorrentesAno1)
  );
  const aumentoRevisaoAno2 =
    parametros.overrideAumentoRevisaoAno2 !== null &&
    parametros.overrideAumentoRevisaoAno2 !== undefined
      ? round2(Number(parametros.overrideAumentoRevisaoAno2))
      : round2(
          baseRecorrenteFolhaParaAno2 * (Number(parametros.indiceRevisaoAno2Pct || 0) / 100)
        );
  const previsaoFolhaAno2 = round2(baseRecorrenteFolhaParaAno2 + aumentoRevisaoAno2);
  const estimativaPatronalAno2 = round2(Number(parametros.estimativaPatronalAno2 || 0));
  const totalGastosPessoalAno2 = round2(previsaoFolhaAno2 + estimativaPatronalAno2);

  // Ano 3
  const aumentoRevisaoAno3 =
    parametros.overrideAumentoRevisaoAno3 !== null &&
    parametros.overrideAumentoRevisaoAno3 !== undefined
      ? round2(Number(parametros.overrideAumentoRevisaoAno3))
      : round2(previsaoFolhaAno2 * (Number(parametros.indiceRevisaoAno3Pct || 0) / 100));
  const previsaoFolhaAno3 = round2(previsaoFolhaAno2 + aumentoRevisaoAno3);
  const estimativaPatronalAno3 = round2(Number(parametros.estimativaPatronalAno3 || 0));
  const totalGastosPessoalAno3 = round2(previsaoFolhaAno3 + estimativaPatronalAno3);

  // Anexo II — Limite Constitucional de 70% sobre o Duodécimo (Art. 29-A, §1º da CRFB)
  const duodecimoAno1 = round2(Number(parametros.duodecimoAno1 || 0));
  const duodecimoAno2 =
    parametros.overrideDuodecimoAno2 !== null &&
    parametros.overrideDuodecimoAno2 !== undefined &&
    parametros.overrideDuodecimoAno2 > 0
      ? round2(Number(parametros.overrideDuodecimoAno2))
      : round2(duodecimoAno1 * (1 + Number(parametros.indiceRevisaoAno2Pct || 0) / 100));
  const duodecimoAno3 =
    parametros.overrideDuodecimoAno3 !== null &&
    parametros.overrideDuodecimoAno3 !== undefined &&
    parametros.overrideDuodecimoAno3 > 0
      ? round2(Number(parametros.overrideDuodecimoAno3))
      : round2(duodecimoAno2 * (1 + Number(parametros.indiceRevisaoAno3Pct || 0) / 100));

  const impactoDuodecimoAno1Pct =
    duodecimoAno1 > 0 ? round2((previsaoFolhaAno1 / duodecimoAno1) * 100) : 0;
  const impactoDuodecimoAno2Pct =
    duodecimoAno2 > 0 ? round2((previsaoFolhaAno2 / duodecimoAno2) * 100) : 0;
  const impactoDuodecimoAno3Pct =
    duodecimoAno3 > 0 ? round2((previsaoFolhaAno3 / duodecimoAno3) * 100) : 0;

  const teto70DuodecimoAno1 = round2(duodecimoAno1 * 0.7);
  const margemDisponivelDuodecimoAno1 = round2(teto70DuodecimoAno1 - previsaoFolhaAno1);
  const dentroLimiteDuodecimo70 =
    duodecimoAno1 > 0 &&
    impactoDuodecimoAno1Pct <= 70 &&
    impactoDuodecimoAno2Pct <= 70 &&
    impactoDuodecimoAno3Pct <= 70;

  // Anexo III — Limite LRF de 6% sobre a RCL do Município (Arts. 19 e 20, III, "a" da LC 101/2000)
  const rclAno1 = round2(Number(parametros.rclMunicipioAno1 || 0));
  const rclAno2 =
    parametros.overrideRclMunicipioAno2 !== null &&
    parametros.overrideRclMunicipioAno2 !== undefined &&
    parametros.overrideRclMunicipioAno2 > 0
      ? round2(Number(parametros.overrideRclMunicipioAno2))
      : round2(rclAno1 * (1 + Number(parametros.indiceRevisaoAno2Pct || 0) / 100));
  const rclAno3 =
    parametros.overrideRclMunicipioAno3 !== null &&
    parametros.overrideRclMunicipioAno3 !== undefined &&
    parametros.overrideRclMunicipioAno3 > 0
      ? round2(Number(parametros.overrideRclMunicipioAno3))
      : round2(rclAno2 * (1 + Number(parametros.indiceRevisaoAno3Pct || 0) / 100));

  const impactoRclAno1Pct =
    rclAno1 > 0 ? round2((totalGastosPessoalAno1 / rclAno1) * 100) : 0;
  const impactoRclAno2Pct =
    rclAno2 > 0 ? round2((totalGastosPessoalAno2 / rclAno2) * 100) : 0;
  const impactoRclAno3Pct =
    rclAno3 > 0 ? round2((totalGastosPessoalAno3 / rclAno3) * 100) : 0;

  const teto6RclAno1 = round2(rclAno1 * 0.06);
  const margemDisponivelRcl6Ano1 = round2(teto6RclAno1 - totalGastosPessoalAno1);

  const maiorImpactoRcl = Math.max(
    impactoRclAno1Pct,
    impactoRclAno2Pct,
    impactoRclAno3Pct
  );

  let statusFiscalLrf: ResultadoParecerContabilCat["statusFiscalLrf"] = "REGULAR";
  if (rclAno1 <= 0 || maiorImpactoRcl > 6.0) {
    statusFiscalLrf = "EXCEDIDO";
  } else if (maiorImpactoRcl > 5.7) {
    statusFiscalLrf = "PRUDENCIAL_95";
  } else if (maiorImpactoRcl > 5.4) {
    statusFiscalLrf = "ALERTA_90";
  }

  const dentroLimiteLrf6 = rclAno1 > 0 && maiorImpactoRcl <= 6.0;
  const parecerFavoravel = dentroLimiteDuodecimo70 && dentroLimiteLrf6;

  return {
    valorPadrao7Base,
    fatorAnualizacao,
    fatorFeriasAplicado,
    mesesAntesRevisao,
    mesesPosRevisao,
    linhasItens,
    resumoCategoriasAnexoI,
    qtdTotalRequerimentos: itens.length,
    qtdDeferidos,
    qtdEmDiligencia,
    qtdIndeferidos,
    qtdComImpactoFinanceiroNovo,
    qtdManutencaoTeto25,
    qtdReservaDireitoFuturo,
    impactoMensalInicialCat,
    impactoAnualCatFolha,
    impactoAnualCatPatronalIpesi,
    pctImpactoCatSobreFolhaAnoBase,
    gastosFolhaAnoBase,
    gastoPatronalInssAnoBase,
    gastoPatronalIpesiAnoBase,
    gastoPatronalTotalAnoBase,
    totalDespesaPessoalAnoBase,
    ano1,
    aumentoTotalFolhaAno1,
    somaProgressoesFeriasVencidasELpAno1,
    previsaoFolhaAno1,
    estimativaPatronalAno1,
    totalGastosPessoalAno1,
    ano2,
    baseRecorrenteFolhaParaAno2,
    aumentoRevisaoAno2,
    previsaoFolhaAno2,
    estimativaPatronalAno2,
    totalGastosPessoalAno2,
    ano3,
    aumentoRevisaoAno3,
    previsaoFolhaAno3,
    estimativaPatronalAno3,
    totalGastosPessoalAno3,
    duodecimoAno1,
    duodecimoAno2,
    duodecimoAno3,
    impactoDuodecimoAno1Pct,
    impactoDuodecimoAno2Pct,
    impactoDuodecimoAno3Pct,
    margemDisponivelDuodecimoAno1,
    dentroLimiteDuodecimo70,
    rclAno1,
    rclAno2,
    rclAno3,
    impactoRclAno1Pct,
    impactoRclAno2Pct,
    impactoRclAno3Pct,
    margemDisponivelRcl6Ano1,
    statusFiscalLrf,
    dentroLimiteLrf6,
    parecerFavoravel,
  };
}
