"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertaFeriasLicenca,
  Employee,
  PeriodoControleFeriasLicenca,
  RegistroPortariaFeriasLicenca,
  StatusPeriodoFeriasLicenca,
  TipoControleFeriasLicenca,
} from "@/core/types";
import { PayrollContextTables } from "@/core/payroll-engine";
import {
  calcularDatasLegaisFerias,
  calcularDatasLegaisLicencaPremio,
  simularFinanceiroFeriasELicenca,
} from "@/core/ferias-engine";
import { formatCurrency, formatDateBr } from "@/lib/formatters";

type AbaFerias = "painel" | "ficha" | "portarias" | "simulador";

function badgeStatusPeriodo(status: StatusPeriodoFeriasLicenca) {
  switch (status) {
    case "CRITICO_DOBRA":
      return { cls: "badge-rose", label: "🚨 Crítico / Anti-Dobra (Art. 67)" };
    case "VENCENDO":
      return { cls: "badge-amber", label: "⚠️ Concessivo Vencendo" };
    case "PARCIAL":
      return { cls: "badge-amber", label: "⏳ Saldo Parcial" };
    case "DISPONIVEL":
      return { cls: "badge-blue", label: "✅ Disponível p/ Agendar" };
    case "EM_AQUISICAO":
      return { cls: "badge-slate", label: "🔄 Em Aquisição" };
    case "QUITADO":
      return { cls: "badge-emerald", label: "✔️ Quitado" };
    default:
      return { cls: "badge-slate", label: status };
  }
}

