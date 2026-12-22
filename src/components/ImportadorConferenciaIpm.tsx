"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AjusteIpmPayload,
  DiferencaIpmItem,
  EscopoAjusteIpm,
  ReciboIpmExtraido,
  RelatorioConferenciaIpm,
  ResumoServidorConferenciaIpm,
} from "@/core/ipm-pdf-reconciler";
import { formatCompetenciaBr, formatCurrency } from "@/lib/formatters";

interface ImportadorConferenciaIpmProps {
  competencia: string;
  onChangeCompetencia: (novaComp: string) => void;
  onAjustesAplicados: () => void;
  onAbrirServidorNoRaioX: (employeeId: string) => void;
}

const BADGE_ESCOPO: Record<EscopoAjusteIpm, { label: string; className: string }> = {
  CONFIG_GLOBAL: { label: "Config. Global", className: "badge badge-amber" },
  LANCAMENTO_MENSAL: { label: "Lançamento Mensal", className: "badge badge-slate" },
  CADASTRO_SERVIDOR: { label: "Cadastro Fixo", className: "badge badge-emerald" },
  EMPRESTIMO: { label: "Consignado", className: "badge badge-amber" },
  NOVO_SERVIDOR: { label: "Novo Servidor", className: "badge badge-emerald" },
  DESLIGAMENTO_SERVIDOR: { label: "Desligamento", className: "badge badge-rose" },
  IMPOSTO_MANUAL: { label: "Imposto (INSS/IRRF)", className: "badge badge-rose" },
};

const BADGE_STATUS: Record<
  ResumoServidorConferenciaIpm["status"],
  { label: string; className: string }
> = {
  CONFERIDO: { label: "✅ 100% Conferido", className: "badge badge-emerald" },
  DIVERGENTE: { label: "⚠️ Divergente", className: "badge badge-amber" },
  NOVO_NO_PDF: { label: "🆕 Novo no PDF", className: "badge badge-emerald" },
  AUSENTE_NO_PDF: { label: "⛔ Ausente no PDF", className: "badge badge-rose" },
};

function selecionarRecomendados(rel: RelatorioConferenciaIpm): Set<string> {
  const next = new Set<string>();
  for (const d of rel.diferencasGlobais) {
    if (d.recomendadoPorPadrao) next.add(d.id);
  }
  for (const srv of rel.servidores) {
    for (const d of srv.diferencas) {
      if (d.recomendadoPorPadrao) next.add(d.id);
    }
  }
  return next;
}

