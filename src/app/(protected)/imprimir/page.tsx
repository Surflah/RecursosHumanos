"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ResultadoHolerite, ResumoGeralFolha } from "@/core/types";
import { OfficialPayslipView } from "@/components/OfficialPayslipView";
import { formatCompetenciaBr, formatCurrency, formatNumber } from "@/lib/formatters";

function ImprimirContent() {
  const searchParams = useSearchParams();
  const competencia = searchParams.get("competencia") || "2026-11";
  const modo = searchParams.get("modo") || "holerites";
  const empFiltro = searchParams.get("emp") || "";

  const [holerites, setHolerites] = useState<ResultadoHolerite[]>([]);
  const [resumo, setResumo] = useState<ResumoGeralFolha | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/folha?competencia=${encodeURIComponent(competencia)}`)
      .then((r) => r.json())
      .then((data) => {
        const lista: ResultadoHolerite[] = data.holerites || [];
        setHolerites(empFiltro ? lista.filter((h) => h.employeeId === empFiltro) : lista);
        setResumo(data.resumo || null);
      })
      .finally(() => setLoading(false));
  }, [competencia, empFiltro]);

  if (loading) {
    return <div style={{ padding: "32px", textAlign: "center" }}>Preparando documento para impressão...</div>;
  }

  return (
    <div>
      <div
        className="no-print card"
        style={{
          marginBottom: "20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <strong>
            Visualização Oficial de Impressão / PDF • Competência{" "}
            {formatCompetenciaBr(competencia)}
          </strong>
          <div style={{ fontSize: "0.82rem", color: "#64748b" }}>
            Clique em &ldquo;Imprimir / Salvar PDF&rdquo; e escolha &ldquo;Salvar como PDF&rdquo; no navegador.
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          🖨️ Imprimir / Salvar PDF Agora
        </button>
      </div>

      {modo === "holerites" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          {holerites.map((h, idx) => (
            <div
              key={h.employeeId}
              className={idx < holerites.length - 1 ? "print-page-break" : ""}
            >
              <OfficialPayslipView holerite={h} />
            </div>
          ))}
        </div>
      ) : (
        resumo && (
          <div className="payslip-sheet" style={{ padding: "24px" }}>
            <header className="payslip-top">
              <img src="/brasao-camara.png" alt="Brasão de Itapoá" />
              <div style={{ fontWeight: 800, fontSize: "15px", marginTop: "4px" }}>
                CAMARA MUNICIPAL DE VEREADORES DE ITAPOA
              </div>
              <div style={{ fontWeight: 700, fontSize: "13px" }}>
                Relatório Resumo Geral Analítico — Período Folha:{" "}
                {formatCompetenciaBr(competencia)}
              </div>
            </header>

            {resumo.porRegime.map((reg) => (
              <section key={reg.regime} style={{ marginBottom: "22px" }}>
                <div
                  style={{
                    background: "#e2e8f0",
                    padding: "6px 10px",
                    fontWeight: 800,
                    marginBottom: "8px",
                  }}
                >
                  Regime: {reg.regimeLabel} ({reg.quantidadeFuncionarios} vínculo[s])
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <table className="payslip-table">
                    <thead>
                      <tr>
                        <th>Verba Provento</th>
                        <th style={{ textAlign: "right" }}>Ref.</th>
                        <th style={{ textAlign: "right", borderRight: "none" }}>Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reg.proventosAgrupados.map((p) => (
                        <tr key={p.codigo}>
                          <td>
                            {p.codigo} - {p.descricao}
                          </td>
                          <td className="mono" style={{ textAlign: "right" }}>
                            {formatNumber(p.referenciaTotal)}
                          </td>
                          <td
                            className="mono"
                            style={{ textAlign: "right", borderRight: "none" }}
                          >
                            {formatNumber(p.valorTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <table className="payslip-table">
                    <thead>
                      <tr>
                        <th>Verba Desconto</th>
                        <th style={{ textAlign: "right" }}>Ref.</th>
                        <th style={{ textAlign: "right", borderRight: "none" }}>Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reg.descontosAgrupados.map((d) => (
                        <tr key={d.codigo}>
                          <td>
                            {d.codigo} - {d.descricao}
                          </td>
                          <td className="mono" style={{ textAlign: "right" }}>
                            {formatNumber(d.referenciaTotal)}
                          </td>
                          <td
                            className="mono"
                            style={{ textAlign: "right", borderRight: "none" }}
                          >
                            {formatNumber(d.valorTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div
                  style={{
                    marginTop: "6px",
                    padding: "6px 10px",
                    background: "#f8fafc",
                    border: "1px solid #334155",
                    display: "flex",
                    justifyContent: "space-between",
                    fontWeight: 700,
                  }}
                >
                  <span>Proventos: {formatCurrency(reg.totalProventos)}</span>
                  <span>Descontos: {formatCurrency(reg.totalDescontos)}</span>
                  <span>Líquido: {formatCurrency(reg.totalLiquido)}</span>
                  <span>Encargos ({reg.encargos.tipo}): {formatCurrency(reg.encargos.totalEncargos)}</span>
                </div>
              </section>
            ))}

            <section style={{ borderTop: "2px solid #0f172a", paddingTop: "14px" }}>
              <div style={{ fontWeight: 800, fontSize: "14px", marginBottom: "8px" }}>
                CONSOLIDAÇÃO GERAL ({resumo.totalFuncionarios} vínculos)
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontWeight: 700 }}>
                <div>Total Proventos: {formatCurrency(resumo.totalProventos)}</div>
                <div>Total Descontos: {formatCurrency(resumo.totalDescontos)}</div>
                <div>Total Líquido Servidores: {formatCurrency(resumo.totalLiquido)}</div>
                <div>Total Encargos Patronais: {formatCurrency(resumo.totalEncargosPatronais)}</div>
                <div>Total Geral Bruto c/ Encargos: {formatCurrency(resumo.totalGeralBrutoComEncargos)}</div>
                <div>Total Geral Líquido c/ Encargos: {formatCurrency(resumo.totalGeralLiquidoComEncargos)}</div>
              </div>
            </section>
          </div>
        )
      )}
    </div>
  );
}

export default function ImprimirPage() {
  return (
    <Suspense fallback={<div style={{ padding: "32px" }}>Carregando impressão...</div>}>
      <ImprimirContent />
    </Suspense>
  );
}
