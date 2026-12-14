import {
  AlertaFeriasLicenca,
  Employee,
  HistoricoEvolucaoVerba,
  PeriodoControleFeriasLicenca,
  RegistroPortariaFeriasLicenca,
  SimulacaoFinanceiraFeriasLicenca,
  StatusPeriodoFeriasLicenca,
  TipoControleFeriasLicenca,
} from "./types";
import { calcularHoleriteServidor, PayrollContextTables, round2 } from "./payroll-engine";

function parseIsoDateUtc(iso: string): Date {
  const [y, m, d] = (iso || "2026-01-01").slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function formatIsoDateUtc(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addYearsMinusOneDay(isoStart: string, years: number): string {
  const dt = parseIsoDateUtc(isoStart);
  const next = new Date(Date.UTC(dt.getUTCFullYear() + years, dt.getUTCMonth(), dt.getUTCDate()));
  next.setUTCDate(next.getUTCDate() - 1);
  return formatIsoDateUtc(next);
}

export function addDaysIso(iso: string, days: number): string {
  const dt = parseIsoDateUtc(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatIsoDateUtc(dt);
}

export function diffDaysIso(isoFrom: string, isoTo: string): number {
  const a = parseIsoDateUtc(isoFrom).getTime();
  const b = parseIsoDateUtc(isoTo).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function formatarDataBrCurta(iso?: string | null): string {
  if (!iso || iso.length < 10) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Calcula as janelas legais de Férias conforme Arts. 60, 61 e 67 da LC nº 44/2014:
 * - Aquisitivo: 12 meses de exercício (30 dias de direito)
 * - Concessivo ordinário: 12 meses subsequentes ao término do aquisitivo
 * - Limite máximo anti-dobra (Art. 61 c/c Art. 67): proibida a acumulação de mais de 2 períodos
 *   (deve ser usufruído antes de completar o 3º período aquisitivo, isto é, até +24m do fim aquisitivo).
 */
export function calcularDatasLegaisFerias(inicioAquisitivo: string, fimAquisitivoCustom?: string) {
  const fimAquisitivo = fimAquisitivoCustom || addYearsMinusOneDay(inicioAquisitivo, 1);
  const inicioConcessivo = addDaysIso(fimAquisitivo, 1);
  const fimConcessivoIdeal = addYearsMinusOneDay(inicioConcessivo, 1);
  const dataLimiteLegal = addYearsMinusOneDay(inicioConcessivo, 2);
  return {
    inicioAquisitivo,
    fimAquisitivo,
    inicioConcessivo,
    fimConcessivoIdeal,
    dataLimiteLegal,
    textoLimiteLegal: `Concessivo ideal até ${formatarDataBrCurta(fimConcessivoIdeal)} • Limite máx. anti-dobra até ${formatarDataBrCurta(dataLimiteLegal)} (Arts. 61 e 67 LC 44/2014)`,
  };
}

/**
 * Calcula os marcos legais da Licença-Prêmio por Assiduidade conforme Arts. 106 a 112 da LC nº 44/2014:
 * - Aquisitivo: quinquênio (5 anos) de efetivo exercício público municipal = 90 dias
 *   (ou 30 dias para quinquênio concluído antes de 12/09/2014 sem requerimento anterior — Art. 106 §1º)
 * - Concessão/Limite (Art. 108): requerimento com 45 dias de antecedência, em até 3 parcelas,
 *   conversão máxima de 1/3 (30 dias) em pecúnia (Art. 110), gozo obrigatório integral antes da aposentadoria.
 */
export function calcularDatasLegaisLicencaPremio(
  inicioAquisitivo: string,
  fimAquisitivoCustom?: string,
  regraTransicao30Dias = false
) {
  const fimAquisitivo = fimAquisitivoCustom || addYearsMinusOneDay(inicioAquisitivo, 5);
  const inicioConcessivo = addDaysIso(fimAquisitivo, 1);
  const diasDireito = regraTransicao30Dias ? 30 : 90;
  return {
    inicioAquisitivo,
    fimAquisitivo,
    inicioConcessivo,
    fimConcessivoIdeal: null,
    dataLimiteLegal: null,
    diasDireito,
    textoLimiteLegal: regraTransicao30Dias
      ? "Regra de transição pré-2014: 30 dias (Art. 106 §1º LC 44/2014)"
      : "Gozar integralmente antes da aposentadoria • Até 3 parcelas • Req. 45d antes • Pecúnia máx. 30d (Arts. 108 e 110 LC 44/2014)",
  };
}

/**
 * Reconcilia os dias gozados, convertidos em pecúnia, saldo e status de um período
 * a partir das portarias vinculadas (excluindo portarias com status RETIFICADA).
 */
export function reconciliarPeriodoComPortarias(
  periodo: PeriodoControleFeriasLicenca,
  portarias: RegistroPortariaFeriasLicenca[],
  dataReferenciaIso?: string
): PeriodoControleFeriasLicenca {
  const hoje = dataReferenciaIso || obterDataReferenciaSistema();

  const ativas = portarias.filter(
    (p) =>
      p.status !== "RETIFICADA" &&
      !p.vinculoAnterior &&
      (p.periodoId === periodo.id ||
        (!p.periodoId &&
          p.employeeId === periodo.employeeId &&
          p.tipo === periodo.tipo &&
          p.inicioAquisitivo.slice(0, 7) === periodo.inicioAquisitivo.slice(0, 7)))
  );

  const diasGozados = ativas.reduce((acc, p) => acc + Number(p.diasGozo || 0), 0);
  const diasConvertidosPecunia = ativas.reduce((acc, p) => acc + Number(p.diasPecunia || 0), 0);
  const totalConsumido = diasGozados + diasConvertidosPecunia;
  const diasSaldo = Math.max(0, Number(periodo.diasDireito || 0) - totalConsumido);

  let status: StatusPeriodoFeriasLicenca = "DISPONIVEL";

  if (diasSaldo === 0 && periodo.diasDireito > 0) {
    status = "QUITADO";
  } else if (periodo.fimAquisitivo > hoje && totalConsumido === 0) {
    status = "EM_AQUISICAO";
  } else if (periodo.tipo === "FERIAS") {
    const diasAteLimiteDobra = periodo.dataLimiteLegal
      ? diffDaysIso(hoje, periodo.dataLimiteLegal)
      : 9999;
    const diasAteFimConcessivo = periodo.fimConcessivoIdeal
      ? diffDaysIso(hoje, periodo.fimConcessivoIdeal)
      : 9999;
    const diasAteLimiteRh = periodo.dataLimiteAnotadaRh
      ? diffDaysIso(hoje, periodo.dataLimiteAnotadaRh)
      : 9999;

    if (diasAteLimiteDobra <= 150 || diasAteFimConcessivo < 0) {
      status = "CRITICO_DOBRA";
    } else if (diasAteFimConcessivo <= 90 || diasAteLimiteRh <= 60) {
      status = "VENCENDO";
    } else if (totalConsumido > 0) {
      status = "PARCIAL";
    } else {
      status = "DISPONIVEL";
    }
  } else {
    // LICENCA_PREMIO
    const diasAteLimiteRh = periodo.dataLimiteAnotadaRh
      ? diffDaysIso(hoje, periodo.dataLimiteAnotadaRh)
      : 9999;
    if (diasAteLimiteRh <= 60) {
      status = "VENCENDO";
    } else if (totalConsumido > 0) {
      status = "PARCIAL";
    } else {
      status = "DISPONIVEL";
    }
  }

  return {
    ...periodo,
    diasGozados,
    diasConvertidosPecunia,
    diasSaldo,
    status,
  };
}

export function obterDataReferenciaSistema(): string {
  const iso = new Date().toISOString().slice(0, 10);
  return iso < "2026-11-01" ? "2026-12-03" : iso;
}

/**
 * Gera os alertas automáticos de Férias (Arts. 60, 61, 67) e Licença-Prêmio (Arts. 106, 108)
 * considerando acumulação de períodos, proximidade do fim concessivo, saldos fracionados e
 * datas limites anotadas manualmente pelo RH.
 */
export function gerarAlertasFeriasLicencas(
  employees: Employee[],
  periodos: PeriodoControleFeriasLicenca[],
  dataReferenciaIso?: string
): AlertaFeriasLicenca[] {
  const hoje = dataReferenciaIso || obterDataReferenciaSistema();
  const empMap = new Map(employees.filter((e) => e.ativo).map((e) => [e.id, e]));
  const alertas: AlertaFeriasLicenca[] = [];

  // Contar quantos períodos de férias já adquiridos (fimAquisitivo <= hoje) estão em aberto por servidor
  const feriasAbertasPorServidor = new Map<string, PeriodoControleFeriasLicenca[]>();
  for (const p of periodos) {
    if (p.tipo !== "FERIAS") continue;
    if (p.diasSaldo <= 0 || p.fimAquisitivo > hoje) continue;
    const arr = feriasAbertasPorServidor.get(p.employeeId) || [];
    arr.push(p);
    feriasAbertasPorServidor.set(p.employeeId, arr);
  }

  for (const p of periodos) {
    const emp = empMap.get(p.employeeId);
    if (!emp) continue;
    if (emp.regime !== "ESTATUTARIO" && emp.regime !== "COMISSIONADO") continue;
    if (p.diasSaldo <= 0) continue;

    // 1. Período em aquisição que completará em até 45 dias (alerta preventivo de planejamento)
    if (p.fimAquisitivo > hoje) {
      const faltamDias = diffDaysIso(hoje, p.fimAquisitivo);
      if (faltamDias >= 0 && faltamDias <= 45) {
        alertas.push({
          id: `alerta-aq-${p.id}`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nome: emp.nome,
          cargo: emp.cargo,
          regime: emp.regime,
          periodoId: p.id,
          tipo: p.tipo,
          severidade: "PLANEJAMENTO",
          titulo:
            p.tipo === "FERIAS"
              ? `Novo período aquisitivo de Férias completa em ${faltamDias} dia(s)`
              : `Quinquênio de Licença-Prêmio completa em ${faltamDias} dia(s)`,
          descricao: `O período ${formatarDataBrCurta(p.inicioAquisitivo)} a ${formatarDataBrCurta(p.fimAquisitivo)} se encerrará em breve, abrindo direito a ${p.diasDireito} dias.`,
          diasSaldo: p.diasSaldo,
          inicioAquisitivo: p.inicioAquisitivo,
          fimAquisitivo: p.fimAquisitivo,
          fimConcessivoIdeal: p.fimConcessivoIdeal,
          dataLimiteLegal: p.dataLimiteLegal,
          dataLimiteAnotadaRh: p.dataLimiteAnotadaRh,
          anotacaoLimite: p.anotacaoLimite,
        });
      }
      continue;
    }

    // 2. Data limite anotada manualmente pelo RH
    if (p.dataLimiteAnotadaRh) {
      const diasAteRh = diffDaysIso(hoje, p.dataLimiteAnotadaRh);
      if (diasAteRh <= 60) {
        alertas.push({
          id: `alerta-rh-${p.id}`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nome: emp.nome,
          cargo: emp.cargo,
          regime: emp.regime,
          periodoId: p.id,
          tipo: p.tipo,
          severidade: diasAteRh <= 15 ? "CRITICO" : "ATENCAO",
          titulo:
            diasAteRh < 0
              ? `Prazo anotado pelo RH expirado (${formatarDataBrCurta(p.dataLimiteAnotadaRh)})`
              : `Prazo anotado pelo RH vence em ${diasAteRh} dia(s) (${formatarDataBrCurta(p.dataLimiteAnotadaRh)})`,
          descricao: `${p.diasSaldo} dia(s) pendentes ref. ${formatarDataBrCurta(p.inicioAquisitivo)}–${formatarDataBrCurta(p.fimAquisitivo)}. ${p.anotacaoLimite ? `Nota RH: "${p.anotacaoLimite}"` : ""}`,
          diasSaldo: p.diasSaldo,
          inicioAquisitivo: p.inicioAquisitivo,
          fimAquisitivo: p.fimAquisitivo,
          fimConcessivoIdeal: p.fimConcessivoIdeal,
          dataLimiteLegal: p.dataLimiteLegal,
          dataLimiteAnotadaRh: p.dataLimiteAnotadaRh,
          anotacaoLimite: p.anotacaoLimite,
        });
        continue;
      }
    }

    // 3. Regras específicas de FÉRIAS (Arts. 61 e 67 LC 44/2014)
    if (p.tipo === "FERIAS") {
      const abertos = feriasAbertasPorServidor.get(emp.id) || [];
      const diasAteFimConcessivo = p.fimConcessivoIdeal
        ? diffDaysIso(hoje, p.fimConcessivoIdeal)
        : 9999;
      const diasAteLimiteDobra = p.dataLimiteLegal
        ? diffDaysIso(hoje, p.dataLimiteLegal)
        : 9999;

      if (abertos.length >= 2 && (diasAteFimConcessivo < 0 || diasAteLimiteDobra <= 180)) {
        alertas.push({
          id: `alerta-dobra-${p.id}`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nome: emp.nome,
          cargo: emp.cargo,
          regime: emp.regime,
          periodoId: p.id,
          tipo: "FERIAS",
          severidade: "CRITICO",
          titulo: `Alerta Anti-Dobra (Art. 61 e Art. 67): ${abertos.length} períodos com saldo aberto (${p.diasSaldo}d neste período)`,
          descricao: `Aquisitivo ${formatarDataBrCurta(p.inicioAquisitivo)}–${formatarDataBrCurta(p.fimAquisitivo)} ultrapassou o concessivo ordinário (${formatarDataBrCurta(p.fimConcessivoIdeal)}). Limite máximo antes de dobra: ${formatarDataBrCurta(p.dataLimiteLegal)}.`,
          diasSaldo: p.diasSaldo,
          inicioAquisitivo: p.inicioAquisitivo,
          fimAquisitivo: p.fimAquisitivo,
          fimConcessivoIdeal: p.fimConcessivoIdeal,
          dataLimiteLegal: p.dataLimiteLegal,
          dataLimiteAnotadaRh: p.dataLimiteAnotadaRh,
          anotacaoLimite: p.anotacaoLimite,
        });
      } else if (diasAteFimConcessivo <= 90) {
        alertas.push({
          id: `alerta-conc-${p.id}`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nome: emp.nome,
          cargo: emp.cargo,
          regime: emp.regime,
          periodoId: p.id,
          tipo: "FERIAS",
          severidade: diasAteFimConcessivo < 0 ? "CRITICO" : "ATENCAO",
          titulo:
            diasAteFimConcessivo < 0
              ? `Período concessivo ordinário vencido (${p.diasSaldo} dias pendentes)`
              : `Concessivo ordinário encerra em ${diasAteFimConcessivo} dia(s) (${formatarDataBrCurta(p.fimConcessivoIdeal)})`,
          descricao: `Saldo de ${p.diasSaldo} dia(s) do aquisitivo ${formatarDataBrCurta(p.inicioAquisitivo)}–${formatarDataBrCurta(p.fimAquisitivo)}. Agendar portaria (abono 1/3 exige pedido 30d antes — Art. 60 §1º).`,
          diasSaldo: p.diasSaldo,
          inicioAquisitivo: p.inicioAquisitivo,
          fimAquisitivo: p.fimAquisitivo,
          fimConcessivoIdeal: p.fimConcessivoIdeal,
          dataLimiteLegal: p.dataLimiteLegal,
          dataLimiteAnotadaRh: p.dataLimiteAnotadaRh,
          anotacaoLimite: p.anotacaoLimite,
        });
      } else if (p.diasSaldo < p.diasDireito) {
        alertas.push({
          id: `alerta-parc-${p.id}`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nome: emp.nome,
          cargo: emp.cargo,
          regime: emp.regime,
          periodoId: p.id,
          tipo: "FERIAS",
          severidade: "ATENCAO",
          titulo: `Saldo fracionado remanescente de ${p.diasSaldo} dias de Férias`,
          descricao: `Aquisitivo ${formatarDataBrCurta(p.inicioAquisitivo)}–${formatarDataBrCurta(p.fimAquisitivo)} parcialmente usufruído (${p.diasGozados}d gozo + ${p.diasConvertidosPecunia}d pecúnia). Concessivo ideal até ${formatarDataBrCurta(p.fimConcessivoIdeal)}.`,
          diasSaldo: p.diasSaldo,
          inicioAquisitivo: p.inicioAquisitivo,
          fimAquisitivo: p.fimAquisitivo,
          fimConcessivoIdeal: p.fimConcessivoIdeal,
          dataLimiteLegal: p.dataLimiteLegal,
          dataLimiteAnotadaRh: p.dataLimiteAnotadaRh,
          anotacaoLimite: p.anotacaoLimite,
        });
      } else {
        alertas.push({
          id: `alerta-disp-${p.id}`,
          employeeId: emp.id,
          matricula: emp.matricula,
          nome: emp.nome,
          cargo: emp.cargo,
          regime: emp.regime,
          periodoId: p.id,
          tipo: "FERIAS",
          severidade: "PLANEJAMENTO",
          titulo: `Férias disponíveis (${p.diasSaldo} dias) — Concessivo até ${formatarDataBrCurta(p.fimConcessivoIdeal)}`,
          descricao: `Período aquisitivo ${formatarDataBrCurta(p.inicioAquisitivo)}–${formatarDataBrCurta(p.fimAquisitivo)} completo e aguardando agendamento.`,
          diasSaldo: p.diasSaldo,
          inicioAquisitivo: p.inicioAquisitivo,
          fimAquisitivo: p.fimAquisitivo,
          fimConcessivoIdeal: p.fimConcessivoIdeal,
          dataLimiteLegal: p.dataLimiteLegal,
          dataLimiteAnotadaRh: p.dataLimiteAnotadaRh,
          anotacaoLimite: p.anotacaoLimite,
        });
      }
    } else {
      // 4. LICENÇA-PRÊMIO com saldo disponível (Arts. 106 e 108 LC 44/2014)
      alertas.push({
        id: `alerta-lp-${p.id}`,
        employeeId: emp.id,
        matricula: emp.matricula,
        nome: emp.nome,
        cargo: emp.cargo,
        regime: emp.regime,
        periodoId: p.id,
        tipo: "LICENCA_PREMIO",
        severidade: p.diasSaldo < p.diasDireito ? "ATENCAO" : "PLANEJAMENTO",
        titulo: `Licença-Prêmio disponível: ${p.diasSaldo} dia(s) ref. quinquênio ${p.inicioAquisitivo.slice(0, 4)}–${p.fimAquisitivo.slice(0, 4)}`,
        descricao: `Quinquênio ${formatarDataBrCurta(p.inicioAquisitivo)}–${formatarDataBrCurta(p.fimAquisitivo)} (${p.diasGozados}d gozo + ${p.diasConvertidosPecunia}d pecúnia já utilizados). Limite legal: usufruir antes da aposentadoria, com requerimento 45d antes (Art. 108).`,
        diasSaldo: p.diasSaldo,
        inicioAquisitivo: p.inicioAquisitivo,
        fimAquisitivo: p.fimAquisitivo,
        fimConcessivoIdeal: null,
        dataLimiteLegal: null,
        dataLimiteAnotadaRh: p.dataLimiteAnotadaRh,
        anotacaoLimite: p.anotacaoLimite,
      });
    }
  }

  const ordemSeveridade: Record<AlertaFeriasLicenca["severidade"], number> = {
    CRITICO: 0,
    ATENCAO: 1,
    PLANEJAMENTO: 2,
  };

  return alertas.sort((a, b) => {
    const sev = ordemSeveridade[a.severidade] - ordemSeveridade[b.severidade];
    if (sev !== 0) return sev;
    return a.inicioAquisitivo.localeCompare(b.inicioAquisitivo);
  });
}

/**
 * Simulador financeiro de Férias (Adicional de 1/2 Art. 63 + Abono Pecuniário 1/3 Art. 60 §1º)
 * e Indenização de Licença-Prêmio em Pecúnia (até 30 dias Art. 110 LC 44/2014).
 */
export function simularFinanceiroFeriasELicenca(
  emp: Employee,
  tables: PayrollContextTables,
  opcoes?: {
    diasFeriasGozo?: number;
    converterUmTercoFerias?: boolean;
    diasLicencaPremioPecunia?: number;
  }
): SimulacaoFinanceiraFeriasLicenca {
  const holeriteBase = calcularHoleriteServidor(emp, "2026-11", tables);

  // Remuneração permanente do cargo p/ base de férias e licença-prêmio (exclui Aux. Alimentação / Aux. Saúde / Abono Permanência)
  const codigosExcluidosBase = new Set(["258", "187", "1086", "1001"]);
  const remuneracaoBaseMensal = round2(
    holeriteBase.linhas
      .filter((r) => r.tipo === "PROVENTO" && !codigosExcluidosBase.has(r.codigo))
      .reduce((acc, r) => acc + r.valor, 0)
  );

  const converterUmTerco = Boolean(opcoes?.converterUmTercoFerias);
  const diasFeriasAbonoPecuniario = converterUmTerco ? 10 : 0;
  const diasFeriasGozo = Math.max(
    0,
    Math.min(
      30 - diasFeriasAbonoPecuniario,
      opcoes?.diasFeriasGozo ?? (converterUmTerco ? 20 : 30)
    )
  );

  const diasTotaisConsideradosNoAto = diasFeriasGozo + diasFeriasAbonoPecuniario;
  // Art. 63 da LC nº 44/2014: Adicional de 1/2 (50%) da remuneração!
  const valorAdicionalMeioFerias = round2(
    (remuneracaoBaseMensal * 0.5 * diasTotaisConsideradosNoAto) / 30
  );
  // Art. 60 §1º da LC nº 44/2014: Conversão de 1/3 (10 dias) em abono pecuniário indenizatório
  const valorAbonoPecuniarioFerias = converterUmTerco
    ? round2((remuneracaoBaseMensal * diasFeriasAbonoPecuniario) / 30)
    : 0;

  const totalExtraBrutoFerias = round2(
    valorAdicionalMeioFerias + valorAbonoPecuniarioFerias
  );

  const diasLicencaPremioPecunia =
    emp.regime === "ESTATUTARIO"
      ? Math.max(0, Math.min(30, opcoes?.diasLicencaPremioPecunia ?? 30))
      : 0;
  const valorIndenizacaoLicencaPremio = round2(
    (remuneracaoBaseMensal * diasLicencaPremioPecunia) / 30
  );

  return {
    employeeId: emp.id,
    matricula: emp.matricula,
    nome: emp.nome,
    cargo: emp.cargo,
    regime: emp.regime,
    remuneracaoBaseMensal,
    diasFeriasGozo,
    diasFeriasAbonoPecuniario,
    valorAdicionalMeioFerias,
    valorAbonoPecuniarioFerias,
    totalExtraBrutoFerias,
    diasLicencaPremioPecunia,
    valorIndenizacaoLicencaPremio,
  };
}

export type ModoIrrfFerias = "FOLHA_MENSAL_ZERO" | "CALCULAR_SOBRE_MEIO" | "MANUAL";

export interface RubricaComposicaoBaseFerias {
  codigo: string;
  descricao: string;
  referencia: number;
  valor: number;
}

export interface ParametrosDemonstrativoFerias {
  tipoBeneficio: TipoControleFeriasLicenca;
  competenciaBase: string;                // "YYYY-MM" (Art. 65 LC 44/2014)
  incluirFgNaBase: boolean;               // true por padrão
  mediaVariaveisArt65: number;            // R$ média 12m verbas variáveis (Art. 65)
  overrideRemuneracaoBase?: number | null;

  // Controle de dias do período
  faltasInjustificadas: number;
  suspensoesContagemDias: number;
  totalDiasAdquiridos: number;            // 30 (Férias) ou 90/30 (LP)
  overridePenalidadesDias?: number | null;
  diasJaTiradosHistorico: number;
  diasNestePedidoGozo: number;            // Ex: 20
  diasVendidosAbono: number;              // Ex: 10 (Férias) ou até 30 (LP)

  // Memória financeira
  diasInformativoFolhaMensal?: number | null; // Padrão: 30 p/ Férias ou diasGozo p/ LP
  diasRefAdicionalMeio?: number | null;       // Padrão: diasNestePedidoGozo + diasVendidosAbono (ex: 30)
  incluirTercoSobreAbono: boolean;            // 1/3 sobre o valor do Abono Pecuniário (padrão true nas Férias)
  incluirAntecipacao13: boolean;              // Opcional: 50% do 13º quando requerido junto às férias
  overrideValorFeriasMeio?: number | null;
  overrideValorAbonoPecuniario?: number | null;
  overrideValorTercoAbono?: number | null;
  overrideValorAntecipacao13?: number | null;

  // IRRF
  modoIrrf: ModoIrrfFerias;
  overrideValorIrrf?: number | null;
}

export interface ResultadoDemonstrativoFerias {
  rubricasBase: RubricaComposicaoBaseFerias[];
  remuneracaoBaseAutomatica: number;
  remuneracaoBaseAplicada: number;
  baseFoiEditada: boolean;

  // Apuração de dias
  totalDiasAdquiridos: number;
  penalidadeFaltasAutomatica: number;
  penalidadesAplicadas: number;
  diasJaTiradosHistorico: number;
  diasNestePedidoGozo: number;
  diasVendidosAbono: number;
  saldoRemanescenteDias: number;

  // Linha informativa (recebida na folha mensal — NÃO somada ao pagamento avulso)
  diasInformativoFolhaMensal: number;
  valorInformativoFolhaMensal: number;

  // Parcelas efetivamente pagas no processo de férias / pecúnia
  diasRefAdicionalMeio: number;
  valorFeriasMeioAutomatico: number;
  valorFeriasMeio: number;

  valorAbonoPecuniarioAutomatico: number;
  valorAbonoPecuniario: number;

  valorTercoAbonoAutomatico: number;
  valorTercoAbono: number;

  valorAntecipacao13Automatico: number;
  valorAntecipacao13: number;

  valorIrrfAutomaticoSobreMeio: number;
  valorIrrfAplicado: number;

  totalBrutoProcesso: number;
  totalLiquidoProcesso: number;
}

export function calcularPenalidadeFaltasAutomatica(
  tipo: TipoControleFeriasLicenca,
  faltasInjustificadas: number
): number {
  const f = Math.max(0, Math.floor(Number(faltasInjustificadas || 0)));
  if (f === 0) return 0;
  if (tipo === "LICENCA_PREMIO") {
    // Art. 106 §2º LC 44/2014: a cada 3 faltas injustificadas desconta 1 mês (30 dias)
    return Math.min(90, Math.floor(f / 3) * 30);
  }
  // Férias (redução proporcional padrão sobre 30 dias)
  if (f <= 5) return 0;
  if (f <= 14) return 6;
  if (f <= 23) return 12;
  if (f <= 32) return 18;
  return 30;
}

function calcularIrrf2026Isolado(
  rendimentoTributavel: number,
  emp: Employee,
  tables: PayrollContextTables
): number {
  if (rendimentoTributavel <= 0) return 0;
  const { config } = tables;
  const deducaoDependentes = round2((emp.dependentesIrrf || 0) * config.irrfDeduccaoDependente);
  const usaSimplificado =
    emp.forcarDescontoSimplificadoIrrf || config.irrfDescontoSimplificado > deducaoDependentes;
  const baseLiquida = usaSimplificado
    ? Math.max(0, round2(rendimentoTributavel - config.irrfDescontoSimplificado))
    : Math.max(0, round2(rendimentoTributavel - deducaoDependentes));

  const faixasOrd = [...tables.faixasIrrf].sort((a, b) => a.ordem - b.ordem);
  const faixa = faixasOrd.find((f) => f.ateValor === null || baseLiquida <= f.ateValor);
  if (!faixa || faixa.aliquota <= 0) return 0;

  const impTabela = Math.max(
    0,
    round2(baseLiquida * (faixa.aliquota / 100) - faixa.parcelaDeduzir)
  );

  if (!config.irrfRedutor2026Ativo) return impTabela;
  if (rendimentoTributavel <= config.irrfIsencaoRendimentoAte) return 0;
  if (rendimentoTributavel <= config.irrfRedutorRendimentoAte) {
    const redutor = Math.max(
      0,
      config.irrfRedutorConstante - config.irrfRedutorFator * rendimentoTributavel
    );
    return Math.max(0, round2(impTabela - redutor));
  }
  return impTabela;
}

/**
 * Calcula o Demonstrativo e Memória de Cálculo completa para instrução do processo de
 * Férias (Arts. 60 a 68 LC 44/2014) ou Licença-Prêmio (Arts. 106 a 112 LC 44/2014),
 * separando claramente a remuneração paga na folha mensal dos valores pagos no ato das férias.
 */
export function calcularDemonstrativoProcessoFerias(
  emp: Employee,
  tables: PayrollContextTables,
  params: ParametrosDemonstrativoFerias,
  historicoServidor: HistoricoEvolucaoVerba[] = []
): ResultadoDemonstrativoFerias {
  const comp = params.competenciaBase || "2026-11";
  const holerite = calcularHoleriteServidor(
    emp,
    comp,
    tables,
    undefined,
    [],
    [],
    historicoServidor
  );

  // Exclui verbas indenizatórias/transitórias (Aux. Alimentação 258, Aux. Saúde 187, Comissão 1086, Abono Perm. 1001/1235)
  const codigosForaDaBase = new Set(["258", "187", "1086", "1001", "1235"]);
  const codigosFg = new Set(["63", "1106"]);

  const rubricasBase: RubricaComposicaoBaseFerias[] = holerite.linhas
    .filter((l) => {
      if (l.tipo !== "PROVENTO") return false;
      if (codigosForaDaBase.has(l.codigo)) return false;
      if (!params.incluirFgNaBase && codigosFg.has(l.codigo)) return false;
      return true;
    })
    .map((l) => ({
      codigo: l.codigo,
      descricao: l.descricao,
      referencia: l.referencia,
      valor: l.valor,
    }));

  if ((params.mediaVariaveisArt65 || 0) > 0) {
    rubricasBase.push({
      codigo: "ART65",
      descricao: "Média 12m Verbas Variáveis (Art. 65 LC 44/2014)",
      referencia: 12,
      valor: round2(params.mediaVariaveisArt65),
    });
  }

  const remuneracaoBaseAutomatica = round2(
    rubricasBase.reduce((acc, r) => acc + r.valor, 0)
  );

  const baseFoiEditada =
    params.overrideRemuneracaoBase !== null &&
    params.overrideRemuneracaoBase !== undefined &&
    !Number.isNaN(params.overrideRemuneracaoBase);

  const remuneracaoBaseAplicada = baseFoiEditada
    ? round2(Number(params.overrideRemuneracaoBase))
    : remuneracaoBaseAutomatica;

  // Apuração de dias
  const totalDiasAdquiridos = Math.max(0, Number(params.totalDiasAdquiridos || 0));
  const penalidadeFaltasAutomatica = calcularPenalidadeFaltasAutomatica(
    params.tipoBeneficio,
    params.faltasInjustificadas
  );
  const penalidadesAplicadas =
    params.overridePenalidadesDias !== null &&
    params.overridePenalidadesDias !== undefined &&
    !Number.isNaN(params.overridePenalidadesDias)
      ? Math.max(0, Number(params.overridePenalidadesDias))
      : penalidadeFaltasAutomatica;

  const diasJaTiradosHistorico = Math.max(0, Number(params.diasJaTiradosHistorico || 0));
  const diasNestePedidoGozo = Math.max(0, Number(params.diasNestePedidoGozo || 0));
  const diasVendidosAbono = Math.max(0, Number(params.diasVendidosAbono || 0));

  const saldoRemanescenteDias =
    totalDiasAdquiridos -
    penalidadesAplicadas -
    diasJaTiradosHistorico -
    diasNestePedidoGozo -
    diasVendidosAbono;

  // Linha informativa (recebida na folha mensal — não entra no pagamento avulso de férias)
  const diasInformativoFolhaMensal =
    params.diasInformativoFolhaMensal !== null &&
    params.diasInformativoFolhaMensal !== undefined
      ? Math.max(0, Number(params.diasInformativoFolhaMensal))
      : params.tipoBeneficio === "FERIAS"
      ? 30
      : diasNestePedidoGozo;

  const valorInformativoFolhaMensal = round2(
    (remuneracaoBaseAplicada / 30) * diasInformativoFolhaMensal
  );

  // Cálculos efetivos do pagamento do processo
  const diasRefAdicionalMeio =
    params.tipoBeneficio === "FERIAS"
      ? params.diasRefAdicionalMeio !== null && params.diasRefAdicionalMeio !== undefined
        ? Math.max(0, Number(params.diasRefAdicionalMeio))
        : diasNestePedidoGozo + diasVendidosAbono
      : 0;

  const valorFeriasMeioAutomatico =
    params.tipoBeneficio === "FERIAS"
      ? round2((remuneracaoBaseAplicada * 0.5 * diasRefAdicionalMeio) / 30)
      : 0;

  const valorFeriasMeio =
    params.overrideValorFeriasMeio !== null && params.overrideValorFeriasMeio !== undefined
      ? round2(Number(params.overrideValorFeriasMeio))
      : valorFeriasMeioAutomatico;

  const valorAbonoPecuniarioAutomatico =
    diasVendidosAbono > 0
      ? round2((remuneracaoBaseAplicada / 30) * diasVendidosAbono)
      : 0;

  const valorAbonoPecuniario =
    params.overrideValorAbonoPecuniario !== null &&
    params.overrideValorAbonoPecuniario !== undefined
      ? round2(Number(params.overrideValorAbonoPecuniario))
      : valorAbonoPecuniarioAutomatico;

  const valorTercoAbonoAutomatico =
    params.incluirTercoSobreAbono && valorAbonoPecuniario > 0
      ? round2(valorAbonoPecuniario / 3)
      : 0;

  const valorTercoAbono =
    params.incluirTercoSobreAbono
      ? params.overrideValorTercoAbono !== null && params.overrideValorTercoAbono !== undefined
        ? round2(Number(params.overrideValorTercoAbono))
        : valorTercoAbonoAutomatico
      : 0;

  const valorAntecipacao13Automatico = params.incluirAntecipacao13
    ? round2(remuneracaoBaseAplicada * 0.5)
    : 0;

  const valorAntecipacao13 = params.incluirAntecipacao13
    ? params.overrideValorAntecipacao13 !== null &&
      params.overrideValorAntecipacao13 !== undefined
      ? round2(Number(params.overrideValorAntecipacao13))
      : valorAntecipacao13Automatico
    : 0;

  const valorIrrfAutomaticoSobreMeio =
    params.tipoBeneficio === "FERIAS"
      ? calcularIrrf2026Isolado(valorFeriasMeio, emp, tables)
      : 0;

  let valorIrrfAplicado = 0;
  if (params.modoIrrf === "CALCULAR_SOBRE_MEIO") {
    valorIrrfAplicado = valorIrrfAutomaticoSobreMeio;
  } else if (params.modoIrrf === "MANUAL") {
    valorIrrfAplicado = Math.max(0, round2(Number(params.overrideValorIrrf || 0)));
  } else {
    valorIrrfAplicado = 0;
  }

  const totalBrutoProcesso = round2(
    valorFeriasMeio + valorAbonoPecuniario + valorTercoAbono + valorAntecipacao13
  );
  const totalLiquidoProcesso = round2(Math.max(0, totalBrutoProcesso - valorIrrfAplicado));

  return {
    rubricasBase,
    remuneracaoBaseAutomatica,
    remuneracaoBaseAplicada,
    baseFoiEditada,
    totalDiasAdquiridos,
    penalidadeFaltasAutomatica,
    penalidadesAplicadas,
    diasJaTiradosHistorico,
    diasNestePedidoGozo,
    diasVendidosAbono,
    saldoRemanescenteDias,
    diasInformativoFolhaMensal,
    valorInformativoFolhaMensal,
    diasRefAdicionalMeio,
    valorFeriasMeioAutomatico,
    valorFeriasMeio,
    valorAbonoPecuniarioAutomatico,
    valorAbonoPecuniario,
    valorTercoAbonoAutomatico,
    valorTercoAbono,
    valorAntecipacao13Automatico,
    valorAntecipacao13,
    valorIrrfAutomaticoSobreMeio,
    valorIrrfAplicado,
    totalBrutoProcesso,
    totalLiquidoProcesso,
  };
}
