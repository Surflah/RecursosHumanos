"use client";

import React, { useEffect, useState } from "react";
import { ConfiguracaoAlertasEmail } from "@/core/types";
import { RelatorioAlertasPortariasEmail } from "@/core/portarias-alertas-email";
import { formatCompetenciaBr } from "@/lib/formatters";

interface StatusEmail {
  configurado: boolean;
  modo: "GMAIL_OAUTH" | "NAO_CONFIGURADO";
  emailAutenticado: string | null;
  temCredentials: boolean;
  detalhe: string;
}

interface HistoricoEnvio {
  id: number;
  acao: string;
  entidade: string;
  detalhes: string;
  usuario: string;
  createdAt: string;
}

const DEFAULT_CFG: ConfiguracaoAlertasEmail = {
  ativo: true,
  remetenteEmail: "controleinterno@camaraitapoa.sc.gov.br",
  remetenteNome: "Controle Interno — Câmara Municipal de Itapoá",
  destinatarios: [
    "anapaula@camaraitapoa.sc.gov.br",
    "elisama@camaraitapoa.sc.gov.br",
  ],
  copiaCc: [],
  diaEnvioMes: 1,
  horaEnvio: "08:00",
  mesesRetroativosVerificacaoSapl: 6,
  mesesAntecedencia: 2,
  enviarMesmoSemPendencias: false,
  ultimoEnvioCompetencia: null,
  ultimoEnvioEm: null,
  ultimoEnvioStatus: null,
  ultimoEnvioResumo: null,
};

