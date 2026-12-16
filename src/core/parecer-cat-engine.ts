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
  percentualIndireta: number | null;
  tetoMaximoPct: number | null; // null = sem limite acumulado na carreira (Art. 22 §3º e Art. 23 Res. 07/2014)
  maxCursosCarreira: number | null; // Art. 22 §4º, III: 1 p/ Classes A, B, E e F; 2 p/ Classe C; 3 p/ Classe D
  maxConcessoesPorAno: number | null; // Art. 22 §3º (1 capacitação/ano) e §4º, IV (1 especialização Classe D/ano)
  exigePosEstagioProbatorio: boolean; // Art. 22 §4º, V (Classes E e F somente após estágio probatório)
  regraLimiteLegal: string;
  geraImpactoImediato: boolean;
}

export function obterCatalogoTiposCat(config: ConfiguracaoGeralFolha): Record<TipoSolicitacaoCat, MetaTipoCat> {
  const tetoCap = config.capacitacaoTetoPct > 0 ? config.capacitacaoTetoPct : null;
  return {
    CAPACITACAO: {
      tipo: "CAPACITACAO",
      labelCurto: "Adicional de Capacitação (+2% / mín. 80h)",
      labelParecerAnexo: "Novas capacitações - 2%*",
      percentualPadrao: config.capacitacaoPctPorCurso || 2,
      percentualIndireta: null,
      tetoMaximoPct: tetoCap,
      maxCursosCarreira: null,
      maxConcessoesPorAno: 1,
      exigePosEstagioProbatorio: false,
      regraLimiteLegal:
        tetoCap !== null
          ? `Teto parametrizado ${tetoCap}% • máx. 1 concessão/ano`
          : "Sem limite acumulado na carreira (Art. 23) • máx. 1 concessão anual (+2% / 80h, Art. 22 §3º)",
      geraImpactoImediato: true,
    },
    ENSINO_MEDIO: {
      tipo: "ENSINO_MEDIO",
      labelCurto: "Formação Classe A — Ensino Médio (+3%)",
      labelParecerAnexo: "Novo ensino médio - 3%*",
      percentualPadrao: config.formacaoEnsinoMedioDiretaPct || 3,
      percentualIndireta: config.formacaoEnsinoMedioIndiretaPct || 3,
      tetoMaximoPct: 3, // Máx. 1 curso (Art. 22 §4º, III)
      maxCursosCarreira: 1,
      maxConcessoesPorAno: 1,
      exigePosEstagioProbatorio: false,
      regraLimiteLegal: "Máx. 1 curso / teto 3% (Art. 22 §4º, I e III — exceto requisito do cargo)",
      geraImpactoImediato: true,
    },
    TECNICO: {
      tipo: "TECNICO",
      labelCurto: "Formação Classe B — Curso Técnico (+3% dir. / +1% ind.)",
      labelParecerAnexo: "Novos técnicos - 3%*",
      percentualPadrao: config.formacaoTecnicoDiretaPct || 3,
      percentualIndireta: config.formacaoTecnicoIndiretaPct || 1,
      tetoMaximoPct: 3, // Máx. 1 curso (Art. 22 §4º, III)
      maxCursosCarreira: 1,
      maxConcessoesPorAno: 1,
      exigePosEstagioProbatorio: false,
      regraLimiteLegal: "Máx. 1 curso — 3% área direta ou 1% indireta (Art. 22 §4º, III)",
      geraImpactoImediato: true,
    },
    GRADUACAO: {
      tipo: "GRADUACAO",
      labelCurto: "Formação Classe C — Graduação (+8% dir. / +3% ind.)",
      labelParecerAnexo: "Novas graduações - 8%*",
      percentualPadrao: config.formacaoGraduacaoDiretaPct || 8,
      percentualIndireta: config.formacaoGraduacaoIndiretaPct || 3,
      tetoMaximoPct: 16, // Máx. 2 cursos (Art. 22 §4º, I e III)
      maxCursosCarreira: 2,
      maxConcessoesPorAno: 2,
      exigePosEstagioProbatorio: false,
      regraLimiteLegal: "Máx. 2 cursos / teto 16% (Art. 22 §4º, I e III — exceto requisito do cargo)",
      geraImpactoImediato: true,
    },
    POS_GRADUACAO: {
      tipo: "POS_GRADUACAO",
      labelCurto: "Titulação Classe D — Especialização / Pós (+12% dir. / +3% ind.)",
      labelParecerAnexo: "Novas especializações - 12%*",
      percentualPadrao: config.formacaoPosDiretaPct || 12,
      percentualIndireta: config.formacaoPosIndiretaPct || 3,
      tetoMaximoPct: 36, // Máx. 3 cursos e máx. 1/ano (Art. 22 §4º, III e IV)
      maxCursosCarreira: 3,
      maxConcessoesPorAno: 1,
      exigePosEstagioProbatorio: false,
      regraLimiteLegal: "Máx. 3 cursos / teto 36% e máx. 1 curso por ano (Art. 22 §4º, III e IV)",
      geraImpactoImediato: true,
    },
    MESTRADO: {
      tipo: "MESTRADO",
      labelCurto: "Titulação Classe E — Mestrado (+16% dir. / +3% ind.)",
      labelParecerAnexo: "Novos mestrados - 16%*",
      percentualPadrao: config.formacaoMestradoDiretaPct || 16,
      percentualIndireta: config.formacaoMestradoIndiretaPct || 3,
      tetoMaximoPct: 16, // Máx. 1 curso, pós-estágio probatório (Art. 22 §4º, III e V)
      maxCursosCarreira: 1,
      maxConcessoesPorAno: 1,
      exigePosEstagioProbatorio: true,
      regraLimiteLegal: "Máx. 1 curso / teto 16% • somente após estágio probatório (Art. 22 §4º, III e V)",
      geraImpactoImediato: true,
    },
    DOUTORADO: {
      tipo: "DOUTORADO",
      labelCurto: "Titulação Classe F — Doutorado (+20% dir. / +3% ind.)",
      labelParecerAnexo: "Novos doutorados - 20%*",
      percentualPadrao: config.formacaoDoutoradoDiretaPct || 20,
      percentualIndireta: config.formacaoDoutoradoIndiretaPct || 3,
      tetoMaximoPct: 20, // Máx. 1 curso, pós-estágio probatório (Art. 22 §4º, III e V)
      maxCursosCarreira: 1,
      maxConcessoesPorAno: 1,
      exigePosEstagioProbatorio: true,
      regraLimiteLegal: "Máx. 1 curso / teto 20% • somente após estágio probatório (Art. 22 §4º, III e V)",
      geraImpactoImediato: true,
    },
    RESERVA_DIREITO_FUTURO: {
      tipo: "RESERVA_DIREITO_FUTURO",
      labelCurto: "Reserva de Direito (Formação em Andamento — Art. 22 §5º, IV)",
      labelParecerAnexo: "Reserva de direito futuro (sem impacto imediato)",
      percentualPadrao: 0,
      percentualIndireta: null,
      tetoMaximoPct: 0,
      maxCursosCarreira: null,
      maxConcessoesPorAno: null,
      exigePosEstagioProbatorio: false,
      regraLimiteLegal: "Reserva de direito após conclusão do 1º ano (Art. 22 §5º, IV — pago após concluir)",
      geraImpactoImediato: false,
    },
  };
}

