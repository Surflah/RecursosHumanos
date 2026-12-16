import {
  AlertaEvolucaoMes,
  CategoriaEvolucaoVerba,
  ConfiguracaoGeralFolha,
  Employee,
  EmprestimoConsignado,
  FaixaAuxilioSaude,
  FaixaInss,
  FaixaIrrf,
  FuncaoGratificadaConfig,
  HistoricoEvolucaoVerba,
  LancamentoMensalServidor,
  LinhaHolerite,
  NivelProgressao,
  PadraoVencimento,
  RegimeFuncional,
  ResultadoHolerite,
  ResumoGeralFolha,
  ResumoRegimeFolha,
  RubricaFixaServidor,
} from "./types";
import { formatCompetenciaBr, nomeMes } from "@/lib/formatters";

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function trunc2(val: number): number {
  return Math.trunc(Math.round(val * 1000000) / 10000) / 100;
}

export interface PayrollContextTables {
  config: ConfiguracaoGeralFolha;
  padroes: PadraoVencimento[];
  niveisProgressao: NivelProgressao[];
  funcoesGratificadas: FuncaoGratificadaConfig[];
  faixasAuxilioSaude: FaixaAuxilioSaude[];
  faixasInss: FaixaInss[];
  faixasIrrf: FaixaIrrf[];
}

export function parseCompetencia(competencia: string): { ano: number; mes: number } {
  const [a, m] = competencia.split("-").map(Number);
  return { ano: a || 2026, mes: m || 11 };
}

export function diffCompetenciasMeses(compA: string, compB: string): number {
  const a = parseCompetencia(compA);
  const b = parseCompetencia(compB);
  return (a.ano - b.ano) * 12 + (a.mes - b.mes);
}

export function somarMesesCompetencia(competencia: string, meses: number): string {
  const { ano, mes } = parseCompetencia(competencia);
  const total = ano * 12 + (mes - 1) + meses;
  const novoAno = Math.floor(total / 12);
  const novoMes = (total % 12) + 1;
  return `${novoAno}-${String(novoMes).padStart(2, "0")}`;
}

/**
 * Calcula o valor cheio mensal do Auxílio Alimentação (Resolução: 14% do Padrão 7 por padrão).
 */
export function obterValorAuxilioAlimentacaoCheio(tables: PayrollContextTables): number {
  const { config, padroes } = tables;
  if (config.auxilioAlimentacaoModo === "VALOR_FIXO") {
    return round2(config.auxilioAlimentacaoValor);
  }
  const codPadrao = config.auxilioAlimentacaoPadraoCodigo || "7";
  const pct = config.auxilioAlimentacaoPercentual ?? 14.0;
  const pad = padroes.find((p) => p.codigo === codPadrao);
  const base = pad ? pad.valorBase : 13075.6;
  return round2(base * (pct / 100));
}

/**
 * Aplica os registros de evolução histórica (Portarias/Títulos) vigentes até a competência informada.
 */
export function resolverEmployeeComHistoricoNaCompetencia(
  employee: Employee,
  competencia: string,
  historicoServidor: HistoricoEvolucaoVerba[] = []
): Employee {
  if (!historicoServidor || historicoServidor.length === 0) return employee;

  const validos = historicoServidor
    .filter((h) => h.status !== "SUSPENSO" && h.competenciaVigencia <= competencia)
    .sort((a, b) => {
      if (a.competenciaVigencia !== b.competenciaVigencia) {
        return a.competenciaVigencia.localeCompare(b.competenciaVigencia);
      }
      return (a.dataAto || "").localeCompare(b.dataAto || "");
    });

  if (validos.length === 0) return employee;

  const ultimoPorCat = new Map<CategoriaEvolucaoVerba, HistoricoEvolucaoVerba>();
  for (const item of validos) {
    ultimoPorCat.set(item.categoria, item);
  }

  const clone: Employee = { ...employee };
  const [anoComp] = competencia.split("-").map(Number);

  const anu = ultimoPorCat.get("ANUENIO");
  if (anu) {
    clone.anuenioPct = anu.referenciaNova;
    const [anoVig] = anu.competenciaVigencia.split("-").map(Number);
    if (anoVig) {
      clone.anoUltimoAnuenioAplicado = Math.min(anoComp, anoVig);
    }
  }

  const prog = ultimoPorCat.get("PROGRESSAO");
  if (prog) {
    const niv = Math.max(1, Math.min(15, Math.round(prog.referenciaNova)));
    clone.nivelProgressao = niv;
    const [anoProgVig] = prog.competenciaVigencia.split("-").map(Number);
    if (niv >= 15) {
      clone.anoProximaProgressao = null;
    } else if (niv >= 2 && anoProgVig) {
      clone.anoProximaProgressao = anoProgVig + 2;
    }
  }

  const cap = ultimoPorCat.get("CAPACITACAO");
  if (cap) clone.capacitacaoPct = cap.referenciaNova;

  const em = ultimoPorCat.get("FORMACAO_ENSINO_MEDIO");
  if (em) clone.formacaoEnsinoMedioPct = em.referenciaNova;

  const tec = ultimoPorCat.get("FORMACAO_TECNICO");
  if (tec) clone.formacaoTecnicoPct = tec.referenciaNova;

  const grad = ultimoPorCat.get("FORMACAO_GRADUACAO");
  if (grad) clone.formacaoGraduacaoPct = grad.referenciaNova;

  const pos = ultimoPorCat.get("FORMACAO_POS");
  if (pos) clone.formacaoPosPct = pos.referenciaNova;

  const mest = ultimoPorCat.get("FORMACAO_MESTRADO");
  if (mest) clone.formacaoMestradoPct = mest.referenciaNova;

  const dout = ultimoPorCat.get("FORMACAO_DOUTORADO");
  if (dout) clone.formacaoDoutoradoPct = dout.referenciaNova;

  const fg = ultimoPorCat.get("FUNCAO_GRATIFICADA");
  if (fg) {
    clone.funcaoGratificadaCodigo =
      fg.referenciaNova > 0 && fg.codigoAuxiliar ? fg.codigoAuxiliar : null;
  }

  const abono = ultimoPorCat.get("ABONO_PERMANENCIA");
  if (abono) {
    clone.abonoPermanencia = abono.referenciaNova > 0;
  }

  return clone;
}

/**
 * Calcula o INSS progressivo (RGPS) truncando centavos em cada faixa (padrão oficial IPM/eSocial).
 */
