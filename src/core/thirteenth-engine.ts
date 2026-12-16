import {
  Employee,
  HistoricoEvolucaoVerba,
  LinhaSimulacao13,
  ParametroIndividual13,
  ResumoSimulacao13,
} from "./types";
import {
  avaliarEvolucaoServidorNaCompetencia,
  calcularInssProgressivo,
  PayrollContextTables,
  resolverEmployeeComHistoricoNaCompetencia,
  round2,
  trunc2,
} from "./payroll-engine";

/**
 * Calcula quantos avos (0 a 12) o servidor tem direito no ano (Art. 69 §1º LC 44/2014:
 * fração igual ou superior a 15 dias de exercício no mês = 1/12 avo integral).
 */
export function calcularAvos13NoAno(
  dataAdmissao: string,
  dataDesligamento: string | null | undefined,
  ano: number
): number {
  let avos = 0;

  for (let mes = 1; mes <= 12; mes++) {
    const diasNoMes = new Date(ano, mes, 0).getDate();
    const inicioMes = `${ano}-${String(mes).padStart(2, "0")}-01`;
    const fimMes = `${ano}-${String(mes).padStart(2, "0")}-${String(diasNoMes).padStart(2, "0")}`;

    if (dataAdmissao > fimMes) continue;
    if (dataDesligamento && dataDesligamento < inicioMes) continue;

    const diaInicio =
      dataAdmissao > inicioMes ? Number(dataAdmissao.slice(8, 10)) : 1;
    const diaFim =
      dataDesligamento && dataDesligamento < fimMes
        ? Number(dataDesligamento.slice(8, 10))
        : diasNoMes;

    const diasTrabalhados = diaFim - diaInicio + 1;
    if (diasTrabalhados >= 15) {
      avos++;
    }
  }

  return Math.max(0, Math.min(12, avos));
}

/**
 * Simula o 13º Salário (1ª Parcela Adiantamento 50% + 2ª Parcela Fechamento Dezembro + Encargos)
 * conforme Arts. 69 a 72 da LC 44/2014 e tributação exclusiva de INSS/IPESI/IRRF 2026.
 */
