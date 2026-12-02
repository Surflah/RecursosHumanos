"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LancamentoMensalServidor,
  LinhaHolerite,
  RegimeFuncional,
  ResultadoHolerite,
  ResumoGeralFolha,
} from "@/core/types";
import { CompetenciaMetadata } from "@/services/db";
import { formatCompetenciaBr, formatCurrency, formatNumber } from "@/lib/formatters";
import { OfficialPayslipView } from "./OfficialPayslipView";

const REGIME_FILTERS: { value: "TODOS" | RegimeFuncional; label: string }[] = [
  { value: "TODOS", label: "Todos os Vínculos" },
  { value: "ESTATUTARIO", label: "Efetivos (Estatutários)" },
  { value: "COMISSIONADO", label: "Comissionados (Rotativos)" },
  { value: "AGENTE_POLITICO", label: "Vereadores (Agentes Políticos)" },
  { value: "ESTAGIARIO", label: "Estagiários" },
];

function badgeRegime(regime: RegimeFuncional) {
  switch (regime) {
    case "ESTATUTARIO":
      return <span className="badge badge-blue">Estatutário</span>;
    case "COMISSIONADO":
      return <span className="badge badge-amber">Comissionado</span>;
    case "AGENTE_POLITICO":
      return <span className="badge badge-emerald">Vereador</span>;
    case "ESTAGIARIO":
      return <span className="badge badge-slate">Estagiário</span>;
  }
}