export function calcularInssProgressivo(base: number, faixas: FaixaInss[]): number {
  if (base <= 0 || faixas.length === 0) return 0;
  const ordenadas = [...faixas].sort((a, b) => a.ordem - b.ordem);
  const teto = ordenadas[ordenadas.length - 1].ateValor;
  const valorLimitado = Math.min(base, teto);

  let total = 0;
  let limiteAnterior = 0;

  for (const f of ordenadas) {
    if (valorLimitado <= limiteAnterior) break;
    const baseFaixa = Math.min(valorLimitado, f.ateValor) - limiteAnterior;
    if (baseFaixa > 0) {
      total += trunc2(baseFaixa * (f.aliquota / 100));
    }
    limiteAnterior = f.ateValor;
  }

  return round2(total);
}

/**
 * Avalia se na competência informada o servidor efetivo tem aumento de Anuênio (+2%) ou Progressão Funcional.
 */
export function avaliarEvolucaoServidorNaCompetencia(
  employee: Employee,
  competencia: string,
  config: ConfiguracaoGeralFolha,
  niveis: NivelProgressao[],
  historicoServidor: HistoricoEvolucaoVerba[] = []
): {
  anuenioPctEfetivo: number;
  nivelProgressaoEfetivo: number;
  alertas: AlertaEvolucaoMes[];
} {
  const alertas: AlertaEvolucaoMes[] = [];
  let anuenioPctEfetivo = employee.anuenioPct;
  let nivelProgressaoEfetivo = employee.nivelProgressao;

  if (employee.regime !== "ESTATUTARIO") {
    return { anuenioPctEfetivo, nivelProgressaoEfetivo, alertas };
  }

  const { ano, mes } = parseCompetencia(competencia);
  const antecedenciaMeses = config.mesesAntecedenciaAlertaPortaria ?? 2;

  const buscarPortaria = (cat: CategoriaEvolucaoVerba, compAlvo: string): string | null => {
    const achou = historicoServidor.find(
      (h) =>
        h.categoria === cat &&
        h.competenciaVigencia === compAlvo &&
        h.status !== "SUSPENSO" &&
        h.numeroPortaria?.trim()
    );
    return achou ? achou.numeroPortaria.trim() : null;
  };

  // 1. Anuênio na competência atual
  if (
    employee.mesAniversarioAnuenio &&
    employee.anoUltimoAnuenioAplicado !== null &&
    ano > employee.anoUltimoAnuenioAplicado
  ) {
    const anosCompletados =
      ano -
      employee.anoUltimoAnuenioAplicado -
      (mes < employee.mesAniversarioAnuenio ? 1 : 0);

    if (anosCompletados > 0 && anuenioPctEfetivo < config.anuenioTetoPct) {
      const novo = Math.min(
        config.anuenioTetoPct,
        round2(anuenioPctEfetivo + anosCompletados * config.anuenioIncrementoAnualPct)
      );
      if (novo !== anuenioPctEfetivo) {
        const compAniv = `${ano}-${String(employee.mesAniversarioAnuenio).padStart(2, "0")}`;
        const portaria = buscarPortaria("ANUENIO", compAniv);
        alertas.push({
          tipo: "ANUENIO",
          employeeId: employee.id,
          nome: employee.nome,
          competenciaAlvo: compAniv,
          portariaRegistrada: portaria,
          descricao:
            mes === employee.mesAniversarioAnuenio
              ? `Mês de aniversário do Anuênio (${nomeMes(mes)}): referência ajustada (+${config.anuenioIncrementoAnualPct}%). ${
                  portaria ? `Portaria: ${portaria}` : "⚠️ Registrar Portaria no Histórico!"
                }`
              : `Anuênio acumulado de ${nomeMes(employee.mesAniversarioAnuenio)} aplicado automaticamente.`,
          valorAnterior: `${anuenioPctEfetivo.toFixed(2)}%`,
          valorNovo: `${novo.toFixed(2)}%`,
        });
        anuenioPctEfetivo = novo;
      }
    }
  } else if (
    employee.mesAniversarioAnuenio === mes &&
    employee.anoUltimoAnuenioAplicado === ano
  ) {
    const portaria = buscarPortaria("ANUENIO", competencia);
    alertas.push({
      tipo: "ANUENIO",
      employeeId: employee.id,
      nome: employee.nome,
      competenciaAlvo: competencia,
      portariaRegistrada: portaria,
      descricao: `Aniversariante de Anuênio em ${nomeMes(mes)} (referência em ${anuenioPctEfetivo.toFixed(2)}%). ${
        portaria ? `Portaria: ${portaria}` : ""
      }`,
    });
  }

  // 1B. Alerta Antecipado de Portaria para Anuênio (próximos 1..N meses)
  if (
    antecedenciaMeses > 0 &&
    employee.mesAniversarioAnuenio &&
    anuenioPctEfetivo < config.anuenioTetoPct
  ) {
    for (let m = 1; m <= antecedenciaMeses; m++) {
      const compFutura = somarMesesCompetencia(competencia, m);
      const fut = parseCompetencia(compFutura);
      if (
        fut.mes === employee.mesAniversarioAnuenio &&
        (employee.anoUltimoAnuenioAplicado ?? 0) < fut.ano
      ) {
        const proxPct = Math.min(
          config.anuenioTetoPct,
          round2(anuenioPctEfetivo + config.anuenioIncrementoAnualPct)
        );
        const portaria = buscarPortaria("ANUENIO", compFutura);
        alertas.push({
          tipo: "ALERTA_PORTARIA_PREVIA",
          employeeId: employee.id,
          nome: employee.nome,
          competenciaAlvo: compFutura,
          portariaRegistrada: portaria,
          descricao: `⏰ Preparar Portaria de Anuênio p/ ${formatCompetenciaBr(compFutura)} (daqui a ${m} ${
            m === 1 ? "mês" : "meses"
          }): subirá de ${anuenioPctEfetivo.toFixed(2)}% para ${proxPct.toFixed(2)}%. ${
            portaria ? `✅ Já registrada (${portaria})` : "Conferir histórico e providenciar publicação."
          }`,
          valorAnterior: `${anuenioPctEfetivo.toFixed(2)}%`,
          valorNovo: `${proxPct.toFixed(2)}%`,
        });
      }
    }
  }

  // 2. Progressão Funcional na competência atual (Classes I a XV a cada 2 anos)
  if (
    employee.mesProgressao &&
    employee.anoProximaProgressao !== null &&
    nivelProgressaoEfetivo < 15
  ) {
    const compProgAlvo = `${employee.anoProximaProgressao}-${String(
      employee.mesProgressao
    ).padStart(2, "0")}`;
    const atingiuData =
      ano > employee.anoProximaProgressao ||
      (ano === employee.anoProximaProgressao && mes >= employee.mesProgressao);

    if (atingiuData) {
      const novoNivel = Math.min(15, nivelProgressaoEfetivo + 1);
      const atualInfo = niveis.find((n) => n.nivel === nivelProgressaoEfetivo);
      const novoInfo = niveis.find((n) => n.nivel === novoNivel);
      const portaria = buscarPortaria("PROGRESSAO", compProgAlvo);
      alertas.push({
        tipo: "PROGRESSAO",
        employeeId: employee.id,
        nome: employee.nome,
        competenciaAlvo: compProgAlvo,
        portariaRegistrada: portaria,
        descricao: `Progressão Funcional atingida (${nomeMes(employee.mesProgressao)}/${employee.anoProximaProgressao}): subida de classe. ${
          portaria ? `Portaria: ${portaria}` : "⚠️ Conferir portarias anteriores e publicar nova Portaria!"
        }`,
        valorAnterior: atualInfo
          ? `${atualInfo.romano} (${atualInfo.percentual}%)`
          : String(nivelProgressaoEfetivo),
        valorNovo: novoInfo ? `${novoInfo.romano} (${novoInfo.percentual}%)` : String(novoNivel),
      });
      nivelProgressaoEfetivo = novoNivel;
    } else if (antecedenciaMeses > 0) {
      // 2B. Alerta Antecipado de Portaria para Progressão Funcional
      const mesesFaltantes = diffCompetenciasMeses(compProgAlvo, competencia);
      if (mesesFaltantes >= 1 && mesesFaltantes <= antecedenciaMeses) {
        const novoNivel = Math.min(15, nivelProgressaoEfetivo + 1);
        const atualInfo = niveis.find((n) => n.nivel === nivelProgressaoEfetivo);
        const novoInfo = niveis.find((n) => n.nivel === novoNivel);
        const portaria = buscarPortaria("PROGRESSAO", compProgAlvo);
        alertas.push({
          tipo: "ALERTA_PORTARIA_PREVIA",
          employeeId: employee.id,
          nome: employee.nome,
          competenciaAlvo: compProgAlvo,
          portariaRegistrada: portaria,
          descricao: `⏰ Preparar Portaria de Progressão Funcional p/ ${formatCompetenciaBr(
            compProgAlvo
          )} (daqui a ${mesesFaltantes} ${mesesFaltantes === 1 ? "mês" : "meses"}): ${
            atualInfo?.romano
          } → ${novoInfo?.romano} (+${novoInfo?.percentual}%). ${
            portaria ? `✅ Já registrada (${portaria})` : "Conferir interstício/afastamentos e publicar Portaria."
          }`,
          valorAnterior: atualInfo
            ? `${atualInfo.romano} (${atualInfo.percentual}%)`
            : String(nivelProgressaoEfetivo),
          valorNovo: novoInfo ? `${novoInfo.romano} (${novoInfo.percentual}%)` : String(novoNivel),
        });
      }
    }
  }

  return { anuenioPctEfetivo, nivelProgressaoEfetivo, alertas };
}