export default function ImportadorConferenciaIpm({
  competencia,
  onChangeCompetencia,
  onAjustesAplicados,
  onAbrirServidorNoRaioX,
}: ImportadorConferenciaIpmProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);

  const [recibos, setRecibos] = useState<ReciboIpmExtraido[]>([]);
  const [relatorio, setRelatorio] = useState<RelatorioConferenciaIpm | null>(null);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set());
  const [filtro, setFiltro] = useState<"DIVERGENTES" | "TODOS" | "NOVOS_AUSENTES">(
    "DIVERGENTES"
  );
  const [busca, setBusca] = useState("");

  function inicializarEstadoRelatorio(novoRel: RelatorioConferenciaIpm) {
    setRelatorio(novoRel);
    setSelecionados(selecionarRecomendados(novoRel));
    const abertos = new Set<string>();
    for (const s of novoRel.servidores) {
      if (s.status !== "CONFERIDO") abertos.add(s.chave);
    }
    setExpandidos(abertos);
  }

  async function processarArquivo(file: File) {
    setErro(null);
    setSucesso(null);

    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setErro("Por favor, selecione um arquivo PDF (.pdf) dos Recibos de Pagamento da IPM.");
      return;
    }

    setEnviando(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("competencia", competencia);

      const res = await fetch("/api/conferencia-ipm", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setErro(data.error || "Não foi possível processar o PDF enviado.");
        return;
      }

      setNomeArquivo(data.nomeArquivo || file.name);
      setRecibos(data.recibos || []);
      inicializarEstadoRelatorio(data.relatorio);

      if (data.competencia && data.competencia !== competencia) {
        onChangeCompetencia(data.competencia);
      }

      setSucesso(
        `PDF lido com sucesso: ${data.relatorio.totalRecibosExtraidos} recibo(s) extraído(s) da competência ${formatCompetenciaBr(
          data.competencia
        )}. Nenhum dado foi alterado ainda — revise as diferenças abaixo antes de confirmar.`
      );
    } catch {
      setErro("Erro de comunicação ao enviar o PDF. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  async function aplicarListaAjustes(ajustes: AjusteIpmPayload[], rotulo: string) {
    if (!relatorio || ajustes.length === 0) return;
    setErro(null);
    setSucesso(null);
    setAplicando(true);

    try {
      const res = await fetch("/api/conferencia-ipm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "aplicar_ajustes",
          competencia: relatorio.competencia,
          ajustes,
          recibos,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.error || "Falha ao aplicar os ajustes selecionados.");
        return;
      }

      const novoRel: RelatorioConferenciaIpm = data.relatorio;
      inicializarEstadoRelatorio(novoRel);
      onAjustesAplicados();

      setSucesso(
        `${data.aplicados} ajuste(s) confirmado(s) e aplicado(s) (${rotulo}). Agora há ${novoRel.totalConferidos} servidor(es) 100% conferido(s) e ${
          novoRel.totalDivergentes + novoRel.totalNovosNoPdf + novoRel.totalAusentesNoPdf
        } pendente(s) de revisão.`
      );
    } catch {
      setErro("Erro de comunicação ao aplicar ajustes.");
    } finally {
      setAplicando(false);
    }
  }

  function alternarItem(id: string) {
    setSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function alternarExpandido(chave: string) {
    setExpandidos((prev) => {
      const next = new Set(prev);
      if (next.has(chave)) next.delete(chave);
      else next.add(chave);
      return next;
    });
  }

  function marcarTodosServidor(srv: ResumoServidorConferenciaIpm, marcar: boolean) {
    setSelecionados((prev) => {
      const next = new Set(prev);
      for (const d of srv.diferencas) {
        if (marcar) next.add(d.id);
        else next.delete(d.id);
      }
      return next;
    });
  }

  const mapaItensPorId = useMemo(() => {
    const map = new Map<string, DiferencaIpmItem>();
    if (!relatorio) return map;
    for (const d of relatorio.diferencasGlobais) map.set(d.id, d);
    for (const s of relatorio.servidores) {
      for (const d of s.diferencas) map.set(d.id, d);
    }
    return map;
  }, [relatorio]);

  const ajustesSelecionados = useMemo(() => {
    const lista: AjusteIpmPayload[] = [];
    for (const id of selecionados) {
      const item = mapaItensPorId.get(id);
      if (item) lista.push(item.payload);
    }
    return lista;
  }, [selecionados, mapaItensPorId]);

  const servidoresFiltrados = useMemo(() => {
    if (!relatorio) return [];
    const termo = busca.trim().toLowerCase();
    return relatorio.servidores.filter((s) => {
      if (filtro === "DIVERGENTES" && s.status === "CONFERIDO") return false;
      if (
        filtro === "NOVOS_AUSENTES" &&
        s.status !== "NOVO_NO_PDF" &&
        s.status !== "AUSENTE_NO_PDF"
      ) {
        return false;
      }
      if (termo) {
        return (
          s.nome.toLowerCase().includes(termo) ||
          s.matricula.toLowerCase().includes(termo) ||
          s.cargo.toLowerCase().includes(termo)
        );
      }
      return true;
    });
  }, [relatorio, filtro, busca]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Área de Upload do PDF IPM */}
      <section className="card">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void processarArquivo(f);
          }}
          style={{
            border: `2px dashed ${arrastando ? "#2563eb" : "#cbd5e1"}`,
            background: arrastando ? "#eff6ff" : "#f8fafc",
            borderRadius: "14px",
            padding: "28px 20px",
            textAlign: "center",
            transition: "all 0.15s ease",
          }}
        >
          <input
            ref={fileInputRef}
            id="upload-pdf-ipm"
            type="file"
            accept="application/pdf,.pdf"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void processarArquivo(f);
              e.currentTarget.value = "";
            }}
          />
          <div style={{ fontSize: "2rem", marginBottom: "8px" }} aria-hidden="true">
            📄
          </div>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#0f172a" }}>
            Enviar PDF &ldquo;Recibos de Pagamento&rdquo; da IPM
          </h2>
          <p
            style={{
              fontSize: "0.86rem",
              color: "#475569",
              maxWidth: "660px",
              margin: "6px auto 16px",
              lineHeight: 1.5,
            }}
          >
            O sistema lê todos os holerites do PDF, detecta automaticamente a competência e compara
            linha a linha com o previsto. <strong>Nada é alterado automaticamente</strong> — você vê
            cada diferença e confirma apenas o que deseja ajustar.
          </p>

          <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={enviando}
              onClick={() => fileInputRef.current?.click()}
            >
              {enviando ? "Lendo e comparando PDF..." : nomeArquivo ? "Enviar outro PDF IPM" : "Selecionar PDF da IPM"}
            </button>
            {relatorio && (
              <span
                className="badge badge-slate"
                style={{ alignSelf: "center", padding: "7px 12px", fontSize: "0.8rem" }}
              >
                Arquivo atual: {nomeArquivo} ({relatorio.totalPaginasPdf} pág.)
              </span>
            )}
          </div>
        </div>

        {erro && (
          <div
            role="alert"
            style={{
              marginTop: "14px",
              padding: "12px 14px",
              borderRadius: "10px",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#991b1b",
              fontSize: "0.88rem",
              fontWeight: 600,
            }}
          >
            ⚠️ {erro}
          </div>
        )}

        {sucesso && (
          <div
            role="status"
            style={{
              marginTop: "14px",
              padding: "12px 14px",
              borderRadius: "10px",
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              color: "#065f46",
              fontSize: "0.88rem",
              fontWeight: 600,
            }}
          >
            ✅ {sucesso}
          </div>
        )}
      </section>

      {/* Relatório Comparativo */}
      {relatorio && (
        <>
          {/* KPIs */}
          <section className="kpi-grid">
            <div className="kpi-card">
              <span className="kpi-label">Recibos Lidos no PDF</span>
              <span className="kpi-value mono" style={{ color: "#1d4ed8" }}>
                {relatorio.totalRecibosExtraidos}
              </span>
              <span className="kpi-meta">
                Competência: {formatCompetenciaBr(relatorio.competencia)} •{" "}
                {relatorio.recibosInconsistentes === 0
                  ? "100% íntegros"
                  : `${relatorio.recibosInconsistentes} com alerta de soma`}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">100% Conferidos</span>
              <span className="kpi-value mono" style={{ color: "#059669" }}>
                {relatorio.totalConferidos}
              </span>
              <span className="kpi-meta">
                Batem exatamente ao centavo com o previsto
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Servidores c/ Diferenças</span>
              <span className="kpi-value mono" style={{ color: "#d97706" }}>
                {relatorio.totalDivergentes}
              </span>
              <span className="kpi-meta">
                Novos no PDF: {relatorio.totalNovosNoPdf} • Ausentes no PDF:{" "}
                {relatorio.totalAusentesNoPdf}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Diferença Líquida (IPM − Sistema)</span>
              <span
                className="kpi-value mono"
                style={{
                  color:
                    Math.abs(relatorio.diferencaLiquidaTotal) < 0.02
                      ? "#059669"
                      : "#be123c",
                }}
              >
                {relatorio.diferencaLiquidaTotal > 0 ? "+" : ""}
                {formatCurrency(relatorio.diferencaLiquidaTotal)}
              </span>
              <span className="kpi-meta mono">
                Bruto: {relatorio.diferencaBrutaTotal > 0 ? "+" : ""}
                {formatCurrency(relatorio.diferencaBrutaTotal)}
              </span>
            </div>
          </section>

          {/* Alerta de Diferenças Globais (ex.: UPM) */}
          {relatorio.diferencasGlobais.length > 0 && (
            <section
              className="card"
              style={{
                borderLeft: "4px solid #d97706",
                background: "#fffbeb",
              }}
            >
              <h3 style={{ fontSize: "1rem", fontWeight: 800, color: "#92400e", marginBottom: "8px" }}>
                ⚙️ Alterações Globais Detectadas no PDF da IPM
              </h3>
              <p style={{ fontSize: "0.84rem", color: "#78350f", marginBottom: "12px" }}>
                Essas mudanças afetam toda a folha de pagamento. Confirme se deseja atualizar o
                parâmetro global antes de recalcular os impostos individuais.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {relatorio.diferencasGlobais.map((d) => {
                  const checked = selecionados.has(d.id);
                  return (
                    <label
                      key={d.id}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "10px",
                        padding: "10px 12px",
                        borderRadius: "9px",
                        background: "#ffffff",
                        border: "1px solid #fde68a",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => alternarItem(d.id)}
                        style={{ marginTop: "3px", width: "17px", height: "17px" }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.9rem" }}>
                          [{d.codigoRubrica}] {d.descricao}
                        </div>
                        <div style={{ fontSize: "0.82rem", color: "#475569", marginTop: "2px" }}>
                          Sistema: <strong className="mono">{d.detalheSistema}</strong> → PDF IPM:{" "}
                          <strong className="mono">{d.detalheIpm}</strong>
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "#92400e", marginTop: "2px" }}>
                          Ação: {d.acaoResumo}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>
          )}

          {/* Barra de Filtros e Ação em Lote */}
          <section className="card" style={{ position: "sticky", top: "8px", zIndex: 15 }}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    filtro === "DIVERGENTES" ? "btn-primary" : "btn-secondary"
                  }`}
                  onClick={() => setFiltro("DIVERGENTES")}
                >
                  Apenas c/ diferenças (
                  {relatorio.totalDivergentes +
                    relatorio.totalNovosNoPdf +
                    relatorio.totalAusentesNoPdf}
                  )
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    filtro === "NOVOS_AUSENTES" ? "btn-primary" : "btn-secondary"
                  }`}
                  onClick={() => setFiltro("NOVOS_AUSENTES")}
                >
                  Novos / Ausentes (
                  {relatorio.totalNovosNoPdf + relatorio.totalAusentesNoPdf})
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${filtro === "TODOS" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setFiltro("TODOS")}
                >
                  Todos ({relatorio.servidores.length})
                </button>
                <input
                  type="search"
                  aria-label="Filtrar servidor por nome ou matrícula"
                  placeholder="Buscar servidor ou matrícula..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  style={{
                    padding: "7px 11px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.85rem",
                    minWidth: "220px",
                  }}
                />
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSelecionados(selecionarRecomendados(relatorio))}
                >
                  Marcar sugeridos
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSelecionados(new Set())}
                >
                  Desmarcar tudo
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={aplicando || ajustesSelecionados.length === 0}
                  onClick={() =>
                    void aplicarListaAjustes(
                      ajustesSelecionados,
                      `${ajustesSelecionados.length} seleção(ões) marcada(s)`
                    )
                  }
                >
                  {aplicando
                    ? "Aplicando..."
                    : `✓ Confirmar e Aplicar ${ajustesSelecionados.length} Ajuste(s)`}
                </button>
              </div>
            </div>
          </section>

          {/* Lista de Servidores com Diferenças Uma a Uma */}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {servidoresFiltrados.length === 0 ? (
              <div className="card" style={{ textAlign: "center", padding: "32px", color: "#475569" }}>
                {filtro === "DIVERGENTES"
                  ? "🎉 Nenhum servidor com divergências! Toda a folha confere 100% com o PDF da IPM."
                  : "Nenhum servidor encontrado com o filtro atual."}
              </div>
            ) : (
              servidoresFiltrados.map((srv) => {
                const aberto = expandidos.has(srv.chave);
                const statusInfo = BADGE_STATUS[srv.status];
                const marcadosSrv = srv.diferencas.filter((d) => selecionados.has(d.id));

                return (
                  <section
                    key={srv.chave}
                    className="card"
                    style={{
                      padding: "14px 18px",
                      borderLeft:
                        srv.status === "CONFERIDO"
                          ? "4px solid #10b981"
                          : srv.status === "NOVO_NO_PDF"
                          ? "4px solid #2563eb"
                          : srv.status === "AUSENTE_NO_PDF"
                          ? "4px solid #e11d48"
                          : "4px solid #f59e0b",
                    }}
                  >
                    {/* Cabeçalho do servidor */}
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "12px",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <button
                        type="button"
                        aria-expanded={aberto}
                        onClick={() => alternarExpandido(srv.chave)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          background: "none",
                          border: "none",
                          padding: 0,
                          cursor: "pointer",
                          textAlign: "left",
                          flex: "1 1 320px",
                        }}
                      >
                        <span style={{ fontSize: "0.95rem", color: "#64748b", width: "18px" }}>
                          {aberto ? "▾" : "▸"}
                        </span>
                        <div>
                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                            <span style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.98rem" }}>
                              {srv.nome}
                            </span>
                            <span className="mono" style={{ fontSize: "0.8rem", color: "#64748b" }}>
                              Mat. {srv.matricula}
                            </span>
                            <span className={statusInfo.className}>{statusInfo.label}</span>
                            {srv.diferencas.length > 0 && (
                              <span style={{ fontSize: "0.78rem", color: "#475569", fontWeight: 600 }}>
                                {srv.diferencas.length} diferença(s)
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: "0.79rem", color: "#64748b", marginTop: "2px" }}>
                            {srv.cargo}
                          </div>
                        </div>
                      </button>

                      <div
                        style={{
                          display: "flex",
                          gap: "16px",
                          flexWrap: "wrap",
                          alignItems: "center",
                          fontSize: "0.82rem",
                        }}
                      >
                        <div style={{ textAlign: "right" }}>
                          <div style={{ color: "#64748b", fontSize: "0.72rem" }}>Líquido Sistema</div>
                          <div className="mono" style={{ fontWeight: 700, color: "#334155" }}>
                            {formatCurrency(srv.liquidoSistema)}
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ color: "#64748b", fontSize: "0.72rem" }}>Líquido PDF IPM</div>
                          <div className="mono" style={{ fontWeight: 700, color: "#1d4ed8" }}>
                            {formatCurrency(srv.liquidoIpm)}
                          </div>
                        </div>
                        <div style={{ textAlign: "right", minWidth: "96px" }}>
                          <div style={{ color: "#64748b", fontSize: "0.72rem" }}>Diferença</div>
                          <div
                            className="mono"
                            style={{
                              fontWeight: 800,
                              color:
                                Math.abs(srv.diferencaLiquida) < 0.02 ? "#059669" : "#be123c",
                            }}
                          >
                            {srv.diferencaLiquida > 0 ? "+" : ""}
                            {formatCurrency(srv.diferencaLiquida)}
                          </div>
                        </div>
                        {srv.employeeId && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onAbrirServidorNoRaioX(srv.employeeId!)}
                          >
                            Raio-X
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Tabela detalhada de diferenças uma a uma */}
                    {aberto && srv.diferencas.length > 0 && (
                      <div style={{ marginTop: "14px" }}>
                        <div
                          tabIndex={0}
                          role="region"
                          aria-label={`Diferenças de ${srv.nome}`}
                          className="table-wrapper"
                        >
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th style={{ width: "42px" }}>Ok</th>
                                <th>Cód. / Descrição</th>
                                <th>Tipo de Ajuste</th>
                                <th className="text-right">Previsto Sistema</th>
                                <th className="text-right">PDF IPM</th>
                                <th className="text-right">Diferença</th>
                                <th>O que será alterado</th>
                              </tr>
                            </thead>
                            <tbody>
                              {srv.diferencas.map((d) => {
                                const checked = selecionados.has(d.id);
                                const escopoInfo = BADGE_ESCOPO[d.escopo];
                                return (
                                  <tr
                                    key={d.id}
                                    style={{
                                      background: checked ? "#eff6ff" : undefined,
                                    }}
                                  >
                                    <td>
                                      <input
                                        type="checkbox"
                                        aria-label={`Confirmar ajuste ${d.codigoRubrica} ${d.descricao} de ${srv.nome}`}
                                        checked={checked}
                                        onChange={() => alternarItem(d.id)}
                                        style={{ width: "17px", height: "17px", cursor: "pointer" }}
                                      />
                                    </td>
                                    <td>
                                      <div style={{ fontWeight: 700, color: "#0f172a" }}>
                                        <span className="mono" style={{ color: "#1d4ed8", marginRight: "6px" }}>
                                          {d.codigoRubrica}
                                        </span>
                                        {d.descricao}
                                      </div>
                                    </td>
                                    <td>
                                      <span className={escopoInfo.className}>{escopoInfo.label}</span>
                                    </td>
                                    <td className="mono text-right" style={{ fontSize: "0.82rem" }}>
                                      {d.detalheSistema}
                                    </td>
                                    <td
                                      className="mono text-right"
                                      style={{ fontSize: "0.82rem", fontWeight: 700, color: "#1d4ed8" }}
                                    >
                                      {d.detalheIpm}
                                    </td>
                                    <td
                                      className="mono text-right"
                                      style={{
                                        fontWeight: 800,
                                        color:
                                          Math.abs(d.diferenca) < 0.01
                                            ? "#64748b"
                                            : d.diferenca > 0
                                            ? "#047857"
                                            : "#be123c",
                                      }}
                                    >
                                      {d.diferenca > 0 ? "+" : ""}
                                      {formatCurrency(d.diferenca)}
                                    </td>
                                    <td style={{ fontSize: "0.8rem", color: "#334155" }}>
                                      {d.acaoResumo}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "8px",
                            marginTop: "10px",
                          }}
                        >
                          <div style={{ display: "flex", gap: "8px" }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => marcarTodosServidor(srv, true)}
                            >
                              Marcar todas deste servidor
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => marcarTodosServidor(srv, false)}
                            >
                              Limpar
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={aplicando || marcadosSrv.length === 0}
                            onClick={() =>
                              void aplicarListaAjustes(
                                marcadosSrv.map((m) => m.payload),
                                `${srv.nome} — ${marcadosSrv.length} item(ns)`
                              )
                            }
                          >
                            Confirmar {marcadosSrv.length} ajuste(s) deste servidor
                          </button>
                        </div>
                      </div>
                    )}

                    {aberto && srv.diferencas.length === 0 && (
                      <div
                        style={{
                          marginTop: "10px",
                          padding: "10px 12px",
                          borderRadius: "8px",
                          background: "#ecfdf5",
                          color: "#065f46",
                          fontSize: "0.84rem",
                          fontWeight: 600,
                        }}
                      >
                        ✅ Todas as verbas, bases, descontos e salário líquido conferem exatamente
                        com o PDF da IPM.
                      </div>
                    )}
                  </section>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