/**
 * Estima a quantidade de cursos de formação acadêmica já acumulados pelo servidor
 * em determinada classe (Art. 22, § 4º, inciso III da Resolução nº 07/2014),
 * contemplando combinações de cursos de área direta e indireta (3% ou 1%).
 */
export function estimarCursosFormacaoAcumulados(
  tipo: TipoSolicitacaoCat,
  percentualAcumulado: number
): number {
  const pct = round2(Math.max(0, percentualAcumulado));
  if (pct <= 0) return 0;

  switch (tipo) {
    case "ENSINO_MEDIO":
    case "TECNICO":
    case "MESTRADO":
    case "DOUTORADO":
      // Classes A, B, E e F permitem no máximo 1 curso (qualquer percentual > 0 já representa 1 curso)
      return 1;
    case "GRADUACAO": {
      // Classe C (máx. 2 cursos): combinações possíveis de 8% (direta) e 3% (indireta)
      if (pct >= 16 || pct === 11 || pct === 6) return 2;
      if (pct > 8) return 2;
      return 1;
    }
    case "POS_GRADUACAO": {
      // Classe D (máx. 3 cursos): combinações possíveis de 12% (direta) e 3% (indireta)
      if (pct >= 36 || pct === 27 || pct === 18 || pct === 9 || pct > 24) return 3;
      if (pct === 24 || pct === 15 || pct === 6 || pct > 12) return 2;
      return 1;
    }
    default:
      return 0;
  }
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
  tetoLegalPct: number | null;
  maxCursosCarreira: number | null;
  regraLimiteLegal: string;
  percentualAtual: number;
  percentualNovoComTeto: number;
  acrescimoEfetivoPct: number;
  atingiuOuMantemTetoSemAumento: boolean;
  atingiuTetoMaximoAposPedido: boolean;
  motivoBloqueioLimite: string | null;
  alertaRegraLegal: string | null;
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
  qtdLimitadosPeloTetoLegal: number;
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

  // Controla evolução acumulada, nº de cursos na carreira e nº de concessões no ano por (employeeId + tipo)
  const pctAcumuladoPorServidorTipo = new Map<string, number>();
  const cursosCarreiraPorServidorTipo = new Map<string, number>();
  const concessoesNoAnoPorServidorTipo = new Map<string, number>();
  const anoVigenciaRef = Number(parametros.anoImpacto1 || parametros.anoBaseRealizado + 1);
  const dataInicioVigenciaMs = Date.UTC(anoVigenciaRef, 0, 1);

  const linhasItens: LinhaItemCalculadoCat[] = [];
  let qtdDeferidos = 0;
  let qtdEmDiligencia = 0;
  let qtdIndeferidos = 0;
  let qtdComImpactoFinanceiroNovo = 0;
  let qtdLimitadosPeloTetoLegal = 0;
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

    const cursosJaAcumulados = cursosCarreiraPorServidorTipo.has(chaveAcum)
      ? cursosCarreiraPorServidorTipo.get(chaveAcum)!
      : estimarCursosFormacaoAcumulados(item.tipo, pctBaseServidor);

    const concessoesJaNoAno = concessoesNoAnoPorServidorTipo.get(chaveAcum) || 0;

    let pctNovo = pctBaseServidor;
    let acrescimoEfetivoPct = 0;
    let atingiuOuMantemTetoSemAumento = false;
    let atingiuTetoMaximoAposPedido = false;
    let motivoBloqueioLimite: string | null = null;
    let alertaRegraLegal: string | null = null;

    // Alerta Art. 22, § 4º, V: Mestrado (Classe E) e Doutorado (Classe F) somente após conclusão do estágio probatório (3 anos)
    if (meta.exigePosEstagioProbatorio && emp?.dataAdmissao) {
      const admParts = emp.dataAdmissao.split("-").map(Number);
      if (admParts.length === 3 && !Number.isNaN(admParts[0])) {
        const fimProbatorioMs = Date.UTC(admParts[0] + 3, admParts[1] - 1, admParts[2]);
        if (fimProbatorioMs > dataInicioVigenciaMs) {
          alertaRegraLegal =
            "Atenção Art. 22, § 4º, V: Mestrado e Doutorado só podem ser concedidos após conclusão e aprovação no estágio probatório (salvo reserva do § 5º, IV).";
        }
      }
    }

    if (!meta.geraImpactoImediato) {
      if (entraNoCalculo) qtdReservaDireitoFuturo++;
    } else if (entraNoCalculo) {
      const solicitado = Math.max(0, Number(item.percentualSolicitado ?? meta.percentualPadrao));

      // 1) Verifica limite anual por exercício (Art. 22 §3º p/ Capacitação e Art. 22 §4º, IV p/ Especialização Classe D)
      if (meta.maxConcessoesPorAno !== null && concessoesJaNoAno >= meta.maxConcessoesPorAno) {
        pctNovo = pctBaseServidor;
        acrescimoEfetivoPct = 0;
        atingiuOuMantemTetoSemAumento = solicitado > 0;
        motivoBloqueioLimite =
          item.tipo === "POS_GRADUACAO"
            ? "Limite anual atingido: máx. 1 curso de Especialização (Classe D) por ano (Art. 22, § 4º, IV)."
            : item.tipo === "CAPACITACAO"
            ? "Limite anual atingido: máx. 1 adicional anual de Capacitação (+2%) por exercício (Art. 22, § 3º)."
            : `Limite de ${meta.maxConcessoesPorAno} curso(s) atingido (Art. 22, § 4º, III).`;
      }
      // 2) Verifica limite de quantidade de cursos na carreira para Formações Acadêmicas (Art. 22, § 4º, III)
      else if (meta.maxCursosCarreira !== null && cursosJaAcumulados >= meta.maxCursosCarreira) {
        pctNovo = pctBaseServidor;
        acrescimoEfetivoPct = 0;
        atingiuOuMantemTetoSemAumento = solicitado > 0;
        motivoBloqueioLimite = `Limite máximo da carreira já atingido: ${meta.maxCursosCarreira} curso(s) permitido(s) nesta classe (Art. 22, § 4º, III).`;
      }
      // 3) Aplica teto percentual acumulado quando previsto em lei (Formações Acadêmicas) ou soma livremente (Capacitação Art. 23)
      else {
        pctNovo =
          meta.tetoMaximoPct !== null
            ? Math.min(meta.tetoMaximoPct, round2(pctBaseServidor + solicitado))
            : round2(pctBaseServidor + solicitado);
        acrescimoEfetivoPct = Math.max(0, round2(pctNovo - pctBaseServidor));

        if (acrescimoEfetivoPct === 0 && solicitado > 0) {
          atingiuOuMantemTetoSemAumento = true;
          motivoBloqueioLimite = `Teto máximo de ${meta.tetoMaximoPct}% já atingido (Art. 22, § 4º, III).`;
        } else if (acrescimoEfetivoPct > 0) {
          cursosCarreiraPorServidorTipo.set(chaveAcum, cursosJaAcumulados + 1);
          concessoesNoAnoPorServidorTipo.set(chaveAcum, concessoesJaNoAno + 1);
          const novosCursos = cursosJaAcumulados + 1;
          if (
            (meta.tetoMaximoPct !== null && pctNovo >= meta.tetoMaximoPct) ||
            (meta.maxCursosCarreira !== null && novosCursos >= meta.maxCursosCarreira)
          ) {
            atingiuTetoMaximoAposPedido = true;
          }
        }
      }

      pctAcumuladoPorServidorTipo.set(chaveAcum, pctNovo);

      if (atingiuOuMantemTetoSemAumento) {
        qtdLimitadosPeloTetoLegal++;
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
      maxCursosCarreira: meta.maxCursosCarreira,
      regraLimiteLegal: meta.regraLimiteLegal,
      percentualAtual: pctBaseServidor,
      percentualNovoComTeto: pctNovo,
      acrescimoEfetivoPct,
      atingiuOuMantemTetoSemAumento,
      atingiuTetoMaximoAposPedido,
      motivoBloqueioLimite,
      alertaRegraLegal,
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
    qtdLimitadosPeloTetoLegal,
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
