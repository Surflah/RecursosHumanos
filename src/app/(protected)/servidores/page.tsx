"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Employee,
  EmprestimoConsignado,
  FaixaAuxilioSaude,
  FuncaoGratificadaConfig,
  NivelProgressao,
  PadraoVencimento,
  RegimeFuncional,
} from "@/core/types";
import { formatCurrency, formatDateBr, MESES_NOMES, nomeMes } from "@/lib/formatters";

const EMPTY_EMPLOYEE: Employee = {
  id: "",
  matricula: "",
  nome: "",
  cpf: "",
  regime: "COMISSIONADO",
  cargo: "Assessor Parlamentar",
  gabineteOuSetor: "9 - Assessoria Parlamentar - Câmara de Vereadores",
  centroCusto: "01.001.026",
  dataAdmissao: new Date().toISOString().slice(0, 10),
  dataDesligamento: null,
  banco: "1 - BANCO DO BRASIL",
  agencia: "5439 - BANCO DO BRASIL",
  conta: "",
  ativo: true,
  padraoCodigo: "5",
  cargaHorariaSemanal: 30,
  nivelProgressao: 1,
  mesProgressao: null,
  anoProximaProgressao: null,
  anuenioPct: 0,
  mesAniversarioAnuenio: null,
  anoUltimoAnuenioAplicado: 2026,
  capacitacaoPct: 0,
  formacaoEnsinoMedioPct: 0,
  formacaoTecnicoPct: 0,
  formacaoGraduacaoPct: 0,
  formacaoPosPct: 0,
  formacaoMestradoPct: 0,
  formacaoDoutoradoPct: 0,
  funcaoGratificadaCodigo: null,
  abonoPermanencia: false,
  recebeAuxilioAlimentacao: true,
  auxilioSaudeModo: "NENHUM",
  auxilioSaudeFaixaId: null,
  auxilioSaudeValorPlanoMensal: 0,
  mensalidadeAssociacao: false,
  planoSaudeAspmiTitularValor: 0,
  planoSaudeDep1Valor: 0,
  planoSaudeDep2Valor: 0,
  planoOdontoValor: 0,
  dependentesIrrf: 0,
  forcarDescontoSimplificadoIrrf: false,
  outroVinculoBaseInss: 0,
  outroVinculoInssRetido: 0,
  outroVinculoBaseIrrf: 0,
  irrfComplementarFixo: 0,
  observacoes: "",
};