export default function ConfiguracaoAlertasEmailPanel() {
  const [config, setConfig] = useState<ConfiguracaoAlertasEmail>(DEFAULT_CFG);
  const [statusEmail, setStatusEmail] = useState<StatusEmail | null>(null);
  const [historico, setHistorico] = useState<HistoricoEnvio[]>([]);
  const [competenciaPreview, setCompetenciaPreview] = useState("2026-12");

  const [novoDestinatario, setNovoDestinatario] = useState("");
  const [novoCc, setNovoCc] = useState("");
  const [codigoOAuth, setCodigoOAuth] = useState("");
  const [urlOAuthGerada, setUrlOAuthGerada] = useState<string | null>(null);

  const [relatorio, setRelatorio] = useState<RelatorioAlertasPortariasEmail | null>(null);
  const [previewEmail, setPreviewEmail] = useState<{
    assunto: string;
    html: string;
    texto: string;
  } | null>(null);

  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [autorizando, setAutorizando] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      const res = await fetch("/api/alertas-email");
      const data = await res.json();
      if (res.ok) {
        setConfig(data.config || DEFAULT_CFG);
        setStatusEmail(data.statusEmail || null);
        setHistorico(data.historicoEnvios || []);
        if (data.competenciaAtual) setCompetenciaPreview(data.competenciaAtual);
      }
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  function adicionarDestinatario() {
    const email = novoDestinatario.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAviso({ tipo: "erro", texto: "Informe um e-mail destinatário válido." });
      return;
    }
    if (!config.destinatarios.includes(email)) {
      setConfig({ ...config, destinatarios: [...config.destinatarios, email] });
    }
    setNovoDestinatario("");
    setAviso(null);
  }

  function removerDestinatario(email: string) {
    setConfig({
      ...config,
      destinatarios: config.destinatarios.filter((e) => e !== email),
    });
  }

  function adicionarCc() {
    const email = novoCc.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAviso({ tipo: "erro", texto: "Informe um e-mail válido para cópia (CC)." });
      return;
    }
    if (!config.copiaCc.includes(email)) {
      setConfig({ ...config, copiaCc: [...config.copiaCc, email] });
    }
    setNovoCc("");
    setAviso(null);
  }

  function removerCc(email: string) {
    setConfig({
      ...config,
      copiaCc: config.copiaCc.filter((e) => e !== email),
    });
  }

  async function salvarConfig(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setAviso(null);
    try {
      const res = await fetch("/api/alertas-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "salvar_config", ...config }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: data.error || "Falha ao salvar configurações." });
        return;
      }
      setConfig(data.config);
      setAviso({
        tipo: "ok",
        texto: "Configurações de alertas mensais por e-mail salvas com sucesso!",
      });
    } finally {
      setSalvando(false);
    }
  }

  async function iniciarAutorizacaoGoogle() {
    setAutorizando(true);
    setAviso(null);
    try {
      const res = await fetch("/api/alertas-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "gerar_url_oauth",
          loginHint: config.remetenteEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setAviso({ tipo: "erro", texto: data.error || "Erro ao gerar URL de autorização." });
        return;
      }
      setUrlOAuthGerada(data.url);
      window.open(data.url, "_blank", "noopener,noreferrer");
    } finally {
      setAutorizando(false);
    }
  }

  async function concluirAutorizacaoGoogle() {
    setAutorizando(true);
    setAviso(null);
    try {
      const res = await fetch("/api/alertas-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "concluir_oauth", codigoOuUrl: codigoOAuth }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: data.error || "Falha ao concluir autorização." });
        return;
      }
      setStatusEmail(data.statusEmail);
      setCodigoOAuth("");
      setUrlOAuthGerada(null);
      setAviso({
        tipo: "ok",
        texto: `Conta Gmail autorizada com sucesso: ${data.email || "pronta para envios"}.`,
      });
    } finally {
      setAutorizando(false);
    }
  }

  async function sincronizarEPrevisualizar() {
    setSincronizando(true);
    setAviso(null);
    try {
      const res = await fetch("/api/alertas-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "sincronizar_e_preview",
          competencia: competenciaPreview,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: data.error || "Erro ao gerar prévia." });
        return;
      }
      setRelatorio(data.relatorio);
      setPreviewEmail(data.email);
      setAviso({
        tipo: "ok",
        texto: `SAPL sincronizado e prévia gerada para ${formatCompetenciaBr(
          data.competencia
        )} (${data.relatorio.saplSincronizado.novasPortariasDetectadas} nova(s) portaria(s) importada(s)).`,
      });
    } finally {
      setSincronizando(false);
    }
  }

  async function enviarEmailAgora() {
    setEnviando(true);
    setAviso(null);
    try {
      const res = await fetch("/api/alertas-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "enviar_agora",
          competencia: competenciaPreview,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: data.error || "Erro ao enviar e-mail." });
        return;
      }
      setRelatorio(data.relatorio);
      setPreviewEmail(data.email);
      if (data.config) setConfig(data.config);
      if (data.historicoEnvios) setHistorico(data.historicoEnvios);
      setAviso({
        tipo: "ok",
        texto: `E-mail enviado com sucesso de ${data.remetenteUsado} para ${config.destinatarios.join(
          ", "
        )}!`,
      });
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) {
    return (
      <div className="card" style={{ padding: "32px", textAlign: "center" }}>
        Carregando configurações de alertas por e-mail...
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {aviso && (
        <div
          role={aviso.tipo === "erro" ? "alert" : "status"}
          className={`alert-banner ${aviso.tipo === "ok" ? "alert-emerald" : "alert-rose"}`}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
            <span>{aviso.texto}</span>
            <button
              type="button"
              onClick={() => setAviso(null)}
              style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 800 }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Card 1: Conexão Gmail OAuth2 */}
      <section className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "12px",
          }}
        >
          <div>
            <h2 style={{ fontSize: "1.08rem", fontWeight: 800 }}>
              1. Conexão da Conta Remetente (Gmail API)
            </h2>
            <p style={{ fontSize: "0.84rem", color: "#64748b", marginTop: "2px" }}>
              Permite que o sistema envie os alertas diretamente de{" "}
              <strong>{config.remetenteEmail}</strong> usando permissão restrita de envio
              (<code>gmail.send</code>).
            </p>
          </div>
          <span
            className={`badge ${statusEmail?.configurado ? "badge-emerald" : "badge-amber"}`}
            style={{ fontSize: "0.8rem", padding: "6px 12px" }}
          >
            {statusEmail?.configurado
              ? `✅ Conectado: ${statusEmail.emailAutenticado || "Gmail"}`
              : "⚠️ Pendente de autorização"}
          </span>
        </div>

        <p style={{ fontSize: "0.84rem", color: "#475569", marginBottom: "14px" }}>
          {statusEmail?.detalhe}
        </p>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={autorizando || !statusEmail?.temCredentials}
            onClick={() => void iniciarAutorizacaoGoogle()}
          >
            {statusEmail?.configurado
              ? "🔄 Reautorizar conta no Google (Gmail)"
              : "🔗 Autorizar conta no Google (Gmail)"}
          </button>
          {urlOAuthGerada && (
            <a
              href={urlOAuthGerada}
              target="_blank"
              rel="noopener noreferrer"
              className="badge badge-slate"
              style={{ textDecoration: "none", padding: "7px 10px" }}
            >
              Abrir link novamente ↗
            </a>
          )}
        </div>

        {(urlOAuthGerada || !statusEmail?.configurado) && statusEmail?.temCredentials && (
          <div
            style={{
              marginTop: "14px",
              padding: "12px 14px",
              borderRadius: "10px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: "0.81rem", color: "#475569", marginBottom: "8px" }}>
              Após autorizar na conta <strong>{config.remetenteEmail}</strong>, o navegador será
              redirecionado para uma página <code>http://localhost/?code=...</code> (mesmo que não
              carregue). Copie a <strong>URL completa da barra de endereço</strong> e cole abaixo:
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <input
                type="text"
                aria-label="URL ou código de retorno OAuth do Google"
                placeholder="Cole aqui http://localhost/?code=4/0A... ou apenas o código"
                value={codigoOAuth}
                onChange={(e) => setCodigoOAuth(e.target.value)}
                style={{
                  flex: "1 1 320px",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "0.84rem",
                }}
              />
              <button
                type="button"
                className="btn btn-primary"
                disabled={autorizando || !codigoOAuth.trim()}
                onClick={() => void concluirAutorizacaoGoogle()}
              >
                Confirmar Autorização
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Card 2: Remetente, Destinatários e Agendamento */}
      <form className="card" onSubmit={salvarConfig}>
        <h2 style={{ fontSize: "1.08rem", fontWeight: 800, marginBottom: "6px" }}>
          2. Destinatários, Remetente e Agendamento Mensal
        </h2>
        <p style={{ fontSize: "0.84rem", color: "#64748b", marginBottom: "16px" }}>
          Todo início de mês o servidor sincroniza o SAPL automaticamente, verifica se alguma
          portaria de meses anteriores ficou faltando no SAPL e dispara o e-mail para os endereços
          abaixo.
        </p>

        <div className="form-grid" style={{ marginBottom: "16px" }}>
          <div className="field">
            <label htmlFor="alerta-ativo" style={{ display: "flex", gap: "8px", alignItems: "center", cursor: "pointer" }}>
              <input
                id="alerta-ativo"
                type="checkbox"
                checked={config.ativo}
                onChange={(e) => setConfig({ ...config, ativo: e.target.checked })}
                style={{ width: "17px", height: "17px" }}
              />
              <strong>Disparo mensal automático ativo</strong>
            </label>
          </div>

          <div className="field">
            <label
              htmlFor="alerta-sem-pend"
              style={{ display: "flex", gap: "8px", alignItems: "center", cursor: "pointer" }}
            >
              <input
                id="alerta-sem-pend"
                type="checkbox"
                checked={config.enviarMesmoSemPendencias}
                onChange={(e) =>
                  setConfig({ ...config, enviarMesmoSemPendencias: e.target.checked })
                }
                style={{ width: "17px", height: "17px" }}
              />
              Enviar mesmo quando não houver pendências
            </label>
          </div>

          <div className="field">
            <label htmlFor="alerta-remetente-email">E-mail Remetente</label>
            <input
              id="alerta-remetente-email"
              type="email"
              required
              value={config.remetenteEmail}
              onChange={(e) => setConfig({ ...config, remetenteEmail: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="alerta-remetente-nome">Nome de Exibição do Remetente</label>
            <input
              id="alerta-remetente-nome"
              type="text"
              required
              value={config.remetenteNome}
              onChange={(e) => setConfig({ ...config, remetenteNome: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="alerta-dia-mes">Dia do mês para disparo (1 a 28)</label>
            <input
              id="alerta-dia-mes"
              type="number"
              min={1}
              max={28}
              required
              value={config.diaEnvioMes}
              onChange={(e) =>
                setConfig({ ...config, diaEnvioMes: Number(e.target.value) || 1 })
              }
            />
          </div>

          <div className="field">
            <label htmlFor="alerta-retroativos">
              Meses anteriores p/ conferir se faltou no SAPL
            </label>
            <input
              id="alerta-retroativos"
              type="number"
              min={1}
              max={24}
              required
              value={config.mesesRetroativosVerificacaoSapl}
              onChange={(e) =>
                setConfig({
                  ...config,
                  mesesRetroativosVerificacaoSapl: Number(e.target.value) || 6,
                })
              }
            />
          </div>

          <div className="field">
            <label htmlFor="alerta-antecedencia">
              Meses de antecedência (avisos futuros)
            </label>
            <input
              id="alerta-antecedencia"
              type="number"
              min={0}
              max={6}
              required
              value={config.mesesAntecedencia}
              onChange={(e) =>
                setConfig({ ...config, mesesAntecedencia: Number(e.target.value) || 0 })
              }
            />
          </div>
        </div>

        {/* Lista Editável de Destinatários */}
        <div style={{ marginBottom: "16px" }}>
          <div style={{ fontWeight: 700, fontSize: "0.88rem", marginBottom: "8px", color: "#0f172a" }}>
            Destinatários ({config.destinatarios.length})
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "10px" }}>
            {config.destinatarios.map((email) => (
              <span
                key={email}
                className="badge badge-emerald"
                style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "6px 10px", fontSize: "0.82rem" }}
              >
                <span className="mono">{email}</span>
                <button
                  type="button"
                  aria-label={`Remover destinatário ${email}`}
                  onClick={() => removerDestinatario(email)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "#065f46",
                    fontWeight: 800,
                    padding: 0,
                  }}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <input
              type="email"
              aria-label="Adicionar e-mail destinatário"
              placeholder="Adicionar outro e-mail (ex.: rh@camaraitapoa.sc.gov.br)"
              value={novoDestinatario}
              onChange={(e) => setNovoDestinatario(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  adicionarDestinatario();
                }
              }}
              style={{
                flex: "1 1 280px",
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "0.85rem",
              }}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={adicionarDestinatario}
            >
              + Adicionar Destinatário
            </button>
          </div>
        </div>

        {/* Lista Editável de CC */}
        <div style={{ marginBottom: "18px" }}>
          <div style={{ fontWeight: 700, fontSize: "0.86rem", marginBottom: "8px", color: "#334155" }}>
            Em Cópia / CC (opcional — {config.copiaCc.length})
          </div>
          {config.copiaCc.length > 0 && (
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "10px" }}>
              {config.copiaCc.map((email) => (
                <span
                  key={email}
                  className="badge badge-slate"
                  style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "6px 10px", fontSize: "0.82rem" }}
                >
                  <span className="mono">{email}</span>
                  <button
                    type="button"
                    aria-label={`Remover CC ${email}`}
                    onClick={() => removerCc(email)}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "#334155",
                      fontWeight: 800,
                      padding: 0,
                    }}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <input
              type="email"
              aria-label="Adicionar e-mail em cópia"
              placeholder="Adicionar e-mail em cópia (opcional)"
              value={novoCc}
              onChange={(e) => setNovoCc(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  adicionarCc();
                }
              }}
              style={{
                flex: "1 1 280px",
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "0.85rem",
              }}
            />
            <button type="button" className="btn btn-secondary btn-sm" onClick={adicionarCc}>
              + Adicionar CC
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-emerald" disabled={salvando}>
          {salvando ? "Salvando..." : "💾 Salvar Configurações de E-mail"}
        </button>
      </form>

      {/* Card 3: Sincronização SAPL, Pré-visualização e Envio Manual */}
      <section className="card">
        <h2 style={{ fontSize: "1.08rem", fontWeight: 800, marginBottom: "6px" }}>
          3. Sincronização SAPL, Pré-visualização e Disparo Manual
        </h2>
        <p style={{ fontSize: "0.84rem", color: "#64748b", marginBottom: "14px" }}>
          O agendamento automático roda diariamente às <strong>08:00 (Brasília)</strong> na VPS e
          dispara uma única vez por mês a partir do dia <strong>{config.diaEnvioMes}</strong>. Você
          também pode pré-visualizar ou disparar manualmente abaixo:
        </p>

        <div
          style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
            alignItems: "center",
            marginBottom: "14px",
          }}
        >
          <input
            type="month"
            aria-label="Competência de referência para prévia ou envio"
            value={competenciaPreview}
            onChange={(e) => setCompetenciaPreview(e.target.value)}
            style={{
              padding: "8px 12px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              fontWeight: 700,
            }}
          />
          <button
            type="button"
            className="btn btn-secondary"
            disabled={sincronizando}
            onClick={() => void sincronizarEPrevisualizar()}
          >
            {sincronizando
              ? "Sincronizando SAPL..."
              : "🔄 Sincronizar SAPL e Pré-visualizar"}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={enviando || !statusEmail?.configurado}
            onClick={() => void enviarEmailAgora()}
          >
            {enviando
              ? "Enviando e-mail..."
              : "📨 Sincronizar SAPL e Enviar E-mail Agora"}
          </button>
        </div>

        {config.ultimoEnvioEm && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "9px",
              background: config.ultimoEnvioStatus === "OK" ? "#ecfdf5" : "#fef2f2",
              border: `1px solid ${config.ultimoEnvioStatus === "OK" ? "#a7f3d0" : "#fecaca"}`,
              color: config.ultimoEnvioStatus === "OK" ? "#065f46" : "#991b1b",
              fontSize: "0.82rem",
              marginBottom: "14px",
            }}
          >
            <strong>Último disparo registrado:</strong>{" "}
            {new Date(config.ultimoEnvioEm).toLocaleString("pt-BR")} (
            {config.ultimoEnvioCompetencia
              ? formatCompetenciaBr(config.ultimoEnvioCompetencia)
              : "—"}
            ) — {config.ultimoEnvioResumo}
          </div>
        )}

        {relatorio && previewEmail && (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">Atrasadas Não Localizadas no SAPL</span>
                <span className="kpi-value mono" style={{ color: "#be123c" }}>
                  {relatorio.pendentesAtrasadasNaoLocalizadasSapl.length}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Do Mês ({formatCompetenciaBr(relatorio.competenciaReferencia)})</span>
                <span className="kpi-value mono" style={{ color: "#d97706" }}>
                  {relatorio.confeccionarNoMes.length}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Avisos Antecipados</span>
                <span className="kpi-value mono" style={{ color: "#1d4ed8" }}>
                  {relatorio.avisosAntecipados.length}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Novas Portarias do SAPL</span>
                <span className="kpi-value mono" style={{ color: "#059669" }}>
                  {relatorio.saplSincronizado.novasPortariasDetectadas}
                </span>
              </div>
            </div>

            <div
              style={{
                border: "1px solid #cbd5e1",
                borderRadius: "10px",
                overflow: "hidden",
                background: "#f8fafc",
              }}
            >
              <div
                style={{
                  padding: "10px 14px",
                  borderBottom: "1px solid #e2e8f0",
                  fontSize: "0.84rem",
                }}
              >
                <strong>Assunto:</strong> {previewEmail.assunto}
              </div>
              <iframe
                title="Pré-visualização do e-mail de alertas de portarias"
                srcDoc={previewEmail.html}
                sandbox=""
                style={{ width: "100%", height: "540px", border: "none", background: "#f1f5f9" }}
              />
            </div>
          </div>
        )}
      </section>

      {historico.length > 0 && (
        <section className="card">
          <h2 style={{ fontSize: "1.02rem", fontWeight: 800, marginBottom: "10px" }}>
            Histórico de Disparos de E-mail
          </h2>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data / Hora</th>
                  <th>Usuário</th>
                  <th>Competência</th>
                  <th>Detalhes</th>
                </tr>
              </thead>
              <tbody>
                {historico.slice(0, 15).map((h) => (
                  <tr key={h.id}>
                    <td className="mono" style={{ fontSize: "0.78rem" }}>
                      {new Date(h.createdAt).toLocaleString("pt-BR")}
                    </td>
                    <td className="mono">{h.usuario}</td>
                    <td className="mono">{h.entidade}</td>
                    <td style={{ fontSize: "0.81rem", color: "#334155" }}>{h.detalhes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