export function simularDecimoTerceiro(
  ano: number,
  employees: Employee[],
  tables: PayrollContextTables,
  parametrosMap: Record<string, ParametroIndividual13> = {},
  historicoTodos: HistoricoEvolucaoVerba[] = []
): ResumoSimulacao13 {
  const { config } = tables;
  const compDezembro = `${ano}-12`;

  const padraoBaseCap = tables.padroes.find(
    (p) => p.codigo === config.capacitacaoPadraoBaseCodigo
  );
  const padraoBaseForm = tables.padroes.find(
    (p) => p.codigo === config.formacaoPadraoBaseCodigo
  );
  const valorPadraoCap = padraoBaseCap ? padraoBaseCap.valorBase : 13075.6;
  const valorPadraoForm = padraoBaseForm ? padraoBaseForm.valorBase : valorPadraoCap;

  const linhas: LinhaSimulacao13[] = [];
  let totalEncargoPatronalInss13 = 0;
  let totalEncargoPatronalIpesi13 = 0;

  for (const rawEmp of employees) {
    // Agentes Políticos (Vereadores) e Estagiários não recebem 13º salário na Câmara
    if (
      !rawEmp.ativo ||
      rawEmp.regime === "ESTAGIARIO" ||
      rawEmp.regime === "AGENTE_POLITICO"
    ) {
      continue;
    }

    const param = parametrosMap[rawEmp.id];
    if (param?.incluirNaSimulacao === false) continue;

    const histEmp = historicoTodos.filter((h) => h.employeeId === rawEmp.id);
    const emp = resolverEmployeeComHistoricoNaCompetencia(rawEmp, compDezembro, histEmp);

    const avosAuto = calcularAvos13NoAno(emp.dataAdmissao, emp.dataDesligamento, ano);
    const avos =
      param?.avosoverride !== null && param?.avosoverride !== undefined
        ? Math.max(0, Math.min(12, param.avosoverride))
        : avosAuto;

    if (avos <= 0) continue;

    const { anuenioPctEfetivo, nivelProgressaoEfetivo } =
      avaliarEvolucaoServidorNaCompetencia(
        emp,
        compDezembro,
        config,
        tables.niveisProgressao,
        histEmp
      );

    const padraoServ = tables.padroes.find((p) => p.codigo === emp.padraoCodigo);
    const multCarga =
      padraoServ && padraoServ.cargaHorariaSemanalRef > 0
        ? emp.cargaHorariaSemanal / padraoServ.cargaHorariaSemanalRef
        : 1;
    const nivelObj = tables.niveisProgressao.find((n) => n.nivel === nivelProgressaoEfetivo);
    const pctProg = emp.regime === "ESTATUTARIO" && nivelObj ? nivelObj.percentual : 0;

    const vencDezembro = padraoServ
      ? round2(round2(padraoServ.valorBase * (1 + pctProg / 100)) * multCarga)
      : 0;

    let anuenioDez = 0;
    let capDez = 0;
    let formDez = 0;

    if (emp.regime === "ESTATUTARIO") {
      const pctAnu = Math.min(anuenioPctEfetivo, config.anuenioTetoPct);
      anuenioDez = round2(vencDezembro * (pctAnu / 100));

      const pctCap =
        config.capacitacaoTetoPct > 0
          ? Math.min(emp.capacitacaoPct, config.capacitacaoTetoPct)
          : emp.capacitacaoPct;
      capDez = round2(valorPadraoCap * (pctCap / 100));

      formDez =
        round2(valorPadraoForm * (Math.min(emp.formacaoEnsinoMedioPct, 3) / 100)) +
        round2(valorPadraoForm * (Math.min(emp.formacaoTecnicoPct, 3) / 100)) +
        round2(valorPadraoForm * (Math.min(emp.formacaoGraduacaoPct, 16) / 100)) +
        round2(valorPadraoForm * (Math.min(emp.formacaoPosPct, 36) / 100)) +
        round2(valorPadraoForm * (Math.min(emp.formacaoMestradoPct, 16) / 100)) +
        round2(valorPadraoForm * (Math.min(emp.formacaoDoutoradoPct, 20) / 100));
    }

    const remuneracaoPermanenteCheia = round2(vencDezembro + anuenioDez + capDez + formDez);
    const remuneracaoBaseProporcional = round2(remuneracaoPermanenteCheia * (avos / 12));

    // FG proporcional aos meses exercidos no ano (Art. 69 §3º LC 44/2014)
    let fgProporcional13 = 0;
    if (emp.regime === "ESTATUTARIO" && emp.funcaoGratificadaCodigo) {
      const fgObj = tables.funcoesGratificadas.find(
        (f) => f.codigo === emp.funcaoGratificadaCodigo
      );
      if (fgObj) {
        const mesesFg =
          param?.mesesFgNoAno !== null && param?.mesesFgNoAno !== undefined
            ? Math.max(0, Math.min(12, param.mesesFgNoAno))
            : avos;
        fgProporcional13 = round2(fgObj.valor * (mesesFg / 12));
      }
    }

    const mediaVariaveis13 = round2((param?.mediaVariaveisMensal || 0) * (avos / 12));
    const brutoSemAbono13 = round2(
      remuneracaoBaseProporcional + fgProporcional13 + mediaVariaveis13
    );

    // 1ª Parcela (Adiantamento — 50% do bruto, sem descontos legais)
    const valor1aParcelaAdiantamento =
      param?.adiantamento1aParcelaPago !== null &&
      param?.adiantamento1aParcelaPago !== undefined
        ? round2(param.adiantamento1aParcelaPago)
        : round2(brutoSemAbono13 * 0.5);

    // Previdência exclusiva sobre o 13º
    let basePrevidencia13 = 0;
    let descontoPrevidencia13 = 0;
    let abonoPermanencia13 = 0;
    let encargoPatronal13 = 0;

    if (emp.regime === "ESTATUTARIO") {
      // IPESI incide sobre as verbas permanentes proporcionais (exclui FG e Art. 88)
      basePrevidencia13 = remuneracaoBaseProporcional;
      descontoPrevidencia13 = trunc2(
        basePrevidencia13 * (config.ipesiAliquotaServidorPct / 100)
      );
      if (emp.abonoPermanencia) {
        abonoPermanencia13 = descontoPrevidencia13;
      }
      encargoPatronal13 = round2(
        basePrevidencia13 * (config.ipesiAliquotaPatronalPct / 100)
      );
      totalEncargoPatronalIpesi13 = round2(totalEncargoPatronalIpesi13 + encargoPatronal13);
    } else {
      const ordenadasInss = [...tables.faixasInss].sort((a, b) => a.ordem - b.ordem);
      const tetoInss =
        ordenadasInss.length > 0 ? ordenadasInss[ordenadasInss.length - 1].ateValor : 8475.55;
      const extInss = emp.outroVinculoBaseInss || 0;
      const tetoResidual = Math.max(0, round2(tetoInss - extInss));
      basePrevidencia13 = Math.min(brutoSemAbono13, tetoResidual);

      const inssAcum = calcularInssProgressivo(
        extInss + basePrevidencia13,
        tables.faixasInss
      );
      const inssExt = calcularInssProgressivo(extInss, tables.faixasInss);
      descontoPrevidencia13 = Math.max(0, round2(inssAcum - inssExt));

      const pat = trunc2(brutoSemAbono13 * (config.inssPatronalPct / 100));
      const fap = trunc2(brutoSemAbono13 * (config.inssRatFapPct / 100));
      encargoPatronal13 = round2(pat + fap);
      totalEncargoPatronalInss13 = round2(totalEncargoPatronalInss13 + encargoPatronal13);
    }

    const brutoIntegral13 = round2(brutoSemAbono13 + abonoPermanencia13);

    // IRRF Exclusivo na Fonte sobre o 13º
    const rendimentoTrib13 = brutoIntegral13;
    const baseIrrf13 = Math.max(0, round2(rendimentoTrib13 - descontoPrevidencia13));
    const deducaoLegal = round2(
      descontoPrevidencia13 + (emp.dependentesIrrf || 0) * config.irrfDeduccaoDependente
    );
    const usaSimplificado =
      emp.forcarDescontoSimplificadoIrrf || config.irrfDescontoSimplificado > deducaoLegal;

    const baseCalcIrrfLiquida = usaSimplificado
      ? Math.max(0, round2(rendimentoTrib13 - config.irrfDescontoSimplificado))
      : Math.max(
          0,
          round2(
            rendimentoTrib13 -
              descontoPrevidencia13 -
              (emp.dependentesIrrf || 0) * config.irrfDeduccaoDependente
          )
        );

    let descontoIrrf13 = 0;
    const faixasIrrfOrd = [...tables.faixasIrrf].sort((a, b) => a.ordem - b.ordem);
    const faixa = faixasIrrfOrd.find(
      (f) => f.ateValor === null || baseCalcIrrfLiquida <= f.ateValor
    );

    if (faixa && faixa.aliquota > 0) {
      const impTab = Math.max(
        0,
        round2(baseCalcIrrfLiquida * (faixa.aliquota / 100) - faixa.parcelaDeduzir)
      );
      if (config.irrfRedutor2026Ativo) {
        if (rendimentoTrib13 <= config.irrfIsencaoRendimentoAte) {
          descontoIrrf13 = 0;
        } else if (rendimentoTrib13 <= config.irrfRedutorRendimentoAte) {
          const red = Math.max(
            0,
            config.irrfRedutorConstante - config.irrfRedutorFator * rendimentoTrib13
          );
          descontoIrrf13 = Math.max(0, round2(impTab - red));
        } else {
          descontoIrrf13 = impTab;
        }
      } else {
        descontoIrrf13 = impTab;
      }
    }

    const liquido2aParcela = round2(
      brutoIntegral13 -
        descontoPrevidencia13 -
        descontoIrrf13 -
        valor1aParcelaAdiantamento
    );
    const liquidoTotal13 = round2(valor1aParcelaAdiantamento + liquido2aParcela);

    linhas.push({
      employeeId: emp.id,
      matricula: emp.matricula,
      nome: emp.nome,
      cargo: emp.cargo,
      regime: emp.regime,
      dataAdmissao: emp.dataAdmissao,
      avos,
      remuneracaoBaseDezembro: remuneracaoBaseProporcional,
      fgProporcional13,
      mediaVariaveis13,
      brutoIntegral13,
      valor1aParcelaAdiantamento,
      basePrevidencia13,
      descontoPrevidencia13,
      abonoPermanencia13,
      baseIrrf13,
      descontoIrrf13,
      liquido2aParcela,
      liquidoTotal13,
      encargoPatronal13,
    });
  }

  const totalBruto13 = round2(linhas.reduce((s, l) => s + l.brutoIntegral13, 0));
  const total1aParcela = round2(
    linhas.reduce((s, l) => s + l.valor1aParcelaAdiantamento, 0)
  );
  const totalPrevidenciaServidor13 = round2(
    linhas.reduce((s, l) => s + l.descontoPrevidencia13, 0)
  );
  const totalIrrf13 = round2(linhas.reduce((s, l) => s + l.descontoIrrf13, 0));
  const totalLiquido2aParcela = round2(
    linhas.reduce((s, l) => s + l.liquido2aParcela, 0)
  );
  const totalLiquidoGeral13 = round2(linhas.reduce((s, l) => s + l.liquidoTotal13, 0));
  const totalEncargosPatronais13 = round2(
    totalEncargoPatronalInss13 + totalEncargoPatronalIpesi13
  );

  return {
    ano,
    linhas,
    totalFuncionarios: linhas.length,
    totalBruto13,
    total1aParcela,
    totalPrevidenciaServidor13,
    totalIrrf13,
    totalLiquido2aParcela,
    totalLiquidoGeral13,
    totalEncargoPatronalInss13,
    totalEncargoPatronalIpesi13,
    totalEncargosPatronais13,
    custoGlobal13ComEncargos: round2(totalBruto13 + totalEncargosPatronais13),
  };
}