export default function ServidoresPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [emprestimos, setEmprestimos] = useState<EmprestimoConsignado[]>([]);
  const [padroes, setPadroes] = useState<PadraoVencimento[]>([]);
  const [niveis, setNiveis] = useState<NivelProgressao[]>([]);
  const [fgs, setFgs] = useState<FuncaoGratificadaConfig[]>([]);
  const [faixasSaude, setFaixasSaude] = useState<FaixaAuxilioSaude[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const [abaRegime, setAbaRegime] = useState<"TODOS" | RegimeFuncional>("ESTATUTARIO");
  const [busca, setBusca] = useState("");
  const [mostrarInativos, setMostrarInativos] = useState(false);

  const modalRef = useRef<HTMLDialogElement>(null);
  const [abaModal, setAbaModal] = useState<"CADASTRO" | "CARREIRA" | "BENEFICIOS" | "EMPRESTIMOS">(
    "CADASTRO"
  );
  const [formEmp, setFormEmp] = useState<Employee>(EMPTY_EMPLOYEE);

  // Novo empréstimo no modal
  const [loanCod, setLoanCod] = useState("139");
  const [loanDesc, setLoanDesc] = useState("Emprestimo SICREDI");
  const [loanVal, setLoanVal] = useState("");
  const [loanAtual, setLoanAtual] = useState("1");
  const [loanTotal, setLoanTotal] = useState("48");
  const [loanCompRef, setLoanCompRef] = useState("2026-11");

  async function carregarDados() {
    setLoading(true);
    try {
      const res = await fetch("/api/employees");
      const data = await res.json();
      if (res.ok) {
        setEmployees(data.employees || []);
        setEmprestimos(data.emprestimos || []);
        setPadroes(data.tables?.padroes || []);
        setNiveis(data.tables?.niveisProgressao || []);
        setFgs(data.tables?.funcoesGratificadas || []);
        setFaixasSaude(data.tables?.faixasAuxilioSaude || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregarDados();
  }, []);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return employees.filter((e) => {
      if (!mostrarInativos && !e.ativo) return false;
      if (abaRegime !== "TODOS" && e.regime !== abaRegime) return false;
      if (!q) return true;
      return (
        e.nome.toLowerCase().includes(q) ||
        e.matricula.toLowerCase().includes(q) ||
        e.cargo.toLowerCase().includes(q) ||
        e.gabineteOuSetor.toLowerCase().includes(q)
      );
    });
  }, [employees, abaRegime, busca, mostrarInativos]);

  function abrirNovo(regimePadrao: RegimeFuncional) {
    const padDefault =
      regimePadrao === "ESTATUTARIO"
        ? "2"
        : regimePadrao === "COMISSIONADO"
        ? "5"
        : regimePadrao === "AGENTE_POLITICO"
        ? "SUB_VER"
        : "ESTAGIO";
    const cargoDefault =
      regimePadrao === "ESTATUTARIO"
        ? "Agente Administrativo I"
        : regimePadrao === "COMISSIONADO"
        ? "Assessor Parlamentar"
        : regimePadrao === "AGENTE_POLITICO"
        ? "Vereadores"
        : "Estagiário(a)";

    setFormEmp({
      ...EMPTY_EMPLOYEE,
      regime: regimePadrao,
      padraoCodigo: padDefault,
      cargo: cargoDefault,
      recebeAuxilioAlimentacao:
        regimePadrao === "ESTATUTARIO" || regimePadrao === "COMISSIONADO",
    });
    setAbaModal("CADASTRO");
    modalRef.current?.showModal();
  }

  function abrirEdicao(emp: Employee) {
    setFormEmp({ ...emp });
    setAbaModal("CADASTRO");
    modalRef.current?.showModal();
  }

  async function salvarServidor(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "salvar_servidor", employee: formEmp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ tipo: "erro", texto: data.error || "Falha ao salvar cadastro." });
      } else {
        setEmployees(data.employees);
        setFormEmp(data.employee);
        setMsg({ tipo: "ok", texto: `Cadastro de ${data.employee.nome} salvo com sucesso!` });
        modalRef.current?.close();
      }
    } finally {
      setSaving(false);
    }
  }

  async function adicionarEmprestimo() {
    if (!formEmp.id) {
      alert("Salve o cadastro do servidor primeiro antes de vincular empréstimos.");
      return;
    }
    const valorParcela = Number(loanVal.replace(",", "."));
    if (!valorParcela || valorParcela <= 0) return;

    setSaving(true);
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "salvar_emprestimo",
          emprestimo: {
            id: "",
            employeeId: formEmp.id,
            codigoRubrica: loanCod,
            descricaoBanco: loanDesc,
            valorParcela,
            parcelaAtual: Number(loanAtual) || 1,
            totalParcelas: Number(loanTotal) || 12,
            competenciaReferencia: loanCompRef,
            exibirReferenciaNoRecibo: loanCod === "139",
            ativo: true,
          } satisfies EmprestimoConsignado,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setEmprestimos(data.emprestimos);
        setLoanVal("");
      }
    } finally {
      setSaving(false);
    }
  }

  async function excluirEmprestimo(id: string) {
    if (!window.confirm("Remover este contrato de empréstimo consignado?")) return;
    const res = await fetch(`/api/employees?tipo=emprestimo&id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok) setEmprestimos(data.emprestimos);
  }

  const emprestimosDoServidor = useMemo(
    () => emprestimos.filter((l) => l.employeeId === formEmp.id),
    [emprestimos, formEmp.id]
  );

  const contadores = useMemo(
    () => ({
      efetivos: employees.filter((e) => e.regime === "ESTATUTARIO" && e.ativo).length,
      comissionados: employees.filter((e) => e.regime === "COMISSIONADO" && e.ativo).length,
      vereadores: employees.filter((e) => e.regime === "AGENTE_POLITICO" && e.ativo).length,
      estagiarios: employees.filter((e) => e.regime === "ESTAGIARIO" && e.ativo).length,
    }),
    [employees]
  );

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Servidores, Comissionados &amp; Vereadores</h1>
          <p className="page-subtitle">
            Gestão completa do quadro efetivo (anuênio, mês de aniversário, capacitação, formação,
            FG) e troca rápida dos cargos rotativos (Vereadores e Comissionados)
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              abrirNovo(abaRegime === "TODOS" ? "COMISSIONADO" : abaRegime)
            }
          >
            + Novo Servidor / Agente
          </button>
        </div>
      </header>

      {msg && (
        <div
          className={`alert-banner ${msg.tipo === "ok" ? "alert-emerald" : "alert-rose"}`}
          role="status"
        >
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
          className={`tab-btn ${abaRegime === "ESTATUTARIO" ? "active" : ""}`}
          onClick={() => setAbaRegime("ESTATUTARIO")}
        >
          🏛️ Efetivos / Estatutários ({contadores.efetivos})
        </button>
        <button
          type="button"
          className={`tab-btn ${abaRegime === "COMISSIONADO" ? "active" : ""}`}
          onClick={() => setAbaRegime("COMISSIONADO")}
        >
          🔄 Comissionados Rotativos ({contadores.comissionados})
        </button>
        <button
          type="button"
          className={`tab-btn ${abaRegime === "AGENTE_POLITICO" ? "active" : ""}`}
          onClick={() => setAbaRegime("AGENTE_POLITICO")}
        >
          🎙️ Vereadores Rotativos ({contadores.vereadores})
        </button>
        <button
          type="button"
          className={`tab-btn ${abaRegime === "ESTAGIARIO" ? "active" : ""}`}
          onClick={() => setAbaRegime("ESTAGIARIO")}
        >
          🎓 Estagiários ({contadores.estagiarios})
        </button>
        <button
          type="button"
          className={`tab-btn ${abaRegime === "TODOS" ? "active" : ""}`}
          onClick={() => setAbaRegime("TODOS")}
        >
          Todos ({employees.length})
        </button>
      </div>

      {(abaRegime === "COMISSIONADO" || abaRegime === "AGENTE_POLITICO") && (
        <div className="alert-banner alert-amber" style={{ marginBottom: "16px" }}>
          <div>
            💡 <strong>Cargos Rotativos:</strong> Clique em <strong>Editar / Substituir</strong> em
            qualquer linha para atualizar rapidamente o nome do Vereador ou Assessor/Diretor
            comissionado, alterar quem ocupa a Presidência da Mesa, ajustar data de nomeação ou
            desativar ocupante exonerado (folhas já fechadas preservam o nome histórico!).
          </div>
        </div>
      )}

      <section className="card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            marginBottom: "16px",
          }}
        >
          <input
            type="search"
            placeholder="Filtrar por nome, matrícula, cargo ou setor..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            style={{
              padding: "9px 13px",
              borderRadius: "9px",
              border: "1px solid #cbd5e1",
              minWidth: "280px",
            }}
          />

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={mostrarInativos}
              onChange={(e) => setMostrarInativos(e.target.checked)}
            />
            Exibir também exonerados / inativos
          </label>
        </div>

        {loading ? (
          <div style={{ padding: "32px", textAlign: "center" }}>Carregando quadro de pessoal...</div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Quadro de servidores e agentes políticos"
            className="table-wrapper"
          >
            <table className="data-table stack-mobile">
              <thead>
                <tr>
                  <th>Nome (Editável)</th>
                  <th>Matrícula</th>
                  <th>Cargo / Lotação</th>
                  <th>Padrão / Classe</th>
                  <th>Anuênio &amp; Mês</th>
                  <th>Adicionais / FG</th>
                  <th>Consignados</th>
                  <th className="text-right">Ação</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((emp) => {
                  const pad = padroes.find((p) => p.codigo === emp.padraoCodigo);
                  const niv = niveis.find((n) => n.nivel === emp.nivelProgressao);
                  const loansCount = emprestimos.filter(
                    (l) => l.employeeId === emp.id && l.ativo
                  ).length;

                  return (
                    <tr key={emp.id} style={{ opacity: emp.ativo ? 1 : 0.55 }}>
                      <th>
                        <div style={{ fontWeight: 700 }}>{emp.nome}</div>
                        <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                          Adm: {formatDateBr(emp.dataAdmissao)}{" "}
                          {!emp.ativo && <span className="badge badge-rose">Inativo</span>}
                        </div>
                      </th>
                      <td data-label="Matrícula" className="mono">
                        {emp.matricula}
                      </td>
                      <td data-label="Cargo">
                        <div style={{ fontWeight: 700 }}>{emp.cargo}</div>
                        <div style={{ fontSize: "0.76rem", color: "#64748b" }}>
                          {emp.gabineteOuSetor}
                        </div>
                      </td>
                      <td data-label="Padrão" className="mono" style={{ fontSize: "0.82rem" }}>
                        <div>
                          Padrão <strong>{emp.padraoCodigo}</strong>{" "}
                          {pad && `(${formatCurrency(pad.valorBase)})`}
                        </div>
                        {emp.regime === "ESTATUTARIO" && niv && (
                          <div style={{ color: "#1d4ed8", fontWeight: 600 }}>
                            Classe {niv.romano}/{niv.classeLetra} (+{niv.percentual}%)
                          </div>
                        )}
                      </td>
                      <td data-label="Anuênio" style={{ fontSize: "0.82rem" }}>
                        {emp.regime === "ESTATUTARIO" ? (
                          <div>
                            <strong className="mono">{emp.anuenioPct}%</strong>
                            <div style={{ color: "#047857", fontWeight: 600 }}>
                              Mês: {nomeMes(emp.mesAniversarioAnuenio)}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: "#94a3b8" }}>—</span>
                        )}
                      </td>
                      <td data-label="Adicionais" style={{ fontSize: "0.8rem" }}>
                        {emp.regime === "ESTATUTARIO" ? (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                            {emp.capacitacaoPct > 0 && (
                              <span className="badge badge-blue">Cap. {emp.capacitacaoPct}%</span>
                            )}
                            {emp.formacaoGraduacaoPct +
                              emp.formacaoPosPct +
                              emp.formacaoMestradoPct +
                              emp.formacaoTecnicoPct +
                              emp.formacaoEnsinoMedioPct >
                              0 && (
                              <span className="badge badge-emerald">
                                Form.{" "}
                                {emp.formacaoGraduacaoPct +
                                  emp.formacaoPosPct +
                                  emp.formacaoMestradoPct +
                                  emp.formacaoTecnicoPct +
                                  emp.formacaoEnsinoMedioPct}
                                %
                              </span>
                            )}
                            {emp.funcaoGratificadaCodigo && (
                              <span className="badge badge-amber">
                                {emp.funcaoGratificadaCodigo}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: "#64748b" }}>
                            {emp.recebeAuxilioAlimentacao ? "Aux. Alimentação" : "Subsídio / Bolsa"}
                          </span>
                        )}
                      </td>
                      <td data-label="Consignados" className="mono" style={{ fontSize: "0.82rem" }}>
                        {loansCount > 0 ? `${loansCount} contrato(s)` : "—"}
                      </td>
                      <td data-label="Ação" className="text-right">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => abrirEdicao(emp)}
                        >
                          {emp.regime === "COMISSIONADO" || emp.regime === "AGENTE_POLITICO"
                            ? "Editar / Substituir"
                            : "Editar Ficha"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Completo de Cadastro / Carreira / Benefícios / Consignados */}
      <dialog ref={modalRef} className="app-modal" aria-labelledby="modal-emp-title">
        <form onSubmit={salvarServidor}>
          <div className="modal-header">
            <div>
              <h2 id="modal-emp-title" style={{ fontSize: "1.12rem", fontWeight: 800 }}>
                {formEmp.id ? `Ficha Funcional: ${formEmp.nome}` : "Novo Cadastro Funcional"}
              </h2>
              <div style={{ fontSize: "0.8rem", color: "#64748b" }}>
                Configure dados pessoais, padrão, mês do anuênio, capacitação, FG, saúde e consignados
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
            <div className="tabs-bar">
              <button
                type="button"
                className={`tab-btn ${abaModal === "CADASTRO" ? "active" : ""}`}
                onClick={() => setAbaModal("CADASTRO")}
              >
                1. Dados &amp; Cargo (Rotativo/Efetivo)
              </button>
              {formEmp.regime === "ESTATUTARIO" && (
                <button
                  type="button"
                  className={`tab-btn ${abaModal === "CARREIRA" ? "active" : ""}`}
                  onClick={() => setAbaModal("CARREIRA")}
                >
                  2. Anuênio, Progressão, Capacitação &amp; FG
                </button>
              )}
              <button
                type="button"
                className={`tab-btn ${abaModal === "BENEFICIOS" ? "active" : ""}`}
                onClick={() => setAbaModal("BENEFICIOS")}
              >
                3. Auxílio Saúde, Planos &amp; IRRF/INSS
              </button>
              <button
                type="button"
                className={`tab-btn ${abaModal === "EMPRESTIMOS" ? "active" : ""}`}
                onClick={() => setAbaModal("EMPRESTIMOS")}
              >
                4. Empréstimos Consignados ({emprestimosDoServidor.length})
              </button>
            </div>

            {abaModal === "CADASTRO" && (
              <div className="form-grid">
                <div className="field" style={{ gridColumn: "span 2" }}>
                  <label htmlFor="emp-nome">
                    Nome Completo do Servidor / Comissionado / Vereador
                  </label>
                  <input
                    id="emp-nome"
                    type="text"
                    required
                    value={formEmp.nome}
                    onChange={(e) => setFormEmp({ ...formEmp, nome: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="emp-mat">Matrícula</label>
                  <input
                    id="emp-mat"
                    type="text"
                    required
                    placeholder="Ex: 604150-00"
                    value={formEmp.matricula}
                    onChange={(e) => setFormEmp({ ...formEmp, matricula: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="emp-regime">Regime de Vínculo</label>
                  <select
                    id="emp-regime"
                    value={formEmp.regime}
                    onChange={(e) =>
                      setFormEmp({ ...formEmp, regime: e.target.value as RegimeFuncional })
                    }
                  >
                    <option value="ESTATUTARIO">2 - Estatutário (Efetivo)</option>
                    <option value="COMISSIONADO">5 - Comissionado (Rotativo)</option>
                    <option value="AGENTE_POLITICO">1 - Agente Político / Vereador (Rotativo)</option>
                    <option value="ESTAGIARIO">7 - Estagiário(a)</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="emp-cargo">Cargo / Denominação</label>
                  <input
                    id="emp-cargo"
                    type="text"
                    required
                    value={formEmp.cargo}
                    onChange={(e) => setFormEmp({ ...formEmp, cargo: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="emp-padrao">Padrão de Vencimento / Subsídio</label>
                  <select
                    id="emp-padrao"
                    value={formEmp.padraoCodigo}
                    onChange={(e) => setFormEmp({ ...formEmp, padraoCodigo: e.target.value })}
                  >
                    {padroes.map((p) => (
                      <option key={p.id} value={p.codigo}>
                        {p.codigo} — {p.nome} ({formatCurrency(p.valorBase)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field" style={{ gridColumn: "span 2" }}>
                  <label htmlFor="emp-setor">Local de Trabalho / Gabinete / Departamento</label>
                  <input
                    id="emp-setor"
                    type="text"
                    value={formEmp.gabineteOuSetor}
                    onChange={(e) => setFormEmp({ ...formEmp, gabineteOuSetor: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="emp-adm">Data de Admissão / Posse</label>
                  <input
                    id="emp-adm"
                    type="date"
                    required
                    value={formEmp.dataAdmissao}
                    onChange={(e) => setFormEmp({ ...formEmp, dataAdmissao: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="emp-desl">Data de Exoneração / Fim (Opcional)</label>
                  <input
                    id="emp-desl"
                    type="date"
                    value={formEmp.dataDesligamento || ""}
                    onChange={(e) =>
                      setFormEmp({ ...formEmp, dataDesligamento: e.target.value || null })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="emp-carga">Carga Horária Semanal (h)</label>
                  <input
                    id="emp-carga"
                    type="number"
                    min="10"
                    max="44"
                    value={formEmp.cargaHorariaSemanal}
                    onChange={(e) =>
                      setFormEmp({ ...formEmp, cargaHorariaSemanal: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="emp-banco">Banco</label>
                  <input
                    id="emp-banco"
                    type="text"
                    value={formEmp.banco || ""}
                    onChange={(e) => setFormEmp({ ...formEmp, banco: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="emp-ag">Agência</label>
                  <input
                    id="emp-ag"
                    type="text"
                    value={formEmp.agencia || ""}
                    onChange={(e) => setFormEmp({ ...formEmp, agencia: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="emp-cc">Conta Bancária</label>
                  <input
                    id="emp-cc"
                    type="text"
                    value={formEmp.conta || ""}
                    onChange={(e) => setFormEmp({ ...formEmp, conta: e.target.value })}
                  />
                </div>

                <div className="field" style={{ justifyContent: "center" }}>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={formEmp.ativo}
                      onChange={(e) => setFormEmp({ ...formEmp, ativo: e.target.checked })}
                    />
                    Vínculo Ativo na Folha
                  </label>
                </div>
              </div>
            )}

            {abaModal === "CARREIRA" && formEmp.regime === "ESTATUTARIO" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                <div
                  style={{
                    padding: "16px",
                    borderRadius: "12px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <h3 style={{ fontSize: "0.95rem", fontWeight: 800, marginBottom: "12px" }}>
                    📅 Anuênio (+2% ao ano sobre Vencimento até 35%)
                  </h3>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="emp-anu-pct">Referência Atual do Anuênio (%)</label>
                      <input
                        id="emp-anu-pct"
                        type="number"
                        step="1"
                        min="0"
                        max="35"
                        value={formEmp.anuenioPct}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, anuenioPct: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-anu-mes">
                        Mês em que Sobe o Anuênio (Aniversário Anual)
                      </label>
                      <select
                        id="emp-anu-mes"
                        value={formEmp.mesAniversarioAnuenio ?? ""}
                        onChange={(e) =>
                          setFormEmp({
                            ...formEmp,
                            mesAniversarioAnuenio: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                      >
                        <option value="">Selecione o mês...</option>
                        {MESES_NOMES.map((m, idx) => (
                          <option key={idx + 1} value={idx + 1}>
                            {idx + 1} - {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor="emp-anu-ano">Último Ano já Aplicado</label>
                      <input
                        id="emp-anu-ano"
                        type="number"
                        value={formEmp.anoUltimoAnuenioAplicado ?? 2026}
                        onChange={(e) =>
                          setFormEmp({
                            ...formEmp,
                            anoUltimoAnuenioAplicado: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    padding: "16px",
                    borderRadius: "12px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <h3 style={{ fontSize: "0.95rem", fontWeight: 800, marginBottom: "12px" }}>
                    📈 Progressão Funcional na Carreira (Classes I a XV — Anexo V)
                  </h3>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="emp-prog-niv">Classe / Nível Atual</label>
                      <select
                        id="emp-prog-niv"
                        value={formEmp.nivelProgressao}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, nivelProgressao: Number(e.target.value) })
                        }
                      >
                        {niveis.map((n) => (
                          <option key={n.nivel} value={n.nivel}>
                            Nível {n.romano} (Classe {n.classeLetra}) — +{n.percentual}%
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor="emp-prog-mes">Mês da Próxima Progressão</label>
                      <select
                        id="emp-prog-mes"
                        value={formEmp.mesProgressao ?? ""}
                        onChange={(e) =>
                          setFormEmp({
                            ...formEmp,
                            mesProgressao: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                      >
                        <option value="">Teto atingido / Não definido</option>
                        {MESES_NOMES.map((m, idx) => (
                          <option key={idx + 1} value={idx + 1}>
                            {idx + 1} - {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor="emp-prog-ano">Ano da Próxima Progressão</label>
                      <input
                        id="emp-prog-ano"
                        type="number"
                        placeholder="Ex: 2027"
                        value={formEmp.anoProximaProgressao ?? ""}
                        onChange={(e) =>
                          setFormEmp({
                            ...formEmp,
                            anoProximaProgressao: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                      />
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    padding: "16px",
                    borderRadius: "12px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <h3 style={{ fontSize: "0.95rem", fontWeight: 800, marginBottom: "12px" }}>
                    🎓 Adicional de Capacitação &amp; Formação Acadêmica (Calculados sobre o Padrão 7)
                  </h3>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="emp-cap">Adic. Capacitação (% — 2%/ano, sem teto Art. 23)</label>
                      <input
                        id="emp-cap"
                        type="number"
                        step="1"
                        min="0"
                        value={formEmp.capacitacaoPct}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, capacitacaoPct: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-em">Formação Ensino Médio (% — Cód. 121: máx. 3%)</label>
                      <input
                        id="emp-em"
                        type="number"
                        step="1"
                        min="0"
                        max="3"
                        value={formEmp.formacaoEnsinoMedioPct}
                        onChange={(e) =>
                          setFormEmp({
                            ...formEmp,
                            formacaoEnsinoMedioPct: Number(e.target.value),
                          })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-tec">Formação Curso Técnico (% — Cód. 27: máx. 3%)</label>
                      <input
                        id="emp-tec"
                        type="number"
                        step="1"
                        min="0"
                        max="3"
                        value={formEmp.formacaoTecnicoPct}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, formacaoTecnicoPct: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-grad">Graduação (% — Cód. 980: 8% ou máx. 16%)</label>
                      <input
                        id="emp-grad"
                        type="number"
                        step="1"
                        min="0"
                        max="16"
                        value={formEmp.formacaoGraduacaoPct}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, formacaoGraduacaoPct: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-pos">Pós-Graduação (% — Cód. 981: 12%, 24% ou máx. 36%)</label>
                      <input
                        id="emp-pos"
                        type="number"
                        step="1"
                        min="0"
                        max="36"
                        value={formEmp.formacaoPosPct}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, formacaoPosPct: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-mest">Mestrado (% — Cód. 982: máx. 16%)</label>
                      <input
                        id="emp-mest"
                        type="number"
                        step="1"
                        min="0"
                        max="16"
                        value={formEmp.formacaoMestradoPct}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, formacaoMestradoPct: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-dout">Doutorado (% — Cód. 983: máx. 20%)</label>
                      <input
                        id="emp-dout"
                        type="number"
                        step="1"
                        min="0"
                        max="20"
                        value={formEmp.formacaoDoutoradoPct}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, formacaoDoutoradoPct: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-fg">Função Gratificada (FG)</label>
                      <select
                        id="emp-fg"
                        value={formEmp.funcaoGratificadaCodigo || ""}
                        onChange={(e) =>
                          setFormEmp({
                            ...formEmp,
                            funcaoGratificadaCodigo: e.target.value || null,
                          })
                        }
                      >
                        <option value="">Nenhuma FG designada</option>
                        {fgs.map((fg) => (
                          <option key={fg.codigo} value={fg.codigo}>
                            {fg.codigo} — {fg.descricao} ({formatCurrency(fg.valor)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div style={{ marginTop: "12px" }}>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={formEmp.abonoPermanencia}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, abonoPermanencia: e.target.checked })
                        }
                      />
                      Recebe Abono de Permanência (Cód. 1235 — reembolsa valor do IPESI)
                    </label>
                  </div>
                </div>
              </div>
            )}

            {abaModal === "BENEFICIOS" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                <div className="form-grid">
                  <div className="field" style={{ justifyContent: "center" }}>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={formEmp.recebeAuxilioAlimentacao}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, recebeAuxilioAlimentacao: e.target.checked })
                        }
                      />
                      Recebe Auxílio Alimentação (Cód. 258)
                    </label>
                  </div>

                  <div className="field" style={{ justifyContent: "center" }}>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={formEmp.mensalidadeAssociacao}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, mensalidadeAssociacao: e.target.checked })
                        }
                      />
                      Desconta Mensalidade Associação (Cód. 120)
                    </label>
                  </div>

                  <div className="field">
                    <label htmlFor="emp-saude-modo">Auxílio Saúde Art. 93 LC 44/14 (Cód. 187)</label>
                    <select
                      id="emp-saude-modo"
                      value={formEmp.auxilioSaudeModo}
                      onChange={(e) =>
                        setFormEmp({
                          ...formEmp,
                          auxilioSaudeModo: e.target.value as Employee["auxilioSaudeModo"],
                        })
                      }
                    >
                      <option value="NENHUM">Não recebe Auxílio Saúde</option>
                      <option value="FAIXA_50PCT">50% do plano limitado à Faixa Etária (Anexo II)</option>
                      <option value="VALOR_FIXO">Valor Fixo Mensal (R$)</option>
                    </select>
                  </div>

                  {formEmp.auxilioSaudeModo === "FAIXA_50PCT" && (
                    <div className="field">
                      <label htmlFor="emp-saude-faixa">Faixa Etária Anexo II</label>
                      <select
                        id="emp-saude-faixa"
                        value={formEmp.auxilioSaudeFaixaId ?? ""}
                        onChange={(e) =>
                          setFormEmp({
                            ...formEmp,
                            auxilioSaudeFaixaId: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                      >
                        <option value="">Selecione a faixa...</option>
                        {faixasSaude.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.faixaNome} — Teto {formatCurrency(f.tetoContribuicao)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {formEmp.auxilioSaudeModo !== "NENHUM" && (
                    <div className="field">
                      <label htmlFor="emp-saude-val">
                        {formEmp.auxilioSaudeModo === "FAIXA_50PCT"
                          ? "Mensalidade Bruta do Plano Contratado (R$)"
                          : "Valor Fixo do Auxílio Saúde (R$)"}
                      </label>
                      <input
                        id="emp-saude-val"
                        type="number"
                        step="0.01"
                        value={formEmp.auxilioSaudeValorPlanoMensal}
                        onChange={(e) =>
                          setFormEmp({
                            ...formEmp,
                            auxilioSaudeValorPlanoMensal: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  )}

                  <div className="field">
                    <label htmlFor="emp-aspmi">Desconto Plano Saúde ASPMI Titular (1082)</label>
                    <input
                      id="emp-aspmi"
                      type="number"
                      step="0.01"
                      value={formEmp.planoSaudeAspmiTitularValor}
                      onChange={(e) =>
                        setFormEmp({
                          ...formEmp,
                          planoSaudeAspmiTitularValor: Number(e.target.value),
                        })
                      }
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="emp-dep1">Desconto Dependente Saúde 1 (188)</label>
                    <input
                      id="emp-dep1"
                      type="number"
                      step="0.01"
                      value={formEmp.planoSaudeDep1Valor}
                      onChange={(e) =>
                        setFormEmp({ ...formEmp, planoSaudeDep1Valor: Number(e.target.value) })
                      }
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="emp-dep2">Desconto Dependente Saúde 2 (976)</label>
                    <input
                      id="emp-dep2"
                      type="number"
                      step="0.01"
                      value={formEmp.planoSaudeDep2Valor}
                      onChange={(e) =>
                        setFormEmp({ ...formEmp, planoSaudeDep2Valor: Number(e.target.value) })
                      }
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="emp-odonto">Desconto Plano Odontológico (182)</label>
                    <input
                      id="emp-odonto"
                      type="number"
                      step="0.01"
                      value={formEmp.planoOdontoValor}
                      onChange={(e) =>
                        setFormEmp({ ...formEmp, planoOdontoValor: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div
                  style={{
                    padding: "16px",
                    borderRadius: "12px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <h3 style={{ fontSize: "0.92rem", fontWeight: 800, marginBottom: "10px" }}>
                    🧾 Parâmetros Fiscais (Dependentes IRRF, Múltiplo Vínculo e Complementação)
                  </h3>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="emp-dep-irrf">Nº Dependentes p/ IRRF</label>
                      <input
                        id="emp-dep-irrf"
                        type="number"
                        min="0"
                        max="15"
                        value={formEmp.dependentesIrrf}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, dependentesIrrf: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-ext-inss">Outro Vínculo — Base INSS Externa (R$)</label>
                      <input
                        id="emp-ext-inss"
                        type="number"
                        step="0.01"
                        value={formEmp.outroVinculoBaseInss}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, outroVinculoBaseInss: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-ext-irrf">Outro Vínculo — Base IRRF Externa (R$)</label>
                      <input
                        id="emp-ext-irrf"
                        type="number"
                        step="0.01"
                        value={formEmp.outroVinculoBaseIrrf}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, outroVinculoBaseIrrf: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="emp-irrf-comp">IRRF Complementar Mensal Fixo (R$)</label>
                      <input
                        id="emp-irrf-comp"
                        type="number"
                        step="0.01"
                        value={formEmp.irrfComplementarFixo}
                        onChange={(e) =>
                          setFormEmp({ ...formEmp, irrfComplementarFixo: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {abaModal === "EMPRESTIMOS" && (
              <div>
                <p style={{ fontSize: "0.85rem", color: "#475569", marginBottom: "14px" }}>
                  Os contratos abaixo avançam o número da parcela automaticamente a cada nova
                  competência (ex.: <code>[31/48]</code> em 11/2026 vira <code>[32/48]</code> em
                  12/2026) e encerram sozinhos ao atingir a última parcela.
                </p>

                <div className="table-wrapper" style={{ marginBottom: "16px" }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Cód.</th>
                        <th>Instituição / Contrato</th>
                        <th>Parcela Ref.</th>
                        <th>Comp. Base</th>
                        <th className="text-right">Valor Mensal</th>
                        <th className="text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {emprestimosDoServidor.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: "center", color: "#64748b" }}>
                            Nenhum empréstimo consignado ativo para este servidor.
                          </td>
                        </tr>
                      ) : (
                        emprestimosDoServidor.map((l) => (
                          <tr key={l.id}>
                            <td className="mono">{l.codigoRubrica}</td>
                            <td>{l.descricaoBanco}</td>
                            <td className="mono">
                              [{l.parcelaAtual}/{l.totalParcelas}]
                            </td>
                            <td className="mono">{l.competenciaReferencia}</td>
                            <td className="mono text-right">{formatCurrency(l.valorParcela)}</td>
                            <td className="text-right">
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => excluirEmprestimo(l.id)}
                              >
                                Excluir
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div
                  style={{
                    padding: "14px",
                    background: "#f8fafc",
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: "0.86rem", marginBottom: "10px" }}>
                    ➕ Cadastrar Novo Empréstimo Consignado
                  </div>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="new-loan-cod">Cód. Rubrica</label>
                      <input
                        id="new-loan-cod"
                        type="text"
                        value={loanCod}
                        onChange={(e) => setLoanCod(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="new-loan-desc">Descrição Banco</label>
                      <input
                        id="new-loan-desc"
                        type="text"
                        value={loanDesc}
                        onChange={(e) => setLoanDesc(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="new-loan-val">Valor da Parcela (R$)</label>
                      <input
                        id="new-loan-val"
                        type="number"
                        step="0.01"
                        value={loanVal}
                        onChange={(e) => setLoanVal(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="new-loan-at">Parcela Atual / Total</label>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <input
                          id="new-loan-at"
                          type="number"
                          min="1"
                          value={loanAtual}
                          onChange={(e) => setLoanAtual(e.target.value)}
                        />
                        <input
                          type="number"
                          min="1"
                          aria-label="Total de parcelas"
                          value={loanTotal}
                          onChange={(e) => setLoanTotal(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor="new-loan-comp">Competência da Parcela Atual</label>
                      <input
                        id="new-loan-comp"
                        type="month"
                        value={loanCompRef}
                        onChange={(e) => setLoanCompRef(e.target.value)}
                      />
                    </div>
                    <div className="field" style={{ justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        className="btn btn-emerald"
                        onClick={adicionarEmprestimo}
                      >
                        + Vincular Empréstimo
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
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
              {saving ? "Salvando..." : "💾 Salvar Ficha Funcional"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