export function calcularHoleriteServidor(
  rawEmployee: Employee,
  competencia: string,
  tables: PayrollContextTables,
  lancamento?: Partial<LancamentoMensalServidor>,
  emprestimos: EmprestimoConsignado[] = [],
  rubricasFixasExtras: RubricaFixaServidor[] = [],
  historicoServidor: HistoricoEvolucaoVerba[] = []
): ResultadoHolerite {
  const employee = resolverEmployeeComHistoricoNaCompetencia(
    rawEmployee,
    competencia,
    historicoServidor
  );
  const { config } = tables;
  const horasPadrao = config.horasMensaisPadrao || 180;

  const lanc: LancamentoMensalServidor = {
    horasTrabalhadas: lancamento?.horasTrabalhadas ?? horasPadrao,
    horasAuxilioDoencaArt118: lancamento?.horasAuxilioDoencaArt118 ?? 0,
    atasComissaoArt88: lancamento?.atasComissaoArt88 ?? 0,
    despesasCoparticipacaoSaude: lancamento?.despesasCoparticipacaoSaude ?? 0,
    diariasValor: lancamento?.diariasValor ?? 0,
    outroVinculoBaseInssMes: lancamento?.outroVinculoBaseInssMes ?? null,
    outroVinculoBaseIrrfMes: lancamento?.outroVinculoBaseIrrfMes ?? null,
    irrfOverrideManual: lancamento?.irrfOverrideManual ?? null,
    inssOverrideManual: lancamento?.inssOverrideManual ?? null,
    linhasManuais: lancamento?.linhasManuais ?? [],
    codigosExcluidosMes: lancamento?.codigosExcluidosMes ?? [],
  };

  const excluidos = new Set(lanc.codigosExcluidosMes || []);
  const linhas: LinhaHolerite[] = [];

  const { anuenioPctEfetivo, nivelProgressaoEfetivo, alertas } =
    avaliarEvolucaoServidorNaCompetencia(
      employee,
      competencia,
      config,
      tables.niveisProgressao,
      historicoServidor
    );

  // Localiza Padrão do Servidor e Padrão Base de Capacitação/Formação (Padrão 7)
  const padraoServidor = tables.padroes.find((p) => p.codigo === employee.padraoCodigo);
  const padraoBaseCap = tables.padroes.find(
    (p) => p.codigo === config.capacitacaoPadraoBaseCodigo
  );
  const padraoBaseForm = tables.padroes.find(
    (p) => p.codigo === config.formacaoPadraoBaseCodigo
  );

  const valorPadraoCap = padraoBaseCap ? padraoBaseCap.valorBase : 13075.6;
  const valorPadraoForm = padraoBaseForm ? padraoBaseForm.valorBase : valorPadraoCap;

  const multCarga =
    padraoServidor && padraoServidor.cargaHorariaSemanalRef > 0
      ? employee.cargaHorariaSemanal / padraoServidor.cargaHorariaSemanalRef
      : 1;

  const nivelObj = tables.niveisProgressao.find((n) => n.nivel === nivelProgressaoEfetivo);
  const pctProgressao =
    employee.regime === "ESTATUTARIO" && nivelObj ? nivelObj.percentual : 0;

  const valorPadraoComProgressao = padraoServidor
    ? round2(padraoServidor.valorBase * (1 + pctProgressao / 100))
    : 0;
  const vencimentoCheio = round2(valorPadraoComProgressao * multCarga);

  const fatorTrabalhado = Math.max(0, lanc.horasTrabalhadas / horasPadrao);
  const fatorRemuneradoTotal = Math.min(
    1,
    Math.max(0, (lanc.horasTrabalhadas + lanc.horasAuxilioDoencaArt118) / horasPadrao)
  );

  const vencimentoMes = round2(vencimentoCheio * fatorTrabalhado);

  // 1. Vencimento / Subsídio / Bolsa Estágio
  const codVenc =
    employee.regime === "AGENTE_POLITICO"
      ? "3"
      : employee.regime === "ESTAGIARIO"
      ? "1238"
      : "21";
  const descVenc =
    employee.regime === "AGENTE_POLITICO"
      ? "Subsidios"
      : employee.regime === "ESTAGIARIO"
      ? "Bolsa Estagio"
      : "Vencimento";

  // 2. Anuênio (Cód. 12 — Estatutários)
  if (
    employee.regime === "ESTATUTARIO" &&
    anuenioPctEfetivo > 0 &&
    !excluidos.has("12")
  ) {
    const pct = Math.min(anuenioPctEfetivo, config.anuenioTetoPct);
    const valAnuenio = round2(vencimentoMes * (pct / 100));
    if (valAnuenio > 0) {
      linhas.push({
        codigo: config.anuenioCodigoRubrica || "12",
        descricao: "Anuenio",
        tipo: "PROVENTO",
        referencia: pct,
        valor: valAnuenio,
        incidePrevidencia: true,
        incideIrrf: true,
        origem: "AUTOMATICO",
      });
    }
  }

  // Insere Vencimento/Subsídio/Bolsa na ordem clássica do recibo (cód crescente nos proventos)
  if (vencimentoMes > 0 && !excluidos.has(codVenc)) {
    linhas.push({
      codigo: codVenc,
      descricao: descVenc,
      tipo: "PROVENTO",
      referencia: lanc.horasTrabalhadas,
      valor: vencimentoMes,
      incidePrevidencia: employee.regime !== "ESTAGIARIO",
      incideIrrf: employee.regime !== "ESTAGIARIO",
      origem: "AUTOMATICO",
    });
  }

  // 3. Adicional de Capacitação (Cód. 26 — sobre Padrão 7)
  if (
    employee.regime === "ESTATUTARIO" &&
    employee.capacitacaoPct > 0 &&
    !excluidos.has("26")
  ) {
    const pctCap =
      config.capacitacaoTetoPct > 0
        ? Math.min(employee.capacitacaoPct, config.capacitacaoTetoPct)
        : employee.capacitacaoPct;
    const valCap = round2(valorPadraoCap * (pctCap / 100) * fatorTrabalhado);
    if (valCap > 0) {
      linhas.push({
        codigo: config.capacitacaoCodigoRubrica || "26",
        descricao: "Adic Capacitacao",
        tipo: "PROVENTO",
        referencia: pctCap,
        valor: valCap,
        incidePrevidencia: true,
        incideIrrf: true,
        origem: "AUTOMATICO",
      });
    }
  }

  // 4. Adicionais de Formação Acadêmica (Cód. 27, 121, 980, 981, 982, 983 — sobre Padrão 7, respeitando limites Art. 22 §4º, III)
  if (employee.regime === "ESTATUTARIO") {
    const formacoes: { cod: string; desc: string; pct: number }[] = [
      { cod: "27", desc: "Adic Formacao Tecnico", pct: Math.min(employee.formacaoTecnicoPct, 3) },
      {
        cod: "121",
        desc: "Adicional Formacao Ensino Medio",
        pct: Math.min(employee.formacaoEnsinoMedioPct, 3),
      },
      { cod: "980", desc: "Adic Formacao Graduacao", pct: Math.min(employee.formacaoGraduacaoPct, 16) },
      { cod: "981", desc: "Adic Formacao Pos Graduacao", pct: Math.min(employee.formacaoPosPct, 36) },
      { cod: "982", desc: "Adic Formacao Mestrado", pct: Math.min(employee.formacaoMestradoPct, 16) },
      { cod: "983", desc: "Adic Formacao Doutorado", pct: Math.min(employee.formacaoDoutoradoPct, 20) },
    ];

    for (const f of formacoes) {
      if (f.pct > 0 && !excluidos.has(f.cod)) {
        const valForm = round2(valorPadraoForm * (f.pct / 100) * fatorTrabalhado);
        if (valForm > 0) {
          linhas.push({
            codigo: f.cod,
            descricao: f.desc,
            tipo: "PROVENTO",
            referencia: f.pct,
            valor: valForm,
            incidePrevidencia: true,
            incideIrrf: true,
            origem: "AUTOMATICO",
          });
        }
      }
    }
  }

  // 5. Função Gratificada (Cód. 63 FG-3 / Cód. 1106 FG-1)
  if (employee.regime === "ESTATUTARIO" && employee.funcaoGratificadaCodigo) {
    const fg = tables.funcoesGratificadas.find(
      (item) => item.codigo === employee.funcaoGratificadaCodigo
    );
    if (fg && fg.valor > 0 && !excluidos.has(fg.codigoRubrica)) {
      linhas.push({
        codigo: fg.codigoRubrica,
        descricao: fg.descricao,
        tipo: "PROVENTO",
        referencia: fg.valor,
        valor: fg.valor,
        incidePrevidencia: false,
        incideIrrf: true,
        origem: "AUTOMATICO",
      });
    }
  }

  // 6. Auxílio Saúde Art. 93 LC 44/2014 (Cód. 187)
  if (employee.auxilioSaudeModo !== "NENHUM" && !excluidos.has("187")) {
    let baseAuxSaude = 0;
    if (employee.auxilioSaudeModo === "VALOR_FIXO") {
      baseAuxSaude = employee.auxilioSaudeValorPlanoMensal;
    } else if (employee.auxilioSaudeModo === "FAIXA_50PCT") {
      const faixa = tables.faixasAuxilioSaude.find(
        (f) => f.id === employee.auxilioSaudeFaixaId
      );
      const tetoFaixa = faixa ? faixa.tetoContribuicao : Infinity;
      const metadePlano = round2(
        employee.auxilioSaudeValorPlanoMensal * (config.auxilioSaudeRessarcimentoPct / 100)
      );
      baseAuxSaude = Math.min(metadePlano, tetoFaixa);
    }
    const valAuxSaude = round2(baseAuxSaude * fatorRemuneradoTotal);
    if (valAuxSaude > 0) {
      linhas.push({
        codigo: "187",
        descricao: "Aux saude art 93 LC 44/14",
        tipo: "PROVENTO",
        referencia: valAuxSaude,
        valor: valAuxSaude,
        incidePrevidencia: false,
        incideIrrf: false,
        origem: "AUTOMATICO",
      });
    }
  }

  // 7. Auxílio Alimentação (Cód. 258 — 14% do Padrão 7 conforme Resolução)
  if (employee.recebeAuxilioAlimentacao && !excluidos.has("258")) {
    const valorCheioAlim = obterValorAuxilioAlimentacaoCheio(tables);
    const valAlim = round2(valorCheioAlim * fatorRemuneradoTotal);
    if (valAlim > 0) {
      linhas.push({
        codigo: "258",
        descricao: "Auxilio Alimentacao",
        tipo: "PROVENTO",
        referencia: valAlim,
        valor: valAlim,
        incidePrevidencia: false,
        incideIrrf: false,
        origem: "AUTOMATICO",
      });
    }
  }

  // 8. Auxílio-Doença Art. 118 LC 44/2014 (Cód. 1081 — Estatutário)
  if (
    employee.regime === "ESTATUTARIO" &&
    lanc.horasAuxilioDoencaArt118 > 0 &&
    !excluidos.has("1081")
  ) {
    const pctAnu = Math.min(anuenioPctEfetivo, config.anuenioTetoPct);
    const pctCap =
      config.capacitacaoTetoPct > 0
        ? Math.min(employee.capacitacaoPct, config.capacitacaoTetoPct)
        : employee.capacitacaoPct;
    const somaPermanenteCheia =
      vencimentoCheio +
      round2(vencimentoCheio * (pctAnu / 100)) +
      round2(valorPadraoCap * (pctCap / 100)) +
      round2(valorPadraoForm * (Math.min(employee.formacaoTecnicoPct, 3) / 100)) +
      round2(valorPadraoForm * (Math.min(employee.formacaoEnsinoMedioPct, 3) / 100)) +
      round2(valorPadraoForm * (Math.min(employee.formacaoGraduacaoPct, 16) / 100)) +
      round2(valorPadraoForm * (Math.min(employee.formacaoPosPct, 36) / 100)) +
      round2(valorPadraoForm * (Math.min(employee.formacaoMestradoPct, 16) / 100)) +
      round2(valorPadraoForm * (Math.min(employee.formacaoDoutoradoPct, 20) / 100));

    const valAuxDoenca = round2(
      somaPermanenteCheia * (lanc.horasAuxilioDoencaArt118 / horasPadrao)
    );
    if (valAuxDoenca > 0) {
      linhas.push({
        codigo: "1081",
        descricao: "Auxilio doenca Art. 118 LC 44/2014",
        tipo: "PROVENTO",
        referencia: lanc.horasAuxilioDoencaArt118,
        valor: valAuxDoenca,
        incidePrevidencia: true,
        incideIrrf: true,
        origem: "VARIAVEL",
      });
    }
  }

  // 9. Gratificação Participação Comissão Art. 88 (Cód. 1086)
  if (lanc.atasComissaoArt88 > 0 && !excluidos.has("1086")) {
    const qtdAtas = Math.min(lanc.atasComissaoArt88, config.comissaoMaxAtasMes);
    const valorPorAta = round2(config.comissaoValorUpm * config.comissaoUpmPorAta);
    const valComissao = round2(qtdAtas * valorPorAta);
    if (valComissao > 0) {
      linhas.push({
        codigo: "1086",
        descricao: "Gratificacao Participacao Comissao Art.88",
        tipo: "PROVENTO",
        referencia: qtdAtas,
        valor: valComissao,
        incidePrevidencia: false,
        incideIrrf: true,
        origem: "VARIAVEL",
      });
    }
  }

  // 10. Diárias Demonstrativas (Cód. 1160 Provento + Cód. 1161 Desconto)
  if (lanc.diariasValor > 0) {
    if (!excluidos.has("1160")) {
      linhas.push({
        codigo: "1160",
        descricao: "DIARIAS",
        tipo: "PROVENTO",
        referencia: 0,
        valor: round2(lanc.diariasValor),
        incidePrevidencia: false,
        incideIrrf: false,
        origem: "VARIAVEL",
      });
    }
    if (!excluidos.has("1161")) {
      linhas.push({
        codigo: "1161",
        descricao: "DIARIAS",
        tipo: "DESCONTO",
        referencia: 0,
        valor: round2(lanc.diariasValor),
        incidePrevidencia: false,
        incideIrrf: false,
        origem: "VARIAVEL",
      });
    }
  }

  // Rubricas fixas personalizadas do servidor e linhas manuais do mês (antes de impostos)
  for (const rf of rubricasFixasExtras) {
    if (!rf.ativo || excluidos.has(rf.codigoRubrica)) continue;
    linhas.push({
      codigo: rf.codigoRubrica,
      descricao: rf.descricao,
      tipo: rf.tipo,
      referencia: rf.referencia,
      valor: round2(rf.valor),
      incidePrevidencia: rf.incidePrevidencia,
      incideIrrf: rf.incideIrrf,
      origem: "MANUAL",
    });
  }

  for (const lm of lanc.linhasManuais || []) {
    linhas.push({
      ...lm,
      valor: round2(lm.valor),
      origem: "MANUAL",
    });
  }

  // 11. Apuração de Previdência (IPESI 564 vs INSS 528) e Abono de Permanência (1235)
  const brutoPrevidenciario = round2(
    linhas
      .filter((l) => l.tipo === "PROVENTO" && l.incidePrevidencia)
      .reduce((acc, l) => acc + l.valor, 0)
  );

  let salarioBasePrevidencia = 0;
  let baseCalculoPatronalRgps = 0;
  let valorPrevidenciaOficial = 0;

  if (employee.regime === "ESTATUTARIO") {
    salarioBasePrevidencia = brutoPrevidenciario;
    if (salarioBasePrevidencia > 0 && !excluidos.has("564")) {
      valorPrevidenciaOficial =
        lanc.inssOverrideManual !== null && lanc.inssOverrideManual !== undefined
          ? round2(lanc.inssOverrideManual)
          : trunc2(salarioBasePrevidencia * (config.ipesiAliquotaServidorPct / 100));

      if (valorPrevidenciaOficial > 0) {
        linhas.push({
          codigo: "564",
          descricao: "Previdencia Municipal",
          tipo: "DESCONTO",
          referencia: config.ipesiAliquotaServidorPct,
          valor: valorPrevidenciaOficial,
          incidePrevidencia: false,
          incideIrrf: false,
          origem: "AUTOMATICO",
        });
      }

      if (employee.abonoPermanencia && !excluidos.has("1235") && valorPrevidenciaOficial > 0) {
        linhas.push({
          codigo: "1235",
          descricao: "Abono de Permanencia",
          tipo: "PROVENTO",
          referencia: 0,
          valor: valorPrevidenciaOficial,
          incidePrevidencia: false,
          incideIrrf: true,
          origem: "AUTOMATICO",
        });
      }
    }
  } else if (
    employee.regime === "AGENTE_POLITICO" ||
    employee.regime === "COMISSIONADO"
  ) {
    baseCalculoPatronalRgps = brutoPrevidenciario;
    const ordenadasInss = [...tables.faixasInss].sort((a, b) => a.ordem - b.ordem);
    const tetoInss =
      ordenadasInss.length > 0 ? ordenadasInss[ordenadasInss.length - 1].ateValor : 8475.55;

    const baseExternaInss =
      lanc.outroVinculoBaseInssMes !== null && lanc.outroVinculoBaseInssMes !== undefined
        ? lanc.outroVinculoBaseInssMes
        : employee.outroVinculoBaseInss || 0;

    const tetoResidual = Math.max(0, round2(tetoInss - baseExternaInss));
    salarioBasePrevidencia = Math.min(brutoPrevidenciario, tetoResidual);

    if (salarioBasePrevidencia > 0 && !excluidos.has("528")) {
      const inssAcumulado = calcularInssProgressivo(
        baseExternaInss + salarioBasePrevidencia,
        tables.faixasInss
      );
      const inssExterno =
        employee.outroVinculoInssRetido > 0 && lanc.outroVinculoBaseInssMes === null
          ? employee.outroVinculoInssRetido
          : calcularInssProgressivo(baseExternaInss, tables.faixasInss);

      valorPrevidenciaOficial =
        lanc.inssOverrideManual !== null && lanc.inssOverrideManual !== undefined
          ? round2(lanc.inssOverrideManual)
          : Math.max(0, round2(inssAcumulado - inssExterno));

      const baseEfetivaRef = baseExternaInss + salarioBasePrevidencia;
      const aliquotaEfetivaRef =
        baseEfetivaRef > 0 ? round2((inssAcumulado / baseEfetivaRef) * 100) : 0;

      if (valorPrevidenciaOficial > 0) {
        linhas.push({
          codigo: "528",
          descricao: "INSS",
          tipo: "DESCONTO",
          referencia: aliquotaEfetivaRef,
          valor: valorPrevidenciaOficial,
          incidePrevidencia: false,
          incideIrrf: false,
          origem: "AUTOMATICO",
        });
      }
    }
  }

  // 12. Apuração de IRRF (Cód. 531 — Tabela Progressiva + Simplificado + Redutor 2026 Lei 15.270/2025)
  const rendimentoTributavel = round2(
    linhas
      .filter((l) => l.tipo === "PROVENTO" && l.incideIrrf)
      .reduce((acc, l) => acc + l.valor, 0)
  );

  const baseIrrf =
    employee.regime === "ESTAGIARIO"
      ? 0
      : Math.max(0, round2(rendimentoTributavel - valorPrevidenciaOficial));

  if (employee.regime !== "ESTAGIARIO" && !excluidos.has("531")) {
    const extBaseIrrf =
      lanc.outroVinculoBaseIrrfMes !== null && lanc.outroVinculoBaseIrrfMes !== undefined
        ? lanc.outroVinculoBaseIrrfMes
        : employee.outroVinculoBaseIrrf || 0;

    const deducaoLegal = round2(
      valorPrevidenciaOficial + (employee.dependentesIrrf || 0) * config.irrfDeduccaoDependente
    );
    const usaSimplificado =
      extBaseIrrf === 0 &&
      (employee.forcarDescontoSimplificadoIrrf ||
        config.irrfDescontoSimplificado > deducaoLegal);

    const baseCalculoLiquida = usaSimplificado
      ? Math.max(0, round2(rendimentoTributavel - config.irrfDescontoSimplificado))
      : Math.max(
          0,
          round2(
            rendimentoTributavel +
              extBaseIrrf -
              valorPrevidenciaOficial -
              (employee.dependentesIrrf || 0) * config.irrfDeduccaoDependente
          )
        );

    const faixasIrrfOrd = [...tables.faixasIrrf].sort((a, b) => a.ordem - b.ordem);
    let faixaAplicada: FaixaIrrf | undefined;
    for (const f of faixasIrrfOrd) {
      if (f.ateValor === null || baseCalculoLiquida <= f.ateValor) {
        faixaAplicada = f;
        break;
      }
    }

    let valorIrrf = 0;
    let aliquotaIrrfRef = 0;

    if (faixaAplicada && faixaAplicada.aliquota > 0) {
      aliquotaIrrfRef = faixaAplicada.aliquota;
      const impostoTabela = Math.max(
        0,
        round2(baseCalculoLiquida * (faixaAplicada.aliquota / 100) - faixaAplicada.parcelaDeduzir)
      );

      if (config.irrfRedutor2026Ativo) {
        const rtComparacao = rendimentoTributavel + extBaseIrrf;
        if (rtComparacao <= config.irrfIsencaoRendimentoAte) {
          valorIrrf = 0;
        } else if (rtComparacao <= config.irrfRedutorRendimentoAte) {
          const redutor = Math.max(
            0,
            config.irrfRedutorConstante - config.irrfRedutorFator * rtComparacao
          );
          valorIrrf = Math.max(0, round2(impostoTabela - redutor));
        } else {
          valorIrrf = impostoTabela;
        }
      } else {
        valorIrrf = impostoTabela;
      }
    }

    if (employee.irrfComplementarFixo > 0) {
      valorIrrf = round2(valorIrrf + employee.irrfComplementarFixo);
      if (aliquotaIrrfRef === 0) aliquotaIrrfRef = 27.5;
    }

    if (lanc.irrfOverrideManual !== null && lanc.irrfOverrideManual !== undefined) {
      valorIrrf = round2(lanc.irrfOverrideManual);
      if (aliquotaIrrfRef === 0 && valorIrrf > 0) aliquotaIrrfRef = 27.5;
    }

    if (valorIrrf > 0) {
      linhas.push({
        codigo: "531",
        descricao: "IRRF",
        tipo: "DESCONTO",
        referencia: aliquotaIrrfRef,
        valor: valorIrrf,
        incidePrevidencia: false,
        incideIrrf: false,
        origem: "AUTOMATICO",
      });
    }
  }

  // 13. Descontos de Associação, Planos de Saúde/Odonto e Coparticipação
  if (employee.mensalidadeAssociacao && config.mensalidadeAssociacaoValor > 0 && !excluidos.has("120")) {
    linhas.push({
      codigo: "120",
      descricao: "Mensalidade Assoc.",
      tipo: "DESCONTO",
      referencia: config.mensalidadeAssociacaoValor,
      valor: config.mensalidadeAssociacaoValor,
      incidePrevidencia: false,
      incideIrrf: false,
      origem: "AUTOMATICO",
    });
  }

  if (employee.planoOdontoValor > 0 && !excluidos.has("182")) {
    linhas.push({
      codigo: "182",
      descricao: "Dscto Plano Odontolo",
      tipo: "DESCONTO",
      referencia: employee.planoOdontoValor,
      valor: round2(employee.planoOdontoValor),
      incidePrevidencia: false,
      incideIrrf: false,
      origem: "AUTOMATICO",
    });
  }

  if (employee.planoSaudeDep1Valor > 0 && !excluidos.has("188")) {
    linhas.push({
      codigo: "188",
      descricao: "Dependente pl saude 1",
      tipo: "DESCONTO",
      referencia: employee.planoSaudeDep1Valor,
      valor: round2(employee.planoSaudeDep1Valor),
      incidePrevidencia: false,
      incideIrrf: false,
      origem: "AUTOMATICO",
    });
  }

  if (lanc.despesasCoparticipacaoSaude > 0 && !excluidos.has("190")) {
    linhas.push({
      codigo: "190",
      descricao: "Despesas pl saude",
      tipo: "DESCONTO",
      referencia: 0,
      valor: round2(lanc.despesasCoparticipacaoSaude),
      incidePrevidencia: false,
      incideIrrf: false,
      origem: "VARIAVEL",
    });
  }

  if (employee.planoSaudeDep2Valor > 0 && !excluidos.has("976")) {
    linhas.push({
      codigo: "976",
      descricao: "Dependente pl saude 2",
      tipo: "DESCONTO",
      referencia: employee.planoSaudeDep2Valor,
      valor: round2(employee.planoSaudeDep2Valor),
      incidePrevidencia: false,
      incideIrrf: false,
      origem: "AUTOMATICO",
    });
  }

  if (employee.planoSaudeAspmiTitularValor > 0 && !excluidos.has("1082")) {
    linhas.push({
      codigo: "1082",
      descricao: "Plano saude ASPMI",
      tipo: "DESCONTO",
      referencia: employee.planoSaudeAspmiTitularValor,
      valor: round2(employee.planoSaudeAspmiTitularValor),
      incidePrevidencia: false,
      incideIrrf: false,
      origem: "AUTOMATICO",
    });
  }

  // 14. Empréstimos Consignados com cálculo automático da parcela na competência
  let margemConsignavelUsada = 0;
  for (const emp of emprestimos) {
    if (!emp.ativo || excluidos.has(emp.codigoRubrica)) continue;
    const deltaMeses = diffCompetenciasMeses(competencia, emp.competenciaReferencia);
    const parcelaNoMes = emp.parcelaAtual + deltaMeses;

    if (parcelaNoMes >= 1 && parcelaNoMes <= emp.totalParcelas) {
      const valEmp = round2(emp.valorParcela);
      margemConsignavelUsada = round2(margemConsignavelUsada + valEmp);
      linhas.push({
        codigo: emp.codigoRubrica,
        descricao: `${emp.descricaoBanco} [${parcelaNoMes}/${emp.totalParcelas}]`,
        tipo: "DESCONTO",
        referencia: emp.exibirReferenciaNoRecibo ? valEmp : 0,
        valor: valEmp,
        incidePrevidencia: false,
        incideIrrf: false,
        origem: "EMPRESTIMO",
      });

      if (parcelaNoMes === emp.totalParcelas) {
        alertas.push({
          tipo: "PARCELA_FINAL_EMPRESTIMO",
          employeeId: employee.id,
          nome: employee.nome,
          descricao: `Última parcela [${parcelaNoMes}/${emp.totalParcelas}] do ${emp.descricaoBanco} (${valEmp.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}).`,
        });
      }
    }
  }

  // Ordenação oficial do holerite: primeiro Proventos (cód numérico crescente), depois Descontos (cód numérico crescente)
  linhas.sort((a, b) => {
    if (a.tipo !== b.tipo) return a.tipo === "PROVENTO" ? -1 : 1;
    return Number(a.codigo) - Number(b.codigo);
  });

  const totalProventos = round2(
    linhas.filter((l) => l.tipo === "PROVENTO").reduce((s, l) => s + l.valor, 0)
  );
  const totalDescontos = round2(
    linhas.filter((l) => l.tipo === "DESCONTO").reduce((s, l) => s + l.valor, 0)
  );
  const salarioLiquido = round2(totalProventos - totalDescontos);

  // Margem consignável (Art. 21 § único Res. 07/2014: 30% sobre remuneração líquida de descontos legais)
  const descontosLegais = round2(
    linhas
      .filter((l) => l.tipo === "DESCONTO" && (l.codigo === "528" || l.codigo === "564" || l.codigo === "531" || l.codigo === "1161"))
      .reduce((s, l) => s + l.valor, 0)
  );
  const proventosSemDiarias = round2(
    linhas
      .filter((l) => l.tipo === "PROVENTO" && l.codigo !== "1160")
      .reduce((s, l) => s + l.valor, 0)
  );
  const margemConsignavelLimite = Math.max(
    0,
    round2((proventosSemDiarias - descontosLegais) * (config.margemConsignavelMaxPct / 100))
  );

  if (margemConsignavelUsada > margemConsignavelLimite && margemConsignavelLimite > 0) {
    alertas.push({
      tipo: "MARGEM_CONSIGNAVEL",
      employeeId: employee.id,
      nome: employee.nome,
      descricao: `Consignados (${margemConsignavelUsada.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}) acima do limite referencial de ${config.margemConsignavelMaxPct}% (${margemConsignavelLimite.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}).`,
    });
  }

  return {
    competencia,
    employeeId: employee.id,
    matricula: employee.matricula,
    nome: employee.nome,
    cargo: employee.cargo,
    regime: employee.regime,
    centroCusto: employee.centroCusto,
    gabineteOuSetor: employee.gabineteOuSetor,
    dataAdmissao: employee.dataAdmissao,
    banco: employee.banco,
    agencia: employee.agencia,
    conta: employee.conta,
    padraoCodigo: employee.padraoCodigo,
    nivelProgressao: nivelProgressaoEfetivo,
    anuenioPctAplicado: anuenioPctEfetivo,
    alertasMes: alertas,
    linhas,
    totalProventos,
    totalDescontos,
    salarioLiquido,
    salarioBasePrevidencia,
    baseCalculoPatronalRgps,
    baseIrrf,
    margemConsignavelLimite,
    margemConsignavelUsada,
  };
}

