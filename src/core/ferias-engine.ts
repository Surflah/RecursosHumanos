import {
  AlertaFeriasLicenca,
  Employee,
  PeriodoControleFeriasLicenca,
  RegistroPortariaFeriasLicenca,
  SimulacaoFinanceiraFeriasLicenca,
  StatusPeriodoFeriasLicenca,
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
