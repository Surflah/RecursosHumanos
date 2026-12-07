"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  LinhaSimulacao13,
  ParametroIndividual13,
  RegimeFuncional,
  ResumoSimulacao13,
} from "@/core/types";
import { formatCurrency, formatDateBr } from "@/lib/formatters";

export default function DecimoTerceiroPage() {
  const [ano, setAno] = useState(2026);
  const [filtroRegime, setFiltroRegime] = useState<"TODOS" | RegimeFuncional>("TODOS");
  const [modoParcela, setModoParcela] = useState<"COMPLETO" | "ADIANTAMENTO_1A" | "FECHAMENTO_2A">(
    "COMPLETO"
  );
  const [busca, setBusca] = useState("");

  const [simulacao, setSimulacao] = useState<ResumoSimulacao13 | null>(null);
  const [parametrosMap, setParametrosMap] = useState<Record<string, ParametroIndividual13>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const modalRef = useRef<HTMLDialogElement>(null);
  const [selectedLinha, setSelectedLinha] = useState<LinhaSimulacao13 | null>(null);
  const [editParam, setEditParam] = useState<ParametroIndividual13>({
    employeeId: "",
    avosoverride: null,
    mesesFgNoAno: null,
    mediaVariaveisMensal: 0,
    adiantamento1aParcelaPago: null,
    incluirNaSimulacao: true,
  });

  async function carregar(anoAlvo = ano) {
    setLoading(true);
    try {
      const res = await fetch(`/api/decimo-terceiro?ano=${anoAlvo}`);
      const data = await res.json();
      if (res.ok) {
        setSimulacao(data.simulacao);
        setParametrosMap(data.parametrosMap || {});
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregar(ano);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ano]);

  const linhasFiltradas = useMemo(() => {
    if (!simulacao) return [];
    const q = busca.trim().toLowerCase();
    return simulacao.linhas.filter((l) => {
      if (filtroRegime !== "TODOS" && l.regime !== filtroRegime) return false;
      if (!q) return true;
      return (
        l.nome.toLowerCase().includes(q) ||
        l.matricula.toLowerCase().includes(q) ||
        l.cargo.toLowerCase().includes(q)
      );
    });
  }, [simulacao, filtroRegime, busca]);

  function abrirAjusteIndividual(linha: LinhaSimulacao13) {
    const salvo = parametrosMap[linha.employeeId];
    setSelectedLinha(linha);
    setEditParam({
      employeeId: linha.employeeId,
      avosoverride: salvo?.avosoverride ?? null,
      mesesFgNoAno: salvo?.mesesFgNoAno ?? null,
      mediaVariaveisMensal: salvo?.mediaVariaveisMensal ?? 0,
      adiantamento1aParcelaPago: salvo?.adiantamento1aParcelaPago ?? null,
      incluirNaSimulacao: salvo?.incluirNaSimulacao ?? true,
    });
    modalRef.current?.showModal();
  }

  async function salvarParametroIndividual(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/decimo-terceiro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ano, parametro: editParam }),
      });
      const data = await res.json();
      if (res.ok) {
        setSimulacao(data.simulacao);
        setParametrosMap(data.parametrosMap || {});
        modalRef.current?.close();
        setMsg(`Simulação de 13º atualizada para ${selectedLinha?.nome}!`);
      }
    } finally {
      setSaving(false);
    }
  }

  function exportarCsv13() {
    if (!simulacao) return;
    const header = [
      "Matricula",
      "Nome",
      "Regime",
      "Cargo",
      "Avos",
      "Bruto_13",
      "Adiantamento_1a_Parcela",
      "Previdencia_13",
      "IRRF_13",
      "Liquido_2a_Parcela",
      "Liquido_Total_13",
      "Encargo_Patronal_13",
    ];
    const rows = linhasFiltradas.map((l) => [
      l.matricula,
      `"${l.nome}"`,
      l.regime,
      `"${l.cargo}"`,
      `${l.avos}/12`,
      l.brutoIntegral13.toFixed(2),
      l.valor1aParcelaAdiantamento.toFixed(2),
      l.descontoPrevidencia13.toFixed(2),
      l.descontoIrrf13.toFixed(2),
      l.liquido2aParcela.toFixed(2),
      l.liquidoTotal13.toFixed(2),
      l.encargoPatronal13.toFixed(2),
    ]);
    const csv = "\uFEFF" + [header.join(";"), ...rows.map((r) => r.join(";"))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `simulacao-13-salario-${ano}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Simulador de 13º Salário • Exercício {ano}</h1>
          <p className="page-subtitle">
            Cálculo de Adiantamento (1ª Parcela — 50% s/ descontos) e Fechamento Anual (2ª Parcela
            c/ INSS/IPESI e IRRF exclusivo) para Servidores Efetivos e Comissionados (Arts. 69 a 72
            da LC nº 44/2014 — Vereadores e Estagiários não percebem 13º salário)
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <label htmlFor="sel-ano-13" style={{ fontSize: "0.84rem", fontWeight: 700 }}>
            Ano Base:
          </label>
          <select
            id="sel-ano-13"
            value={ano}
            onChange={(e) => setAno(Number(e.target.value))}
            style={{
              padding: "9px 12px",
              borderRadius: "9px",
              border: "1px solid #cbd5e1",
              fontWeight: 800,
              background: "#ffffff",
            }}
          >
            <option value={2026}>2026</option>
            <option value={2027}>2027</option>
            <option value={2028}>2028</option>
          </select>

          <button type="button" className="btn btn-secondary no-print" onClick={exportarCsv13}>
            ⬇️ Exportar CSV
          </button>
          <button
            type="button"
            className="btn btn-primary no-print"
            onClick={() => window.print()}
          >
            🖨️ Imprimir Simulação
          </button>
        </div>
      </header>

      {msg && (
        <div className="alert-banner alert-emerald no-print">
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{msg}</span>
            <button
              type="button"
              onClick={() => setMsg(null)}
              style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 800 }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {simulacao && (
        <section className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">1ª Parcela (Adiantamento 50%)</span>
            <span className="kpi-value" style={{ color: "#2563eb" }}>
              {formatCurrency(simulacao.total1aParcela)}
            </span>
            <span className="kpi-meta">Sem retenção de INSS/IPESI/IRRF no adiantamento</span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">2ª Parcela Líquida (Dezembro)</span>
            <span className="kpi-value" style={{ color: "#047857" }}>
              {formatCurrency(simulacao.totalLiquido2aParcela)}
            </span>
            <span className="kpi-meta">Saldo líquido a pagar até 15/12 (Art. 70)</span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Total Bruto 13º Salário</span>
            <span className="kpi-value" style={{ color: "#0f172a" }}>
              {formatCurrency(simulacao.totalBruto13)}
            </span>
            <span className="kpi-meta">
              {simulacao.totalFuncionarios} vínculos c/ direito (fração ≥ 15 dias = 1/12)
            </span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Descontos Exclusivos 13º</span>
            <span className="kpi-value" style={{ color: "#be123c" }}>
              {formatCurrency(simulacao.totalPrevidenciaServidor13 + simulacao.totalIrrf13)}
            </span>
            <span className="kpi-meta">
              Prev.: {formatCurrency(simulacao.totalPrevidenciaServidor13)} • IRRF:{" "}
              {formatCurrency(simulacao.totalIrrf13)}
            </span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Encargos Patronais 13º</span>
            <span className="kpi-value" style={{ color: "#b45309" }}>
              {formatCurrency(simulacao.totalEncargosPatronais13)}
            </span>
            <span className="kpi-meta">
              Custo Global Câmara: {formatCurrency(simulacao.custoGlobal13ComEncargos)}
            </span>
          </div>
        </section>
      )}

      <div className="tabs-bar no-print">
        <button
          type="button"
          className={`tab-btn ${modoParcela === "COMPLETO" ? "active" : ""}`}
          onClick={() => setModoParcela("COMPLETO")}
        >
          📊 Visão Completa (1ª Parcela + 2ª Parcela + Impostos)
        </button>
        <button
          type="button"
          className={`tab-btn ${modoParcela === "ADIANTAMENTO_1A" ? "active" : ""}`}
          onClick={() => setModoParcela("ADIANTAMENTO_1A")}
        >
          💵 Foco 1ª Parcela (Adiantamento 50%)
        </button>
        <button
          type="button"
          className={`tab-btn ${modoParcela === "FECHAMENTO_2A" ? "active" : ""}`}
          onClick={() => setModoParcela("FECHAMENTO_2A")}
        >
          🎄 Foco 2ª Parcela (Fechamento Dezembro)
        </button>
      </div>

      <section className="card">
        <div
          className="no-print"
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "16px",
          }}
        >
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {(
              [
                { v: "TODOS", l: "Todos (Efetivos + Comissionados)" },
                { v: "ESTATUTARIO", l: "Estatutários (Efetivos)" },
                { v: "COMISSIONADO", l: "Comissionados" },
              ] as const
            ).map((f) => (
              <button
                key={f.v}
                type="button"
                className={`btn btn-sm ${
                  filtroRegime === f.v ? "btn-primary" : "btn-secondary"
                }`}
                onClick={() => setFiltroRegime(f.v)}
              >
                {f.l}
              </button>
            ))}
          </div>

          <input
            type="search"
            placeholder="Filtrar servidor..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            style={{
              padding: "8px 13px",
              borderRadius: "9px",
              border: "1px solid #cbd5e1",
              minWidth: "240px",
            }}
          />
        </div>

        {loading ? (
          <div style={{ padding: "36px", textAlign: "center" }}>
            Calculando simulação do 13º salário de {ano}...
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabela de simulação do décimo terceiro salário"
            className="table-wrapper"
          >
            <table className="data-table stack-mobile">
              <thead>
                <tr>
                  <th>Servidor / Agente</th>
                  <th>Admissão</th>
                  <th>Avos</th>
                  <th className="text-right">Bruto 13º</th>
                  {(modoParcela === "COMPLETO" || modoParcela === "ADIANTAMENTO_1A") && (
                    <th className="text-right">1ª Parc. (Adiant.)</th>
                  )}
                  {(modoParcela === "COMPLETO" || modoParcela === "FECHAMENTO_2A") && (
                    <>
                      <th className="text-right">Prev. 13º</th>
                      <th className="text-right">IRRF 13º</th>
                      <th className="text-right">Líq. 2ª Parcela</th>
                    </>
                  )}
                  <th className="text-right no-print">Simular</th>
                </tr>
              </thead>
              <tbody>
                {linhasFiltradas.map((l) => (
                  <tr key={l.employeeId}>
                    <th>
                      <div style={{ fontWeight: 700 }}>{l.nome}</div>
                      <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                        {l.matricula} • {l.cargo}
                      </div>
                    </th>
                    <td data-label="Admissão" className="mono">
                      {formatDateBr(l.dataAdmissao)}
                    </td>
                    <td data-label="Avos" className="mono" style={{ fontWeight: 800 }}>
                      <span className="badge badge-blue">{l.avos}/12</span>
                    </td>
                    <td data-label="Bruto 13º" className="mono text-right" style={{ fontWeight: 700 }}>
                      {formatCurrency(l.brutoIntegral13)}
                    </td>
                    {(modoParcela === "COMPLETO" || modoParcela === "ADIANTAMENTO_1A") && (
                      <td
                        data-label="1ª Parcela"
                        className="mono text-right"
                        style={{ color: "#1d4ed8", fontWeight: 700 }}
                      >
                        {formatCurrency(l.valor1aParcelaAdiantamento)}
                      </td>
                    )}
                    {(modoParcela === "COMPLETO" || modoParcela === "FECHAMENTO_2A") && (
                      <>
                        <td
                          data-label="Previdência 13º"
                          className="mono text-right"
                          style={{ color: "#be123c" }}
                        >
                          {formatCurrency(l.descontoPrevidencia13)}
                        </td>
                        <td
                          data-label="IRRF 13º"
                          className="mono text-right"
                          style={{ color: "#be123c" }}
                        >
                          {formatCurrency(l.descontoIrrf13)}
                        </td>
                        <td
                          data-label="Líquido 2ª Parc."
                          className="mono text-right"
                          style={{ color: "#047857", fontWeight: 800 }}
                        >
                          {formatCurrency(l.liquido2aParcela)}
                        </td>
                      </>
                    )}
                    <td className="text-right no-print">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => abrirAjusteIndividual(l)}
                      >
                        Ajustar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal de Ajuste Individual da Simulação do 13º */}
      <dialog
        ref={modalRef}
        className="app-modal"
        aria-labelledby="modal-13-title"
        style={{ maxWidth: "580px" }}
      >
        <form onSubmit={salvarParametroIndividual}>
          <div className="modal-header">
            <div>
              <h2 id="modal-13-title" style={{ fontSize: "1.06rem", fontWeight: 800 }}>
                Ajustar Simulação 13º: {selectedLinha?.nome}
              </h2>
              <div style={{ fontSize: "0.78rem", color: "#64748b" }}>
                Simule parcela única (adiantamento = 0), avos proporcionais, FG proporcional ou
                média de variáveis
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => modalRef.current?.close()}
            >
              ✕
            </button>
          </div>

          <div className="modal-body">
            <div className="form-grid">
              <div className="field">
                <label htmlFor="p13-avos">Avos de Direito no Ano (1 a 12)</label>
                <span className="field-hint">Deixe vazio p/ automático pela admissão</span>
                <input
                  id="p13-avos"
                  type="number"
                  min="0"
                  max="12"
                  placeholder="Automático"
                  value={editParam.avosoverride ?? ""}
                  onChange={(e) =>
                    setEditParam({
                      ...editParam,
                      avosoverride: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="p13-fg">Meses Exercidos com FG no Ano (0 a 12)</label>
                <span className="field-hint">Art. 69 §3º LC 44/2014 (proporção FG)</span>
                <input
                  id="p13-fg"
                  type="number"
                  min="0"
                  max="12"
                  placeholder="Igual aos avos"
                  value={editParam.mesesFgNoAno ?? ""}
                  onChange={(e) =>
                    setEditParam({
                      ...editParam,
                      mesesFgNoAno: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="p13-var">Média Mensal de Verbas Variáveis (R$)</label>
                <span className="field-hint">Ex: média anual de atas Art. 88 / HE</span>
                <input
                  id="p13-var"
                  type="number"
                  step="0.01"
                  value={editParam.mediaVariaveisMensal || 0}
                  onChange={(e) =>
                    setEditParam({
                      ...editParam,
                      mediaVariaveisMensal: Number(e.target.value),
                    })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="p13-adi">Valor Já Adiantado na 1ª Parcela (R$)</label>
                <span className="field-hint">Vazio = 50% automático • Digite 0 p/ parcela única</span>
                <input
                  id="p13-adi"
                  type="number"
                  step="0.01"
                  placeholder="50% automático"
                  value={editParam.adiantamento1aParcelaPago ?? ""}
                  onChange={(e) =>
                    setEditParam({
                      ...editParam,
                      adiantamento1aParcelaPago:
                        e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => modalRef.current?.close()}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              💾 Aplicar na Simulação
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