const REGIMES_ORDEM: { regime: RegimeFuncional; label: string }[] = [
  { regime: "AGENTE_POLITICO", label: "1 - Agente Político" },
  { regime: "ESTATUTARIO", label: "2 - Estatutário" },
  { regime: "COMISSIONADO", label: "5 - Comissionados" },
  { regime: "ESTAGIARIO", label: "7 - Estagiários" },
];

function agruparLinhasResumo(
  holerites: ResultadoHolerite[],
  tipo: "PROVENTO" | "DESCONTO"
): { codigo: string; descricao: string; referenciaTotal: number; valorTotal: number }[] {
  const mapa = new Map<
    string,
    { codigo: string; descricao: string; referenciaTotal: number; valorTotal: number }
  >();

  for (const h of holerites) {
    for (const l of h.linhas) {
      if (l.tipo !== tipo) continue;
      // Normaliza descrição de empréstimos (remove "[31/48]") para agrupar igual ao Resumo Geral IPM!
      const descLimpa = l.descricao.replace(/\s*\[\d+\/\d+\]\s*$/, "").trim();
      const atual = mapa.get(l.codigo);
      if (!atual) {
        mapa.set(l.codigo, {
          codigo: l.codigo,
          descricao: descLimpa,
          referenciaTotal: round2(l.referencia),
          valorTotal: round2(l.valor),
        });
      } else {
        atual.referenciaTotal = round2(atual.referenciaTotal + l.referencia);
        atual.valorTotal = round2(atual.valorTotal + l.valor);
      }
    }
  }

  return Array.from(mapa.values()).sort((a, b) => Number(a.codigo) - Number(b.codigo));
}