function FeriasLicencasContent() {
  const searchParams = useSearchParams();
  const initialEmpParam = searchParams.get("employeeId") || "";

  const [aba, setAba] = useState<AbaFerias>(initialEmpParam ? "ficha" : "painel");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoControleFeriasLicenca[]>([]);
  const [portarias, setPortarias] = useState<RegistroPortariaFeriasLicenca[]>([]);
  const [alertas, setAlertas] = useState<AlertaFeriasLicenca[]>([]);
  const [tables, setTables] = useState<PayrollContextTables | null>(null);

  const [selectedEmpId, setSelectedEmpId] = useState<string>(initialEmpParam);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sincronizandoSapl, setSincronizandoSapl] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  // Filtros
  const [buscaPainel, setBuscaPainel] = useState("");
  const [filtroRegimePainel, setFiltroRegimePainel] = useState<"TODOS" | "ESTATUTARIO" | "COMISSIONADO">("TODOS");
  const [filtroSeveridadeAlerta, setFiltroSeveridadeAlerta] = useState<"TODOS" | "CRITICO" | "ATENCAO" | "PLANEJAMENTO">("TODOS");
  const [filtroTipoFicha, setFiltroTipoFicha] = useState<"TODOS" | TipoControleFeriasLicenca>("TODOS");
  const [apenasSaldoAbertoFicha, setApenasSaldoAbertoFicha] = useState(false);
  const [buscaPortarias, setBuscaPortarias] = useState("");
  const [filtroTipoPortaria, setFiltroTipoPortaria] = useState<"TODOS" | TipoControleFeriasLicenca>("TODOS");

  // Simulador financeiro
  const [simDiasGozoFerias, setSimDiasGozoFerias] = useState<number>(20);
  const [simAbonoUmTerco, setSimAbonoUmTerco] = useState<boolean>(true);
  const [simDiasLpPecunia, setSimDiasLpPecunia] = useState<number>(30);

  // Modal 1: Anotar Limite & Programação RH
  const limiteDialogRef = useRef<HTMLDialogElement | null>(null);
  const [periodoEmAnotacao, setPeriodoEmAnotacao] = useState<PeriodoControleFeriasLicenca | null>(null);
  const [formDataLimiteRh, setFormDataLimiteRh] = useState<string>("");
  const [formTextoAnotacaoRh, setFormTextoAnotacaoRh] = useState<string>("");

  // Modal 2: Lançar / Editar Portaria
  const portariaDialogRef = useRef<HTMLDialogElement | null>(null);
  const [portariaEdit, setPortariaEdit] = useState<RegistroPortariaFeriasLicenca | null>(null);

  // Modal 3: Novo Período Aquisitivo
  const periodoDialogRef = useRef<HTMLDialogElement | null>(null);
  const [novoPeriodoEmpId, setNovoPeriodoEmpId] = useState<string>("");
  const [novoPeriodoTipo, setNovoPeriodoTipo] = useState<TipoControleFeriasLicenca>("FERIAS");
  const [novoPeriodoIniAq, setNovoPeriodoIniAq] = useState<string>("2026-01-01");
  const [novoPeriodoFimAq, setNovoPeriodoFimAq] = useState<string>("2026-12-31");
  const [novoPeriodoDiasDir, setNovoPeriodoDiasDir] = useState<number>(30);
  const [novoPeriodoDataLimRh, setNovoPeriodoDataLimRh] = useState<string>("");
  const [novoPeriodoNotaRh, setNovoPeriodoNotaRh] = useState<string>("");

  async function carregarDados() {
    setLoading(true);
    try {
      const res = await fetch("/api/ferias-licencas");
      const json = await res.json();
      if (res.ok) {
        const emps: Employee[] = json.employees || [];
        setEmployees(emps);
        setPeriodos(json.periodos || []);
        setPortarias(json.portarias || []);
        setAlertas(json.alertas || []);
        setTables(json.tables || null);
        if (!selectedEmpId && emps.length > 0) {
          setSelectedEmpId(initialEmpParam || emps[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregarDados();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const selectedEmployee = useMemo(
    () => empMap.get(selectedEmpId) || employees[0] || null,
    [empMap, selectedEmpId, employees]
  );

  // KPIs Executivos
  const kpis = useMemo(() => {
    const criticos = alertas.filter((a) => a.severidade === "CRITICO").length;
    const atencao = alertas.filter((a) => a.severidade === "ATENCAO").length;
    let saldoTotalFerias = 0;
    let periodosFeriasAbertos = 0;
    let saldoTotalLp = 0;
    let quinqueniosLpAbertos = 0;

    for (const p of periodos) {
      if (p.status === "QUITADO" || p.status === "EM_AQUISICAO") continue;
      if (p.tipo === "FERIAS" && p.diasSaldo > 0) {
        saldoTotalFerias += p.diasSaldo;
        periodosFeriasAbertos++;
      } else if (p.tipo === "LICENCA_PREMIO" && p.diasSaldo > 0) {
        saldoTotalLp += p.diasSaldo;
        quinqueniosLpAbertos++;
      }
    }

    return {
      criticos,
      atencao,
      saldoTotalFerias,
      periodosFeriasAbertos,
      saldoTotalLp,
      quinqueniosLpAbertos,
      totalPortariasSapl: portarias.length,
    };
  }, [alertas, periodos, portarias]);

  // Resumo consolidado por servidor p/ Aba 1
  const resumoPorServidor = useMemo(() => {
    const q = buscaPainel.trim().toLowerCase();
    return employees
      .filter((e) => {
        if (filtroRegimePainel !== "TODOS" && e.regime !== filtroRegimePainel) return false;
        if (!q) return true;
        return (
          e.nome.toLowerCase().includes(q) ||
          e.matricula.toLowerCase().includes(q) ||
          e.cargo.toLowerCase().includes(q)
        );
      })
      .map((emp) => {
        const meusPeriodos = periodos.filter((p) => p.employeeId === emp.id);
        const feriasAbertas = meusPeriodos
          .filter(
            (p) =>
              p.tipo === "FERIAS" &&
              p.status !== "QUITADO" &&
              p.status !== "EM_AQUISICAO" &&
              p.diasSaldo > 0
          )
          .sort((a, b) => a.inicioAquisitivo.localeCompare(b.inicioAquisitivo));

        const feriasEmAquisicao = meusPeriodos.find(
          (p) => p.tipo === "FERIAS" && p.status === "EM_AQUISICAO"
        );

        const lpAbertas = meusPeriodos
          .filter(
            (p) =>
              p.tipo === "LICENCA_PREMIO" &&
              p.status !== "QUITADO" &&
              p.status !== "EM_AQUISICAO" &&
              p.diasSaldo > 0
          )
          .sort((a, b) => a.inicioAquisitivo.localeCompare(b.inicioAquisitivo));

        const saldoFerias = feriasAbertas.reduce((acc, p) => acc + p.diasSaldo, 0);
        const saldoLp = lpAbertas.reduce((acc, p) => acc + p.diasSaldo, 0);
        const periodoMaisUrgente = feriasAbertas[0] || lpAbertas[0] || feriasEmAquisicao || null;
        const qtdPortarias = portarias.filter((pt) => pt.employeeId === emp.id).length;

        return {
          emp,
          feriasAbertas,
          feriasEmAquisicao,
          lpAbertas,
          saldoFerias,
          saldoLp,
          periodoMaisUrgente,
          qtdPortarias,
        };
      });
  }, [employees, periodos, portarias, buscaPainel, filtroRegimePainel]);

  const alertasFiltrados = useMemo(() => {
    if (filtroSeveridadeAlerta === "TODOS") return alertas;
    return alertas.filter((a) => a.severidade === filtroSeveridadeAlerta);
  }, [alertas, filtroSeveridadeAlerta]);

  // Dados da Ficha Individual (Aba 2)
  const periodosFicha = useMemo(() => {
    if (!selectedEmployee) return [];
    return periodos
      .filter((p) => {
        if (p.employeeId !== selectedEmployee.id) return false;
        if (filtroTipoFicha !== "TODOS" && p.tipo !== filtroTipoFicha) return false;
        if (apenasSaldoAbertoFicha && (p.diasSaldo <= 0 || p.status === "QUITADO")) return false;
        return true;
      })
      .sort((a, b) => b.inicioAquisitivo.localeCompare(a.inicioAquisitivo));
  }, [periodos, selectedEmployee, filtroTipoFicha, apenasSaldoAbertoFicha]);

  const portariasFicha = useMemo(() => {
    if (!selectedEmployee) return [];
    return portarias
      .filter((pt) => {
        if (pt.employeeId !== selectedEmployee.id) return false;
        if (filtroTipoFicha !== "TODOS" && pt.tipo !== filtroTipoFicha) return false;
        return true;
      })
      .sort((a, b) => b.dataAto.localeCompare(a.dataAto));
  }, [portarias, selectedEmployee, filtroTipoFicha]);

  // Acervo Geral de Portarias (Aba 3)
  const portariasFiltradas = useMemo(() => {
    const q = buscaPortarias.trim().toLowerCase();
    return portarias.filter((pt) => {
      if (filtroTipoPortaria !== "TODOS" && pt.tipo !== filtroTipoPortaria) return false;
      if (!q) return true;
      const emp = empMap.get(pt.employeeId);
      return (
        pt.numeroPortaria.toLowerCase().includes(q) ||
        pt.processoOuResumo.toLowerCase().includes(q) ||
        (emp?.nome.toLowerCase().includes(q) ?? false) ||
        (emp?.matricula.toLowerCase().includes(q) ?? false)
      );
    });
  }, [portarias, filtroTipoPortaria, buscaPortarias, empMap]);

  // Simulador Financeiro (Aba 4)
  const simulacaoFinanceira = useMemo(() => {
    if (!selectedEmployee || !tables) return null;
    return simularFinanceiroFeriasELicenca(selectedEmployee, tables, {
      diasFeriasGozo: simDiasGozoFerias,
      converterUmTercoFerias: simAbonoUmTerco,
      diasLicencaPremioPecunia: simDiasLpPecunia,
    });
  }, [selectedEmployee, tables, simDiasGozoFerias, simAbonoUmTerco, simDiasLpPecunia]);

  // Handlers de Modais
  function abrirModalAnotarLimite(per: PeriodoControleFeriasLicenca) {
    setPeriodoEmAnotacao(per);
    setFormDataLimiteRh(per.dataLimiteAnotadaRh || "");
    setFormTextoAnotacaoRh(per.anotacaoLimite || "");
    limiteDialogRef.current?.showModal();
  }

  async function salvarAnotacaoLimite(e: React.FormEvent) {
    e.preventDefault();
    if (!periodoEmAnotacao) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/ferias-licencas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "salvar_anotacao_periodo",
          periodoId: periodoEmAnotacao.id,
          dataLimiteAnotadaRh: formDataLimiteRh || null,
          anotacaoLimite: formTextoAnotacaoRh,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao salvar anotação.");
      setPeriodos(json.periodos || []);
      setAlertas(json.alertas || []);
      limiteDialogRef.current?.close();
      setFeedback({
        tipo: "ok",
        texto: "Limite e anotação do período salvos com sucesso! Os alertas foram atualizados.",
      });
    } catch (err) {
      setFeedback({
        tipo: "erro",
        texto: err instanceof Error ? err.message : "Erro ao salvar limite.",
      });
    } finally {
      setSaving(false);
    }
  }

  function abrirModalNovaPortaria(
    empId?: string,
    per?: PeriodoControleFeriasLicenca
  ) {
    const targetEmpId = empId || selectedEmployee?.id || employees[0]?.id || "";
    const tipoInicial: TipoControleFeriasLicenca = per?.tipo || "FERIAS";
    const hoje = new Date().toISOString().slice(0, 10);
    setPortariaEdit({
      id: "",
      employeeId: targetEmpId,
      periodoId: per?.id || null,
      tipo: tipoInicial,
      numeroPortaria: "",
      dataAto: hoje,
      inicioAquisitivo: per?.inicioAquisitivo || hoje,
      fimAquisitivo: per?.fimAquisitivo || hoje,
      inicioGozo: hoje,
      fimGozo: hoje,
      diasGozo: per ? Math.min(tipoInicial === "FERIAS" ? 20 : 30, per.diasSaldo || 30) : 20,
      diasPecunia: tipoInicial === "FERIAS" ? 10 : 0,
      saldoRemanescenteAposAto: 0,
      antecipacao13: false,
      vinculoAnterior: false,
      status: "VIGENTE",
      processoOuResumo: "",
      observacoes: "",
      urlSapl: "",
      urlPdf: "",
    });
    portariaDialogRef.current?.showModal();
  }

  function abrirModalEditarPortaria(pt: RegistroPortariaFeriasLicenca) {
    setPortariaEdit({ ...pt });
    portariaDialogRef.current?.showModal();
  }

  async function salvarPortaria(e: React.FormEvent) {
    e.preventDefault();
    if (!portariaEdit) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/ferias-licencas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "salvar_portaria",
          portaria: portariaEdit,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao salvar portaria.");
      setPeriodos(json.periodos || []);
      setPortarias(json.portarias || []);
      setAlertas(json.alertas || []);
      portariaDialogRef.current?.close();
      setFeedback({
        tipo: "ok",
        texto: `Portaria ${portariaEdit.numeroPortaria} salva e saldo do período aquisitivo recalculado automaticamente!`,
      });
    } catch (err) {
      setFeedback({
        tipo: "erro",
        texto: err instanceof Error ? err.message : "Erro ao salvar portaria.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function excluirPortaria(pt: RegistroPortariaFeriasLicenca) {
    if (
      !window.confirm(
        `Deseja realmente remover o registro de ${pt.numeroPortaria}? O saldo do período vinculado será recalculado.`
      )
    ) {
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/ferias-licencas?id=${encodeURIComponent(pt.id)}&tipoRegistro=portaria`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao excluir portaria.");
      setPeriodos(json.periodos || []);
      setPortarias(json.portarias || []);
      setAlertas(json.alertas || []);
      setFeedback({ tipo: "ok", texto: "Portaria removida e saldo atualizado." });
    } catch (err) {
      setFeedback({
        tipo: "erro",
        texto: err instanceof Error ? err.message : "Erro ao excluir.",
      });
    } finally {
      setSaving(false);
    }
  }

  function abrirModalNovoPeriodo(empId?: string) {
    const targetEmp = empMap.get(empId || selectedEmployee?.id || "") || employees[0];
    if (!targetEmp) return;
    const datas = calcularDatasLegaisFerias(targetEmp.dataAdmissao);
    setNovoPeriodoEmpId(targetEmp.id);
    setNovoPeriodoTipo("FERIAS");
    setNovoPeriodoIniAq(datas.inicioAquisitivo);
    setNovoPeriodoFimAq(datas.fimAquisitivo);
    setNovoPeriodoDiasDir(30);
    setNovoPeriodoDataLimRh("");
    setNovoPeriodoNotaRh("");
    periodoDialogRef.current?.showModal();
  }

  function recalcularFimNovoPeriodo(tipo: TipoControleFeriasLicenca, ini: string) {
    if (!ini || ini.length < 10) return;
    if (tipo === "FERIAS") {
      const d = calcularDatasLegaisFerias(ini);
      setNovoPeriodoFimAq(d.fimAquisitivo);
      setNovoPeriodoDiasDir(30);
    } else {
      const d = calcularDatasLegaisLicencaPremio(ini);
      setNovoPeriodoFimAq(d.fimAquisitivo);
      setNovoPeriodoDiasDir(90);
    }
  }

  async function salvarNovoPeriodo(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/ferias-licencas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "salvar_periodo",
          periodo: {
            employeeId: novoPeriodoEmpId,
            tipo: novoPeriodoTipo,
            inicioAquisitivo: novoPeriodoIniAq,
            fimAquisitivo: novoPeriodoFimAq,
            diasDireito: novoPeriodoDiasDir,
            dataLimiteAnotadaRh: novoPeriodoDataLimRh || null,
            anotacaoLimite: novoPeriodoNotaRh,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao criar período.");
      setPeriodos(json.periodos || []);
      setAlertas(json.alertas || []);
      periodoDialogRef.current?.close();
      setFeedback({ tipo: "ok", texto: "Período aquisitivo registrado com sucesso!" });
    } catch (err) {
      setFeedback({
        tipo: "erro",
        texto: err instanceof Error ? err.message : "Erro ao criar período.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSincronizarSapl() {
    setSincronizandoSapl(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/ferias-licencas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "sincronizar_sapl" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao sincronizar com o SAPL.");
      setPeriodos(json.periodos || []);
      setPortarias(json.portarias || []);
      setAlertas(json.alertas || []);
      setFeedback({
        tipo: "ok",
        texto: `Sincronização SAPL concluída: ${json.sync?.totalPortariasAcervo || 0} portarias oficiais auditadas e ${json.sync?.novasPortariasDetectadas || 0} nova(s) detectada(s), preservando todas as anotações do RH.`,
      });
    } catch (err) {
      setFeedback({
        tipo: "erro",
        texto: err instanceof Error ? err.message : "Falha na sincronização SAPL.",
      });
    } finally {
      setSincronizandoSapl(false);
    }
  }

  function abrirFichaServidor(empId: string) {
    setSelectedEmpId(empId);
    setAba("ficha");
  }

  if (loading) {
    return (
      <div className="card">
        <div className="card-body">Carregando controle de Férias, Licença-Prêmio e Portarias do SAPL...</div>
      </div>
    );
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">🏖️ Controle de Férias &amp; Licença-Prêmio (SAPL)</h1>
          <p className="page-subtitle">
            Períodos aquisitivos e concessivos (Arts. 60–68 e 106–112 da LC nº 44/2014), alertas anti-dobra,
            anotação de prazo limite pelo RH e histórico oficial das portarias publicadas no SAPL.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleSincronizarSapl}
            disabled={sincronizandoSapl}
          >
            {sincronizandoSapl ? "⏳ Consultando SAPL..." : "🔄 Sincronizar SAPL Online"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => abrirModalNovoPeriodo()}
          >
            ➕ Novo Período
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => abrirModalNovaPortaria()}
          >
            📜 Lançar Portaria
          </button>
        </div>
      </header>

      {feedback && (
        <div
          className={`alert-banner ${feedback.tipo === "ok" ? "alert-emerald" : "alert-rose"}`}
          role="status"
        >
          <strong>{feedback.tipo === "ok" ? "✅ Sucesso:" : "❌ Atenção:"}</strong> {feedback.texto}
        </div>
      )}

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Alertas Críticos / Anti-Dobra</div>
          <div
            className="kpi-value"
            style={{ color: kpis.criticos > 0 ? "var(--rose-600)" : "var(--emerald-600)" }}
          >
            {kpis.criticos}
          </div>
          <div className="kpi-meta">
            +{kpis.atencao} alerta(s) de atenção / saldos parciais
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Saldo Aberto de Férias</div>
          <div className="kpi-value" style={{ color: "var(--brand-700)" }}>
            {kpis.saldoTotalFerias} dias
          </div>
          <div className="kpi-meta">
            Em {kpis.periodosFeriasAbertos} período(s) adquirido(s) (Efetivos + Comissionados)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Saldo de Licença-Prêmio</div>
          <div className="kpi-value" style={{ color: "var(--emerald-700)" }}>
            {kpis.saldoTotalLp} dias
          </div>
          <div className="kpi-meta">
            Em {kpis.quinqueniosLpAbertos} quinquênio(s) completo(s) (Quadro Efetivo)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Acervo Oficial SAPL</div>
          <div className="kpi-value">{kpis.totalPortariasSapl}</div>
          <div className="kpi-meta">
            Portarias de Férias e Licença-Prêmio c/ link e PDF assinado
          </div>
        </div>
      </div>

      {/* Quadro-Resumo Legal LC 44/2014 */}
      <div
        className="card"
        style={{
          marginBottom: "18px",
          background: "linear-gradient(135deg, #f8fbff 0%, #f0fdf4 100%)",
        }}
      >
        <div
          className="card-body"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
            gap: "16px",
            padding: "16px 20px",
          }}
        >
          <div>
            <div style={{ fontWeight: 800, color: "var(--brand-700)", marginBottom: "4px" }}>
              ⚖️ Regras de Férias — Arts. 60 a 68 da LC nº 44/2014
            </div>
            <div style={{ fontSize: "0.82rem", color: "var(--ink-700)", lineHeight: 1.5 }}>
              • <strong>Aquisitivo &amp; Concessivo:</strong> 12 meses de exercício = <strong>30 dias</strong> (efetivos e comissionados), para gozo nos 12 meses subsequentes.<br />
              • <strong>Limite Anti-Dobra (Arts. 61 e 67):</strong> vedado acumular mais de <strong>2 períodos</strong>; completar o 3º sem gozar o 1º gera pagamento <strong>em dobro</strong>.<br />
              • <strong>Adicional &amp; Pecúnia:</strong> adicional estatutário de <strong>1/2 (50%)</strong> da remuneração (Art. 63) e conversão opcional de <strong>1/3 (10 dias)</strong> em abono pecuniário requerida até 30 dias antes (Art. 60 §1º).
            </div>
          </div>

          <div>
            <div style={{ fontWeight: 800, color: "var(--emerald-700)", marginBottom: "4px" }}>
              🏅 Regras de Licença-Prêmio — Arts. 106 a 112 da LC nº 44/2014
            </div>
            <div style={{ fontSize: "0.82rem", color: "var(--ink-700)", lineHeight: 1.5 }}>
              • <strong>Quinquênio (Art. 106):</strong> a cada <strong>5 anos</strong> de efetivo serviço público municipal o servidor efetivo adquire <strong>90 dias</strong> (30d na transição pré-2014 do §1º; cada 3 faltas injustificadas/ano descontam 30d).<br />
              • <strong>Concessão &amp; Limite Legal (Art. 108):</strong> parcelável em <strong>até 3 períodos</strong>, requerimento com <strong>45 dias</strong> de antecedência (§1º), despacho em até 180d (§2º), máx. 1/5 do setor simultâneo (§3º) e <strong>gozo obrigatório integral antes da aposentadoria</strong>.<br />
              • <strong>Pecúnia (Art. 110):</strong> conversão opcional de até <strong>1/3 (30 dias)</strong> por quinquênio em indenização pecuniária.
            </div>
          </div>
        </div>
      </div>

      {/* Abas */}
      <div className="tabs-bar" role="tablist" aria-label="Visões de Férias e Licença-Prêmio">
        <button
          type="button"
          role="tab"
          id="tab-fl-painel"
          aria-selected={aba === "painel"}
          className={`tab-btn ${aba === "painel" ? "active" : ""}`}
          onClick={() => setAba("painel")}
        >
          🚨 Painel Geral, Alertas &amp; Limites ({alertas.length})
        </button>
        <button
          type="button"
          role="tab"
          id="tab-fl-ficha"
          aria-selected={aba === "ficha"}
          className={`tab-btn ${aba === "ficha" ? "active" : ""}`}
          onClick={() => setAba("ficha")}
        >
          👤 Ficha do Servidor &amp; Anotação de Limite
        </button>
        <button
          type="button"
          role="tab"
          id="tab-fl-portarias"
          aria-selected={aba === "portarias"}
          className={`tab-btn ${aba === "portarias" ? "active" : ""}`}
          onClick={() => setAba("portarias")}
        >
          📜 Histórico de Portarias SAPL ({portarias.length})
        </button>
        <button
          type="button"
          role="tab"
          id="tab-fl-simulador"
          aria-selected={aba === "simulador"}
          className={`tab-btn ${aba === "simulador" ? "active" : ""}`}
          onClick={() => setAba("simulador")}
        >
          💰 Simulador Financeiro (+1/2 Férias &amp; Pecúnia)
        </button>
      </div>

      {/* ABA 1: PAINEL GERAL, ALERTAS & LIMITES */}
      <div role="tabpanel" aria-labelledby="tab-fl-painel" hidden={aba !== "painel"}>
        {aba === "painel" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            {/* Central de Alertas */}
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">🔔 Central de Alertas de Prazos Concessivos, Anti-Dobra &amp; Saldos</h2>
                  <p className="card-subtitle">
                    Monitoramento automático do limite concessivo de 12 meses, teto anti-dobra de 2 períodos (Arts. 61 e 67), saldos parciais e datas anotadas pelo RH.
                  </p>
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {(["TODOS", "CRITICO", "ATENCAO", "PLANEJAMENTO"] as const).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      className={`btn btn-sm ${
                        filtroSeveridadeAlerta === sev ? "btn-primary" : "btn-secondary"
                      }`}
                      onClick={() => setFiltroSeveridadeAlerta(sev)}
                    >
                      {sev === "TODOS"
                        ? `Todos (${alertas.length})`
                        : sev === "CRITICO"
                        ? `🚨 Críticos (${alertas.filter((a) => a.severidade === "CRITICO").length})`
                        : sev === "ATENCAO"
                        ? `⚠️ Atenção (${alertas.filter((a) => a.severidade === "ATENCAO").length})`
                        : `📅 Planejamento (${alertas.filter((a) => a.severidade === "PLANEJAMENTO").length})`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="card-body">
                {alertasFiltrados.length === 0 ? (
                  <div style={{ color: "var(--ink-500)", fontSize: "0.9rem" }}>
                    Nenhum alerta encontrado para o filtro selecionado.
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    {alertasFiltrados.map((al) => {
                      const perObj = periodos.find((p) => p.id === al.periodoId);
                      const bg =
                        al.severidade === "CRITICO"
                          ? "#fff1f2"
                          : al.severidade === "ATENCAO"
                          ? "#fffbeb"
                          : "#f8fafc";
                      const border =
                        al.severidade === "CRITICO"
                          ? "#fecdd3"
                          : al.severidade === "ATENCAO"
                          ? "#fde68a"
                          : "#e2e8f0";
                      return (
                        <div
                          key={al.id}
                          style={{
                            background: bg,
                            border: `1px solid ${border}`,
                            borderRadius: "11px",
                            padding: "13px 15px",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                            gap: "10px",
                          }}
                        >
                          <div>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: "8px",
                                marginBottom: "6px",
                              }}
                            >
                              <span
                                className={`badge ${
                                  al.severidade === "CRITICO"
                                    ? "badge-rose"
                                    : al.severidade === "ATENCAO"
                                    ? "badge-amber"
                                    : "badge-blue"
                                }`}
                              >
                                {al.tipo === "FERIAS" ? "🏖️ Férias" : "🏅 Licença-Prêmio"} •{" "}
                                {al.diasSaldo}d
                              </span>
                              <span className="mono" style={{ fontSize: "0.75rem", color: "var(--ink-500)" }}>
                                Mat. {al.matricula}
                              </span>
                            </div>

                            <div style={{ fontWeight: 800, fontSize: "0.92rem", color: "var(--ink-900)" }}>
                              {al.nome}
                            </div>
                            <div style={{ fontSize: "0.82rem", fontWeight: 700, marginTop: "3px" }}>
                              {al.titulo}
                            </div>
                            <div
                              style={{
                                fontSize: "0.79rem",
                                color: "var(--ink-600)",
                                marginTop: "4px",
                                lineHeight: 1.45,
                              }}
                            >
                              {al.descricao}
                            </div>
                            {(al.dataLimiteAnotadaRh || al.anotacaoLimite) && (
                              <div
                                style={{
                                  marginTop: "7px",
                                  padding: "6px 9px",
                                  background: "rgba(255,255,255,0.78)",
                                  borderRadius: "7px",
                                  border: "1px dashed #cbd5e1",
                                  fontSize: "0.77rem",
                                }}
                              >
                                <strong>📌 Limite / Nota RH:</strong>{" "}
                                {al.dataLimiteAnotadaRh && (
                                  <span className="badge badge-blue" style={{ marginRight: "6px" }}>
                                    Até {formatDateBr(al.dataLimiteAnotadaRh)}
                                  </span>
                                )}
                                {al.anotacaoLimite}
                              </div>
                            )}
                          </div>

                          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => abrirFichaServidor(al.employeeId)}
                            >
                              👤 Ficha Completa
                            </button>
                            {perObj && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => abrirModalAnotarLimite(perObj)}
                              >
                                ✏️ Anotar Limite
                              </button>
                            )}
                            {perObj && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => abrirModalNovaPortaria(al.employeeId, perObj)}
                              >
                                📜 Portaria
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Quadro Consolidado de Todos os Servidores */}
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title" id="quadro-ferias-servidores-title">
                    📋 Quadro Geral de Saldos e Prazos Limites por Servidor
                  </h2>
                  <p className="card-subtitle">
                    Visão consolidada dos 26 servidores efetivos e comissionados ativos (vereadores não possuem férias/13º estatutário).
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <input
                    type="search"
                    placeholder="Buscar servidor, matrícula ou cargo..."
                    value={buscaPainel}
                    onChange={(e) => setBuscaPainel(e.target.value)}
                    aria-label="Buscar servidor no quadro de férias"
                    style={{
                      padding: "7px 12px",
                      borderRadius: "8px",
                      border: "1px solid var(--border-strong)",
                      fontSize: "0.85rem",
                      minWidth: "230px",
                    }}
                  />
                  <select
                    value={filtroRegimePainel}
                    onChange={(e) =>
                      setFiltroRegimePainel(e.target.value as "TODOS" | "ESTATUTARIO" | "COMISSIONADO")
                    }
                    aria-label="Filtrar por regime funcional"
                    style={{
                      padding: "7px 11px",
                      borderRadius: "8px",
                      border: "1px solid var(--border-strong)",
                      fontSize: "0.85rem",
                    }}
                  >
                    <option value="TODOS">Todos os Regimes (26)</option>
                    <option value="ESTATUTARIO">Efetivos / Estatutários (13)</option>
                    <option value="COMISSIONADO">Comissionados (13)</option>
                  </select>
                </div>
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-labelledby="quadro-ferias-servidores-title"
                className="table-wrapper"
              >
                <table className="data-table stack-mobile">
                  <thead>
                    <tr>
                      <th scope="col">Servidor / Cargo</th>
                      <th scope="col">Admissão</th>
                      <th scope="col" className="text-right">Saldo Férias</th>
                      <th scope="col">Limite Concessivo / Anti-Dobra</th>
                      <th scope="col" className="text-right">Saldo Lic.-Prêmio</th>
                      <th scope="col">Anotação / Limite RH</th>
                      <th scope="col" className="text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumoPorServidor.map((row) => {
                      const urg = row.periodoMaisUrgente;
                      const stBadge = urg ? badgeStatusPeriodo(urg.status) : null;
                      return (
                        <tr key={row.emp.id}>
                          <th scope="row">
                            <div style={{ fontWeight: 800 }}>{row.emp.nome}</div>
                            <div style={{ fontSize: "0.76rem", color: "var(--ink-500)", fontWeight: 500 }}>
                              <span className="mono">{row.emp.matricula}</span> • {row.emp.cargo} •{" "}
                              <span
                                className={`badge ${
                                  row.emp.regime === "ESTATUTARIO" ? "badge-blue" : "badge-slate"
                                }`}
                              >
                                {row.emp.regime === "ESTATUTARIO" ? "Efetivo" : "Comissionado"}
                              </span>
                            </div>
                          </th>
                          <td data-label="Admissão" className="mono">
                            {formatDateBr(row.emp.dataAdmissao)}
                          </td>
                          <td data-label="Saldo Férias" className="text-right mono">
                            <span
                              className={`badge ${
                                row.saldoFerias >= 45
                                  ? "badge-rose"
                                  : row.saldoFerias > 0
                                  ? "badge-amber"
                                  : "badge-emerald"
                              }`}
                            >
                              {row.saldoFerias} dias
                            </span>
                            {row.feriasAbertas.length > 0 && (
                              <div style={{ fontSize: "0.73rem", color: "var(--ink-500)", marginTop: "3px" }}>
                                {row.feriasAbertas.length} período(s) aberto(s)
                              </div>
                            )}
                          </td>
                          <td data-label="Limite Legal">
                            {row.feriasAbertas.length > 0 ? (
                              <div>
                                {stBadge && <span className={`badge ${stBadge.cls}`}>{stBadge.label}</span>}
                                <div style={{ fontSize: "0.77rem", marginTop: "4px", color: "var(--ink-700)" }}>
                                  Ideal até:{" "}
                                  <strong className="mono">
                                    {formatDateBr(row.feriasAbertas[0].fimConcessivoIdeal || "")}
                                  </strong>
                                  {" • "}Máx. Art. 67:{" "}
                                  <strong className="mono">
                                    {formatDateBr(row.feriasAbertas[0].dataLimiteLegal || "")}
                                  </strong>
                                </div>
                              </div>
                            ) : row.feriasEmAquisicao ? (
                              <span style={{ fontSize: "0.8rem", color: "var(--ink-500)" }}>
                                Em aquisição até{" "}
                                <strong className="mono">
                                  {formatDateBr(row.feriasEmAquisicao.fimAquisitivo)}
                                </strong>
                              </span>
                            ) : (
                              <span className="badge badge-emerald">Em dia</span>
                            )}
                          </td>
                          <td data-label="Saldo Lic.-Prêmio" className="text-right mono">
                            {row.emp.regime === "ESTATUTARIO" ? (
                              row.saldoLp > 0 ? (
                                <span className="badge badge-blue">{row.saldoLp} dias</span>
                              ) : (
                                <span className="badge badge-emerald">0 dias</span>
                              )
                            ) : (
                              <span style={{ fontSize: "0.76rem", color: "var(--ink-400)" }}>
                                Não aplicável
                              </span>
                            )}
                          </td>
                          <td data-label="Anotação RH" style={{ maxWidth: "280px" }}>
                            {urg && (urg.dataLimiteAnotadaRh || urg.anotacaoLimite) ? (
                              <div style={{ fontSize: "0.78rem", lineHeight: 1.4 }}>
                                {urg.dataLimiteAnotadaRh && (
                                  <div style={{ marginBottom: "2px" }}>
                                    <span className="badge badge-amber">
                                      📌 Limite RH: {formatDateBr(urg.dataLimiteAnotadaRh)}
                                    </span>
                                  </div>
                                )}
                                <span style={{ color: "var(--ink-600)" }}>{urg.anotacaoLimite}</span>
                              </div>
                            ) : (
                              <span style={{ fontSize: "0.76rem", color: "var(--ink-400)" }}>
                                Sem anotação específica
                              </span>
                            )}
                          </td>
                          <td data-label="Ações" className="text-right">
                            <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap" }}>
                              {urg && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => abrirModalAnotarLimite(urg)}
                                  title="Anotar data limite e observação"
                                >
                                  ✏️ Limite
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => abrirFichaServidor(row.emp.id)}
                              >
                                🔍 Ficha ({row.qtdPortarias})
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ABA 2: FICHA DO SERVIDOR & ANOTAÇÃO DE LIMITE */}
      <div role="tabpanel" aria-labelledby="tab-fl-ficha" hidden={aba !== "ficha"}>
        {aba === "ficha" && selectedEmployee && (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div className="card">
              <div className="card-body" style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-end", justifyContent: "space-between" }}>
                <div className="field" style={{ flex: "1 1 320px", maxWidth: "480px" }}>
                  <label htmlFor="sel-servidor-ferias">Selecionar Servidor (Efetivo ou Comissionado)</label>
                  <select
                    id="sel-servidor-ferias"
                    value={selectedEmployee.id}
                    onChange={(e) => setSelectedEmpId(e.target.value)}
                  >
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.nome} — Mat. {e.matricula} ({e.regime === "ESTATUTARIO" ? "Efetivo" : "Comissionado"})
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <select
                    value={filtroTipoFicha}
                    onChange={(e) =>
                      setFiltroTipoFicha(e.target.value as "TODOS" | TipoControleFeriasLicenca)
                    }
                    aria-label="Filtrar tipo na ficha"
                    style={{
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: "1px solid var(--border-strong)",
                      fontSize: "0.85rem",
                    }}
                  >
                    <option value="TODOS">Férias + Licença-Prêmio</option>
                    <option value="FERIAS">Somente Férias (Arts. 60–68)</option>
                    <option value="LICENCA_PREMIO">Somente Licença-Prêmio (Arts. 106–112)</option>
                  </select>

                  <label className="checkbox-row" style={{ padding: "0 8px" }}>
                    <input
                      type="checkbox"
                      checked={apenasSaldoAbertoFicha}
                      onChange={(e) => setApenasSaldoAbertoFicha(e.target.checked)}
                    />
                    Somente com saldo
                  </label>

                  <Link
                    href={`/dossie?employeeId=${selectedEmployee.id}`}
                    className="btn btn-secondary btn-sm"
                  >
                    🔍 Ver Dossiê Salarial / IPM
                  </Link>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => abrirModalNovoPeriodo(selectedEmployee.id)}
                  >
                    ➕ Novo Período
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => abrirModalNovaPortaria(selectedEmployee.id)}
                  >
                    📜 Lançar Portaria
                  </button>
                </div>
              </div>
            </div>

            {/* Tabela de Períodos Aquisitivos & Concessivos + Anotação de Limite */}
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title" id="ficha-periodos-title">
                    📅 Períodos Aquisitivos, Concessivos &amp; Limite para Gozo — {selectedEmployee.nome}
                  </h2>
                  <p className="card-subtitle">
                    Admissão: <strong className="mono">{formatDateBr(selectedEmployee.dataAdmissao)}</strong> • Cargo:{" "}
                    <strong>{selectedEmployee.cargo}</strong> • Clique em <strong>“✏️ Anotar Limite”</strong> para registrar prazos acordados ou observações.
                  </p>
                </div>
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-labelledby="ficha-periodos-title"
                className="table-wrapper"
              >
                <table className="data-table stack-mobile">
                  <thead>
                    <tr>
                      <th scope="col">Tipo / Período Aquisitivo</th>
                      <th scope="col">Janela Concessiva &amp; Limite Legal</th>
                      <th scope="col" className="text-right">Direito</th>
                      <th scope="col" className="text-right">Gozo / Pecúnia</th>
                      <th scope="col" className="text-right">Saldo</th>
                      <th scope="col">Situação</th>
                      <th scope="col">📌 Anotação de Limite (RH)</th>
                      <th scope="col" className="text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {periodosFicha.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: "center", color: "var(--ink-500)", padding: "24px" }}>
                          Nenhum período encontrado para o filtro atual.
                        </td>
                      </tr>
                    ) : (
                      periodosFicha.map((per) => {
                        const badge = badgeStatusPeriodo(per.status);
                        return (
                          <tr key={per.id}>
                            <th scope="row">
                              <div>
                                <span
                                  className={`badge ${
                                    per.tipo === "FERIAS" ? "badge-blue" : "badge-emerald"
                                  }`}
                                >
                                  {per.tipo === "FERIAS" ? "🏖️ Férias (12m)" : "🏅 Licença-Prêmio (5 anos)"}
                                </span>
                              </div>
                              <div className="mono" style={{ marginTop: "5px", fontWeight: 800 }}>
                                {formatDateBr(per.inicioAquisitivo)} a {formatDateBr(per.fimAquisitivo)}
                              </div>
                            </th>
                            <td data-label="Concessivo & Limite Legal" style={{ maxWidth: "290px" }}>
                              {per.tipo === "FERIAS" ? (
                                <div style={{ fontSize: "0.8rem", lineHeight: 1.45 }}>
                                  <div>
                                    Concessivo ideal:{" "}
                                    <strong className="mono">
                                      {formatDateBr(per.inicioConcessivo)} a{" "}
                                      {formatDateBr(per.fimConcessivoIdeal || "")}
                                    </strong>
                                  </div>
                                  <div style={{ color: "var(--rose-700)", fontWeight: 700 }}>
                                    Limite máx. anti-dobra (Art. 67):{" "}
                                    <span className="mono">{formatDateBr(per.dataLimiteLegal || "")}</span>
                                  </div>
                                </div>
                              ) : (
                                <div style={{ fontSize: "0.79rem", color: "var(--ink-700)", lineHeight: 1.45 }}>
                                  A partir de <strong className="mono">{formatDateBr(per.inicioConcessivo)}</strong>
                                  <br />
                                  <span style={{ color: "var(--emerald-700)", fontWeight: 600 }}>
                                    {per.textoLimiteLegal}
                                  </span>
                                </div>
                              )}
                            </td>
                            <td data-label="Direito" className="text-right mono">
                              {per.diasDireito}d
                            </td>
                            <td data-label="Gozo / Pecúnia" className="text-right mono">
                              {per.diasGozados}d gozo
                              {per.diasConvertidosPecunia > 0 && (
                                <div style={{ fontSize: "0.75rem", color: "var(--brand-700)" }}>
                                  +{per.diasConvertidosPecunia}d pecúnia
                                </div>
                              )}
                            </td>
                            <td data-label="Saldo" className="text-right mono">
                              <strong
                                style={{
                                  fontSize: "0.98rem",
                                  color:
                                    per.diasSaldo === 0
                                      ? "var(--emerald-700)"
                                      : per.status === "CRITICO_DOBRA"
                                      ? "var(--rose-700)"
                                      : "var(--ink-900)",
                                }}
                              >
                                {per.diasSaldo}d
                              </strong>
                            </td>
                            <td data-label="Situação">
                              <span className={`badge ${badge.cls}`}>{badge.label}</span>
                            </td>
                            <td data-label="Anotação de Limite (RH)" style={{ maxWidth: "280px" }}>
                              {per.dataLimiteAnotadaRh && (
                                <div style={{ marginBottom: "4px" }}>
                                  <span className="badge badge-amber">
                                    📅 Limite anotado: {formatDateBr(per.dataLimiteAnotadaRh)}
                                  </span>
                                </div>
                              )}
                              {per.anotacaoLimite ? (
                                <div style={{ fontSize: "0.79rem", color: "var(--ink-700)", lineHeight: 1.4 }}>
                                  {per.anotacaoLimite}
                                </div>
                              ) : (
                                <span style={{ fontSize: "0.76rem", color: "var(--ink-400)" }}>
                                  Clique em “Anotar Limite” p/ registrar observação
                                </span>
                              )}
                            </td>
                            <td data-label="Ações" className="text-right">
                              <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap" }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => abrirModalAnotarLimite(per)}
                                >
                                  ✏️ Anotar Limite
                                </button>
                                {per.diasSaldo > 0 && (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => abrirModalNovaPortaria(selectedEmployee.id, per)}
                                  >
                                    📜 Portaria
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Histórico de Portarias do Servidor Selecionado */}
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title" id="ficha-portarias-title">
                    📜 Portarias de Férias &amp; Licença-Prêmio de {selectedEmployee.nome} ({portariasFicha.length})
                  </h2>
                  <p className="card-subtitle">
                    Qualquer inclusão, edição ou exclusão recalcula automaticamente o saldo do período aquisitivo correspondente.
                  </p>
                </div>
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-labelledby="ficha-portarias-title"
                className="table-wrapper"
              >
                <table className="data-table stack-mobile">
                  <thead>
                    <tr>
                      <th scope="col">Portaria / Data</th>
                      <th scope="col">Tipo</th>
                      <th scope="col">Período Aquisitivo</th>
                      <th scope="col">Período de Gozo / Cumprimento</th>
                      <th scope="col" className="text-right">Gozo / Pecúnia</th>
                      <th scope="col">Resumo &amp; Links Oficiais SAPL</th>
                      <th scope="col" className="text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {portariasFicha.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: "center", color: "var(--ink-500)", padding: "22px" }}>
                          Nenhuma portaria de férias ou licença-prêmio registrada para este servidor até o momento.
                        </td>
                      </tr>
                    ) : (
                      portariasFicha.map((pt) => (
                        <tr key={pt.id}>
                          <th scope="row">
                            <div className="mono" style={{ fontWeight: 800 }}>
                              {pt.numeroPortaria}
                            </div>
                            <div className="mono" style={{ fontSize: "0.75rem", color: "var(--ink-500)" }}>
                              Publicada em {formatDateBr(pt.dataAto)}
                            </div>
                            {pt.status === "RETIFICADA" && (
                              <span className="badge badge-rose" style={{ marginTop: "3px" }}>
                                Retificada / Substituída
                              </span>
                            )}
                            {pt.vinculoAnterior && (
                              <span className="badge badge-slate" style={{ marginTop: "3px" }}>
                                Vínculo Anterior
                              </span>
                            )}
                          </th>
                          <td data-label="Tipo">
                            <span
                              className={`badge ${
                                pt.tipo === "FERIAS" ? "badge-blue" : "badge-emerald"
                              }`}
                            >
                              {pt.tipo === "FERIAS" ? "🏖️ Férias" : "🏅 Lic.-Prêmio"}
                            </span>
                            {pt.antecipacao13 && (
                              <div style={{ marginTop: "4px" }}>
                                <span className="badge badge-amber">+50% 13º Salário</span>
                              </div>
                            )}
                          </td>
                          <td data-label="Aquisitivo" className="mono">
                            {formatDateBr(pt.inicioAquisitivo)} a {formatDateBr(pt.fimAquisitivo)}
                          </td>
                          <td data-label="Gozo" className="mono">
                            {formatDateBr(pt.inicioGozo)} a {formatDateBr(pt.fimGozo)}
                          </td>
                          <td data-label="Dias" className="text-right mono">
                            <strong>{pt.diasGozo}d</strong> gozo
                            {pt.diasPecunia > 0 && (
                              <div style={{ color: "var(--brand-700)", fontSize: "0.77rem" }}>
                                +{pt.diasPecunia}d pecúnia
                              </div>
                            )}
                          </td>
                          <td data-label="Resumo & SAPL" style={{ maxWidth: "340px" }}>
                            <div style={{ fontSize: "0.81rem", color: "var(--ink-800)" }}>
                              {pt.processoOuResumo}
                            </div>
                            {pt.observacoes && (
                              <div style={{ fontSize: "0.74rem", color: "var(--ink-500)", marginTop: "2px" }}>
                                {pt.observacoes}
                              </div>
                            )}
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "6px" }}>
                              {pt.urlSapl && (
                                <a
                                  href={pt.urlSapl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="badge badge-blue"
                                  style={{ textDecoration: "none" }}
                                >
                                  🏛️ SAPL ↗
                                </a>
                              )}
                              {pt.urlPdf && (
                                <a
                                  href={pt.urlPdf}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="badge badge-emerald"
                                  style={{ textDecoration: "none" }}
                                >
                                  📄 PDF Oficial ↗
                                </a>
                              )}
                            </div>
                          </td>
                          <td data-label="Ações" className="text-right">
                            <div style={{ display: "inline-flex", gap: "6px" }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => abrirModalEditarPortaria(pt)}
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => excluirPortaria(pt)}
                              >
                                Excluir
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ABA 3: ACERVO COMPLETO DE PORTARIAS SAPL */}
      <div role="tabpanel" aria-labelledby="tab-fl-portarias" hidden={aba !== "portarias"}>
        {aba === "portarias" && (
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title" id="acervo-portarias-fl-title">
                  🏛️ Acervo Oficial de Portarias de Férias &amp; Licença-Prêmio (Dados Abertos SAPL)
                </h2>
                <p className="card-subtitle">
                  Todas as portarias legislativas importadas do SAPL com acesso direto à norma e ao PDF assinado digitalmente.
                </p>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <input
                  type="search"
                  placeholder="Filtrar por nº portaria, servidor ou ano..."
                  value={buscaPortarias}
                  onChange={(e) => setBuscaPortarias(e.target.value)}
                  aria-label="Filtrar portarias de férias e licença-prêmio"
                  style={{
                    padding: "7px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-strong)",
                    fontSize: "0.85rem",
                    minWidth: "240px",
                  }}
                />
                <select
                  value={filtroTipoPortaria}
                  onChange={(e) =>
                    setFiltroTipoPortaria(e.target.value as "TODOS" | TipoControleFeriasLicenca)
                  }
                  aria-label="Filtrar portarias por tipo"
                  style={{
                    padding: "7px 11px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-strong)",
                    fontSize: "0.85rem",
                  }}
                >
                  <option value="TODOS">Férias + Licença-Prêmio ({portarias.length})</option>
                  <option value="FERIAS">Somente Férias</option>
                  <option value="LICENCA_PREMIO">Somente Licença-Prêmio</option>
                </select>
              </div>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby="acervo-portarias-fl-title"
              className="table-wrapper"
            >
              <table className="data-table stack-mobile">
                <thead>
                  <tr>
                    <th scope="col">Portaria / Data</th>
                    <th scope="col">Servidor</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Período Aquisitivo</th>
                    <th scope="col">Gozo / Cumprimento</th>
                    <th scope="col" className="text-right">Dias</th>
                    <th scope="col">Links SAPL</th>
                    <th scope="col" className="text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {portariasFiltradas.map((pt) => {
                    const emp = empMap.get(pt.employeeId);
                    return (
                      <tr key={pt.id}>
                        <th scope="row">
                          <div className="mono" style={{ fontWeight: 800 }}>
                            {pt.numeroPortaria}
                          </div>
                          <div className="mono" style={{ fontSize: "0.75rem", color: "var(--ink-500)" }}>
                            {formatDateBr(pt.dataAto)}
                          </div>
                        </th>
                        <td data-label="Servidor">
                          <button
                            type="button"
                            onClick={() => abrirFichaServidor(pt.employeeId)}
                            style={{
                              background: "none",
                              border: "none",
                              padding: 0,
                              color: "var(--brand-700)",
                              fontWeight: 700,
                              cursor: "pointer",
                              textAlign: "left",
                            }}
                          >
                            {emp?.nome || pt.employeeId}
                          </button>
                          <div style={{ fontSize: "0.75rem", color: "var(--ink-500)" }}>
                            {emp?.cargo}
                          </div>
                        </td>
                        <td data-label="Tipo">
                          <span
                            className={`badge ${
                              pt.tipo === "FERIAS" ? "badge-blue" : "badge-emerald"
                            }`}
                          >
                            {pt.tipo === "FERIAS" ? "🏖️ Férias" : "🏅 Lic.-Prêmio"}
                          </span>
                          {pt.status === "RETIFICADA" && (
                            <span className="badge badge-rose" style={{ marginLeft: "4px" }}>
                              Retificada
                            </span>
                          )}
                        </td>
                        <td data-label="Aquisitivo" className="mono">
                          {formatDateBr(pt.inicioAquisitivo)} a {formatDateBr(pt.fimAquisitivo)}
                        </td>
                        <td data-label="Gozo" className="mono">
                          {formatDateBr(pt.inicioGozo)} a {formatDateBr(pt.fimGozo)}
                        </td>
                        <td data-label="Dias" className="text-right mono">
                          {pt.diasGozo}d{pt.diasPecunia > 0 ? ` + ${pt.diasPecunia}d pec.` : ""}
                        </td>
                        <td data-label="SAPL">
                          <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                            {pt.urlSapl && (
                              <a
                                href={pt.urlSapl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="badge badge-blue"
                                style={{ textDecoration: "none" }}
                              >
                                SAPL ↗
                              </a>
                            )}
                            {pt.urlPdf && (
                              <a
                                href={pt.urlPdf}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="badge badge-emerald"
                                style={{ textDecoration: "none" }}
                              >
                                PDF ↗
                              </a>
                            )}
                          </div>
                        </td>
                        <td data-label="Ações" className="text-right">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => abrirModalEditarPortaria(pt)}
                          >
                            Editar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ABA 4: SIMULADOR FINANCEIRO DE FÉRIAS (+1/2 ART. 63) & PECÚNIA LICENÇA-PRÊMIO (ART. 110) */}
      <div role="tabpanel" aria-labelledby="tab-fl-simulador" hidden={aba !== "simulador"}>
        {aba === "simulador" && selectedEmployee && simulacaoFinanceira && (
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  💰 Simulador Financeiro de Férias (Adicional de 1/2 — Art. 63) &amp; Pecúnia de Licença-Prêmio (Art. 110)
                </h2>
                <p className="card-subtitle">
                  Simulação centesimal para conferência com o sistema IPM antes da emissão da portaria e lançamento na folha mensal.
                </p>
              </div>
            </div>

            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="sim-emp">Servidor</label>
                  <select
                    id="sim-emp"
                    value={selectedEmployee.id}
                    onChange={(e) => setSelectedEmpId(e.target.value)}
                  >
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.nome} ({e.regime === "ESTATUTARIO" ? "Efetivo" : "Comissionado"})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="sim-dias-ferias">Dias de Gozo de Férias no Ato</label>
                  <input
                    id="sim-dias-ferias"
                    type="number"
                    min={0}
                    max={simAbonoUmTerco ? 20 : 30}
                    value={simDiasGozoFerias}
                    onChange={(e) => setSimDiasGozoFerias(Number(e.target.value || 0))}
                  />
                  <span className="field-hint">
                    Máx. {simAbonoUmTerco ? "20 dias (com 10d em pecúnia)" : "30 dias"}.
                  </span>
                </div>

                <div className="field" style={{ justifyContent: "center" }}>
                  <label className="checkbox-row" style={{ marginTop: "18px" }}>
                    <input
                      type="checkbox"
                      checked={simAbonoUmTerco}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSimAbonoUmTerco(checked);
                        if (checked && simDiasGozoFerias > 20) setSimDiasGozoFerias(20);
                        if (!checked && simDiasGozoFerias === 20) setSimDiasGozoFerias(30);
                      }}
                    />
                    Converter 1/3 (10 dias) em Abono Pecuniário (Art. 60 §1º)
                  </label>
                </div>

                {selectedEmployee.regime === "ESTATUTARIO" && (
                  <div className="field">
                    <label htmlFor="sim-dias-lp">Pecúnia Licença-Prêmio (Art. 110 — até 30d)</label>
                    <input
                      id="sim-dias-lp"
                      type="number"
                      min={0}
                      max={30}
                      value={simDiasLpPecunia}
                      onChange={(e) => setSimDiasLpPecunia(Number(e.target.value || 0))}
                    />
                    <span className="field-hint">Conversão máxima de 1/3 (30 dias) por quinquênio.</span>
                  </div>
                )}
              </div>

              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-label">Remuneração Base Permanente</div>
                  <div className="kpi-value">{formatCurrency(simulacaoFinanceira.remuneracaoBaseMensal)}</div>
                  <div className="kpi-meta">Vencimento + Anuênio + Capacitação/Formações + FG</div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-label">Adicional de 1/2 de Férias (Art. 63)</div>
                  <div className="kpi-value" style={{ color: "var(--brand-700)" }}>
                    {formatCurrency(simulacaoFinanceira.valorAdicionalMeioFerias)}
                  </div>
                  <div className="kpi-meta">
                    50% proporcional a{" "}
                    {simulacaoFinanceira.diasFeriasGozo + simulacaoFinanceira.diasFeriasAbonoPecuniario} dias
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-label">Abono Pecuniário 1/3 (Art. 60 §1º)</div>
                  <div className="kpi-value" style={{ color: "var(--emerald-700)" }}>
                    {formatCurrency(simulacaoFinanceira.valorAbonoPecuniarioFerias)}
                  </div>
                  <div className="kpi-meta">
                    {simulacaoFinanceira.diasFeriasAbonoPecuniario} dias indenizados (verba isenta)
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-label">
                    {selectedEmployee.regime === "ESTATUTARIO"
                      ? `Pecúnia Lic.-Prêmio (${simulacaoFinanceira.diasLicencaPremioPecunia}d — Art. 110)`
                      : "Total Extra Bruto nas Férias"}
                  </div>
                  <div className="kpi-value" style={{ color: "var(--emerald-700)" }}>
                    {selectedEmployee.regime === "ESTATUTARIO"
                      ? formatCurrency(simulacaoFinanceira.valorIndenizacaoLicencaPremio)
                      : formatCurrency(simulacaoFinanceira.totalExtraBrutoFerias)}
                  </div>
                  <div className="kpi-meta">
                    Total Férias (1/2 + Abono):{" "}
                    <strong className="mono">
                      {formatCurrency(simulacaoFinanceira.totalExtraBrutoFerias)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: ANOTAR LIMITE & OBSERVAÇÃO DO RH */}
      <dialog
        ref={limiteDialogRef}
        className="app-modal"
        aria-labelledby="modal-limite-title"
        style={{ width: "min(620px, calc(100vw - 24px))" }}
      >
        <form onSubmit={salvarAnotacaoLimite}>
          <div className="modal-header">
            <h1 id="modal-limite-title" style={{ fontSize: "1.08rem", fontWeight: 800, margin: 0 }}>
              📌 Anotar Limite para Gozo de{" "}
              {periodoEmAnotacao?.tipo === "LICENCA_PREMIO" ? "Licença-Prêmio" : "Férias"}
            </h1>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => limiteDialogRef.current?.close()}
            >
              ✕ Fechar
            </button>
          </div>

          <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {periodoEmAnotacao && (
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                  padding: "12px 14px",
                  fontSize: "0.84rem",
                }}
              >
                <div>
                  <strong>Servidor:</strong>{" "}
                  {empMap.get(periodoEmAnotacao.employeeId)?.nome || periodoEmAnotacao.employeeId}
                </div>
                <div>
                  <strong>Período Aquisitivo:</strong>{" "}
                  <span className="mono">
                    {formatDateBr(periodoEmAnotacao.inicioAquisitivo)} a{" "}
                    {formatDateBr(periodoEmAnotacao.fimAquisitivo)}
                  </span>{" "}
                  • <strong>Saldo Atual:</strong>{" "}
                  <span className="mono">{periodoEmAnotacao.diasSaldo} dia(s)</span>
                </div>
                <div style={{ marginTop: "4px", color: "var(--brand-700)", fontWeight: 600 }}>
                  ⚖️ {periodoEmAnotacao.textoLimiteLegal}
                </div>
              </div>
            )}

            <div className="field">
              <label htmlFor="inp-data-limite-rh">
                Data Limite Planejada / Combinada pelo RH (opcional)
              </label>
              <span className="field-hint">
                Se preenchida, o sistema também emitirá alerta automático quando faltar até 60 dias para esta data.
              </span>
              <input
                id="inp-data-limite-rh"
                type="date"
                value={formDataLimiteRh}
                onChange={(e) => setFormDataLimiteRh(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="inp-nota-limite-rh">
                Anotação do RH (programação com a chefia, requerimento, limite antes de aposentadoria/dobra)
              </label>
              <textarea
                id="inp-nota-limite-rh"
                rows={4}
                placeholder="Ex.: Combinado com a Diretoria gozar os 15 dias restantes em fevereiro/2027; protocolar pedido de pecúnia 30 dias antes..."
                value={formTextoAnotacaoRh}
                onChange={(e) => setFormTextoAnotacaoRh(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => limiteDialogRef.current?.close()}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Salvando..." : "💾 Salvar Limite e Anotação"}
            </button>
          </div>
        </form>
      </dialog>

      {/* MODAL 2: LANÇAR / EDITAR PORTARIA DE FÉRIAS OU LICENÇA-PRÊMIO */}
      <dialog
        ref={portariaDialogRef}
        className="app-modal"
        aria-labelledby="modal-portaria-fl-title"
        style={{ width: "min(780px, calc(100vw - 24px))" }}
      >
        {portariaEdit && (
          <form onSubmit={salvarPortaria}>
            <div className="modal-header">
              <h1 id="modal-portaria-fl-title" style={{ fontSize: "1.08rem", fontWeight: 800, margin: 0 }}>
                📜 {portariaEdit.id ? "Editar Portaria" : "Nova Portaria de Férias / Licença-Prêmio"}
              </h1>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => portariaDialogRef.current?.close()}
              >
                ✕ Fechar
              </button>
            </div>

            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="pt-emp">Servidor *</label>
                  <select
                    id="pt-emp"
                    required
                    value={portariaEdit.employeeId}
                    onChange={(e) =>
                      setPortariaEdit({
                        ...portariaEdit,
                        employeeId: e.target.value,
                        periodoId: null,
                      })
                    }
                  >
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.nome} ({e.matricula})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="pt-tipo">Tipo de Ato *</label>
                  <select
                    id="pt-tipo"
                    value={portariaEdit.tipo}
                    onChange={(e) =>
                      setPortariaEdit({
                        ...portariaEdit,
                        tipo: e.target.value as TipoControleFeriasLicenca,
                        periodoId: null,
                      })
                    }
                  >
                    <option value="FERIAS">🏖️ Férias (Arts. 60–68 LC 44/2014)</option>
                    <option value="LICENCA_PREMIO">🏅 Licença-Prêmio (Arts. 106–112 LC 44/2014)</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="pt-periodo">Vincular ao Período Aquisitivo</label>
                  <select
                    id="pt-periodo"
                    value={portariaEdit.periodoId || ""}
                    onChange={(e) => {
                      const pid = e.target.value || null;
                      const perMatch = periodos.find((p) => p.id === pid);
                      setPortariaEdit({
                        ...portariaEdit,
                        periodoId: pid,
                        inicioAquisitivo: perMatch?.inicioAquisitivo || portariaEdit.inicioAquisitivo,
                        fimAquisitivo: perMatch?.fimAquisitivo || portariaEdit.fimAquisitivo,
                      });
                    }}
                  >
                    <option value="">Auto-detectar pelas datas aquisitivas</option>
                    {periodos
                      .filter(
                        (p) =>
                          p.employeeId === portariaEdit.employeeId && p.tipo === portariaEdit.tipo
                      )
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {formatDateBr(p.inicioAquisitivo)} a {formatDateBr(p.fimAquisitivo)} (Saldo atual:{" "}
                          {p.diasSaldo}d)
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="pt-num">Número da Portaria *</label>
                  <input
                    id="pt-num"
                    type="text"
                    required
                    placeholder="Ex: Portaria nº 765/2026"
                    value={portariaEdit.numeroPortaria}
                    onChange={(e) =>
                      setPortariaEdit({ ...portariaEdit, numeroPortaria: e.target.value })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="pt-data-ato">Data da Portaria *</label>
                  <input
                    id="pt-data-ato"
                    type="date"
                    required
                    value={portariaEdit.dataAto}
                    onChange={(e) => setPortariaEdit({ ...portariaEdit, dataAto: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="pt-status">Status do Ato</label>
                  <select
                    id="pt-status"
                    value={portariaEdit.status}
                    onChange={(e) =>
                      setPortariaEdit({
                        ...portariaEdit,
                        status: e.target.value as "VIGENTE" | "HISTORICO" | "RETIFICADA",
                      })
                    }
                  >
                    <option value="VIGENTE">Vigente (abate saldo)</option>
                    <option value="HISTORICO">Histórico (abate saldo)</option>
                    <option value="RETIFICADA">Retificada / Substituída (não abate em duplicidade)</option>
                  </select>
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="pt-ini-aq">Início Aquisitivo</label>
                  <input
                    id="pt-ini-aq"
                    type="date"
                    value={portariaEdit.inicioAquisitivo}
                    onChange={(e) =>
                      setPortariaEdit({ ...portariaEdit, inicioAquisitivo: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="pt-fim-aq">Fim Aquisitivo</label>
                  <input
                    id="pt-fim-aq"
                    type="date"
                    value={portariaEdit.fimAquisitivo}
                    onChange={(e) =>
                      setPortariaEdit({ ...portariaEdit, fimAquisitivo: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="pt-ini-gozo">Início do Gozo / Cumprimento</label>
                  <input
                    id="pt-ini-gozo"
                    type="date"
                    value={portariaEdit.inicioGozo}
                    onChange={(e) =>
                      setPortariaEdit({ ...portariaEdit, inicioGozo: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="pt-fim-gozo">Término do Gozo / Cumprimento</label>
                  <input
                    id="pt-fim-gozo"
                    type="date"
                    value={portariaEdit.fimGozo}
                    onChange={(e) => setPortariaEdit({ ...portariaEdit, fimGozo: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="pt-dias-gozo">Dias de Gozo Efetivo *</label>
                  <input
                    id="pt-dias-gozo"
                    type="number"
                    min={0}
                    max={90}
                    required
                    value={portariaEdit.diasGozo}
                    onChange={(e) =>
                      setPortariaEdit({ ...portariaEdit, diasGozo: Number(e.target.value || 0) })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="pt-dias-pec">Dias Convertidos em Pecúnia</label>
                  <input
                    id="pt-dias-pec"
                    type="number"
                    min={0}
                    max={30}
                    value={portariaEdit.diasPecunia}
                    onChange={(e) =>
                      setPortariaEdit({ ...portariaEdit, diasPecunia: Number(e.target.value || 0) })
                    }
                  />
                  <span className="field-hint">Até 10d nas Férias (1/3) ou 30d na Lic.-Prêmio (1/3).</span>
                </div>

                <div className="field" style={{ justifyContent: "center" }}>
                  <label className="checkbox-row" style={{ marginTop: "18px" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(portariaEdit.antecipacao13)}
                      onChange={(e) =>
                        setPortariaEdit({ ...portariaEdit, antecipacao13: e.target.checked })
                      }
                    />
                    Inclui antecipação de 50% do 13º
                  </label>
                </div>
              </div>

              <div className="field">
                <label htmlFor="pt-resumo">Ementa / Resumo da Concessão</label>
                <input
                  id="pt-resumo"
                  type="text"
                  placeholder="Ex: Concede 20 dias de férias + 10 dias em pecúnia..."
                  value={portariaEdit.processoOuResumo}
                  onChange={(e) =>
                    setPortariaEdit({ ...portariaEdit, processoOuResumo: e.target.value })
                  }
                />
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="pt-url-sapl">Link da Norma no SAPL (opcional)</label>
                  <input
                    id="pt-url-sapl"
                    type="url"
                    placeholder="https://sapl.itapoa.sc.leg.br/norma/..."
                    value={portariaEdit.urlSapl || ""}
                    onChange={(e) => setPortariaEdit({ ...portariaEdit, urlSapl: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pt-url-pdf">Link do PDF Assinado (opcional)</label>
                  <input
                    id="pt-url-pdf"
                    type="url"
                    placeholder="https://sapl.itapoa.sc.leg.br/media/sapl/public/normajuridica/..."
                    value={portariaEdit.urlPdf || ""}
                    onChange={(e) => setPortariaEdit({ ...portariaEdit, urlPdf: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="pt-obs">Publicação DOM/SC &amp; Observações</label>
                <textarea
                  id="pt-obs"
                  rows={2}
                  value={portariaEdit.observacoes}
                  onChange={(e) =>
                    setPortariaEdit({ ...portariaEdit, observacoes: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => portariaDialogRef.current?.close()}
              >
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Salvando..." : "💾 Salvar Portaria e Recalcular Saldo"}
              </button>
            </div>
          </form>
        )}
      </dialog>

      {/* MODAL 3: NOVO PERÍODO AQUISITIVO / QUINQUÊNIO */}
      <dialog
        ref={periodoDialogRef}
        className="app-modal"
        aria-labelledby="modal-novo-periodo-title"
        style={{ width: "min(620px, calc(100vw - 24px))" }}
      >
        <form onSubmit={salvarNovoPeriodo}>
          <div className="modal-header">
            <h1 id="modal-novo-periodo-title" style={{ fontSize: "1.08rem", fontWeight: 800, margin: 0 }}>
              ➕ Novo Período Aquisitivo (Férias ou Quinquênio de Licença-Prêmio)
            </h1>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => periodoDialogRef.current?.close()}
            >
              ✕ Fechar
            </button>
          </div>

          <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="np-emp">Servidor *</label>
                <select
                  id="np-emp"
                  required
                  value={novoPeriodoEmpId}
                  onChange={(e) => setNovoPeriodoEmpId(e.target.value)}
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nome} ({e.regime === "ESTATUTARIO" ? "Efetivo" : "Comissionado"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="np-tipo">Tipo *</label>
                <select
                  id="np-tipo"
                  value={novoPeriodoTipo}
                  onChange={(e) => {
                    const tp = e.target.value as TipoControleFeriasLicenca;
                    setNovoPeriodoTipo(tp);
                    recalcularFimNovoPeriodo(tp, novoPeriodoIniAq);
                  }}
                >
                  <option value="FERIAS">🏖️ Férias (12 meses = 30 dias)</option>
                  <option value="LICENCA_PREMIO">🏅 Licença-Prêmio (5 anos = 90 dias)</option>
                </select>
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="np-ini">Início do Período Aquisitivo *</label>
                <input
                  id="np-ini"
                  type="date"
                  required
                  value={novoPeriodoIniAq}
                  onChange={(e) => {
                    setNovoPeriodoIniAq(e.target.value);
                    recalcularFimNovoPeriodo(novoPeriodoTipo, e.target.value);
                  }}
                />
              </div>

              <div className="field">
                <label htmlFor="np-fim">Fim do Período Aquisitivo *</label>
                <input
                  id="np-fim"
                  type="date"
                  required
                  value={novoPeriodoFimAq}
                  onChange={(e) => setNovoPeriodoFimAq(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="np-dias">Dias de Direito *</label>
                <input
                  id="np-dias"
                  type="number"
                  min={10}
                  max={90}
                  required
                  value={novoPeriodoDiasDir}
                  onChange={(e) => setNovoPeriodoDiasDir(Number(e.target.value || 30))}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="np-lim-rh">Data Limite Anotada pelo RH (opcional)</label>
              <input
                id="np-lim-rh"
                type="date"
                value={novoPeriodoDataLimRh}
                onChange={(e) => setNovoPeriodoDataLimRh(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="np-nota">Anotação de Limite / Observação</label>
              <textarea
                id="np-nota"
                rows={2}
                value={novoPeriodoNotaRh}
                onChange={(e) => setNovoPeriodoNotaRh(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => periodoDialogRef.current?.close()}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Salvando..." : "💾 Criar Período Aquisitivo"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export default function FeriasLicencasPage() {
  return (
    <Suspense
      fallback={
        <div className="card">
          <div className="card-body">Carregando módulo de Férias e Licença-Prêmio...</div>
        </div>
      }
    >
      <FeriasLicencasContent />
    </Suspense>
  );
}