export default function FolhaMensalClient() {
  const [competencia, setCompetencia] = useState("2026-11");
  const [competenciasList, setCompetenciasList] = useState<CompetenciaMetadata[]>([]);
  const [meta, setMeta] = useState<CompetenciaMetadata | null>(null);
  const [holerites, setHolerites] = useState<ResultadoHolerite[]>([]);
  const [resumo, setResumo] = useState<ResumoGeralFolha | null>(null);
  const [lancamentosMap, setLancamentosMap] = useState<
    Record<string, Partial<LancamentoMensalServidor>>
  >({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const [abaPrincipal, setAbaPrincipal] = useState<"HOLERITES" | "RESUMO">("HOLERITES");
  const [filtroRegime, setFiltroRegime] = useState<"TODOS" | RegimeFuncional>("TODOS");
  const [busca, setBusca] = useState("");

  // Modal de nova competência
  const novaCompDialogRef = useRef<HTMLDialogElement>(null);
  const [novaCompInput, setNovaCompInput] = useState("2027-01");

  // Modal de edição mensal + visualização do holerite
  const editorDialogRef = useRef<HTMLDialogElement>(null);
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);
  const [editLanc, setEditLanc] = useState<LancamentoMensalServidor>({
    horasTrabalhadas: 180,
    horasAuxilioDoencaArt118: 0,
    atasComissaoArt88: 0,
    despesasCoparticipacaoSaude: 0,
    diariasValor: 0,
    outroVinculoBaseInssMes: null,
    outroVinculoBaseIrrfMes: null,
    irrfOverrideManual: null,
    inssOverrideManual: null,
    linhasManuais: [],
    codigosExcluidosMes: [],
  });

  // Nova linha avulsa manual dentro do modal
  const [novaLinhaCod, setNovaLinhaCod] = useState("999");
  const [novaLinhaDesc, setNovaLinhaDesc] = useState("");
  const [novaLinhaTipo, setNovaLinhaTipo] = useState<"PROVENTO" | "DESCONTO">("PROVENTO");
  const [novaLinhaValor, setNovaLinhaValor] = useState("");
  const [novaLinhaPrev, setNovaLinhaPrev] = useState(false);
  const [novaLinhaIrrf, setNovaLinhaIrrf] = useState(false);

  async function carregarFolha(comp = competencia) {
    setLoading(true);
    try {
      const res = await fetch(`/api/folha?competencia=${encodeURIComponent(comp)}`);
      const data = await res.json();
      if (res.ok) {
        setCompetenciasList(data.competencias || []);
        setMeta(data.meta);
        setHolerites(data.holerites || []);
        setResumo(data.resumo || null);
        setLancamentosMap(data.lancamentosMap || {});
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregarFolha(competencia);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competencia]);

  const holeritesFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return holerites.filter((h) => {
      if (filtroRegime !== "TODOS" && h.regime !== filtroRegime) return false;
      if (!q) return true;
      return (
        h.nome.toLowerCase().includes(q) ||
        h.matricula.toLowerCase().includes(q) ||
        h.cargo.toLowerCase().includes(q) ||
        h.gabineteOuSetor.toLowerCase().includes(q)
      );
    });
  }, [holerites, filtroRegime, busca]);

  const selectedHolerite = useMemo(
    () => holerites.find((h) => h.employeeId === selectedEmpId) || null,
    [holerites, selectedEmpId]
  );

  function abrirModalHolerite(h: ResultadoHolerite) {
    const salvo = lancamentosMap[h.employeeId] || {};
    setSelectedEmpId(h.employeeId);
    setEditLanc({
      horasTrabalhadas: salvo.horasTrabalhadas ?? 180,
      horasAuxilioDoencaArt118: salvo.horasAuxilioDoencaArt118 ?? 0,
      atasComissaoArt88: salvo.atasComissaoArt88 ?? 0,
      despesasCoparticipacaoSaude: salvo.despesasCoparticipacaoSaude ?? 0,
      diariasValor: salvo.diariasValor ?? 0,
      outroVinculoBaseInssMes: salvo.outroVinculoBaseInssMes ?? null,
      outroVinculoBaseIrrfMes: salvo.outroVinculoBaseIrrfMes ?? null,
      irrfOverrideManual: salvo.irrfOverrideManual ?? null,
      inssOverrideManual: salvo.inssOverrideManual ?? null,
      linhasManuais: salvo.linhasManuais ? [...salvo.linhasManuais] : [],
      codigosExcluidosMes: salvo.codigosExcluidosMes ? [...salvo.codigosExcluidosMes] : [],
    });
    editorDialogRef.current?.showModal();
  }

  async function salvarLancamentoDoModal(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEmpId) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/folha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "salvar_lancamento",
          competencia,
          employeeId: selectedEmpId,
          lancamento: editLanc,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tipo: "erro", texto: data.error || "Erro ao salvar lançamento." });
      } else {
        setHolerites(data.holerites);
        setResumo(data.resumo);
        setLancamentosMap(data.lancamentosMap);
        setFeedback({
          tipo: "ok",
          texto: `Lançamentos de ${selectedHolerite?.nome} atualizados e recalculados!`,
        });
      }
    } finally {
      setSaving(false);
    }
  }

  function adicionarLinhaManual() {
    const val = Number(novaLinhaValor.replace(",", "."));
    if (!novaLinhaDesc.trim() || !val || val <= 0) return;
    const nova: LinhaHolerite = {
      codigo: novaLinhaCod.trim() || "999",
      descricao: novaLinhaDesc.trim(),
      tipo: novaLinhaTipo,
      referencia: val,
      valor: val,
      incidePrevidencia: novaLinhaPrev,
      incideIrrf: novaLinhaIrrf,
      origem: "MANUAL",
    };
    setEditLanc((prev) => ({
      ...prev,
      linhasManuais: [...(prev.linhasManuais || []), nova],
    }));
    setNovaLinhaDesc("");
    setNovaLinhaValor("");
  }

  function removerLinhaManual(idx: number) {
    setEditLanc((prev) => ({
      ...prev,
      linhasManuais: (prev.linhasManuais || []).filter((_, i) => i !== idx),
    }));
  }

  async function criarNovaCompetencia(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/folha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "nova_competencia", competencia: novaCompInput }),
      });
      const data = await res.json();
      if (res.ok) {
        setCompetenciasList(data.competencias || []);
        setCompetencia(novaCompInput);
        novaCompDialogRef.current?.close();
      } else {
        setFeedback({ tipo: "erro", texto: data.error || "Formato inválido." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function alternarStatusFolha() {
    if (!meta) return;
    const fechar = meta.status === "ABERTA";
    const msg = fechar
      ? `Deseja FECHAR a folha de ${formatCompetenciaBr(competencia)}? Os cálculos e aumentos automáticos de Anuênio/Progressão serão consolidados em snapshot histórico.`
      : `Deseja REABRIR a folha de ${formatCompetenciaBr(competencia)} para permitir edições?`;
    if (!window.confirm(msg)) return;

    setSaving(true);
    try {
      const res = await fetch("/api/folha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: fechar ? "fechar_folha" : "reabrir_folha",
          competencia,
          efetivarEvolucoes: true,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCompetenciasList(data.competencias || []);
        setMeta(data.meta);
        setHolerites(data.holerites);
        setResumo(data.resumo);
        setFeedback({
          tipo: "ok",
          texto: fechar
            ? `Competência ${formatCompetenciaBr(competencia)} fechada com sucesso!`
            : `Competência ${formatCompetenciaBr(competencia)} reaberta para edições.`,
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function confirmarEvolucaoIndividual(h: ResultadoHolerite) {
    setSaving(true);
    try {
      const res = await fetch("/api/folha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "confirmar_evolucao_servidor",
          competencia,
          employeeId: h.employeeId,
          novoAnuenioPct: h.anuenioPctAplicado,
          novoNivelProgressao: h.nivelProgressao,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setHolerites(data.holerites);
        setResumo(data.resumo);
        setFeedback({
          tipo: "ok",
          texto: `Evolução de carreira/anuênio de ${h.nome} gravada definitivamente na ficha funcional!`,
        });
      }
    } finally {
      setSaving(false);
    }
  }

  function exportarCsvFolha() {
    const header = [
      "Matricula",
      "Nome",
      "Regime",
      "Cargo",
      "Total_Proventos",
      "Total_Descontos",
      "Salario_Liquido",
      "Base_Previdencia",
      "Base_IRRF",
    ];
    const rows = holerites.map((h) => [
      h.matricula,
      `"${h.nome}"`,
      h.regime,
      `"${h.cargo}"`,
      h.totalProventos.toFixed(2),
      h.totalDescontos.toFixed(2),
      h.salarioLiquido.toFixed(2),
      h.salarioBasePrevidencia.toFixed(2),
      h.baseIrrf.toFixed(2),
    ]);
    const csv = "\uFEFF" + [header.join(";"), ...rows.map((r) => r.join(";"))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `folha-camara-itapoa-${competencia}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const alertasEvolucao = useMemo(
    () =>
      (resumo?.alertasCompetencia || []).filter(
        (a) =>
          a.tipo === "ANUENIO" ||
          a.tipo === "PROGRESSAO" ||
          a.tipo === "ALERTA_PORTARIA_PREVIA" ||
          a.tipo === "PARCELA_FINAL_EMPRESTIMO"
      ),
    [resumo]
  );

  return (
    <div>
      <header className="page-header">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <h1 className="page-title">
              Folha de Pagamento • {formatCompetenciaBr(competencia)}
            </h1>
            {meta && (
              <span
                className={`badge ${
                  meta.status === "FECHADA" ? "badge-emerald" : "badge-amber"
                }`}
              >
                {meta.status === "FECHADA" ? "🔒 Competência Fechada" : "🟢 Competência Aberta"}
              </span>
            )}
          </div>
          <p className="page-subtitle">
            Cálculo automático conforme Resolução nº 07/2014, LC nº 44/2014, LC nº 76/2019 e LC nº 219/2026
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
          <select
            aria-label="Selecionar competência"
            value={competencia}
            onChange={(e) => setCompetencia(e.target.value)}
            style={{
              padding: "9px 13px",
              borderRadius: "9px",
              border: "1px solid #cbd5e1",
              fontWeight: 700,
              background: "#ffffff",
            }}
          >
            {competenciasList.map((c) => (
              <option key={c.competencia} value={c.competencia}>
                Competência {formatCompetenciaBr(c.competencia)} ({c.status})
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => novaCompDialogRef.current?.showModal()}
          >
            + Nova Competência
          </button>

          <Link
            href={`/imprimir?competencia=${competencia}&modo=holerites`}
            target="_blank"
            className="btn btn-secondary"
          >
            🖨️ Holerites PDF
          </Link>

          <Link
            href={`/imprimir?competencia=${competencia}&modo=resumo`}
            target="_blank"
            className="btn btn-secondary"
          >
            📄 Resumo PDF
          </Link>

          <button type="button" className="btn btn-secondary" onClick={exportarCsvFolha}>
            ⬇️ CSV
          </button>

          <button
            type="button"
            className={`btn ${meta?.status === "FECHADA" ? "btn-secondary" : "btn-emerald"}`}
            onClick={alternarStatusFolha}
            disabled={saving}
          >
            {meta?.status === "FECHADA" ? "🔓 Reabrir Folha" : "✅ Fechar Folha"}
          </button>
        </div>
      </header>

      {feedback && (
        <div
          className={`alert-banner ${feedback.tipo === "ok" ? "alert-emerald" : "alert-rose"}`}
          role="status"
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>{feedback.texto}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 800 }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {alertasEvolucao.length > 0 && (
        <section className="alert-banner alert-amber">
          <div style={{ fontWeight: 800, fontSize: "0.9rem" }}>
            🔔 Avisos de Anuênio, Progressão Funcional e Parcelas Finais em{" "}
            {formatCompetenciaBr(competencia)}:
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {alertasEvolucao.map((al, idx) => {
              const hol = holerites.find((item) => item.employeeId === al.employeeId);
              return (
                <div
                  key={`${al.employeeId}-${idx}`}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    fontSize: "0.84rem",
                    background: "rgba(255,255,255,0.65)",
                    padding: "6px 10px",
                    borderRadius: "8px",
                  }}
                >
                  <div>
                    <strong>{al.nome}:</strong> {al.descricao}{" "}
                    {al.valorAnterior && al.valorNovo && (
                      <span className="mono" style={{ fontWeight: 700 }}>
                        ({al.valorAnterior} → {al.valorNovo})
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                    <Link
                      href={`/verbas?emp=${al.employeeId}&cat=${
                        al.tipo === "PROGRESSAO" ? "PROGRESSAO" : "ANUENIO"
                      }`}
                      className="btn btn-secondary btn-sm"
                    >
                      📜 Portarias / Histórico
                    </Link>
                    {(al.tipo === "ANUENIO" || al.tipo === "PROGRESSAO") &&
                      al.valorNovo &&
                      hol &&
                      meta?.status === "ABERTA" && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => confirmarEvolucaoIndividual(hol)}
                        >
                          Confirmar na Ficha
                        </button>
                      )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {resumo && (
        <section className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Total Proventos (Bruto)</span>
            <span className="kpi-value" style={{ color: "#1d4ed8" }}>
              {formatCurrency(resumo.totalProventos)}
            </span>
            <span className="kpi-meta">{resumo.totalFuncionarios} vínculos ativos na folha</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Total Descontos</span>
            <span className="kpi-value" style={{ color: "#be123c" }}>
              {formatCurrency(resumo.totalDescontos)}
            </span>
            <span className="kpi-meta">INSS, IPESI, IRRF, Consignados e Saúde</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Salário Líquido Total</span>
            <span className="kpi-value" style={{ color: "#047857" }}>
              {formatCurrency(resumo.totalLiquido)}
            </span>
            <span className="kpi-meta">Valor líquido a transferir ao Banco do Brasil</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Encargos Patronais</span>
            <span className="kpi-value" style={{ color: "#b45309" }}>
              {formatCurrency(resumo.totalEncargosPatronais)}
            </span>
            <span className="kpi-meta">
              INSS: {formatCurrency(resumo.encargosInssTotal)} • IPESI:{" "}
              {formatCurrency(resumo.encargosIpesiTotal)}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Total Bruto c/ Encargos</span>
            <span className="kpi-value" style={{ color: "#0f172a" }}>
              {formatCurrency(resumo.totalGeralBrutoComEncargos)}
            </span>
            <span className="kpi-meta">
              Líquido c/ encargos: {formatCurrency(resumo.totalGeralLiquidoComEncargos)}
            </span>
          </div>
        </section>
      )}

      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn ${abaPrincipal === "HOLERITES" ? "active" : ""}`}
          onClick={() => setAbaPrincipal("HOLERITES")}
        >
          📋 Relação de Servidores &amp; Lançamentos do Mês ({holerites.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${abaPrincipal === "RESUMO" ? "active" : ""}`}
          onClick={() => setAbaPrincipal("RESUMO")}
        >
          📊 Resumo Geral Analítico por Regime &amp; Encargos
        </button>
      </div>

      {loading ? (
        <div className="card" style={{ textAlign: "center", padding: "42px" }}>
          Calculando folha de pagamento da competência {formatCompetenciaBr(competencia)}...
        </div>
      ) : abaPrincipal === "HOLERITES" ? (
        <section className="card">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: "12px",
              marginBottom: "16px",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {REGIME_FILTERS.map((rf) => (
                <button
                  key={rf.value}
                  type="button"
                  onClick={() => setFiltroRegime(rf.value)}
                  className={`btn btn-sm ${
                    filtroRegime === rf.value ? "btn-primary" : "btn-secondary"
                  }`}
                >
                  {rf.label}
                </button>
              ))}
            </div>

            <input
              type="search"
              placeholder="Buscar por nome, matrícula ou cargo..."
              aria-label="Buscar servidor na folha"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              style={{
                padding: "8px 13px",
                borderRadius: "9px",
                border: "1px solid #cbd5e1",
                minWidth: "260px",
              }}
            />
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Tabela da folha de pagamento mensal"
            className="table-wrapper"
          >
            <table className="data-table stack-mobile">
              <thead>
                <tr>
                  <th>Servidor / Agente</th>
                  <th>Matrícula</th>
                  <th>Regime / Cargo</th>
                  <th>Ref. / Carreira</th>
                  <th className="text-right">Proventos</th>
                  <th className="text-right">Descontos</th>
                  <th className="text-right">Salário Líquido</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {holeritesFiltrados.map((h) => {
                  const horas =
                    h.linhas.find((l) => l.codigo === "21" || l.codigo === "3" || l.codigo === "1238")
                      ?.referencia ?? 180;
                  return (
                    <tr key={h.employeeId}>
                      <th>
                        <div style={{ fontWeight: 700 }}>{h.nome}</div>
                        <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 500 }}>
                          {h.gabineteOuSetor}
                        </div>
                      </th>
                      <td data-label="Matrícula" className="mono">
                        {h.matricula}
                      </td>
                      <td data-label="Cargo">
                        <div style={{ display: "flex", flexDirection: "column", gap: "3px", alignItems: "flex-start" }}>
                          {badgeRegime(h.regime)}
                          <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>{h.cargo}</span>
                        </div>
                      </td>
                      <td data-label="Carreira" className="mono" style={{ fontSize: "0.8rem" }}>
                        <div>{formatNumber(horas)}h</div>
                        {h.regime === "ESTATUTARIO" && (
                          <div style={{ color: "#475569" }}>
                            Padrão {h.padraoCodigo} • Nível {h.nivelProgressao} • Anu.{" "}
                            {h.anuenioPctAplicado}%
                          </div>
                        )}
                      </td>
                      <td
                        data-label="Proventos"
                        className="mono text-right"
                        style={{ color: "#1d4ed8", fontWeight: 600 }}
                      >
                        {formatCurrency(h.totalProventos)}
                      </td>
                      <td
                        data-label="Descontos"
                        className="mono text-right"
                        style={{ color: "#be123c", fontWeight: 600 }}
                      >
                        {formatCurrency(h.totalDescontos)}
                      </td>
                      <td
                        data-label="Líquido"
                        className="mono text-right"
                        style={{ color: "#047857", fontWeight: 800 }}
                      >
                        {formatCurrency(h.salarioLiquido)}
                      </td>
                      <td data-label="Ações" className="text-right">
                        <div style={{ display: "inline-flex", gap: "6px" }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => abrirModalHolerite(h)}
                          >
                            Holerite / Editar Mês
                          </button>
                          <Link
                            href={`/dossie?emp=${h.employeeId}&competencia=${competencia}`}
                            className="btn btn-secondary btn-sm"
                            title="Abrir Raio-X e Conferência IPM"
                          >
                            🔍 IPM
                          </Link>
                          <Link
                            href={`/imprimir?competencia=${competencia}&modo=holerites&emp=${h.employeeId}`}
                            target="_blank"
                            className="btn btn-secondary btn-sm"
                            title="Imprimir Holerite Individual"
                          >
                            🖨️
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        resumo && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {resumo.porRegime.map((reg) => (
              <section key={reg.regime} className="card">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingBottom: "12px",
                    marginBottom: "14px",
                    borderBottom: "2px solid #e2e8f0",
                  }}
                >
                  <div>
                    <h2 style={{ fontSize: "1.1rem", fontWeight: 800 }}>
                      Regime: {reg.regimeLabel}
                    </h2>
                    <span style={{ fontSize: "0.82rem", color: "#64748b" }}>
                      {reg.quantidadeFuncionarios} vínculo(s) na competência
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: "18px", fontSize: "0.88rem" }}>
                    <span>
                      Proventos:{" "}
                      <strong className="mono" style={{ color: "#1d4ed8" }}>
                        {formatCurrency(reg.totalProventos)}
                      </strong>
                    </span>
                    <span>
                      Descontos:{" "}
                      <strong className="mono" style={{ color: "#be123c" }}>
                        {formatCurrency(reg.totalDescontos)}
                      </strong>
                    </span>
                    <span>
                      Líquido:{" "}
                      <strong className="mono" style={{ color: "#047857" }}>
                        {formatCurrency(reg.totalLiquido)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
                    gap: "18px",
                  }}
                >
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Verba Provento</th>
                          <th className="text-right">Referência</th>
                          <th className="text-right">Valor (R$)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reg.proventosAgrupados.map((p) => (
                          <tr key={p.codigo}>
                            <td>
                              <span className="mono" style={{ fontWeight: 700 }}>
                                {p.codigo}
                              </span>{" "}
                              - {p.descricao}
                            </td>
                            <td className="mono text-right">{formatNumber(p.referenciaTotal)}</td>
                            <td className="mono text-right" style={{ fontWeight: 600 }}>
                              {formatNumber(p.valorTotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Verba Desconto</th>
                          <th className="text-right">Referência</th>
                          <th className="text-right">Valor (R$)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reg.descontosAgrupados.length === 0 ? (
                          <tr>
                            <td colSpan={3} style={{ color: "#64748b", textAlign: "center" }}>
                              Nenhum desconto neste regime
                            </td>
                          </tr>
                        ) : (
                          reg.descontosAgrupados.map((d) => (
                            <tr key={d.codigo}>
                              <td>
                                <span className="mono" style={{ fontWeight: 700 }}>
                                  {d.codigo}
                                </span>{" "}
                                - {d.descricao}
                              </td>
                              <td className="mono text-right">{formatNumber(d.referenciaTotal)}</td>
                              <td className="mono text-right" style={{ fontWeight: 600 }}>
                                {formatNumber(d.valorTotal)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: "14px",
                    padding: "12px 16px",
                    borderRadius: "10px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    gap: "12px",
                    fontSize: "0.86rem",
                  }}
                >
                  <div>
                    <strong>Encargos Patronais ({reg.encargos.tipo}):</strong>{" "}
                    {reg.encargos.tipo === "NENHUM" ? (
                      "Isento (R$ 0,00)"
                    ) : (
                      <span className="mono">
                        Base {formatCurrency(reg.encargos.baseCalculo)} • Patronal{" "}
                        {reg.encargos.partePatronalPct}% ={" "}
                        {formatCurrency(reg.encargos.partePatronalValor)}
                        {reg.encargos.fapPct > 0 &&
                          ` • FAP ${reg.encargos.fapPct}% = ${formatCurrency(
                            reg.encargos.fapValor
                          )}`}{" "}
                        → Total: <strong>{formatCurrency(reg.encargos.totalEncargos)}</strong>
                      </span>
                    )}
                  </div>
                  <div className="mono">
                    Total Bruto c/ Encargos:{" "}
                    <strong>{formatCurrency(reg.totalBrutoComEncargos)}</strong>
                  </div>
                </div>
              </section>
            ))}

            <section className="card" style={{ border: "2px solid #1d4ed8" }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 800, marginBottom: "14px" }}>
                Total Geral Consolidado da Câmara • {formatCompetenciaBr(competencia)}
              </h2>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
                  gap: "18px",
                }}
              >
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Total Proventos por Rubrica</th>
                        <th className="text-right">Referência</th>
                        <th className="text-right">Valor (R$)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumo.proventosGerais.map((p) => (
                        <tr key={p.codigo}>
                          <td>
                            <span className="mono" style={{ fontWeight: 700 }}>
                              {p.codigo}
                            </span>{" "}
                            - {p.descricao}
                          </td>
                          <td className="mono text-right">{formatNumber(p.referenciaTotal)}</td>
                          <td className="mono text-right" style={{ fontWeight: 700 }}>
                            {formatNumber(p.valorTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Total Descontos por Rubrica</th>
                        <th className="text-right">Referência</th>
                        <th className="text-right">Valor (R$)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumo.descontosGerais.map((d) => (
                        <tr key={d.codigo}>
                          <td>
                            <span className="mono" style={{ fontWeight: 700 }}>
                              {d.codigo}
                            </span>{" "}
                            - {d.descricao}
                          </td>
                          <td className="mono text-right">{formatNumber(d.referenciaTotal)}</td>
                          <td className="mono text-right" style={{ fontWeight: 700 }}>
                            {formatNumber(d.valorTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </div>
        )
      )}

      {/* Modal: Nova Competência */}
      <dialog
        ref={novaCompDialogRef}
        className="app-modal"
        aria-labelledby="nova-comp-title"
        style={{ maxWidth: "440px" }}
      >
        <form onSubmit={criarNovaCompetencia}>
          <div className="modal-header">
            <h2 id="nova-comp-title" style={{ fontSize: "1.08rem", fontWeight: 800 }}>
              Abrir Nova Competência Mensal
            </h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => novaCompDialogRef.current?.close()}
            >
              ✕
            </button>
          </div>
          <div className="modal-body">
            <p style={{ fontSize: "0.86rem", color: "#475569", marginBottom: "14px" }}>
              Ao abrir uma competência futura, o sistema calcula automaticamente parcelas seguintes
              de consignados, aniversários de Anuênio (+2%) e Progressões Funcionais previstas!
            </p>
            <div className="field">
              <label htmlFor="input-nova-comp">Mês / Ano da Competência</label>
              <input
                id="input-nova-comp"
                type="month"
                required
                value={novaCompInput}
                onChange={(e) => setNovaCompInput(e.target.value)}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => novaCompDialogRef.current?.close()}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              Abrir Competência
            </button>
          </div>
        </form>
      </dialog>

      {/* Modal: Holerite Oficial + Lançamentos Variáveis do Mês */}
      <dialog
        ref={editorDialogRef}
        className="app-modal"
        aria-labelledby="editor-holerite-title"
      >
        <div className="modal-header">
          <div>
            <h2 id="editor-holerite-title" style={{ fontSize: "1.12rem", fontWeight: 800 }}>
              {selectedHolerite?.nome} • Competência {formatCompetenciaBr(competencia)}
            </h2>
            <div style={{ fontSize: "0.8rem", color: "#64748b" }}>
              Matrícula {selectedHolerite?.matricula} • {selectedHolerite?.cargo} • Margem 30%:{" "}
              <span className="mono">
                Usado {formatCurrency(selectedHolerite?.margemConsignavelUsada || 0)} de{" "}
                {formatCurrency(selectedHolerite?.margemConsignavelLimite || 0)}
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            {selectedHolerite && (
              <Link
                href={`/imprimir?competencia=${competencia}&modo=holerites&emp=${selectedHolerite.employeeId}`}
                target="_blank"
                className="btn btn-secondary btn-sm"
              >
                🖨️ Imprimir A4
              </Link>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => editorDialogRef.current?.close()}
            >
              ✕ Fechar
            </button>
          </div>
        </div>

        <div className="modal-body">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))",
              gap: "22px",
              alignItems: "start",
            }}
          >
            {/* Coluna Esquerda: Formulário de Variáveis do Mês */}
            <form
              onSubmit={salvarLancamentoDoModal}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "16px",
                background: "#f8fafc",
                padding: "16px",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
              }}
            >
              <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "#0f172a" }}>
                ⚙️ Lançamentos e Ajustes da Competência
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="lanc-horas">Horas Trabalhadas (Ref. 180h)</label>
                  <span className="field-hint">30 dias = 180h (6h/dia p/ proporção)</span>
                  <input
                    id="lanc-horas"
                    type="number"
                    step="0.01"
                    min="0"
                    max="240"
                    value={editLanc.horasTrabalhadas}
                    onChange={(e) =>
                      setEditLanc({ ...editLanc, horasTrabalhadas: Number(e.target.value) })
                    }
                  />
                </div>

                {selectedHolerite?.regime === "ESTATUTARIO" && (
                  <>
                    <div className="field">
                      <label htmlFor="lanc-atas">Atas Comissão Art. 88 (0 a 7)</label>
                      <span className="field-hint">40 UPM por ata assinada</span>
                      <input
                        id="lanc-atas"
                        type="number"
                        min="0"
                        max="7"
                        value={editLanc.atasComissaoArt88}
                        onChange={(e) =>
                          setEditLanc({ ...editLanc, atasComissaoArt88: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="lanc-doenca">Auxílio-Doença Art. 118 (Horas)</label>
                      <span className="field-hint">Ex: 174h trab. + 6h licença = 180h</span>
                      <input
                        id="lanc-doenca"
                        type="number"
                        step="0.01"
                        min="0"
                        max="180"
                        value={editLanc.horasAuxilioDoencaArt118}
                        onChange={(e) =>
                          setEditLanc({
                            ...editLanc,
                            horasAuxilioDoencaArt118: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </>
                )}

                <div className="field">
                  <label htmlFor="lanc-copart">Despesas / Copart. Saúde (Cód. 190)</label>
                  <span className="field-hint">Desconto variável ASPMI no mês (R$)</span>
                  <input
                    id="lanc-copart"
                    type="number"
                    step="0.01"
                    min="0"
                    value={editLanc.despesasCoparticipacaoSaude}
                    onChange={(e) =>
                      setEditLanc({
                        ...editLanc,
                        despesasCoparticipacaoSaude: Number(e.target.value),
                      })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="lanc-diarias">Diárias Demonstrativas (1160/1161)</label>
                  <span className="field-hint">Lança provento e desconto espelhado</span>
                  <input
                    id="lanc-diarias"
                    type="number"
                    step="0.01"
                    min="0"
                    value={editLanc.diariasValor}
                    onChange={(e) =>
                      setEditLanc({ ...editLanc, diariasValor: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <details style={{ fontSize: "0.84rem" }}>
                <summary style={{ cursor: "pointer", fontWeight: 700, color: "#1d4ed8" }}>
                  Opções Avançadas no Mês (Múltiplo Vínculo / Override Manual INSS ou IRRF)
                </summary>
                <div className="form-grid" style={{ marginTop: "10px" }}>
                  <div className="field">
                    <label htmlFor="lanc-ext-inss">Base INSS Outro Vínculo no Mês (R$)</label>
                    <input
                      id="lanc-ext-inss"
                      type="number"
                      step="0.01"
                      placeholder="Automático da ficha"
                      value={editLanc.outroVinculoBaseInssMes ?? ""}
                      onChange={(e) =>
                        setEditLanc({
                          ...editLanc,
                          outroVinculoBaseInssMes:
                            e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="lanc-ext-irrf">Base IRRF Outro Vínculo no Mês (R$)</label>
                    <input
                      id="lanc-ext-irrf"
                      type="number"
                      step="0.01"
                      placeholder="Automático da ficha"
                      value={editLanc.outroVinculoBaseIrrfMes ?? ""}
                      onChange={(e) =>
                        setEditLanc({
                          ...editLanc,
                          outroVinculoBaseIrrfMes:
                            e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="lanc-over-prev">Override Manual INSS/IPESI (R$)</label>
                    <input
                      id="lanc-over-prev"
                      type="number"
                      step="0.01"
                      placeholder="Cálculo automático"
                      value={editLanc.inssOverrideManual ?? ""}
                      onChange={(e) =>
                        setEditLanc({
                          ...editLanc,
                          inssOverrideManual:
                            e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="lanc-over-irrf">Override Manual IRRF (R$)</label>
                    <input
                      id="lanc-over-irrf"
                      type="number"
                      step="0.01"
                      placeholder="Cálculo automático"
                      value={editLanc.irrfOverrideManual ?? ""}
                      onChange={(e) =>
                        setEditLanc({
                          ...editLanc,
                          irrfOverrideManual:
                            e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>
              </details>

              {/* Verbas Avulsas Manuais no Mês */}
              <div style={{ borderTop: "1px solid #cbd5e1", paddingTop: "12px" }}>
                <div style={{ fontWeight: 700, fontSize: "0.84rem", marginBottom: "8px" }}>
                  ➕ Verbas Avulsas / Pontuais neste Mês
                </div>
                {(editLanc.linhasManuais || []).length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "10px" }}>
                    {(editLanc.linhasManuais || []).map((lm, i) => (
                      <div
                        key={i}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          background: "#ffffff",
                          padding: "6px 10px",
                          borderRadius: "7px",
                          border: "1px solid #e2e8f0",
                          fontSize: "0.82rem",
                        }}
                      >
                        <span>
                          <strong>{lm.codigo}</strong> - {lm.descricao} ({lm.tipo}) •{" "}
                          <span className="mono">{formatCurrency(lm.valor)}</span>
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => removerLinhaManual(i)}
                        >
                          Remover
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: "grid", gridTemplateColumns: "75px 1fr 120px 110px", gap: "6px" }}>
                  <input
                    type="text"
                    placeholder="Cód"
                    value={novaLinhaCod}
                    onChange={(e) => setNovaLinhaCod(e.target.value)}
                    style={{ padding: "7px", borderRadius: "7px", border: "1px solid #cbd5e1" }}
                  />
                  <input
                    type="text"
                    placeholder="Descrição da verba"
                    value={novaLinhaDesc}
                    onChange={(e) => setNovaLinhaDesc(e.target.value)}
                    style={{ padding: "7px", borderRadius: "7px", border: "1px solid #cbd5e1" }}
                  />
                  <select
                    value={novaLinhaTipo}
                    onChange={(e) => setNovaLinhaTipo(e.target.value as "PROVENTO" | "DESCONTO")}
                    style={{ padding: "7px", borderRadius: "7px", border: "1px solid #cbd5e1" }}
                  >
                    <option value="PROVENTO">Provento (+)</option>
                    <option value="DESCONTO">Desconto (-)</option>
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Valor R$"
                    value={novaLinhaValor}
                    onChange={(e) => setNovaLinhaValor(e.target.value)}
                    style={{ padding: "7px", borderRadius: "7px", border: "1px solid #cbd5e1" }}
                  />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
                  <div style={{ display: "flex", gap: "12px" }}>
                    <label className="checkbox-row" style={{ fontSize: "0.78rem" }}>
                      <input
                        type="checkbox"
                        checked={novaLinhaPrev}
                        onChange={(e) => setNovaLinhaPrev(e.target.checked)}
                      />
                      Incide Previdência
                    </label>
                    <label className="checkbox-row" style={{ fontSize: "0.78rem" }}>
                      <input
                        type="checkbox"
                        checked={novaLinhaIrrf}
                        onChange={(e) => setNovaLinhaIrrf(e.target.checked)}
                      />
                      Incide IRRF
                    </label>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={adicionarLinhaManual}
                  >
                    + Incluir Verba
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || meta?.status === "FECHADA"}
                style={{ width: "100%" }}
              >
                {meta?.status === "FECHADA"
                  ? "Competência Fechada (Reabra para editar)"
                  : saving
                  ? "Recalculando..."
                  : "💾 Salvar Lançamentos e Recalcular Holerite"}
              </button>
            </form>

            {/* Coluna Direita: Espelho Oficial do Holerite */}
            <div>
              {selectedHolerite && <OfficialPayslipView holerite={selectedHolerite} />}
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