export function consolidarResumoGeralFolha(
  competencia: string,
  holerites: ResultadoHolerite[],
  config: ConfiguracaoGeralFolha
): ResumoGeralFolha {
  const porRegime: ResumoRegimeFolha[] = [];

  for (const { regime, label } of REGIMES_ORDEM) {
    const lista = holerites.filter((h) => h.regime === regime);
    const proventosAgrupados = agruparLinhasResumo(lista, "PROVENTO");
    const descontosAgrupados = agruparLinhasResumo(lista, "DESCONTO");
    const totalProventos = round2(lista.reduce((s, h) => s + h.totalProventos, 0));
    const totalDescontos = round2(lista.reduce((s, h) => s + h.totalDescontos, 0));
    const totalLiquido = round2(totalProventos - totalDescontos);

    let encargos: ResumoRegimeFolha["encargos"] = {
      tipo: "NENHUM",
      baseCalculo: 0,
      partePatronalPct: 0,
      partePatronalValor: 0,
      fapPct: 0,
      fapValor: 0,
      totalEncargos: 0,
    };

    if (regime === "AGENTE_POLITICO" || regime === "COMISSIONADO") {
      const base = round2(lista.reduce((s, h) => s + h.baseCalculoPatronalRgps, 0));
      const patronal = trunc2(base * (config.inssPatronalPct / 100));
      // Nota: em Agente Político 69427.51 * 0.20 = 13885.502 -> 13885.50; * 0.01 = 694.2751 -> 694.27 (trunc2)!
      // Em Comissionados 49298.82 * 0.20 = 9859.764 -> 9859.76; * 0.01 = 492.9882 -> 492.98 (trunc2)!
      const fap = trunc2(base * (config.inssRatFapPct / 100));
      encargos = {
        tipo: "INSS",
        baseCalculo: base,
        partePatronalPct: config.inssPatronalPct,
        partePatronalValor: patronal,
        fapPct: config.inssRatFapPct,
        fapValor: fap,
        totalEncargos: round2(patronal + fap),
      };
    } else if (regime === "ESTATUTARIO") {
      const base = round2(lista.reduce((s, h) => s + h.salarioBasePrevidencia, 0));
      // 207152.36 * 0.1539 = 31880.748 -> wait: let's check rounding per employee or total!
      // Check: sum of round2(h.salarioBasePrevidencia * 0.1539) vs round2(base * 0.1539)!
      const somaIndividualIpesi = round2(
        lista.reduce((s, h) => s + round2(h.salarioBasePrevidencia * (config.ipesiAliquotaPatronalPct / 100)), 0)
      );
      encargos = {
        tipo: "IPESI",
        baseCalculo: base,
        partePatronalPct: config.ipesiAliquotaPatronalPct,
        partePatronalValor: somaIndividualIpesi,
        fapPct: 0,
        fapValor: 0,
        totalEncargos: somaIndividualIpesi,
      };
    }

    porRegime.push({
      regime,
      regimeLabel: label,
      quantidadeFuncionarios: lista.length,
      proventosAgrupados,
      descontosAgrupados,
      totalProventos,
      totalDescontos,
      totalLiquido,
      encargos,
      totalBrutoComEncargos: round2(totalProventos + encargos.totalEncargos),
      totalLiquidoComEncargos: round2(totalLiquido + encargos.totalEncargos),
    });
  }

  const proventosGerais = agruparLinhasResumo(holerites, "PROVENTO");
  const descontosGerais = agruparLinhasResumo(holerites, "DESCONTO");
  const totalProventos = round2(holerites.reduce((s, h) => s + h.totalProventos, 0));
  const totalDescontos = round2(holerites.reduce((s, h) => s + h.totalDescontos, 0));
  const totalLiquido = round2(totalProventos - totalDescontos);

  const regimesInss = porRegime.filter((r) => r.encargos.tipo === "INSS");
  const encargosInssBase = round2(regimesInss.reduce((s, r) => s + r.encargos.baseCalculo, 0));
  const encargosInssPatronal = round2(
    regimesInss.reduce((s, r) => s + r.encargos.partePatronalValor, 0)
  );
  // No Total Geral IPM: FAP = trunc2(encargosInssBase * fapPct) -> 118726.33 * 0.01 = 1187.26 (694.27 + 492.98 = 1187.25 vs 1187.26 sobre a base somada!)
  const encargosInssFap = trunc2(encargosInssBase * (config.inssRatFapPct / 100));
  const encargosInssTotal = round2(encargosInssPatronal + encargosInssFap);

  const regimeIpesi = porRegime.find((r) => r.encargos.tipo === "IPESI");
  const encargosIpesiBase = regimeIpesi ? regimeIpesi.encargos.baseCalculo : 0;
  const encargosIpesiTotal = regimeIpesi ? regimeIpesi.encargos.totalEncargos : 0;

  const totalEncargosPatronais = round2(encargosInssTotal + encargosIpesiTotal);
  const alertasCompetencia = holerites.flatMap((h) => h.alertasMes);

  return {
    competencia,
    porRegime,
    proventosGerais,
    descontosGerais,
    totalFuncionarios: holerites.length,
    totalProventos,
    totalDescontos,
    totalLiquido,
    encargosInssBase,
    encargosInssPatronal,
    encargosInssFap,
    encargosInssTotal,
    encargosIpesiBase,
    encargosIpesiTotal,
    totalEncargosPatronais,
    totalGeralBrutoComEncargos: round2(totalProventos + totalEncargosPatronais),
    totalGeralLiquidoComEncargos: round2(totalLiquido + totalEncargosPatronais),
    alertasCompetencia,
  };
}
