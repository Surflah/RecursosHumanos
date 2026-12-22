"use client";

import React, { useEffect, useState } from "react";
import {
  ConfiguracaoGeralFolha,
  FaixaAuxilioSaude,
  FaixaInss,
  FaixaIrrf,
  FuncaoGratificadaConfig,
  PadraoVencimento,
} from "@/core/types";
import { DEFAULT_CONFIG_FOLHA } from "@/core/seed-2026";
import { formatCurrency } from "@/lib/formatters";
import { round2 } from "@/core/payroll-engine";
import ConfiguracaoAlertasEmailPanel from "@/components/ConfiguracaoAlertasEmailPanel";

interface UserItem {
  id: string;
  username: string;
  nome: string;
  role: "ADMIN" | "RH";
  ativo: boolean;
}

interface AuditItem {
  id: number;
  acao: string;
  entidade: string;
  detalhes: string;
  usuario: string;
  createdAt: string;
}

export default function ConfiguracoesPage() {
  const [aba, setAba] = useState<
    "VERBAS" | "FG_SAUDE" | "TRIBUTOS" | "EMAIL_ALERTAS" | "USUARIOS" | "AUDITORIA"
  >("VERBAS");

  const [config, setConfig] = useState<ConfiguracaoGeralFolha>(DEFAULT_CONFIG_FOLHA);
  const [padroes, setPadroes] = useState<PadraoVencimento[]>([]);
  const [fgs, setFgs] = useState<FuncaoGratificadaConfig[]>([]);
  const [faixasSaude, setFaixasSaude] = useState<FaixaAuxilioSaude[]>([]);
  const [faixasInss, setFaixasInss] = useState<FaixaInss[]>([]);
  const [faixasIrrf, setFaixasIrrf] = useState<FaixaIrrf[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  // Gestão de usuários
  const [newUsername, setNewUsername] = useState("");
  const [newUserNome, setNewUserNome] = useState("");
  const [newUserPass, setNewUserPass] = useState("");
  const [newUserRole, setNewUserRole] = useState<"ADMIN" | "RH">("RH");
  const [senhaAlvoId, setSenhaAlvoId] = useState("");
  const [novaSenhaInput, setNovaSenhaInput] = useState("");

  async function carregarTudo() {
    setLoading(true);
    try {
      const [resCfg, resUsers] = await Promise.all([
        fetch("/api/config"),
        fetch("/api/users"),
      ]);
      const dataCfg = await resCfg.json();
      const dataUsers = await resUsers.json();
      if (resCfg.ok) {
        setConfig(dataCfg.tables.config);
        setPadroes(dataCfg.tables.padroes || []);
        setFgs(dataCfg.tables.funcoesGratificadas || []);
        setFaixasSaude(dataCfg.tables.faixasAuxilioSaude || []);
        setFaixasInss(dataCfg.tables.faixasInss || []);
        setFaixasIrrf(dataCfg.tables.faixasIrrf || []);
        setAuditLogs(dataCfg.auditLogs || []);
      }
      if (resUsers.ok) {
        setUsers(dataUsers.users || []);
        if (dataUsers.users?.length > 0 && !senhaAlvoId) {
          setSenhaAlvoId(dataUsers.users[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregarTudo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function salvarSecao(secao: string, dados: unknown, mensagemOk: string) {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secao, dados }),
      });
      const data = await res.json();
      if (res.ok) {
        setAuditLogs(data.auditLogs || []);
        setMsg({ tipo: "ok", texto: mensagemOk });
      } else {
        setMsg({ tipo: "erro", texto: data.error || "Falha ao salvar configuração." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function criarUsuario(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "criar_usuario",
          username: newUsername,
          nome: newUserNome,
          password: newUserPass,
          role: newUserRole,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setUsers(data.users);
        setNewUsername("");
        setNewUserNome("");
        setNewUserPass("");
        setMsg({ tipo: "ok", texto: "Novo usuário de acesso criado com sucesso!" });
      } else {
        setMsg({ tipo: "erro", texto: data.error || "Erro ao criar usuário." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function alterarSenha(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "alterar_senha",
          id: senhaAlvoId,
          novaSenha: novaSenhaInput,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNovaSenhaInput("");
        setMsg({ tipo: "ok", texto: "Senha atualizada com sucesso!" });
      } else {
        setMsg({ tipo: "erro", texto: data.error || "Erro ao alterar senha." });
      }
    } finally {
      setSaving(false);
    }
  }

  const valorPadraoCap =
    padroes.find((p) => p.codigo === config.capacitacaoPadraoBaseCodigo)?.valorBase || 13075.6;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Configurações de Verbas, Alíquotas &amp; Acesso</h1>
          <p className="page-subtitle">
            Parametrize cada regra individualmente: Anuênio, Capacitação sobre Padrão 7, Formações,
            FGs, UPM (Art. 88), Auxílio Saúde (Art. 93), INSS, IPESI, IRRF e Usuários
          </p>
        </div>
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
          className={`tab-btn ${aba === "VERBAS" ? "active" : ""}`}
          onClick={() => setAba("VERBAS")}
        >
          ⚙️ Anuênio, Capacitação, Formação &amp; Benefícios
        </button>
        <button
          type="button"
          className={`tab-btn ${aba === "FG_SAUDE" ? "active" : ""}`}
          onClick={() => setAba("FG_SAUDE")}
        >
          🏥 Funções Gratificadas (FG) &amp; Tabela Auxílio Saúde
        </button>
        <button
          type="button"
          className={`tab-btn ${aba === "TRIBUTOS" ? "active" : ""}`}
          onClick={() => setAba("TRIBUTOS")}
        >
          📊 Previdência (IPESI / INSS) &amp; Tabela IRRF 2026
        </button>
        <button
          type="button"
          className={`tab-btn ${aba === "EMAIL_ALERTAS" ? "active" : ""}`}
          onClick={() => setAba("EMAIL_ALERTAS")}
        >
          📧 Alertas por E-mail (Portarias)
        </button>
        <button
          type="button"
          className={`tab-btn ${aba === "USUARIOS" ? "active" : ""}`}
          onClick={() => setAba("USUARIOS")}
        >
          🔐 Logins e Senhas de Acesso
        </button>
        <button
          type="button"
          className={`tab-btn ${aba === "AUDITORIA" ? "active" : ""}`}
          onClick={() => setAba("AUDITORIA")}
        >
          📜 Auditoria ({auditLogs.length})
        </button>
      </div>

      {loading ? (
        <div className="card" style={{ padding: "36px", textAlign: "center" }}>
          Carregando parâmetros do sistema...
        </div>
      ) : aba === "VERBAS" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            salvarSecao(
              "config_geral",
              config,
              "Regras de Anuênio, Capacitação, Formação, UPM e Benefícios salvas com sucesso!"
            );
          }}
          style={{ display: "flex", flexDirection: "column", gap: "20px" }}
        >
          {/* Bloco 1: Anuênio */}
          <section className="card">
            <h2 style={{ fontSize: "1.05rem", fontWeight: 800, marginBottom: "12px" }}>
              1. Regra do Anuênio (Art. 23 Res. 07/2014 &amp; Art. 84 LC 44/2014)
            </h2>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="cfg-anu-cod">Código da Verba</label>
                <input
                  id="cfg-anu-cod"
                  type="text"
                  value={config.anuenioCodigoRubrica}
                  onChange={(e) =>
                    setConfig({ ...config, anuenioCodigoRubrica: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-anu-inc">Aumento da Referência a Cada Ano (%)</label>
                <span className="field-hint">Aplicado no mês selecionado na ficha do servidor</span>
                <input
                  id="cfg-anu-inc"
                  type="number"
                  step="0.5"
                  value={config.anuenioIncrementoAnualPct}
                  onChange={(e) =>
                    setConfig({ ...config, anuenioIncrementoAnualPct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-anu-teto">Teto Máximo do Anuênio (%)</label>
                <span className="field-hint">Limite legal sobre o vencimento</span>
                <input
                  id="cfg-anu-teto"
                  type="number"
                  step="1"
                  value={config.anuenioTetoPct}
                  onChange={(e) => setConfig({ ...config, anuenioTetoPct: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-prog-int">Interstício de Progressão Funcional (Anos)</label>
                <span className="field-hint">Padrão legal: a cada 2 anos</span>
                <input
                  id="cfg-prog-int"
                  type="number"
                  min="1"
                  value={config.progressaoIntersticioAnos}
                  onChange={(e) =>
                    setConfig({ ...config, progressaoIntersticioAnos: Number(e.target.value) })
                  }
                />
              </div>
            </div>
          </section>

          {/* Bloco 2: Capacitação e Formação sobre Padrão 7 */}
          <section className="card">
            <h2 style={{ fontSize: "1.05rem", fontWeight: 800, marginBottom: "6px" }}>
              2. Adicional de Capacitação &amp; Formação Acadêmica (Art. 22 Res. 07/2014)
            </h2>
            <p style={{ fontSize: "0.84rem", color: "#64748b", marginBottom: "14px" }}>
              Base selecionada atualmente:{" "}
              <strong>
                Padrão {config.capacitacaoPadraoBaseCodigo} ({formatCurrency(valorPadraoCap)})
              </strong>{" "}
              → Cada <strong>{config.capacitacaoPctPorCurso}%</strong> equivale hoje a{" "}
              <strong className="mono">
                {formatCurrency(round2(valorPadraoCap * (config.capacitacaoPctPorCurso / 100)))}
              </strong>{" "}
              mensais.
            </p>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="cfg-cap-pad">Padrão Base do Cálculo</label>
                <select
                  id="cfg-cap-pad"
                  value={config.capacitacaoPadraoBaseCodigo}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      capacitacaoPadraoBaseCodigo: e.target.value,
                      formacaoPadraoBaseCodigo: e.target.value,
                    })
                  }
                >
                  {padroes.map((p) => (
                    <option key={p.id} value={p.codigo}>
                      Padrão {p.codigo} — {formatCurrency(p.valorBase)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cfg-cap-pct">% por Curso de Capacitação (80h)</label>
                <input
                  id="cfg-cap-pct"
                  type="number"
                  step="0.5"
                  value={config.capacitacaoPctPorCurso}
                  onChange={(e) =>
                    setConfig({ ...config, capacitacaoPctPorCurso: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-cap-teto">
                  Teto Capacitação (% — 0 = Sem Teto Acumulado, Art. 23 Res. 07/2014)
                </label>
                <input
                  id="cfg-cap-teto"
                  type="number"
                  step="1"
                  min={0}
                  value={config.capacitacaoTetoPct}
                  onChange={(e) =>
                    setConfig({ ...config, capacitacaoTetoPct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-grad-dir">% Graduação Área Direta (1 curso)</label>
                <input
                  id="cfg-grad-dir"
                  type="number"
                  step="1"
                  value={config.formacaoGraduacaoDiretaPct}
                  onChange={(e) =>
                    setConfig({ ...config, formacaoGraduacaoDiretaPct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-pos-dir">% Especialização/Pós Área Direta (1 curso)</label>
                <input
                  id="cfg-pos-dir"
                  type="number"
                  step="1"
                  value={config.formacaoPosDiretaPct}
                  onChange={(e) =>
                    setConfig({ ...config, formacaoPosDiretaPct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-mest-dir">% Mestrado Área Direta</label>
                <input
                  id="cfg-mest-dir"
                  type="number"
                  step="1"
                  value={config.formacaoMestradoDiretaPct}
                  onChange={(e) =>
                    setConfig({ ...config, formacaoMestradoDiretaPct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-dout-dir">% Doutorado Área Direta</label>
                <input
                  id="cfg-dout-dir"
                  type="number"
                  step="1"
                  value={config.formacaoDoutoradoDiretaPct}
                  onChange={(e) =>
                    setConfig({ ...config, formacaoDoutoradoDiretaPct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-tec-dir">% Curso Técnico Área Direta</label>
                <input
                  id="cfg-tec-dir"
                  type="number"
                  step="1"
                  value={config.formacaoTecnicoDiretaPct}
                  onChange={(e) =>
                    setConfig({ ...config, formacaoTecnicoDiretaPct: Number(e.target.value) })
                  }
                />
              </div>
            </div>
          </section>

          {/* Bloco 3: UPM Comissão Art. 88, Alimentação, Associação e Margem */}
          <section className="card">
            <h2 style={{ fontSize: "1.05rem", fontWeight: 800, marginBottom: "6px" }}>
              3. Gratificação Participação em Comissão (Art. 88 — UPM), Auxílio Alimentação &amp; Geral
            </h2>
            <p style={{ fontSize: "0.84rem", color: "#64748b", marginBottom: "14px" }}>
              Valor calculado por ata assinada:{" "}
              <strong className="mono">
                {config.comissaoUpmPorAta} UPM × R$ {config.comissaoValorUpm.toFixed(3)} ={" "}
                {formatCurrency(round2(config.comissaoValorUpm * config.comissaoUpmPorAta))} / ata
              </strong>{" "}
              (limite de {config.comissaoMaxAtasMes} atas/mês).
            </p>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="cfg-upm-val">Valor Unitário da UPM (R$)</label>
                <input
                  id="cfg-upm-val"
                  type="number"
                  step="0.0001"
                  value={config.comissaoValorUpm}
                  onChange={(e) =>
                    setConfig({ ...config, comissaoValorUpm: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-upm-qtd">Quantidade de UPMs por Ata</label>
                <input
                  id="cfg-upm-qtd"
                  type="number"
                  step="1"
                  value={config.comissaoUpmPorAta}
                  onChange={(e) =>
                    setConfig({ ...config, comissaoUpmPorAta: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-upm-max">Limite Máximo de Atas Mensais</label>
                <input
                  id="cfg-upm-max"
                  type="number"
                  min="1"
                  max="15"
                  value={config.comissaoMaxAtasMes}
                  onChange={(e) =>
                    setConfig({ ...config, comissaoMaxAtasMes: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-alim-modo">Regra do Auxílio Alimentação (Cód. 258)</label>
                <select
                  id="cfg-alim-modo"
                  value={config.auxilioAlimentacaoModo || "PERCENTUAL_PADRAO"}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      auxilioAlimentacaoModo: e.target.value as "PERCENTUAL_PADRAO" | "VALOR_FIXO",
                    })
                  }
                >
                  <option value="PERCENTUAL_PADRAO">
                    Percentual sobre o Padrão {config.auxilioAlimentacaoPadraoCodigo || "7"} (Resolução)
                  </option>
                  <option value="VALOR_FIXO">Valor Fixo Manual (R$)</option>
                </select>
              </div>
              {(config.auxilioAlimentacaoModo || "PERCENTUAL_PADRAO") === "PERCENTUAL_PADRAO" ? (
                <div className="field">
                  <label htmlFor="cfg-alim-pct">
                    % Auxílio Alimentação sobre Padrão {config.auxilioAlimentacaoPadraoCodigo || "7"}
                  </label>
                  <span className="field-hint">
                    Hoje ={" "}
                    {formatCurrency(
                      round2(
                        (padroes.find(
                          (p) => p.codigo === (config.auxilioAlimentacaoPadraoCodigo || "7")
                        )?.valorBase || 13075.6) *
                          ((config.auxilioAlimentacaoPercentual ?? 14) / 100)
                      )
                    )}
                  </span>
                  <input
                    id="cfg-alim-pct"
                    type="number"
                    step="0.1"
                    value={config.auxilioAlimentacaoPercentual ?? 14}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        auxilioAlimentacaoPercentual: Number(e.target.value),
                      })
                    }
                  />
                </div>
              ) : (
                <div className="field">
                  <label htmlFor="cfg-alim">Auxílio Alimentação Fixo (R$)</label>
                  <input
                    id="cfg-alim"
                    type="number"
                    step="0.01"
                    value={config.auxilioAlimentacaoValor}
                    onChange={(e) =>
                      setConfig({ ...config, auxilioAlimentacaoValor: Number(e.target.value) })
                    }
                  />
                </div>
              )}
              <div className="field">
                <label htmlFor="cfg-ant-port">Antecedência Alerta de Portaria (Meses)</label>
                <span className="field-hint">Avisa antes de vencer Anuênio/Progressão</span>
                <input
                  id="cfg-ant-port"
                  type="number"
                  min="0"
                  max="6"
                  value={config.mesesAntecedenciaAlertaPortaria ?? 2}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      mesesAntecedenciaAlertaPortaria: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-assoc">Mensalidade Associação (Cód. 120 — R$)</label>
                <input
                  id="cfg-assoc"
                  type="number"
                  step="0.01"
                  value={config.mensalidadeAssociacaoValor}
                  onChange={(e) =>
                    setConfig({ ...config, mensalidadeAssociacaoValor: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-margem">Limite Margem Consignável (%)</label>
                <input
                  id="cfg-margem"
                  type="number"
                  step="1"
                  value={config.margemConsignavelMaxPct}
                  onChange={(e) =>
                    setConfig({ ...config, margemConsignavelMaxPct: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div style={{ marginTop: "18px" }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                💾 Salvar Todas as Regras de Verbas
              </button>
            </div>
          </section>
        </form>
      ) : aba === "FG_SAUDE" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <section className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "14px",
              }}
            >
              <div>
                <h2 style={{ fontSize: "1.08rem", fontWeight: 800 }}>
                  Funções Gratificadas (FG — LC 76/2019 e Res. 07/2014)
                </h2>
                <p style={{ fontSize: "0.84rem", color: "#64748b" }}>
                  Concedidas a servidores efetivos designados para chefia de setor (incidem IRRF,
                  não incidem IPESI)
                </p>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setFgs([
                      ...fgs,
                      {
                        codigo: `FG-0${fgs.length + 1}`,
                        codigoRubrica: "64",
                        descricao: `F.G. ${fgs.length + 1} - LC 76/2019`,
                        valor: 1500,
                        setores: "Novo setor",
                      },
                    ])
                  }
                >
                  + Adicionar FG
                </button>
                <button
                  type="button"
                  className="btn btn-emerald btn-sm"
                  disabled={saving}
                  onClick={() =>
                    salvarSecao(
                      "funcoes_gratificadas",
                      fgs,
                      "Tabela de Funções Gratificadas salva!"
                    )
                  }
                >
                  💾 Salvar FGs
                </button>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Sigla</th>
                    <th>Cód. Verba</th>
                    <th>Descrição no Holerite</th>
                    <th>Valor Mensal (R$)</th>
                    <th>Setores Vinculados</th>
                  </tr>
                </thead>
                <tbody>
                  {fgs.map((fg, idx) => (
                    <tr key={idx}>
                      <td>
                        <input
                          type="text"
                          value={fg.codigo}
                          onChange={(e) => {
                            const c = [...fgs];
                            c[idx] = { ...fg, codigo: e.target.value };
                            setFgs(c);
                          }}
                          style={{ width: "85px", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={fg.codigoRubrica}
                          onChange={(e) => {
                            const c = [...fgs];
                            c[idx] = { ...fg, codigoRubrica: e.target.value };
                            setFgs(c);
                          }}
                          style={{ width: "75px", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={fg.descricao}
                          onChange={(e) => {
                            const c = [...fgs];
                            c[idx] = { ...fg, descricao: e.target.value };
                            setFgs(c);
                          }}
                          style={{ width: "100%", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          value={fg.valor}
                          onChange={(e) => {
                            const c = [...fgs];
                            c[idx] = { ...fg, valor: Number(e.target.value) };
                            setFgs(c);
                          }}
                          style={{ width: "120px", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={fg.setores}
                          onChange={(e) => {
                            const c = [...fgs];
                            c[idx] = { ...fg, setores: e.target.value };
                            setFgs(c);
                          }}
                          style={{ width: "100%", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "14px",
              }}
            >
              <div>
                <h2 style={{ fontSize: "1.08rem", fontWeight: 800 }}>
                  Tabela de Tetos do Auxílio Saúde por Faixa Etária (Art. 93 — Anexo II LC 44/2014)
                </h2>
                <p style={{ fontSize: "0.84rem", color: "#64748b" }}>
                  Reembolso de {config.auxilioSaudeRessarcimentoPct}% do plano contratado limitado ao
                  teto de cada faixa etária
                </p>
              </div>
              <button
                type="button"
                className="btn btn-emerald btn-sm"
                disabled={saving}
                onClick={async () => {
                  await salvarSecao("config_geral", config, "Percentual salvo!");
                  await salvarSecao(
                    "faixas_auxilio_saude",
                    faixasSaude,
                    "Tabela de Auxílio Saúde (Anexo II) atualizada com sucesso!"
                  );
                }}
              >
                💾 Salvar Tabela Auxílio Saúde
              </button>
            </div>

            <div className="field" style={{ maxWidth: "260px", marginBottom: "14px" }}>
              <label htmlFor="cfg-saude-pct">% de Ressarcimento sobre o Plano</label>
              <input
                id="cfg-saude-pct"
                type="number"
                step="1"
                value={config.auxilioSaudeRessarcimentoPct}
                onChange={(e) =>
                  setConfig({ ...config, auxilioSaudeRessarcimentoPct: Number(e.target.value) })
                }
              />
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Faixa Etária</th>
                    <th>Idade Mín.</th>
                    <th>Idade Máx.</th>
                    <th>Teto Máximo Mensal (R$)</th>
                  </tr>
                </thead>
                <tbody>
                  {faixasSaude.map((f, idx) => (
                    <tr key={f.id}>
                      <td>
                        <input
                          type="text"
                          value={f.faixaNome}
                          onChange={(e) => {
                            const c = [...faixasSaude];
                            c[idx] = { ...f, faixaNome: e.target.value };
                            setFaixasSaude(c);
                          }}
                          style={{ padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                        />
                      </td>
                      <td className="mono">{f.idadeMin}</td>
                      <td className="mono">{f.idadeMax}</td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          value={f.tetoContribuicao}
                          onChange={(e) => {
                            const c = [...faixasSaude];
                            c[idx] = { ...f, tetoContribuicao: Number(e.target.value) };
                            setFaixasSaude(c);
                          }}
                          style={{ width: "130px", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : aba === "TRIBUTOS" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <section className="card">
            <h2 style={{ fontSize: "1.08rem", fontWeight: 800, marginBottom: "12px" }}>
              Alíquotas Previdenciárias (IPESI Municipal &amp; INSS Patronal) e Redutor IRRF 2026
            </h2>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="cfg-ipesi-serv">IPESI Servidor Efetivo (% — Cód. 564)</label>
                <input
                  id="cfg-ipesi-serv"
                  type="number"
                  step="0.01"
                  value={config.ipesiAliquotaServidorPct}
                  onChange={(e) =>
                    setConfig({ ...config, ipesiAliquotaServidorPct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-ipesi-pat">IPESI Parte Patronal (%)</label>
                <input
                  id="cfg-ipesi-pat"
                  type="number"
                  step="0.01"
                  value={config.ipesiAliquotaPatronalPct}
                  onChange={(e) =>
                    setConfig({ ...config, ipesiAliquotaPatronalPct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-inss-pat">INSS Parte Patronal RGPS (%)</label>
                <input
                  id="cfg-inss-pat"
                  type="number"
                  step="0.01"
                  value={config.inssPatronalPct}
                  onChange={(e) =>
                    setConfig({ ...config, inssPatronalPct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-inss-fap">INSS Adicional RAT / FAP (%)</label>
                <input
                  id="cfg-inss-fap"
                  type="number"
                  step="0.01"
                  value={config.inssRatFapPct}
                  onChange={(e) =>
                    setConfig({ ...config, inssRatFapPct: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-irrf-dep">Dedução por Dependente IRRF (R$)</label>
                <input
                  id="cfg-irrf-dep"
                  type="number"
                  step="0.01"
                  value={config.irrfDeduccaoDependente}
                  onChange={(e) =>
                    setConfig({ ...config, irrfDeduccaoDependente: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-irrf-simp">Desconto Simplificado Mensal IRRF (R$)</label>
                <input
                  id="cfg-irrf-simp"
                  type="number"
                  step="0.01"
                  value={config.irrfDescontoSimplificado}
                  onChange={(e) =>
                    setConfig({ ...config, irrfDescontoSimplificado: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-irrf-isento">Isenção IRRF 2026 até Bruto (R$)</label>
                <input
                  id="cfg-irrf-isento"
                  type="number"
                  step="0.01"
                  value={config.irrfIsencaoRendimentoAte}
                  onChange={(e) =>
                    setConfig({ ...config, irrfIsencaoRendimentoAte: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-irrf-redlim">Redutor Gradual IRRF 2026 até (R$)</label>
                <input
                  id="cfg-irrf-redlim"
                  type="number"
                  step="0.01"
                  value={config.irrfRedutorRendimentoAte}
                  onChange={(e) =>
                    setConfig({ ...config, irrfRedutorRendimentoAte: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div style={{ marginTop: "14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={config.irrfRedutor2026Ativo}
                  onChange={(e) =>
                    setConfig({ ...config, irrfRedutor2026Ativo: e.target.checked })
                  }
                />
                Aplicar Redutor de Isenção/Transição IRRF 2026 (Lei Federal nº 15.270/2025)
              </label>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  salvarSecao(
                    "config_geral",
                    config,
                    "Alíquotas previdenciárias e parâmetros de IRRF atualizados!"
                  )
                }
              >
                💾 Salvar Alíquotas e Parâmetros
              </button>
            </div>
          </section>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))", gap: "18px" }}>
            <section className="card">
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}>
                <h3 style={{ fontSize: "1rem", fontWeight: 800 }}>Tabela Progressiva INSS 2026</h3>
                <button
                  type="button"
                  className="btn btn-emerald btn-sm"
                  onClick={() =>
                    salvarSecao("faixas_inss", faixasInss, "Faixas de INSS atualizadas!")
                  }
                >
                  Salvar INSS
                </button>
              </div>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Faixa</th>
                      <th>Salário Até (R$)</th>
                      <th>Alíquota (%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {faixasInss.map((f, idx) => (
                      <tr key={f.ordem}>
                        <td className="mono">{f.ordem}ª</td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            value={f.ateValor}
                            onChange={(e) => {
                              const c = [...faixasInss];
                              c[idx] = { ...f, ateValor: Number(e.target.value) };
                              setFaixasInss(c);
                            }}
                            style={{ width: "125px", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.1"
                            value={f.aliquota}
                            onChange={(e) => {
                              const c = [...faixasInss];
                              c[idx] = { ...f, aliquota: Number(e.target.value) };
                              setFaixasInss(c);
                            }}
                            style={{ width: "90px", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card">
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}>
                <h3 style={{ fontSize: "1rem", fontWeight: 800 }}>Tabela Progressiva IRRF</h3>
                <button
                  type="button"
                  className="btn btn-emerald btn-sm"
                  onClick={() =>
                    salvarSecao("faixas_irrf", faixasIrrf, "Faixas de IRRF atualizadas!")
                  }
                >
                  Salvar IRRF
                </button>
              </div>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Até Base (R$)</th>
                      <th>Alíquota (%)</th>
                      <th>Dedução (R$)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {faixasIrrf.map((f, idx) => (
                      <tr key={f.ordem}>
                        <td>
                          {f.ateValor === null ? (
                            <span className="badge badge-slate">Acima do limite</span>
                          ) : (
                            <input
                              type="number"
                              step="0.01"
                              value={f.ateValor}
                              onChange={(e) => {
                                const c = [...faixasIrrf];
                                c[idx] = { ...f, ateValor: Number(e.target.value) };
                                setFaixasIrrf(c);
                              }}
                              style={{ width: "115px", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                            />
                          )}
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.5"
                            value={f.aliquota}
                            onChange={(e) => {
                              const c = [...faixasIrrf];
                              c[idx] = { ...f, aliquota: Number(e.target.value) };
                              setFaixasIrrf(c);
                            }}
                            style={{ width: "80px", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            value={f.parcelaDeduzir}
                            onChange={(e) => {
                              const c = [...faixasIrrf];
                              c[idx] = { ...f, parcelaDeduzir: Number(e.target.value) };
                              setFaixasIrrf(c);
                            }}
                            style={{ width: "105px", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      ) : aba === "USUARIOS" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "20px" }}>
          <section className="card">
            <h2 style={{ fontSize: "1.06rem", fontWeight: 800, marginBottom: "12px" }}>
              Usuários Cadastrados no Sistema
            </h2>
            <div className="table-wrapper" style={{ marginBottom: "18px" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Login</th>
                    <th>Nome</th>
                    <th>Perfil</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {u.username}
                      </td>
                      <td>{u.nome}</td>
                      <td>
                        <span className="badge badge-blue">{u.role}</span>
                      </td>
                      <td>
                        <span className={`badge ${u.ativo ? "badge-emerald" : "badge-rose"}`}>
                          {u.ativo ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={alterarSenha} style={{ borderTop: "1px solid #e2e8f0", paddingTop: "14px" }}>
              <h3 style={{ fontSize: "0.95rem", fontWeight: 800, marginBottom: "10px" }}>
                🔑 Redefinir Senha de Usuário
              </h3>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="usr-sel">Usuário</label>
                  <select
                    id="usr-sel"
                    value={senhaAlvoId}
                    onChange={(e) => setSenhaAlvoId(e.target.value)}
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.username} ({u.nome})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="usr-new-pass">Nova Senha (mín. 6 caracteres)</label>
                  <input
                    id="usr-new-pass"
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={novaSenhaInput}
                    onChange={(e) => setNovaSenhaInput(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                style={{ marginTop: "12px" }}
                disabled={saving}
              >
                Atualizar Senha
              </button>
            </form>
          </section>

          <section className="card">
            <h2 style={{ fontSize: "1.06rem", fontWeight: 800, marginBottom: "12px" }}>
              ➕ Criar Novo Acesso (Equipe RH / Contabilidade / TI)
            </h2>
            <form onSubmit={criarUsuario} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className="field">
                <label htmlFor="new-u-login">Login de Acesso</label>
                <input
                  id="new-u-login"
                  type="text"
                  spellCheck={false}
                  required
                  placeholder="Ex: rh.camara"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="new-u-nome">Nome Completo</label>
                <input
                  id="new-u-nome"
                  type="text"
                  required
                  placeholder="Ex: Setor de Recursos Humanos"
                  value={newUserNome}
                  onChange={(e) => setNewUserNome(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="new-u-role">Perfil</label>
                <select
                  id="new-u-role"
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as "ADMIN" | "RH")}
                >
                  <option value="RH">RH — Gestão de Folha e Servidores</option>
                  <option value="ADMIN">ADMIN — Administração Total</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="new-u-pass">Senha Inicial</label>
                <input
                  id="new-u-pass"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  value={newUserPass}
                  onChange={(e) => setNewUserPass(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-emerald" disabled={saving}>
                Criar Usuário
              </button>
            </form>
          </section>
        </div>
      ) : aba === "EMAIL_ALERTAS" ? (
        <ConfiguracaoAlertasEmailPanel />
      ) : (
        <section className="card">
          <h2 style={{ fontSize: "1.08rem", fontWeight: 800, marginBottom: "12px" }}>
            Trilha de Auditoria Recente
          </h2>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data / Hora</th>
                  <th>Usuário</th>
                  <th>Ação</th>
                  <th>Entidade</th>
                  <th>Detalhes</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="mono" style={{ fontSize: "0.78rem" }}>
                      {new Date(log.createdAt).toLocaleString("pt-BR")}
                    </td>
                    <td className="mono">{log.usuario}</td>
                    <td>
                      <span className="badge badge-slate">{log.acao}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{log.entidade}</td>
                    <td style={{ fontSize: "0.82rem", color: "#475569" }}>{log.detalhes}</td>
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
