"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Employee,
  ItemRequerimentoCat,
  ModoReflexoFeriasParecer,
  ParametrosOrcamentariosParecer,
  ProcessoParecerCat,
  SituacaoJulgamentoCat,
  TipoSolicitacaoCat,
} from "@/core/types";
import { PayrollContextTables } from "@/core/payroll-engine";
import {
  calcularParecerContabilCat,
  estimarCursosFormacaoAcumulados,
  obterCatalogoTiposCat,
  obterPercentualAtualDoServidorPorTipo,
} from "@/core/parecer-cat-engine";
import { criarNovoProcessoCatPadrao } from "@/core/parecer-cat-seed";
import { ParecerContabilDocumentView } from "@/components/ParecerContabilDocumentView";
import { formatCurrency, formatNumber } from "@/lib/formatters";

type AbaParecer = "deferimentos" | "orcamento" | "documento";

export default function ParecerContabilPage() {
  const [aba, setAba] = useState<AbaParecer>("deferimentos");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [tables, setTables] = useState<PayrollContextTables | null>(null);
  const [processos, setProcessos] = useState<ProcessoParecerCat[]>([]);
  const [processoAtivo, setProcessoAtivo] = useState<ProcessoParecerCat | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [exibirQuadroNominalAnexoI, setExibirQuadroNominalAnexoI] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  // Modal 1: Adicionar / Editar Requerimento de Servidor
  const itemDialogRef = useRef<HTMLDialogElement | null>(null);
  const [itemEdit, setItemEdit] = useState<ItemRequerimentoCat | null>(null);

  // Modal 2: Criar Novo Processo Anual (Próximos Exercícios)
  const novoProcDialogRef = useRef<HTMLDialogElement | null>(null);
  const [novoAnoProcesso, setNovoAnoProcesso] = useState<number>(2027);

  async function carregarDados() {
    setLoading(true);
    try {
      const res = await fetch("/api/parecer-contabil");
      const json = await res.json();
      if (res.ok) {
        const procs: ProcessoParecerCat[] = json.processos || [];
        setEmployees(json.employees || []);
        setTables(json.tables || null);
        setProcessos(procs);
        if (procs.length > 0) {
          setProcessoAtivo(procs[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregarDados();
  }, []);

  const catalogo = useMemo(
    () => (tables ? obterCatalogoTiposCat(tables.config) : null),
    [tables]
  );

  const resultado = useMemo(() => {
    if (!processoAtivo || !tables) return null;
    return calcularParecerContabilCat(processoAtivo, employees, tables);
  }, [processoAtivo, employees, tables]);

  function atualizarParametro<K extends keyof ParametrosOrcamentariosParecer>(
    campo: K,
    valor: ParametrosOrcamentariosParecer[K]
  ) {
    if (!processoAtivo) return;
    setProcessoAtivo({
      ...processoAtivo,
      parametros: {
        ...processoAtivo.parametros,
        [campo]: valor,
      },
    });
    setDirty(true);
  }

  function alterarSituacaoInline(itemId: string, novaSituacao: SituacaoJulgamentoCat) {
    if (!processoAtivo) return;
    setProcessoAtivo({
      ...processoAtivo,
      itens: processoAtivo.itens.map((it) =>
        it.id === itemId ? { ...it, situacao: novaSituacao } : it
      ),
    });
    setDirty(true);
  }

  function abrirModalNovoRequerimento(empIdPre?: string, tipoPre?: TipoSolicitacaoCat) {
    if (!catalogo || employees.length === 0) return;
    const empId = empIdPre || employees[0].id;
    const tp: TipoSolicitacaoCat = tipoPre || "CAPACITACAO";
    const meta = catalogo[tp];
    setItemEdit({
      id: "",
      employeeId: empId,
      tipo: tp,
      percentualSolicitado: meta.percentualPadrao,
      cargaHoraria: tp === "CAPACITACAO" ? 80 : tp === "POS_GRADUACAO" ? 360 : 0,
      cursosDescricao: "",
      referenciaAtaProtocolo: `Edital CAT/${processoAtivo?.anoProcesso || 2026}`,
      situacao: "DEFERIDO",
      observacaoComissao: "Deferido pela Comissão de Avaliação de Titulação.",
      overridePercentualAtual: null,
    });
    itemDialogRef.current?.showModal();
  }

  function abrirModalEditarRequerimento(item: ItemRequerimentoCat) {
    setItemEdit({ ...item });
    itemDialogRef.current?.showModal();
  }

  function salvarItemNoProcesso(e: React.FormEvent) {
    e.preventDefault();
    if (!processoAtivo || !itemEdit) return;

    const idFinal =
      itemEdit.id ||
      `cat-${processoAtivo.anoProcesso}-${itemEdit.employeeId}-${Date.now().toString(36)}`;
    const normalizado: ItemRequerimentoCat = { ...itemEdit, id: idFinal };

    const jaExiste = processoAtivo.itens.some((x) => x.id === idFinal);
    const novosItens = jaExiste
      ? processoAtivo.itens.map((x) => (x.id === idFinal ? normalizado : x))
      : [...processoAtivo.itens, normalizado];

    setProcessoAtivo({
      ...processoAtivo,
      itens: novosItens,
    });
    setDirty(true);
    itemDialogRef.current?.close();
  }

  function removerItemDoProcesso(itemId: string) {
    if (!processoAtivo) return;
    if (!window.confirm("Remover este requerimento da lista do processo?")) return;
    setProcessoAtivo({
      ...processoAtivo,
      itens: processoAtivo.itens.filter((x) => x.id !== itemId),
    });
    setDirty(true);
  }

  async function salvarProcessoNoBanco(procParaSalvar?: ProcessoParecerCat) {
    const alvo = procParaSalvar || processoAtivo;
    if (!alvo) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/parecer-contabil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "salvar_processo",
          processo: alvo,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao salvar parecer.");
      setProcessos(json.processos || []);
      if (json.processo) setProcessoAtivo(json.processo);
      setDirty(false);
      setFeedback({
        tipo: "ok",
        texto: `Processo "${alvo.titulo}" e parâmetros do Parecer Contábil nº ${alvo.parametros.numeroParecer} salvos com sucesso!`,
      });
    } catch (err) {
      setFeedback({
        tipo: "erro",
        texto: err instanceof Error ? err.message : "Erro ao salvar processo.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function criarNovoExercicio(e: React.FormEvent) {
    e.preventDefault();
    const novo = criarNovoProcessoCatPadrao(
      novoAnoProcesso,
      processoAtivo || undefined
    );
    novoProcDialogRef.current?.close();
    await salvarProcessoNoBanco(novo);
    setAba("deferimentos");
  }

  async function restaurarAtas2026Oficiais() {
    if (
      !window.confirm(
        "Deseja restaurar os requerimentos e parâmetros originais das Atas nº 04, 05 e 06/2026?"
      )
    ) {
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/parecer-contabil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "restaurar_atas_2026" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao restaurar atas.");
      setProcessos(json.processos || []);
      if (json.processo) setProcessoAtivo(json.processo);
      setDirty(false);
      setFeedback({
        tipo: "ok",
        texto: "Dados originais das Atas nº 04, 05 e 06/2026 restaurados com sucesso!",
      });
    } catch (err) {
      setFeedback({
        tipo: "erro",
        texto: err instanceof Error ? err.message : "Erro ao restaurar.",
      });
    } finally {
      setSaving(false);
    }
  }

  function handleEmitirPdf() {
    if (!processoAtivo) return;
    if (aba !== "documento") {
      setAba("documento");
      setTimeout(() => {
        dispararPrintComTitulo();
      }, 150);
    } else {
      dispararPrintComTitulo();
    }
  }

  function dispararPrintComTitulo() {
    if (!processoAtivo) return;
    const prevTitle = document.title;
    const numSlug = processoAtivo.parametros.numeroParecer.replace(/[^a-zA-Z0-9]+/g, "_");
    document.title = `Parecer_Contabil_${numSlug}_Titulacoes_${processoAtivo.parametros.anoImpacto1}`;
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 600);
  }

  if (loading || !processoAtivo || !resultado || !catalogo) {
    return (
      <div className="card">
        <div className="card-body">
          Carregando Parecer Contábil Legislativo e Atas da Comissão de Avaliação de Titulação...
        </div>
      </div>
    );
  }

  const { parametros } = processoAtivo;
  const corDuodecimo = resultado.dentroLimiteDuodecimo70 ? "var(--emerald-600)" : "var(--rose-600)";
  const corLrf =
    resultado.statusFiscalLrf === "REGULAR"
      ? "var(--emerald-600)"
      : resultado.statusFiscalLrf === "EXCEDIDO"
      ? "var(--rose-600)"
      : "var(--amber-600)";

  return (
    <div>
      {/* CABEÇALHO E SELETOR DE PROCESSO ANUAL (OCULTO NO PDF) */}
      <header className="page-header no-print">
        <div>
          <h1 className="page-title">
            ⚖️ Parecer Contábil &amp; Financeiro — Capacitação e Titulação (LRF / CAT)
          </h1>
          <p className="page-subtitle">
            Gestão dos deferimentos por servidor efetivo (Capacitação +2%/ano sem teto acumulado — Art. 23;
            Formações Acadêmicas com limites estritos de cursos/percentual — Art. 22 §4º da Res. 07/2014),
            cálculo trienal LRF (Arts. 16–20 e CRFB Art. 29-A) e emissão do Parecer Oficial em PDF.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <select
            aria-label="Selecionar Processo / Exercício CAT"
            value={processoAtivo.id}
            onChange={(e) => {
              const found = processos.find((p) => p.id === e.target.value);
              if (found) {
                setProcessoAtivo(found);
                setDirty(false);
              }
            }}
            style={{
              padding: "9px 12px",
              borderRadius: "9px",
              border: "1px solid var(--border-strong)",
              fontWeight: 700,
              background: "#ffffff",
              fontSize: "0.86rem",
            }}
          >
            {processos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.titulo}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              const maiorAno = Math.max(...processos.map((p) => p.anoProcesso), 2026);
              setNovoAnoProcesso(maiorAno + 1);
              novoProcDialogRef.current?.showModal();
            }}
          >
            ➕ Novo Exercício
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => salvarProcessoNoBanco()}
            disabled={saving}
          >
            {saving ? "⏳ Salvando..." : dirty ? "💾 Salvar Alterações *" : "💾 Salvar Processo"}
          </button>

          <button
            type="button"
            className="btn btn-emerald"
            onClick={handleEmitirPdf}
          >
            🖨️ Emitir Parecer PDF (A4)
          </button>
        </div>
      </header>

      {feedback && (
        <div
          className={`alert-banner no-print ${
            feedback.tipo === "ok" ? "alert-emerald" : "alert-rose"
          }`}
          role="status"
        >
          <strong>{feedback.tipo === "ok" ? "✅ Sucesso:" : "❌ Atenção:"}</strong> {feedback.texto}
        </div>
      )}

      {!resultado.parecerFavoravel && (
        <div className="alert-banner alert-rose no-print" role="alert">
          <strong>🚨 Limite Constitucional ou Fiscal Excedido!</strong>{" "}
          Verifique na aba &ldquo;Dados Orçamentários Externos&rdquo; os valores informados para o
          Duodécimo (máx. 70% — atual {formatNumber(resultado.impactoDuodecimoAno1Pct)}%) e para a
          Receita Corrente Líquida do Município (máx. 6% — atual{" "}
          {formatNumber(resultado.impactoRclAno1Pct)}%).
        </div>
      )}

      {/* KPIs E MEDIDORES DE LIMITE FISCAL (OCULTOS NO PDF) */}
      <div className="kpi-grid no-print">
        <div className="kpi-card">
          <div className="kpi-label">Impacto Anualizado CAT ({resultado.ano1})</div>
          <div className="kpi-value" style={{ color: "var(--brand-700)" }}>
            {formatCurrency(resultado.impactoAnualCatFolha)}
          </div>
          <div className="kpi-meta">
            +{formatNumber(resultado.pctImpactoCatSobreFolhaAnoBase)}% s/ folha {parametros.anoBaseRealizado} •{" "}
            {resultado.qtdComImpactoFinanceiroNovo} acréscimo(s)
            {resultado.qtdLimitadosPeloTetoLegal > 0
              ? ` + ${resultado.qtdLimitadosPeloTetoLegal} no limite de formação`
              : ` • ${resultado.qtdReservaDireitoFuturo} reserva(s) futura(s)`}
          </div>
        </div>

        <div className="kpi-card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <label htmlFor="meter-duodecimo" className="kpi-label">
              Limite Duodécimo (Máx. 70%)
            </label>
            <span
              className={`badge ${
                resultado.dentroLimiteDuodecimo70 ? "badge-emerald" : "badge-rose"
              }`}
            >
              Art. 29-A CRFB
            </span>
          </div>
          <div className="kpi-value" style={{ color: corDuodecimo }}>
            {formatNumber(resultado.impactoDuodecimoAno1Pct)}%
          </div>
          <progress
            id="meter-duodecimo"
            className="fiscal-progress"
            max={70}
            value={Math.min(70, resultado.impactoDuodecimoAno1Pct)}
            style={
              {
                "--progress-bar-fill": corDuodecimo,
              } as React.CSSProperties
            }
          />
          <div className="kpi-meta">
            Margem p/ 70%:{" "}
            <strong className="mono">
              {formatCurrency(resultado.margemDisponivelDuodecimoAno1)}
            </strong>
          </div>
        </div>

        <div className="kpi-card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <label htmlFor="meter-lrf" className="kpi-label">
              Limite LRF / RCL (Máx. 6,00%)
            </label>
            <span
              className={`badge ${
                resultado.dentroLimiteLrf6 ? "badge-emerald" : "badge-rose"
              }`}
            >
              Art. 20, III, &ldquo;a&rdquo;
            </span>
          </div>
          <div className="kpi-value" style={{ color: corLrf }}>
            {formatNumber(resultado.impactoRclAno1Pct)}%
          </div>
          <progress
            id="meter-lrf"
            className="fiscal-progress"
            max={6}
            value={Math.min(6, resultado.impactoRclAno1Pct)}
            style={
              {
                "--progress-bar-fill": corLrf,
              } as React.CSSProperties
            }
          />
          <div className="kpi-meta">
            Prudencial 5,70% • Margem p/ 6%:{" "}
            <strong className="mono">{formatCurrency(resultado.margemDisponivelRcl6Ano1)}</strong>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Conclusão Técnica do Parecer</div>
          <div
            className="kpi-value"
            style={{
              color: resultado.parecerFavoravel ? "var(--emerald-700)" : "var(--rose-700)",
              fontSize: "1.18rem",
            }}
          >
            {resultado.parecerFavoravel ? "✅ FAVORÁVEL" : "🚨 EXCEDE LIMITE"}
          </div>
          <div className="kpi-meta">
            Base Padrão 7:{" "}
            <strong className="mono">{formatCurrency(resultado.valorPadrao7Base)}</strong> •{" "}
            {resultado.qtdDeferidos} deferido(s) / {resultado.qtdEmDiligencia} diligência
          </div>
        </div>
      </div>

      {/* BARRA DE ABAS */}
      <div className="tabs-bar no-print" role="tablist" aria-label="Etapas do Parecer Contábil">
        <button
          type="button"
          role="tab"
          id="tab-cat-def"
          aria-selected={aba === "deferimentos"}
          className={`tab-btn ${aba === "deferimentos" ? "active" : ""}`}
          onClick={() => setAba("deferimentos")}
        >
          🎓 1. Deferimentos por Servidor — Atas CAT ({processoAtivo.itens.length})
        </button>
        <button
          type="button"
          role="tab"
          id="tab-cat-orc"
          aria-selected={aba === "orcamento"}
          className={`tab-btn ${aba === "orcamento" ? "active" : ""}`}
          onClick={() => setAba("orcamento")}
        >
          📊 2. Dados Orçamentários Externos &amp; Limites (LRF / Duodécimo)
        </button>
        <button
          type="button"
          role="tab"
          id="tab-cat-doc"
          aria-selected={aba === "documento"}
          className={`tab-btn ${aba === "documento" ? "active" : ""}`}
          onClick={() => setAba("documento")}
        >
          📄 3. Parecer Contábil &amp; Anexos I, II e III (PDF A4)
        </button>
      </div>

      {/* =====================================================================
          ABA 1: REQUERIMENTOS & DEFERIMENTOS POR SERVIDOR (ATAS CAT)
         ===================================================================== */}
      <div role="tabpanel" aria-labelledby="tab-cat-def" hidden={aba !== "deferimentos"} className="no-print">
        {aba === "deferimentos" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title" id="tabela-cat-servidores-title">
                    📋 Requerimentos Avaliados pela Comissão de Titulação — {processoAtivo.titulo}
                  </h2>
                  <p className="card-subtitle">
                    Altere a situação de qualquer requerimento (&ldquo;Deferido&rdquo;, &ldquo;Em Diligência&rdquo; ou &ldquo;Indeferido&rdquo;) para recalcular instantaneamente o impacto. O motor respeita todos os limites das Formações Acadêmicas (Art. 22, § 4º, I a V: máx. 1, 2 ou 3 cursos conforme a classe e máx. 1 Especialização/ano) e a regra do Adicional de Capacitação (+2%/ano por mín. 80h, sem teto acumulado na carreira — Art. 23).
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <label className="checkbox-row" style={{ marginRight: "6px" }}>
                    <input
                      type="checkbox"
                      checked={parametros.incluirEmDiligenciaNaEstimativa}
                      onChange={(e) =>
                        atualizarParametro("incluirEmDiligenciaNaEstimativa", e.target.checked)
                      }
                    />
                    Simular incluindo itens &ldquo;Em Diligência&rdquo; ({resultado.qtdEmDiligencia})
                  </label>

                  {processoAtivo.id === "cat-2026-2027" && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={restaurarAtas2026Oficiais}
                    >
                      ↺ Restaurar Atas 04–06/2026
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => abrirModalNovoRequerimento()}
                  >
                    ➕ Adicionar Requerimento
                  </button>
                </div>
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-labelledby="tabela-cat-servidores-title"
                className="table-wrapper"
              >
                <table className="data-table stack-mobile">
                  <thead>
                    <tr>
                      <th scope="col">Servidor Efetivo</th>
                      <th scope="col">Adicional / Cursos Avaliados</th>
                      <th scope="col">Atual → Novo (Teto Legal)</th>
                      <th scope="col">Deliberação (Editável)</th>
                      <th scope="col" className="text-right">Impacto Mensal</th>
                      <th scope="col" className="text-right">Anualizado ({resultado.ano1})</th>
                      <th scope="col" className="text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.linhasItens.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          style={{ textAlign: "center", padding: "26px", color: "var(--ink-500)" }}
                        >
                          Nenhum requerimento lançado neste processo ainda. Use o quadro de servidores
                          abaixo ou clique em &ldquo;➕ Adicionar Requerimento&rdquo; para selecionar os
                          deferimentos do exercício.
                        </td>
                      </tr>
                    ) : (
                      resultado.linhasItens.map((linha) => (
                        <tr key={linha.item.id}>
                          <th scope="row">
                            <div style={{ fontWeight: 800 }}>{linha.nomeServidor}</div>
                            <div
                              style={{
                                fontSize: "0.75rem",
                                color: "var(--ink-500)",
                                fontWeight: 500,
                              }}
                            >
                              <span className="mono">{linha.matricula}</span> • {linha.cargoServidor}
                            </div>
                          </th>

                          <td data-label="Adicional / Cursos" style={{ maxWidth: "330px" }}>
                            <div style={{ fontWeight: 700, color: "var(--brand-700)" }}>
                              {linha.tipoLabel}
                              {linha.item.cargaHoraria > 0 ? ` • ${linha.item.cargaHoraria}h` : ""}
                            </div>
                            <div
                              style={{
                                fontSize: "0.78rem",
                                color: "var(--ink-700)",
                                marginTop: "2px",
                                lineHeight: 1.38,
                              }}
                            >
                              {linha.item.cursosDescricao}
                            </div>
                            <div
                              style={{
                                fontSize: "0.73rem",
                                color: "var(--ink-500)",
                                marginTop: "3px",
                              }}
                            >
                              <strong>{linha.item.referenciaAtaProtocolo}</strong> —{" "}
                              {linha.item.observacaoComissao}
                            </div>
                          </td>

                          <td data-label="Limite Legal">
                            {linha.item.tipo === "RESERVA_DIREITO_FUTURO" ? (
                              <span className="badge badge-slate">
                                🎓 Reserva futura (Art. 22 §5º, IV)
                              </span>
                            ) : linha.atingiuOuMantemTetoSemAumento ? (
                              <div>
                                <span className="badge badge-slate">
                                  🔒 Limite Legal ({linha.percentualAtual}%
                                  {linha.tetoLegalPct !== null ? ` / máx. ${linha.tetoLegalPct}%` : ""})
                                </span>
                                <div
                                  style={{
                                    fontSize: "0.73rem",
                                    color: "var(--rose-700)",
                                    fontWeight: 600,
                                    marginTop: "3px",
                                  }}
                                >
                                  {linha.motivoBloqueioLimite || "Limite legal atingido (+0% novo)"}
                                </div>
                              </div>
                            ) : (
                              <div>
                                <span className="badge badge-blue mono">
                                  {linha.percentualAtual}% → {linha.percentualNovoComTeto}%
                                </span>
                                <div
                                  style={{
                                    fontSize: "0.73rem",
                                    color: "var(--emerald-700)",
                                    fontWeight: 700,
                                    marginTop: "3px",
                                  }}
                                >
                                  +{linha.acrescimoEfetivoPct}% efetivo{" "}
                                  {linha.tetoLegalPct === null
                                    ? "(Sem teto acum. — Art. 23)"
                                    : linha.atingiuTetoMaximoAposPedido
                                    ? `(Atingiu teto ${linha.tetoLegalPct}% — Art. 22 §4º)`
                                    : `(Limite ${linha.tetoLegalPct}%)`}
                                </div>
                                {linha.alertaRegraLegal && (
                                  <div
                                    style={{
                                      fontSize: "0.71rem",
                                      color: "var(--amber-700)",
                                      fontWeight: 600,
                                      marginTop: "2px",
                                    }}
                                  >
                                    ⚠️ {linha.alertaRegraLegal}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>

                          <td data-label="Deliberação">
                            <select
                              aria-label={`Deliberação de ${linha.nomeServidor}`}
                              value={linha.item.situacao}
                              onChange={(e) =>
                                alterarSituacaoInline(
                                  linha.item.id,
                                  e.target.value as SituacaoJulgamentoCat
                                )
                              }
                              style={{
                                padding: "6px 10px",
                                borderRadius: "8px",
                                fontWeight: 700,
                                fontSize: "0.8rem",
                                border: "1px solid var(--border-strong)",
                                background:
                                  linha.item.situacao === "DEFERIDO"
                                    ? "#ecfdf5"
                                    : linha.item.situacao === "EM_DILIGENCIA"
                                    ? "#fffbeb"
                                    : "#fff1f2",
                                color:
                                  linha.item.situacao === "DEFERIDO"
                                    ? "#065f46"
                                    : linha.item.situacao === "EM_DILIGENCIA"
                                    ? "#92400e"
                                    : "#9f1239",
                              }}
                            >
                              <option value="DEFERIDO">✅ Deferido</option>
                              <option value="EM_DILIGENCIA">⏳ Em Diligência / Recurso</option>
                              <option value="INDEFERIDO">❌ Indeferido</option>
                            </select>
                          </td>

                          <td data-label="Impacto Mensal" className="text-right mono">
                            {linha.consideradoNaEstimativaFinanceira
                              ? formatCurrency(linha.impactoMensalInicial)
                              : "R$ 0,00"}
                          </td>

                          <td data-label="Impacto Anual" className="text-right mono">
                            <strong
                              style={{
                                color: linha.consideradoNaEstimativaFinanceira
                                  ? "var(--emerald-700)"
                                  : "var(--ink-400)",
                              }}
                            >
                              {linha.consideradoNaEstimativaFinanceira
                                ? formatCurrency(linha.impactoAnualizadoTotal)
                                : "R$ 0,00"}
                            </strong>
                          </td>

                          <td data-label="Ações" className="text-right">
                            <div style={{ display: "inline-flex", gap: "5px" }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => abrirModalEditarRequerimento(linha.item)}
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => removerItemDoProcesso(linha.item.id)}
                              >
                                ✕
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

            {/* PAINEL RÁPIDO DO QUADRO EFETIVO (PARA LANÇAR DEFERIMENTOS EM QUALQUER ANO) */}
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">
                    👥 Quadro Efetivo &amp; Margem Atual até os Limites Legais (Art. 22 Res. 07/2014)
                  </h2>
                  <p className="card-subtitle">
                    Para incluir rapidamente novos deferimentos deste ou dos próximos exercícios, clique no botão do adicional ao lado do servidor.
                  </p>
                </div>
              </div>
              <div className="card-body">
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                    gap: "10px",
                  }}
                >
                  {employees.map((emp) => (
                    <div
                      key={emp.id}
                      style={{
                        border: "1px solid var(--border)",
                        borderRadius: "10px",
                        padding: "11px 13px",
                        background: "#f8fafc",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        gap: "8px",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "0.88rem" }}>{emp.nome}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--ink-500)" }}>
                          Mat. <span className="mono">{emp.matricula}</span> • {emp.cargo}
                        </div>
                        <div
                          className="mono"
                          style={{
                            fontSize: "0.74rem",
                            color: "var(--ink-700)",
                            marginTop: "5px",
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "6px",
                          }}
                        >
                          <span className="badge badge-slate" title="Art. 23 Res. 07/2014: sem limite acumulado na carreira (+2%/ano por 80h)">
                            Cap: {emp.capacitacaoPct}% (s/ teto)
                          </span>
                          <span className="badge badge-slate" title="Art. 22 §4º, III: máx. 2 cursos (teto 16%)">
                            Grad: {emp.formacaoGraduacaoPct}/16%
                          </span>
                          <span className="badge badge-slate" title="Art. 22 §4º, III e IV: máx. 3 cursos (teto 36%, máx. 1/ano)">
                            Pós: {emp.formacaoPosPct}/36%
                          </span>
                          {emp.formacaoTecnicoPct > 0 && (
                            <span className="badge badge-slate" title="Art. 22 §4º, III: máx. 1 curso (teto 3%)">
                              Téc: {emp.formacaoTecnicoPct}/3%
                            </span>
                          )}
                          {emp.formacaoMestradoPct > 0 && (
                            <span className="badge badge-slate" title="Art. 22 §4º, III e V: máx. 1 curso (teto 16%)">
                              Mest: {emp.formacaoMestradoPct}/16%
                            </span>
                          )}
                          {emp.formacaoDoutoradoPct > 0 && (
                            <span className="badge badge-slate" title="Art. 22 §4º, III e V: máx. 1 curso (teto 20%)">
                              Dout: {emp.formacaoDoutoradoPct}/20%
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => abrirModalNovoRequerimento(emp.id, "CAPACITACAO")}
                        >
                          + Cap 2%
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => abrirModalNovoRequerimento(emp.id, "POS_GRADUACAO")}
                        >
                          + Pós 12%
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => abrirModalNovoRequerimento(emp.id, "GRADUACAO")}
                        >
                          + Grad 8%
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => abrirModalNovoRequerimento(emp.id, "MESTRADO")}
                        >
                          + Outros
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          ABA 2: DADOS ORÇAMENTÁRIOS EXTERNOS & LIMITES FISCAIS (MANUAL)
         ===================================================================== */}
      <div role="tabpanel" aria-labelledby="tab-cat-orc" hidden={aba !== "orcamento"} className="no-print">
        {aba === "orcamento" && (
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  📊 Parâmetros Contábeis, Orçamentários Externos (LOA / RCL / Duodécimo) e Assinatura
                </h2>
                <p className="card-subtitle">
                  Preencha manualmente os dados contábeis externos (folha realizada no exercício base, repasse do duodécimo e RCL municipal prevista na LOA). O sistema valida os tetos de 70% e 6% automaticamente.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => salvarProcessoNoBanco()}
                disabled={saving}
              >
                💾 Salvar Parâmetros
              </button>
            </div>

            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              {/* Quadro A: Identificação e Leis Orçamentárias */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid var(--border)",
                  borderRadius: "11px",
                  padding: "15px",
                }}
              >
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "0.84rem",
                    color: "var(--brand-700)",
                    textTransform: "uppercase",
                    marginBottom: "12px",
                  }}
                >
                  A. Identificação do Parecer e Leis Orçamentárias (PPA / LDO / LOA)
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="pc-num">Nº do Parecer Contábil</label>
                    <input
                      id="pc-num"
                      type="text"
                      value={parametros.numeroParecer}
                      onChange={(e) => atualizarParametro("numeroParecer", e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-data">Data de Emissão</label>
                    <input
                      id="pc-data"
                      type="date"
                      value={parametros.dataEmissao}
                      onChange={(e) => atualizarParametro("dataEmissao", e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-ano-base">Ano Base Realizado (Jan–Dez)</label>
                    <input
                      id="pc-ano-base"
                      type="number"
                      value={parametros.anoBaseRealizado}
                      onChange={(e) =>
                        atualizarParametro("anoBaseRealizado", Number(e.target.value || 2026))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-ano1">1º Ano de Impacto (Vigência)</label>
                    <input
                      id="pc-ano1"
                      type="number"
                      value={parametros.anoImpacto1}
                      onChange={(e) =>
                        atualizarParametro("anoImpacto1", Number(e.target.value || 2027))
                      }
                    />
                  </div>
                </div>

                <div className="form-grid" style={{ marginTop: "12px" }}>
                  <div className="field">
                    <label htmlFor="pc-ppa">Lei do PPA</label>
                    <input
                      id="pc-ppa"
                      type="text"
                      value={parametros.leiPpa}
                      onChange={(e) => atualizarParametro("leiPpa", e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-ldo">Lei da LDO</label>
                    <input
                      id="pc-ldo"
                      type="text"
                      value={parametros.leiLdo}
                      onChange={(e) => atualizarParametro("leiLdo", e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-loa">Lei da LOA</label>
                    <input
                      id="pc-loa"
                      type="text"
                      value={parametros.leiLoa}
                      onChange={(e) => atualizarParametro("leiLoa", e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-dot">Dotações Orçamentárias</label>
                    <input
                      id="pc-dot"
                      type="text"
                      value={parametros.dotacoesOrcamentarias}
                      onChange={(e) => atualizarParametro("dotacoesOrcamentarias", e.target.value)}
                    />
                  </div>
                </div>

                <div className="field" style={{ marginTop: "12px" }}>
                  <label htmlFor="pc-ref-cat">Referência do Edital / Atas da Comissão (CAT)</label>
                  <input
                    id="pc-ref-cat"
                    type="text"
                    value={parametros.referenciaProcessoCat}
                    onChange={(e) => atualizarParametro("referenciaProcessoCat", e.target.value)}
                  />
                </div>
              </div>

              {/* Quadro B: Despesa Realizada no Exercício Base + Metodologia CAT */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid var(--border)",
                  borderRadius: "11px",
                  padding: "15px",
                }}
              >
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "0.84rem",
                    color: "var(--brand-700)",
                    textTransform: "uppercase",
                    marginBottom: "12px",
                  }}
                >
                  B. Gastos Realizados em {parametros.anoBaseRealizado} (LRF Art. 18 §2º) &amp; Base Padrão 7
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="pc-folha-base">
                      Gastos Folha de Pagamento Jan–Dez/{parametros.anoBaseRealizado} (R$)
                    </label>
                    <input
                      id="pc-folha-base"
                      type="number"
                      step="0.01"
                      value={parametros.gastosFolhaAnoBase}
                      onChange={(e) =>
                        atualizarParametro("gastosFolhaAnoBase", Number(e.target.value || 0))
                      }
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="pc-inss-base">
                      Encargo Patronal INSS Jan–Dez/{parametros.anoBaseRealizado} (R$)
                    </label>
                    <input
                      id="pc-inss-base"
                      type="number"
                      step="0.01"
                      value={parametros.gastoPatronalInssAnoBase}
                      onChange={(e) =>
                        atualizarParametro("gastoPatronalInssAnoBase", Number(e.target.value || 0))
                      }
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="pc-ipesi-base">
                      Encargo Patronal IPESI Jan–Dez/{parametros.anoBaseRealizado} (R$)
                    </label>
                    <input
                      id="pc-ipesi-base"
                      type="number"
                      step="0.01"
                      value={parametros.gastoPatronalIpesiAnoBase}
                      onChange={(e) =>
                        atualizarParametro("gastoPatronalIpesiAnoBase", Number(e.target.value || 0))
                      }
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="pc-p7-ov">
                      Valor Base Padrão 7 (auto: {formatCurrency(resultado.valorPadrao7Base)})
                    </label>
                    <input
                      id="pc-p7-ov"
                      type="number"
                      step="0.01"
                      placeholder="Automático do Padrão 7 vigente"
                      value={parametros.overrideValorPadrao7Base ?? ""}
                      onChange={(e) =>
                        atualizarParametro(
                          "overrideValorPadrao7Base",
                          e.target.value.trim() ? Number(e.target.value) : null
                        )
                      }
                    />
                  </div>
                </div>

                <div className="form-grid" style={{ marginTop: "12px" }}>
                  <div className="field">
                    <label htmlFor="pc-reflexo-ferias">Metodologia de Anualização do Impacto CAT</label>
                    <select
                      id="pc-reflexo-ferias"
                      value={parametros.modoReflexoFerias}
                      onChange={(e) =>
                        atualizarParametro(
                          "modoReflexoFerias",
                          e.target.value as ModoReflexoFeriasParecer
                        )
                      }
                    >
                      <option value="COMPLETO_COM_ABONO">
                        Padrão Parecer 01/2025: 12m (c/ RGA) + 13º + Férias c/ Abono (14,3919x)
                      </option>
                      <option value="APENAS_MEIO_ART63">
                        12m (c/ RGA) + 13º + Adicional 1/2 Férias Art. 63 (13,9275x)
                      </option>
                      <option value="SEM_REFLEXO_FERIAS">Apenas 12m (c/ RGA) + 13º</option>
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="pc-meses-ant">
                      Meses antes da Revisão Geral Anual (ex.: 4 = Jan–Abr; Maio reajusta)
                    </label>
                    <input
                      id="pc-meses-ant"
                      type="number"
                      min={0}
                      max={12}
                      value={parametros.mesesAntesRevisaoAno1}
                      onChange={(e) =>
                        atualizarParametro("mesesAntesRevisaoAno1", Number(e.target.value || 0))
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Quadro C: Projeções de Aumento em Folha (Triênio) */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid var(--border)",
                  borderRadius: "11px",
                  padding: "15px",
                }}
              >
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "0.84rem",
                    color: "var(--brand-700)",
                    textTransform: "uppercase",
                    marginBottom: "12px",
                  }}
                >
                  C. Projeção de Despesas com Folha e Encargos ({resultado.ano1}, {resultado.ano2} e{" "}
                  {resultado.ano3})
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="pc-rga1">Índice RGA {resultado.ano1} (%)</label>
                    <input
                      id="pc-rga1"
                      type="number"
                      step="0.01"
                      value={parametros.indiceRevisaoAno1Pct}
                      onChange={(e) =>
                        atualizarParametro("indiceRevisaoAno1Pct", Number(e.target.value || 0))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-aum-rga1">
                      Aumento Folha Existente c/ Revisão {resultado.ano1} (R$)
                    </label>
                    <input
                      id="pc-aum-rga1"
                      type="number"
                      step="0.01"
                      value={parametros.aumentoRevisaoGeralAno1}
                      onChange={(e) =>
                        atualizarParametro("aumentoRevisaoGeralAno1", Number(e.target.value || 0))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-prog-anu">
                      Progressões, Anuênios e Férias do Exercício {resultado.ano1} (R$)
                    </label>
                    <input
                      id="pc-prog-anu"
                      type="number"
                      step="0.01"
                      value={parametros.progressoesAnueniosAno1}
                      onChange={(e) =>
                        atualizarParametro("progressoesAnueniosAno1", Number(e.target.value || 0))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-fer-venc">
                      Férias Vencidas Exercícios Anteriores {resultado.ano1} (R$)
                    </label>
                    <input
                      id="pc-fer-venc"
                      type="number"
                      step="0.01"
                      value={parametros.feriasVencidasExerciciosAnterioresAno1}
                      onChange={(e) =>
                        atualizarParametro(
                          "feriasVencidasExerciciosAnterioresAno1",
                          Number(e.target.value || 0)
                        )
                      }
                    />
                  </div>
                </div>

                <div className="form-grid" style={{ marginTop: "12px" }}>
                  <div className="field">
                    <label htmlFor="pc-lp-venc">
                      Licença-Prêmio Prevista / A Vencer em {resultado.ano1} (R$)
                    </label>
                    <input
                      id="pc-lp-venc"
                      type="number"
                      step="0.01"
                      value={parametros.licencaPremioAVencerAno1}
                      onChange={(e) =>
                        atualizarParametro("licencaPremioAVencerAno1", Number(e.target.value || 0))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-vagas-desc">Descrição de Vagas / Concurso (opcional)</label>
                    <input
                      id="pc-vagas-desc"
                      type="text"
                      value={parametros.novasVagasDescricaoAno1}
                      onChange={(e) =>
                        atualizarParametro("novasVagasDescricaoAno1", e.target.value)
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-vagas-val">Impacto Novas Vagas {resultado.ano1} (R$)</label>
                    <input
                      id="pc-vagas-val"
                      type="number"
                      step="0.01"
                      value={parametros.novasVagasValorAno1}
                      onChange={(e) =>
                        atualizarParametro("novasVagasValorAno1", Number(e.target.value || 0))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-pat1">
                      Estimativa Patronal INSS/IPESI {resultado.ano1} (R$)
                    </label>
                    <input
                      id="pc-pat1"
                      type="number"
                      step="0.01"
                      value={parametros.estimativaPatronalAno1}
                      onChange={(e) =>
                        atualizarParametro("estimativaPatronalAno1", Number(e.target.value || 0))
                      }
                    />
                  </div>
                </div>

                <div className="form-grid" style={{ marginTop: "12px" }}>
                  <div className="field">
                    <label htmlFor="pc-rga2">Índice RGA {resultado.ano2} (%)</label>
                    <input
                      id="pc-rga2"
                      type="number"
                      step="0.01"
                      value={parametros.indiceRevisaoAno2Pct}
                      onChange={(e) =>
                        atualizarParametro("indiceRevisaoAno2Pct", Number(e.target.value || 0))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-pat2">Estimativa Patronal {resultado.ano2} (R$)</label>
                    <input
                      id="pc-pat2"
                      type="number"
                      step="0.01"
                      value={parametros.estimativaPatronalAno2}
                      onChange={(e) =>
                        atualizarParametro("estimativaPatronalAno2", Number(e.target.value || 0))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-rga3">Índice RGA {resultado.ano3} (%)</label>
                    <input
                      id="pc-rga3"
                      type="number"
                      step="0.01"
                      value={parametros.indiceRevisaoAno3Pct}
                      onChange={(e) =>
                        atualizarParametro("indiceRevisaoAno3Pct", Number(e.target.value || 0))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pc-pat3">Estimativa Patronal {resultado.ano3} (R$)</label>
                    <input
                      id="pc-pat3"
                      type="number"
                      step="0.01"
                      value={parametros.estimativaPatronalAno3}
                      onChange={(e) =>
                        atualizarParametro("estimativaPatronalAno3", Number(e.target.value || 0))
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Quadro D: Limites Externos (Duodécimo 70% & RCL 6%) + Assinatura */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid var(--border)",
                  borderRadius: "11px",
                  padding: "15px",
                }}
              >
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "0.84rem",
                    color: "var(--emerald-700)",
                    textTransform: "uppercase",
                    marginBottom: "12px",
                  }}
                >
                  D. Limites Constitucionais / LRF (Duodécimo 70% e RCL Municipal 6%) &amp; Signatário
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="pc-duo1">
                      Repasse do Duodécimo Previsto {resultado.ano1} (R$ — Teto Folha 70%)
                    </label>
                    <input
                      id="pc-duo1"
                      type="number"
                      step="0.01"
                      value={parametros.duodecimoAno1}
                      onChange={(e) =>
                        atualizarParametro("duodecimoAno1", Number(e.target.value || 0))
                      }
                    />
                    <span className="field-hint">
                      70% máximo ={" "}
                      <strong className="mono">{formatCurrency(parametros.duodecimoAno1 * 0.7)}</strong>{" "}
                      (Folha prevista: {formatCurrency(resultado.previsaoFolhaAno1)})
                    </span>
                  </div>

                  <div className="field">
                    <label htmlFor="pc-rcl1">
                      Receita Corrente Líquida do Município — RCL {resultado.ano1} (R$ — Teto 6%)
                    </label>
                    <input
                      id="pc-rcl1"
                      type="number"
                      step="0.01"
                      value={parametros.rclMunicipioAno1}
                      onChange={(e) =>
                        atualizarParametro("rclMunicipioAno1", Number(e.target.value || 0))
                      }
                    />
                    <span className="field-hint">
                      6% máximo ={" "}
                      <strong className="mono">{formatCurrency(parametros.rclMunicipioAno1 * 0.06)}</strong>{" "}
                      (Pessoal c/ patronal: {formatCurrency(resultado.totalGastosPessoalAno1)})
                    </span>
                  </div>

                  <div className="field">
                    <label htmlFor="pc-sig-nome">Nome do(a) Contador(a) Signatário(a)</label>
                    <input
                      id="pc-sig-nome"
                      type="text"
                      placeholder="Em branco p/ assinar no documento ou digite o nome do(a) Contador(a)"
                      value={parametros.signatarioNome}
                      onChange={(e) => atualizarParametro("signatarioNome", e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="pc-sig-crc">Registro Profissional / CRC</label>
                    <input
                      id="pc-sig-crc"
                      type="text"
                      placeholder="Em branco ou ex.: CRC/SC 000000/O"
                      value={parametros.signatarioRegistro}
                      onChange={(e) => atualizarParametro("signatarioRegistro", e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-grid" style={{ marginTop: "12px" }}>
                  <div className="field">
                    <label htmlFor="pc-sig-cargo">Cargo / Função na Assinatura</label>
                    <input
                      id="pc-sig-cargo"
                      type="text"
                      placeholder="Em branco (exibe Contador(a) Responsável) ou informe o cargo"
                      value={parametros.signatarioCargo}
                      onChange={(e) => atualizarParametro("signatarioCargo", e.target.value)}
                    />
                  </div>

                  <div className="field" style={{ gridColumn: "span 2" }}>
                    <label htmlFor="pc-nota-comp">
                      Consideração / Ressalva Complementar no Texto do Parecer (opcional)
                    </label>
                    <input
                      id="pc-nota-comp"
                      type="text"
                      placeholder="Caso preenchido, será incluído como item 4 antes da conclusão do parecer..."
                      value={parametros.notaComplementarParecer}
                      onChange={(e) =>
                        atualizarParametro("notaComplementarParecer", e.target.value)
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          ABA 3: DOCUMENTO OFICIAL A4 (PARECER + ANEXOS I, II E III — IMPRESSÃO PDF)
         ===================================================================== */}
      <div role="tabpanel" aria-labelledby="tab-cat-doc" hidden={aba !== "documento"}>
        {aba === "documento" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div
              className="card no-print"
              style={{
                padding: "14px 20px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={exibirQuadroNominalAnexoI}
                  onChange={(e) => setExibirQuadroNominalAnexoI(e.target.checked)}
                />
                Incluir também quadro nominal individual dos servidores no Anexo I (opcional)
              </label>

              <div style={{ display: "flex", gap: "8px" }}>
                {dirty && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => salvarProcessoNoBanco()}
                    disabled={saving}
                  >
                    💾 Salvar antes de imprimir
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-emerald"
                  onClick={dispararPrintComTitulo}
                >
                  🖨️ Imprimir / Salvar Parecer Completo em PDF (A4)
                </button>
              </div>
            </div>

            <ParecerContabilDocumentView
              processo={processoAtivo}
              resultado={resultado}
              exibirQuadroNominalAnexoI={exibirQuadroNominalAnexoI}
            />
          </div>
        )}
      </div>

      {/* MODAL 1: ADICIONAR / EDITAR REQUERIMENTO DE SERVIDOR */}
      <dialog
        ref={itemDialogRef}
        className="app-modal no-print"
        aria-labelledby="modal-item-cat-title"
        style={{ width: "min(680px, calc(100vw - 24px))" }}
      >
        {itemEdit && (
          <form onSubmit={salvarItemNoProcesso}>
            <div className="modal-header">
              <h1 id="modal-item-cat-title" style={{ fontSize: "1.06rem", fontWeight: 800, margin: 0 }}>
                🎓 {itemEdit.id ? "Editar Requerimento CAT" : "Incluir Requerimento / Deferimento de Servidor"}
              </h1>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => itemDialogRef.current?.close()}
              >
                ✕ Fechar
              </button>
            </div>

            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="mcat-emp">Servidor Efetivo *</label>
                  <select
                    id="mcat-emp"
                    required
                    value={itemEdit.employeeId}
                    onChange={(e) =>
                      setItemEdit({ ...itemEdit, employeeId: e.target.value })
                    }
                  >
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.nome} (Mat. {e.matricula})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="mcat-tipo">Tipo de Adicional / Solicitação *</label>
                  <select
                    id="mcat-tipo"
                    value={itemEdit.tipo}
                    onChange={(e) => {
                      const tp = e.target.value as TipoSolicitacaoCat;
                      const meta = catalogo[tp];
                      setItemEdit({
                        ...itemEdit,
                        tipo: tp,
                        percentualSolicitado: meta.percentualPadrao,
                        cargaHoraria: tp === "CAPACITACAO" ? 80 : tp === "POS_GRADUACAO" ? 360 : 0,
                      });
                    }}
                  >
                    {Object.values(catalogo).map((m) => (
                      <option key={m.tipo} value={m.tipo}>
                        {m.labelCurto}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(() => {
                const empSel = employees.find((x) => x.id === itemEdit.employeeId);
                const metaSel = catalogo[itemEdit.tipo];
                const atual = obterPercentualAtualDoServidorPorTipo(empSel, itemEdit.tipo);
                const cursosAtuais = estimarCursosFormacaoAcumulados(itemEdit.tipo, atual);
                const bloqueadoPorQtdCursos =
                  metaSel.maxCursosCarreira !== null && cursosAtuais >= metaSel.maxCursosCarreira;
                const somaSolicitada = atual + Number(itemEdit.percentualSolicitado || 0);
                const novoCalc = bloqueadoPorQtdCursos
                  ? atual
                  : metaSel.tetoMaximoPct !== null
                  ? Math.min(metaSel.tetoMaximoPct, somaSolicitada)
                  : somaSolicitada;
                const acrescimoPrevisto = Math.max(0, Number((novoCalc - atual).toFixed(2)));
                return (
                  itemEdit.tipo !== "RESERVA_DIREITO_FUTURO" && (
                    <div
                      style={{
                        background: bloqueadoPorQtdCursos ? "#fff1f2" : "#eef2ff",
                        border: `1px solid ${bloqueadoPorQtdCursos ? "#fecdd3" : "#c7d2fe"}`,
                        borderRadius: "9px",
                        padding: "10px 13px",
                        fontSize: "0.82rem",
                        color: "var(--ink-800)",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                      }}
                    >
                      <div>
                        <strong>Conferência Automática da Resolução nº 07/2014:</strong>{" "}
                        Atual no cadastro: <strong className="mono">{atual}%</strong>
                        {metaSel.maxCursosCarreira !== null && (
                          <>
                            {" "}
                            (<strong className="mono">{cursosAtuais}/{metaSel.maxCursosCarreira}</strong> curso[s])
                          </>
                        )}{" "}
                        • Regra:{" "}
                        <strong>{metaSel.regraLimiteLegal}</strong> → Após este pedido:{" "}
                        <strong className="mono">{novoCalc}%</strong> (Acréscimo efetivo:{" "}
                        <strong className="mono">+{acrescimoPrevisto}%</strong>).
                      </div>
                      {metaSel.percentualIndireta !== null && (
                        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "0.76rem", color: "var(--ink-600)", fontWeight: 700 }}>
                            Relação com o cargo efetivo (Art. 22 §4º):
                          </span>
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              itemEdit.percentualSolicitado === metaSel.percentualPadrao
                                ? "btn-primary"
                                : "btn-secondary"
                            }`}
                            onClick={() =>
                              setItemEdit({ ...itemEdit, percentualSolicitado: metaSel.percentualPadrao })
                            }
                          >
                            Área Direta (+{metaSel.percentualPadrao}%)
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              itemEdit.percentualSolicitado === metaSel.percentualIndireta
                                ? "btn-primary"
                                : "btn-secondary"
                            }`}
                            onClick={() =>
                              setItemEdit({
                                ...itemEdit,
                                percentualSolicitado: metaSel.percentualIndireta || 3,
                              })
                            }
                          >
                            Área Indireta (+{metaSel.percentualIndireta}%)
                          </button>
                        </div>
                      )}
                    </div>
                  )
                );
              })()}

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="mcat-pct">% Solicitado</label>
                  <input
                    id="mcat-pct"
                    type="number"
                    step="0.5"
                    min={0}
                    max={36}
                    value={itemEdit.percentualSolicitado}
                    onChange={(e) =>
                      setItemEdit({
                        ...itemEdit,
                        percentualSolicitado: Number(e.target.value || 0),
                      })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="mcat-ch">Carga Horária Total (horas)</label>
                  <input
                    id="mcat-ch"
                    type="number"
                    min={0}
                    value={itemEdit.cargaHoraria}
                    onChange={(e) =>
                      setItemEdit({ ...itemEdit, cargaHoraria: Number(e.target.value || 0) })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="mcat-sit">Deliberação da Comissão *</label>
                  <select
                    id="mcat-sit"
                    value={itemEdit.situacao}
                    onChange={(e) =>
                      setItemEdit({
                        ...itemEdit,
                        situacao: e.target.value as SituacaoJulgamentoCat,
                      })
                    }
                  >
                    <option value="DEFERIDO">✅ Deferido</option>
                    <option value="EM_DILIGENCIA">⏳ Em Diligência / Prazo de Recurso</option>
                    <option value="INDEFERIDO">❌ Indeferido</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="mcat-cursos">Cursos / Instituição / Formação Apresentada *</label>
                <textarea
                  id="mcat-cursos"
                  rows={2}
                  required
                  placeholder="Ex: Especialização em Gestão Pública (360h) ou lista dos cursos de capacitação somando >= 80h..."
                  value={itemEdit.cursosDescricao}
                  onChange={(e) =>
                    setItemEdit({ ...itemEdit, cursosDescricao: e.target.value })
                  }
                />
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="mcat-ata">Referência da Ata / Protocolo</label>
                  <input
                    id="mcat-ata"
                    type="text"
                    placeholder="Ex: Ata nº 06/2026 • Prot. 1268/2026"
                    value={itemEdit.referenciaAtaProtocolo}
                    onChange={(e) =>
                      setItemEdit({ ...itemEdit, referenciaAtaProtocolo: e.target.value })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="mcat-obs">Observação da Deliberação</label>
                  <input
                    id="mcat-obs"
                    type="text"
                    value={itemEdit.observacaoComissao}
                    onChange={(e) =>
                      setItemEdit({ ...itemEdit, observacaoComissao: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => itemDialogRef.current?.close()}
              >
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary">
                Confirmar Requerimento
              </button>
            </div>
          </form>
        )}
      </dialog>

      {/* MODAL 2: CRIAR NOVO EXERCÍCIO / PROCESSO ANUAL */}
      <dialog
        ref={novoProcDialogRef}
        className="app-modal no-print"
        aria-labelledby="modal-novo-proc-cat-title"
        style={{ width: "min(500px, calc(100vw - 24px))" }}
      >
        <form onSubmit={criarNovoExercicio}>
          <div className="modal-header">
            <h1 id="modal-novo-proc-cat-title" style={{ fontSize: "1.05rem", fontWeight: 800, margin: 0 }}>
              ➕ Iniciar Novo Processo Anual CAT / Parecer Contábil
            </h1>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => novoProcDialogRef.current?.close()}
            >
              ✕
            </button>
          </div>
          <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--ink-600)" }}>
              Cria um novo processo em branco para o próximo edital anual, onde você selecionará apenas o
              que cada servidor efetivo teve deferido para impacto no exercício seguinte.
            </p>
            <div className="field">
              <label htmlFor="inp-novo-ano-cat">Ano do Edital / Processo CAT *</label>
              <input
                id="inp-novo-ano-cat"
                type="number"
                min={2024}
                max={2040}
                required
                value={novoAnoProcesso}
                onChange={(e) => setNovoAnoProcesso(Number(e.target.value || 2027))}
              />
              <span className="field-hint">
                Vigência financeira projetada para <strong>{novoAnoProcesso + 1}</strong>,{" "}
                <strong>{novoAnoProcesso + 2}</strong> e <strong>{novoAnoProcesso + 3}</strong>.
              </span>
            </div>
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => novoProcDialogRef.current?.close()}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Criar Processo {novoAnoProcesso} → {novoAnoProcesso + 1}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
