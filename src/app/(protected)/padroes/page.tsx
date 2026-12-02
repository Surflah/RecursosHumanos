"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Employee, NivelProgressao, PadraoVencimento } from "@/core/types";
import { formatCurrency } from "@/lib/formatters";
import { round2 } from "@/core/payroll-engine";

export default function PadroesPage() {
  const [padroes, setPadroes] = useState<PadraoVencimento[]>([]);
  const [niveis, setNiveis] = useState<NivelProgressao[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [padraoBaseCap, setPadraoBaseCap] = useState("7");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const [aba, setAba] = useState<"PADROES" | "MATRIZ_PROGRESSAO" | "REAJUSTE_RGA">("PADROES");

  // Modal de Edição / Novo Padrão
  const modalRef = useRef<HTMLDialogElement>(null);
  const [editPadrao, setEditPadrao] = useState<PadraoVencimento>({
    id: "",
    codigo: "",
    nome: "",
    categoria: "EFETIVO",
    valorBase: 0,
    cargaHorariaSemanalRef: 30,
    cargosVinculados: "",
    observacao: "",
  });

  // Simulador RGA
  const [rgaPct, setRgaPct] = useState("4.50");
  const [rgaIncluirFgs, setRgaIncluirFgs] = useState(true);
  const [rgaIncluirSubsidios, setRgaIncluirSubsidios] = useState(true);
  const [rgaIncluirAlim, setRgaIncluirAlim] = useState(false);

  async function carregar() {
    setLoading(true);
    try {
      const [resPad, resEmp] = await Promise.all([
        fetch("/api/padroes"),
        fetch("/api/employees"),
      ]);
      const dataPad = await resPad.json();
      const dataEmp = await resEmp.json();
      if (resPad.ok) {
        setPadroes(dataPad.padroes || []);
        setNiveis(dataPad.niveisProgressao || []);
        setPadraoBaseCap(dataPad.config?.capacitacaoPadraoBaseCodigo || "7");
      }
      if (resEmp.ok) {
        setEmployees(dataEmp.employees || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function abrirModalPadrao(p?: PadraoVencimento) {
    if (p) {
      setEditPadrao({ ...p });
    } else {
      setEditPadrao({
        id: "",
        codigo: "",
        nome: "",
        categoria: "EFETIVO",
        valorBase: 0,
        cargaHorariaSemanalRef: 30,
        cargosVinculados: "",
        observacao: "",
      });
    }
    modalRef.current?.showModal();
  }

  async function salvarPadrao(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/padroes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "salvar_padrao", padrao: editPadrao }),
      });
      const data = await res.json();
      if (res.ok) {
        setPadroes(data.padroes);
        modalRef.current?.close();
        setMsg({
          tipo: "ok",
          texto: `Padrão ${editPadrao.codigo} atualizado! Todos os vencimentos e adicionais vinculados já refletem o novo valor.`,
        });
      } else {
        setMsg({ tipo: "erro", texto: data.error || "Erro ao salvar padrão." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function salvarNiveisProgressao() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/padroes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "salvar_niveis_progressao", niveisProgressao: niveis }),
      });
      if (res.ok) {
        setMsg({
          tipo: "ok",
          texto: "Tabela de percentuais de Progressão Funcional (Anexo V) salva com sucesso!",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function aplicarRgaEmLote(e: React.FormEvent) {
    e.preventDefault();
    const pct = Number(rgaPct.replace(",", "."));
    if (!pct || isNaN(pct)) return;
    if (
      !window.confirm(
        `Confirma aplicar Revisão Geral Anual de ${pct}% sobre os padrões selecionados?`
      )
    ) {
      return;
    }

    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/padroes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "aplicar_reajuste_rga",
          percentual: pct,
          incluirFgs: rgaIncluirFgs,
          incluirSubsidios: rgaIncluirSubsidios,
          incluirAuxAlimentacao: rgaIncluirAlim,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPadroes(data.padroes);
        setMsg({
          tipo: "ok",
          texto: `Revisão Geral de ${pct}% aplicada com sucesso em toda a tabela salarial!`,
        });
        setAba("PADROES");
      }
    } finally {
      setSaving(false);
    }
  }

  const padroesEfetivos = useMemo(
    () => padroes.filter((p) => p.categoria === "EFETIVO"),
    [padroes]
  );

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Padrões de Vencimento &amp; Progressão na Carreira</h1>
          <p className="page-subtitle">
            Tabela oficial de Padrões (LC 76/2019 + LC 219/2026) e Matriz de Evolução Funcional dos
            Servidores Efetivos ao longo dos anos (Classes I a XV — Anexo V da Resolução 07/2014)
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={() => abrirModalPadrao()}>
          + Novo Padrão Salarial
        </button>
      </header>

      {msg && (
        <div className={`alert-banner ${msg.tipo === "ok" ? "alert-emerald" : "alert-rose"}`}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{msg.texto}</span>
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

      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn ${aba === "PADROES" ? "active" : ""}`}
          onClick={() => setAba("PADROES")}
        >
          📋 Tabela de Padrões (Efetivos, Comissionados e Subsídios)
        </button>
        <button
          type="button"
          className={`tab-btn ${aba === "MATRIZ_PROGRESSAO" ? "active" : ""}`}
          onClick={() => setAba("MATRIZ_PROGRESSAO")}
        >
          📈 Matriz Completa de Progressão por Anos (Classes I a XV)
        </button>
        <button
          type="button"
          className={`tab-btn ${aba === "REAJUSTE_RGA" ? "active" : ""}`}
          onClick={() => setAba("REAJUSTE_RGA")}
        >
          🚀 Simulador / Reajuste Geral Anual (RGA %)
        </button>
      </div>

      {loading ? (
        <div className="card" style={{ padding: "36px", textAlign: "center" }}>
          Carregando tabelas salariais...
        </div>
      ) : aba === "PADROES" ? (
        <section className="card">
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabela de padrões de vencimento"
            className="table-wrapper"
          >
            <table className="data-table stack-mobile">
              <thead>
                <tr>
                  <th>Padrão</th>
                  <th>Categoria</th>
                  <th>Cargos Vinculados</th>
                  <th>Carga Ref.</th>
                  <th className="text-right">Valor Base Inicial</th>
                  <th>Vínculos Ativos</th>
                  <th className="text-right">Ação</th>
                </tr>
              </thead>
              <tbody>
                {padroes.map((p) => {
                  const qtd = employees.filter(
                    (e) => e.ativo && e.padraoCodigo === p.codigo
                  ).length;
                  const isCapBase = p.codigo === padraoBaseCap;
                  return (
                    <tr key={p.id}>
                      <th>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span className="mono" style={{ fontWeight: 800 }}>
                            {p.codigo}
                          </span>
                          <span>{p.nome}</span>
                        </div>
                        {isCapBase && (
                          <span className="badge badge-amber" style={{ marginTop: "4px" }}>
                            ⭐ Base Legal de Capacitação &amp; Formação (Art. 22)
                          </span>
                        )}
                      </th>
                      <td data-label="Categoria">
                        <span
                          className={`badge ${
                            p.categoria === "EFETIVO"
                              ? "badge-blue"
                              : p.categoria === "COMISSIONADO"
                              ? "badge-amber"
                              : p.categoria === "POLITICO"
                              ? "badge-emerald"
                              : "badge-slate"
                          }`}
                        >
                          {p.categoria}
                        </span>
                      </td>
                      <td data-label="Cargos" style={{ fontSize: "0.83rem", maxWidth: "340px" }}>
                        {p.cargosVinculados}
                      </td>
                      <td data-label="Carga Ref." className="mono">
                        {p.cargaHorariaSemanalRef}h/sem
                      </td>
                      <td
                        data-label="Valor Base"
                        className="mono text-right"
                        style={{ fontWeight: 800, fontSize: "0.96rem", color: "#0f172a" }}
                      >
                        {formatCurrency(p.valorBase)}
                      </td>
                      <td data-label="Ocupantes" className="mono">
                        {qtd} ativo(s)
                      </td>
                      <td data-label="Ação" className="text-right">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => abrirModalPadrao(p)}
                        >
                          Editar Valor
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : aba === "MATRIZ_PROGRESSAO" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <section className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
                marginBottom: "14px",
              }}
            >
              <div>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 800 }}>
                  Matriz Salarial de Evolução Funcional (Anexo V — Classes I/B até XV/P)
                </h2>
                <p style={{ fontSize: "0.84rem", color: "#64748b" }}>
                  As células destacadas em azul mostram onde os atuais servidores efetivos da Câmara
                  estão posicionados hoje. Você pode editar os percentuais de qualquer classe na
                  coluna de percentual!
                </p>
              </div>
              <button
                type="button"
                className="btn btn-emerald"
                onClick={salvarNiveisProgressao}
                disabled={saving}
              >
                💾 Salvar Percentuais de Progressão
              </button>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Matriz de progressão salarial por padrão e classe"
              className="table-wrapper"
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nível / Classe</th>
                    <th>Interstício</th>
                    <th>% Acumulado</th>
                    {padroesEfetivos.map((p) => (
                      <th key={p.id} className="text-right">
                        Padrão {p.codigo}
                        {p.cargaHorariaSemanalRef === 10 ? " (30h=3x)" : ""}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {niveis.map((n, idx) => (
                    <tr key={n.nivel}>
                      <th>
                        <span className="mono" style={{ fontWeight: 800 }}>
                          {n.romano}
                        </span>{" "}
                        (Classe {n.classeLetra})
                      </th>
                      <td className="mono">{n.tempoAnos === 0 ? "Admissão" : `${n.tempoAnos} anos`}</td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <input
                            type="number"
                            step="0.01"
                            aria-label={`Percentual nível ${n.romano}`}
                            value={n.percentual}
                            onChange={(e) => {
                              const copia = [...niveis];
                              copia[idx] = { ...n, percentual: Number(e.target.value) };
                              setNiveis(copia);
                            }}
                            style={{
                              width: "84px",
                              padding: "5px 8px",
                              borderRadius: "6px",
                              border: "1px solid #cbd5e1",
                              fontFamily: "JetBrains Mono, monospace",
                            }}
                          />
                          <span>%</span>
                        </div>
                      </td>
                      {padroesEfetivos.map((p) => {
                        const mult = p.cargaHorariaSemanalRef === 10 ? 3 : 1;
                        const valor = round2(
                          round2(p.valorBase * (1 + n.percentual / 100)) * mult
                        );
                        const servidoresAqui = employees.filter(
                          (e) =>
                            e.ativo &&
                            e.regime === "ESTATUTARIO" &&
                            e.padraoCodigo === p.codigo &&
                            e.nivelProgressao === n.nivel
                        );

                        return (
                          <td
                            key={p.id}
                            className="mono text-right"
                            style={{
                              background:
                                servidoresAqui.length > 0 ? "#eff6ff" : undefined,
                              fontWeight: servidoresAqui.length > 0 ? 800 : 500,
                              color: servidoresAqui.length > 0 ? "#1d4ed8" : "#334155",
                            }}
                            title={
                              servidoresAqui.length > 0
                                ? `Servidores nesta classe: ${servidoresAqui
                                    .map((s) => s.nome)
                                    .join(", ")}`
                                : undefined
                            }
                          >
                            <div>{formatCurrency(valor)}</div>
                            {servidoresAqui.length > 0 && (
                              <div style={{ fontSize: "0.7rem" }}>
                                👤 {servidoresAqui.length} servidor(es)
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <section className="card">
          <h2 style={{ fontSize: "1.12rem", fontWeight: 800, marginBottom: "8px" }}>
            Revisão Geral Anual (RGA) — Simulador e Aplicação em Lote (Data-base Maio / Art. 222)
          </h2>
          <p style={{ fontSize: "0.86rem", color: "#475569", marginBottom: "18px" }}>
            Simule o impacto de qualquer índice de recomposição inflacionária ou reajuste legal e
            aplique com 1 clique sobre todos os Padrões (inclusive o Padrão 7, que atualiza
            automaticamente os adicionais de Capacitação e Formação!).
          </p>

          <form onSubmit={aplicarRgaEmLote} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div className="form-grid" style={{ alignItems: "end" }}>
              <div className="field">
                <label htmlFor="rga-pct">Percentual de Reajuste (%)</label>
                <input
                  id="rga-pct"
                  type="number"
                  step="0.01"
                  value={rgaPct}
                  onChange={(e) => setRgaPct(e.target.value)}
                />
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={rgaIncluirFgs}
                  onChange={(e) => setRgaIncluirFgs(e.target.checked)}
                />
                Reajustar também Funções Gratificadas (FG-01 a FG-03)
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={rgaIncluirSubsidios}
                  onChange={(e) => setRgaIncluirSubsidios(e.target.checked)}
                />
                Reajustar Subsídios dos Vereadores / Presidente
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={rgaIncluirAlim}
                  onChange={(e) => setRgaIncluirAlim(e.target.checked)}
                />
                Reajustar Auxílio Alimentação
              </label>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Padrão</th>
                    <th className="text-right">Valor Atual</th>
                    <th className="text-right">Valor Simulado (+{rgaPct || 0}%)</th>
                    <th className="text-right">Diferença Mensal Base</th>
                  </tr>
                </thead>
                <tbody>
                  {padroes
                    .filter((p) => p.categoria !== "ESTAGIO")
                    .map((p) => {
                      const pct = Number(rgaPct.replace(",", ".")) || 0;
                      const aplica = p.categoria !== "POLITICO" || rgaIncluirSubsidios;
                      const novo = aplica ? round2(p.valorBase * (1 + pct / 100)) : p.valorBase;
                      return (
                        <tr key={p.id}>
                          <td>
                            <strong>{p.codigo}</strong> — {p.nome}
                          </td>
                          <td className="mono text-right">{formatCurrency(p.valorBase)}</td>
                          <td
                            className="mono text-right"
                            style={{ fontWeight: 800, color: "#047857" }}
                          >
                            {formatCurrency(novo)}
                          </td>
                          <td className="mono text-right">
                            +{formatCurrency(round2(novo - p.valorBase))}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                🚀 Aplicar Reajuste Oficial na Tabela de Padrões
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Modal de Edição de Padrão */}
      <dialog
        ref={modalRef}
        className="app-modal"
        aria-labelledby="modal-padrao-title"
        style={{ maxWidth: "580px" }}
      >
        <form onSubmit={salvarPadrao}>
          <div className="modal-header">
            <h2 id="modal-padrao-title" style={{ fontSize: "1.08rem", fontWeight: 800 }}>
              {editPadrao.id ? `Editar Padrão ${editPadrao.codigo}` : "Novo Padrão de Vencimento"}
            </h2>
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
                <label htmlFor="pad-cod">Código do Padrão</label>
                <input
                  id="pad-cod"
                  type="text"
                  required
                  placeholder="Ex: 7, 9, SUB_VER"
                  value={editPadrao.codigo}
                  onChange={(e) => setEditPadrao({ ...editPadrao, codigo: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="pad-cat">Categoria</label>
                <select
                  id="pad-cat"
                  value={editPadrao.categoria}
                  onChange={(e) =>
                    setEditPadrao({
                      ...editPadrao,
                      categoria: e.target.value as PadraoVencimento["categoria"],
                    })
                  }
                >
                  <option value="EFETIVO">Quadro Efetivo (com Progressão I–XV)</option>
                  <option value="COMISSIONADO">Cargo em Comissão</option>
                  <option value="POLITICO">Subsídio Agente Político</option>
                  <option value="ESTAGIO">Bolsa Estágio</option>
                </select>
              </div>

              <div className="field" style={{ gridColumn: "span 2" }}>
                <label htmlFor="pad-nome">Título / Identificação</label>
                <input
                  id="pad-nome"
                  type="text"
                  required
                  value={editPadrao.nome}
                  onChange={(e) => setEditPadrao({ ...editPadrao, nome: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="pad-val">Valor Base (R$)</label>
                <input
                  id="pad-val"
                  type="number"
                  step="0.01"
                  required
                  value={editPadrao.valorBase}
                  onChange={(e) =>
                    setEditPadrao({ ...editPadrao, valorBase: Number(e.target.value) })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="pad-ch">Carga Horária Semanal de Referência</label>
                <input
                  id="pad-ch"
                  type="number"
                  min="1"
                  max="44"
                  value={editPadrao.cargaHorariaSemanalRef}
                  onChange={(e) =>
                    setEditPadrao({
                      ...editPadrao,
                      cargaHorariaSemanalRef: Number(e.target.value),
                    })
                  }
                />
              </div>

              <div className="field" style={{ gridColumn: "span 2" }}>
                <label htmlFor="pad-cargos">Cargos Vinculados</label>
                <input
                  id="pad-cargos"
                  type="text"
                  value={editPadrao.cargosVinculados}
                  onChange={(e) =>
                    setEditPadrao({ ...editPadrao, cargosVinculados: e.target.value })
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
              💾 Salvar Padrão
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
