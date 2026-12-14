"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Employee,
  HistoricoEvolucaoVerba,
  PeriodoControleFeriasLicenca,
  RegistroPortariaFeriasLicenca,
  TipoControleFeriasLicenca,
} from "@/core/types";
import { PayrollContextTables } from "@/core/payroll-engine";
import {
  calcularDemonstrativoProcessoFerias,
  ModoIrrfFerias,
} from "@/core/ferias-engine";
import { formatCompetenciaBr, formatCurrency, formatDateBr } from "@/lib/formatters";

interface SimuladorDemonstrativoFeriasProps {
  employees: Employee[];
  selectedEmployee: Employee;
  onSelectEmployee: (empId: string) => void;
  periodos: PeriodoControleFeriasLicenca[];
  portarias: RegistroPortariaFeriasLicenca[];
  tables: PayrollContextTables;
  historicoEvolucoes: HistoricoEvolucaoVerba[];
  presetRequest?: {
    periodo?: PeriodoControleFeriasLicenca;
    portaria?: RegistroPortariaFeriasLicenca;
    nonce: number;
  } | null;
}

export function SimuladorDemonstrativoFerias({
  employees,
  selectedEmployee,
  onSelectEmployee,
  periodos,
  portarias,
  tables,
  historicoEvolucoes,
  presetRequest,
}: SimuladorDemonstrativoFeriasProps) {
  const hojeIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Identificação e Metadados do Documento (automáticos + editáveis)
  const [tipoBeneficio, setTipoBeneficio] = useState<TipoControleFeriasLicenca>("FERIAS");
  const [periodoIdSelecionado, setPeriodoIdSelecionado] = useState<string>("");
  const [competenciaBase, setCompetenciaBase] = useState<string>("2026-11");
  const [dataEmissaoDoc, setDataEmissaoDoc] = useState<string>(hojeIso);

  const [nomeServidorDoc, setNomeServidorDoc] = useState<string>(selectedEmployee.nome);
  const [cargoServidorDoc, setCargoServidorDoc] = useState<string>(selectedEmployee.cargo);
  const [matriculaDoc, setMatriculaDoc] = useState<string>(selectedEmployee.matricula);
  const [numeroPortariaDoc, setNumeroPortariaDoc] = useState<string>("");
  const [numeroProcessoDoc, setNumeroProcessoDoc] = useState<string>("");
  const [inicioAquisitivoDoc, setInicioAquisitivoDoc] = useState<string>("");
  const [fimAquisitivoDoc, setFimAquisitivoDoc] = useState<string>("");
  const [inicioGozoDoc, setInicioGozoDoc] = useState<string>("");
  const [fimGozoDoc, setFimGozoDoc] = useState<string>("");

  // Controle de Faltas, Suspensões e Dias (automáticos + editáveis)
  const [faltasInjustificadas, setFaltasInjustificadas] = useState<number>(0);
  const [suspensoesContagemDias, setSuspensoesContagemDias] = useState<number>(0);
  const [totalDiasAdquiridos, setTotalDiasAdquiridos] = useState<number>(30);
  const [overridePenalidadesStr, setOverridePenalidadesStr] = useState<string>("");
  const [diasJaTiradosHistorico, setDiasJaTiradosHistorico] = useState<number>(0);
  const [diasNestePedidoGozo, setDiasNestePedidoGozo] = useState<number>(20);
  const [diasVendidosAbono, setDiasVendidosAbono] = useState<number>(10);

  // Parâmetros Financeiros (automáticos + editáveis)
  const [incluirFgNaBase, setIncluirFgNaBase] = useState<boolean>(true);
  const [mediaVariaveisArt65, setMediaVariaveisArt65] = useState<number>(0);
  const [overrideBaseStr, setOverrideBaseStr] = useState<string>("");

  const [overrideDiasFolhaStr, setOverrideDiasFolhaStr] = useState<string>("");
  const [overrideDiasRefMeioStr, setOverrideDiasRefMeioStr] = useState<string>("");
  const [incluirTercoSobreAbono, setIncluirTercoSobreAbono] = useState<boolean>(true);
  const [incluirAntecipacao13, setIncluirAntecipacao13] = useState<boolean>(false);

  const [overrideValorMeioStr, setOverrideValorMeioStr] = useState<string>("");
  const [overrideValorAbonoStr, setOverrideValorAbonoStr] = useState<string>("");
  const [overrideValorTercoStr, setOverrideValorTercoStr] = useState<string>("");

  const [modoIrrf, setModoIrrf] = useState<ModoIrrfFerias>("FOLHA_MENSAL_ZERO");
  const [overrideValorIrrfStr, setOverrideValorIrrfStr] = useState<string>("");

  const [observacoesProcesso, setObservacoesProcesso] = useState<string>(
    "O valor correspondente aos dias de férias/licença em gozo será pago normalmente na folha de pagamento mensal da respectiva competência, não integrando este pagamento avulso."
  );
  const [exibirAssinaturas, setExibirAssinaturas] = useState<boolean>(true);
  const [responsavelRhDoc, setResponsavelRhDoc] = useState<string>("Setor de Recursos Humanos");

  const periodosDoServidorETipo = useMemo(
    () =>
      periodos
        .filter((p) => p.employeeId === selectedEmployee.id && p.tipo === tipoBeneficio)
        .sort((a, b) => a.inicioAquisitivo.localeCompare(b.inicioAquisitivo)),
    [periodos, selectedEmployee.id, tipoBeneficio]
  );

  // Aplica um período aquisitivo selecionado preenchendo todos os campos automáticos
  function aplicarPeriodoAutomatico(
    emp: Employee,
    tipo: TipoControleFeriasLicenca,
    per: PeriodoControleFeriasLicenca | undefined,
    portariaEspecifica?: RegistroPortariaFeriasLicenca
  ) {
    setNomeServidorDoc(emp.nome);
    setCargoServidorDoc(emp.cargo);
    setMatriculaDoc(emp.matricula);
    setOverrideBaseStr("");
    setOverridePenalidadesStr("");
    setOverrideDiasFolhaStr("");
    setOverrideDiasRefMeioStr("");
    setOverrideValorMeioStr("");
    setOverrideValorAbonoStr("");
    setOverrideValorTercoStr("");
    setFaltasInjustificadas(0);
    setSuspensoesContagemDias(0);

    if (!per) {
      setPeriodoIdSelecionado("");
      setInicioAquisitivoDoc(emp.dataAdmissao);
      setFimAquisitivoDoc(emp.dataAdmissao);
      setTotalDiasAdquiridos(tipo === "FERIAS" ? 30 : 90);
      setDiasJaTiradosHistorico(0);
      setDiasNestePedidoGozo(tipo === "FERIAS" ? 20 : 30);
      setDiasVendidosAbono(tipo === "FERIAS" ? 10 : 30);
      setIncluirTercoSobreAbono(tipo === "FERIAS");
      setNumeroPortariaDoc("");
      setInicioGozoDoc("");
      setFimGozoDoc("");
      return;
    }

    setPeriodoIdSelecionado(per.id);
    setInicioAquisitivoDoc(per.inicioAquisitivo);
    setFimAquisitivoDoc(per.fimAquisitivo);
    setTotalDiasAdquiridos(per.diasDireito);

    const portariasDoPeriodo = portarias
      .filter(
        (pt) =>
          pt.periodoId === per.id &&
          pt.status !== "RETIFICADA" &&
          !pt.vinculoAnterior
      )
      .sort((a, b) => a.dataAto.localeCompare(b.dataAto));

    if (portariaEspecifica) {
      // Simular exatamente uma portaria específica (desconta apenas portarias anteriores a ela)
      const anteriores = portariasDoPeriodo.filter(
        (pt) => pt.id !== portariaEspecifica.id && pt.dataAto <= portariaEspecifica.dataAto
      );
      const jaTiradosAntes = anteriores.reduce(
        (acc, pt) => acc + pt.diasGozo + pt.diasPecunia,
        0
      );
      setDiasJaTiradosHistorico(jaTiradosAntes);
      setDiasNestePedidoGozo(portariaEspecifica.diasGozo);
      setDiasVendidosAbono(portariaEspecifica.diasPecunia);
      setNumeroPortariaDoc(portariaEspecifica.numeroPortaria);
      setInicioGozoDoc(portariaEspecifica.inicioGozo);
      setFimGozoDoc(portariaEspecifica.fimGozo);
      setIncluirAntecipacao13(Boolean(portariaEspecifica.antecipacao13));
      setIncluirTercoSobreAbono(tipo === "FERIAS" && portariaEspecifica.diasPecunia > 0);
      return;
    }

    const jaTirados = per.diasGozados + per.diasConvertidosPecunia;
    const ultimaPort = portariasDoPeriodo[portariasDoPeriodo.length - 1];

    if (per.diasSaldo > 0) {
      // Período em aberto: propõe automaticamente o pedido sobre o saldo restante!
      setDiasJaTiradosHistorico(jaTirados);
      if (tipo === "FERIAS") {
        if (per.diasSaldo === 30) {
          setDiasNestePedidoGozo(20);
          setDiasVendidosAbono(10);
          setIncluirTercoSobreAbono(true);
        } else {
          // Já tirou parte antes: propõe gozar o saldo restante
          setDiasNestePedidoGozo(per.diasSaldo);
          setDiasVendidosAbono(0);
          setIncluirTercoSobreAbono(true);
        }
      } else {
        const jaVendeuLp = per.diasConvertidosPecunia > 0;
        if (!jaVendeuLp && per.diasSaldo >= 60) {
          setDiasNestePedidoGozo(30);
          setDiasVendidosAbono(30);
        } else {
          setDiasNestePedidoGozo(Math.min(30, per.diasSaldo));
          setDiasVendidosAbono(0);
        }
        setIncluirTercoSobreAbono(false);
      }
      setNumeroPortariaDoc(ultimaPort ? `Ref. saldo pós ${ultimaPort.numeroPortaria}` : "");
      setInicioGozoDoc("");
      setFimGozoDoc("");
    } else if (ultimaPort) {
      // Período já quitado: carrega a última portaria daquele período para conferência/reimpressão
      const anteriores = portariasDoPeriodo.filter((pt) => pt.id !== ultimaPort.id);
      const jaTiradosAntes = anteriores.reduce(
        (acc, pt) => acc + pt.diasGozo + pt.diasPecunia,
        0
      );
      setDiasJaTiradosHistorico(jaTiradosAntes);
      setDiasNestePedidoGozo(ultimaPort.diasGozo);
      setDiasVendidosAbono(ultimaPort.diasPecunia);
      setNumeroPortariaDoc(ultimaPort.numeroPortaria);
      setInicioGozoDoc(ultimaPort.inicioGozo);
      setFimGozoDoc(ultimaPort.fimGozo);
      setIncluirAntecipacao13(Boolean(ultimaPort.antecipacao13));
      setIncluirTercoSobreAbono(tipo === "FERIAS");
    } else {
      setDiasJaTiradosHistorico(0);
      setDiasNestePedidoGozo(tipo === "FERIAS" ? 20 : 30);
      setDiasVendidosAbono(tipo === "FERIAS" ? 10 : 0);
      setIncluirTercoSobreAbono(tipo === "FERIAS");
    }
  }

  // Quando troca de servidor ou tipo de benefício
  useEffect(() => {
    if (selectedEmployee.regime !== "ESTATUTARIO" && tipoBeneficio === "LICENCA_PREMIO") {
      setTipoBeneficio("FERIAS");
      return;
    }
    const abertos = periodosDoServidorETipo.filter(
      (p) => p.diasSaldo > 0 && p.status !== "EM_AQUISICAO"
    );
    const alvo =
      abertos[0] ||
      periodosDoServidorETipo[periodosDoServidorETipo.length - 1] ||
      undefined;
    aplicarPeriodoAutomatico(selectedEmployee, tipoBeneficio, alvo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEmployee.id, tipoBeneficio]);

  // Quando o usuário clica em "📄 Demonstrativo PDF" direto de uma linha de período ou portaria
  useEffect(() => {
    if (!presetRequest) return;
    const { periodo, portaria } = presetRequest;
    const tp = portaria?.tipo || periodo?.tipo || "FERIAS";
    setTipoBeneficio(tp);
    const perAlvo =
      periodo ||
      periodos.find((p) => p.id === portaria?.periodoId) ||
      periodos.find(
        (p) =>
          p.employeeId === selectedEmployee.id &&
          p.tipo === tp &&
          portaria &&
          p.inicioAquisitivo.slice(0, 7) === portaria.inicioAquisitivo.slice(0, 7)
      );
    aplicarPeriodoAutomatico(selectedEmployee, tp, perAlvo, portaria);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetRequest?.nonce]);

  const historicoDoServidor = useMemo(
    () => historicoEvolucoes.filter((h) => h.employeeId === selectedEmployee.id),
    [historicoEvolucoes, selectedEmployee.id]
  );

  const parseOptionalNumber = (str: string): number | null => {
    const trimmed = str.trim().replace(",", ".");
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isNaN(n) ? null : n;
  };

  const resultado = useMemo(() => {
    return calcularDemonstrativoProcessoFerias(
      selectedEmployee,
      tables,
      {
        tipoBeneficio,
        competenciaBase,
        incluirFgNaBase,
        mediaVariaveisArt65,
        overrideRemuneracaoBase: parseOptionalNumber(overrideBaseStr),
        faltasInjustificadas,
        suspensoesContagemDias,
        totalDiasAdquiridos,
        overridePenalidadesDias: parseOptionalNumber(overridePenalidadesStr),
        diasJaTiradosHistorico,
        diasNestePedidoGozo,
        diasVendidosAbono,
        diasInformativoFolhaMensal: parseOptionalNumber(overrideDiasFolhaStr),
        diasRefAdicionalMeio: parseOptionalNumber(overrideDiasRefMeioStr),
        incluirTercoSobreAbono,
        incluirAntecipacao13,
        overrideValorFeriasMeio: parseOptionalNumber(overrideValorMeioStr),
        overrideValorAbonoPecuniario: parseOptionalNumber(overrideValorAbonoStr),
        overrideValorTercoAbono: parseOptionalNumber(overrideValorTercoStr),
        modoIrrf,
        overrideValorIrrf: parseOptionalNumber(overrideValorIrrfStr),
      },
      historicoDoServidor
    );
  }, [
    selectedEmployee,
    tables,
    tipoBeneficio,
    competenciaBase,
    incluirFgNaBase,
    mediaVariaveisArt65,
    overrideBaseStr,
    faltasInjustificadas,
    suspensoesContagemDias,
    totalDiasAdquiridos,
    overridePenalidadesStr,
    diasJaTiradosHistorico,
    diasNestePedidoGozo,
    diasVendidosAbono,
    overrideDiasFolhaStr,
    overrideDiasRefMeioStr,
    incluirTercoSobreAbono,
    incluirAntecipacao13,
    overrideValorMeioStr,
    overrideValorAbonoStr,
    overrideValorTercoStr,
    modoIrrf,
    overrideValorIrrfStr,
    historicoDoServidor,
  ]);

  function handleEmitirPdf() {
    const tituloAnterior = document.title;
    const tipoSlug = tipoBeneficio === "FERIAS" ? "Ferias" : "Licenca_Premio";
    const nomeSlug = (nomeServidorDoc || selectedEmployee.nome)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    document.title = `Demonstrativo_${tipoSlug}_${nomeSlug}_${inicioAquisitivoDoc.slice(0, 4) || "2026"}`;
    window.print();
    setTimeout(() => {
      document.title = tituloAnterior;
    }, 600);
  }

  function restaurarTodosAutomaticos() {
    const perAtual = periodosDoServidorETipo.find((p) => p.id === periodoIdSelecionado);
    aplicarPeriodoAutomatico(selectedEmployee, tipoBeneficio, perAtual);
    setModoIrrf("FOLHA_MENSAL_ZERO");
    setOverrideValorIrrfStr("");
    setMediaVariaveisArt65(0);
    setIncluirFgNaBase(true);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* PAINEL INTERATIVO DE CONFIGURAÇÃO E EDIÇÃO (OCULTO NA IMPRESSÃO / PDF) */}
      <div className="card no-print">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              🧮 Parâmetros do Demonstrativo &amp; Memória de Cálculo (Automáticos e Editáveis)
            </h2>
            <p className="card-subtitle">
              Todos os valores e saldos vêm preenchidos automaticamente do cadastro/SAPL, mas você pode ajustar qualquer campo antes de emitir o PDF para anexar ao processo.
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={restaurarTodosAutomaticos}
            >
              ↺ Restaurar Valores Automáticos
            </button>
            <button
              type="button"
              className="btn btn-emerald"
              onClick={handleEmitirPdf}
            >
              🖨️ Emitir / Salvar PDF do Processo (A4)
            </button>
          </div>
        </div>

        <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          {/* Bloco 1: Servidor, Tipo, Período e Portaria */}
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
                letterSpacing: "0.03em",
                marginBottom: "12px",
              }}
            >
              1. Identificação do Servidor, Benefício e Processo
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="doc-sel-emp">Selecionar Cadastro do Servidor</label>
                <select
                  id="doc-sel-emp"
                  value={selectedEmployee.id}
                  onChange={(e) => onSelectEmployee(e.target.value)}
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nome} — Mat. {e.matricula} ({e.regime === "ESTATUTARIO" ? "Efetivo" : "Comissionado"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="doc-tipo">Tipo de Benefício</label>
                <select
                  id="doc-tipo"
                  value={tipoBeneficio}
                  onChange={(e) => setTipoBeneficio(e.target.value as TipoControleFeriasLicenca)}
                >
                  <option value="FERIAS">🏖️ Férias (Arts. 60 a 68, LC 44/2014)</option>
                  {selectedEmployee.regime === "ESTATUTARIO" && (
                    <option value="LICENCA_PREMIO">
                      🏅 Licença-Prêmio (Arts. 106 a 112, LC 44/2014)
                    </option>
                  )}
                </select>
              </div>

              <div className="field">
                <label htmlFor="doc-periodo-sel">Carregar Período Aquisitivo do Histórico</label>
                <select
                  id="doc-periodo-sel"
                  value={periodoIdSelecionado}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const per = periodosDoServidorETipo.find((p) => p.id === pid);
                    aplicarPeriodoAutomatico(selectedEmployee, tipoBeneficio, per);
                  }}
                >
                  <option value="">-- Digitação Manual Livre --</option>
                  {periodosDoServidorETipo.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatDateBr(p.inicioAquisitivo)} a {formatDateBr(p.fimAquisitivo)} (Saldo:{" "}
                      {p.diasSaldo}d)
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="doc-data-emissao">Data de Emissão do Documento</label>
                <input
                  id="doc-data-emissao"
                  type="date"
                  value={dataEmissaoDoc}
                  onChange={(e) => setDataEmissaoDoc(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid" style={{ marginTop: "12px" }}>
              <div className="field">
                <label htmlFor="doc-nome-edit">Nome no Documento (editável)</label>
                <input
                  id="doc-nome-edit"
                  type="text"
                  value={nomeServidorDoc}
                  onChange={(e) => setNomeServidorDoc(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-cargo-edit">Cargo / Função (editável)</label>
                <input
                  id="doc-cargo-edit"
                  type="text"
                  value={cargoServidorDoc}
                  onChange={(e) => setCargoServidorDoc(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-portaria">Portaria</label>
                <input
                  id="doc-portaria"
                  type="text"
                  placeholder="Ex: Portaria nº 765/2026"
                  value={numeroPortariaDoc}
                  onChange={(e) => setNumeroPortariaDoc(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-processo">Nº Processo / Requerimento (opcional)</label>
                <input
                  id="doc-processo"
                  type="text"
                  placeholder="Ex: Requerimento RH nº 048/2026"
                  value={numeroProcessoDoc}
                  onChange={(e) => setNumeroProcessoDoc(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid" style={{ marginTop: "12px" }}>
              <div className="field">
                <label htmlFor="doc-ini-aq">Período Aquisitivo — Início</label>
                <input
                  id="doc-ini-aq"
                  type="date"
                  value={inicioAquisitivoDoc}
                  onChange={(e) => setInicioAquisitivoDoc(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-fim-aq">Período Aquisitivo — Fim</label>
                <input
                  id="doc-fim-aq"
                  type="date"
                  value={fimAquisitivoDoc}
                  onChange={(e) => setFimAquisitivoDoc(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-ini-gozo">Gozo / Fruição — Início (opcional)</label>
                <input
                  id="doc-ini-gozo"
                  type="date"
                  value={inicioGozoDoc}
                  onChange={(e) => setInicioGozoDoc(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-fim-gozo">Gozo / Fruição — Término (opcional)</label>
                <input
                  id="doc-fim-gozo"
                  type="date"
                  value={fimGozoDoc}
                  onChange={(e) => setFimGozoDoc(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Bloco 2: Contagem de Dias, Faltas, Suspensões e Saldo */}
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
                letterSpacing: "0.03em",
                marginBottom: "12px",
              }}
            >
              2. Apuração de Dias, Faltas Injustificadas, Histórico e Saldo Remanescente
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="doc-faltas">Faltas Injustificadas no Período</label>
                <input
                  id="doc-faltas"
                  type="number"
                  min={0}
                  max={365}
                  value={faltasInjustificadas}
                  onChange={(e) => setFaltasInjustificadas(Number(e.target.value || 0))}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-susp">Suspensões de Contagem (dias)</label>
                <input
                  id="doc-susp"
                  type="number"
                  min={0}
                  max={1000}
                  value={suspensoesContagemDias}
                  onChange={(e) => setSuspensoesContagemDias(Number(e.target.value || 0))}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-dias-adq">Total de Dias Adquiridos (Base legal)</label>
                <input
                  id="doc-dias-adq"
                  type="number"
                  min={0}
                  max={180}
                  value={totalDiasAdquiridos}
                  onChange={(e) => setTotalDiasAdquiridos(Number(e.target.value || 0))}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-penalidades">
                  Penalidades / Descontos (auto: {resultado.penalidadeFaltasAutomatica}d)
                </label>
                <input
                  id="doc-penalidades"
                  type="number"
                  min={0}
                  max={90}
                  placeholder={`Automático: ${resultado.penalidadeFaltasAutomatica}`}
                  value={overridePenalidadesStr}
                  onChange={(e) => setOverridePenalidadesStr(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid" style={{ marginTop: "12px" }}>
              <div className="field">
                <label htmlFor="doc-ja-tirados">
                  Dias Já Tirados (soma do histórico do período)
                </label>
                <input
                  id="doc-ja-tirados"
                  type="number"
                  min={0}
                  max={90}
                  value={diasJaTiradosHistorico}
                  onChange={(e) => setDiasJaTiradosHistorico(Number(e.target.value || 0))}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-dias-gozo">Dias Neste Pedido (Gozo)</label>
                <input
                  id="doc-dias-gozo"
                  type="number"
                  min={0}
                  max={90}
                  value={diasNestePedidoGozo}
                  onChange={(e) => setDiasNestePedidoGozo(Number(e.target.value || 0))}
                />
              </div>

              <div className="field">
                <label htmlFor="doc-dias-vendidos">
                  Dias Vendidos Neste Pedido (Abono Pecuniário)
                </label>
                <input
                  id="doc-dias-vendidos"
                  type="number"
                  min={0}
                  max={tipoBeneficio === "FERIAS" ? 10 : 30}
                  value={diasVendidosAbono}
                  onChange={(e) => setDiasVendidosAbono(Number(e.target.value || 0))}
                />
              </div>

              <div className="field">
                <label>Saldo Remanescente Calculado</label>
                <div
                  className="mono"
                  style={{
                    padding: "9px 12px",
                    borderRadius: "9px",
                    fontWeight: 800,
                    background:
                      resultado.saldoRemanescenteDias < 0 ? "var(--rose-soft)" : "#eef2ff",
                    color:
                      resultado.saldoRemanescenteDias < 0
                        ? "var(--rose-700)"
                        : "var(--brand-700)",
                    border: "1px solid #c7d2fe",
                  }}
                >
                  {resultado.saldoRemanescenteDias} DIAS
                </div>
              </div>
            </div>
          </div>

          {/* Bloco 3: Remuneração Base e Memória Financeira */}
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
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "8px",
                marginBottom: "12px",
              }}
            >
              <div
                style={{
                  fontWeight: 800,
                  fontSize: "0.84rem",
                  color: "var(--emerald-700)",
                  textTransform: "uppercase",
                  letterSpacing: "0.03em",
                }}
              >
                3. Remuneração Base (Art. 65 LC 44/2014) &amp; Ajustes da Memória de Cálculo
              </div>
              <div style={{ fontSize: "0.79rem", color: "var(--ink-600)" }}>
                Base Automática ({formatCompetenciaBr(competenciaBase)}):{" "}
                <strong className="mono">{formatCurrency(resultado.remuneracaoBaseAutomatica)}</strong>
                {resultado.baseFoiEditada && (
                  <button
                    type="button"
                    onClick={() => setOverrideBaseStr("")}
                    className="badge badge-amber"
                    style={{ marginLeft: "8px", border: "none", cursor: "pointer" }}
                  >
                    ↺ Usar Base Automática
                  </button>
                )}
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="doc-comp-base">Competência Base da Remuneração</label>
                <input
                  id="doc-comp-base"
                  type="month"
                  value={competenciaBase}
                  onChange={(e) => setCompetenciaBase(e.target.value)}
                />
                <span className="field-hint">
                  Mês de referência salarial (Art. 65 da LC nº 44/2014).
                </span>
              </div>

              <div className="field">
                <label htmlFor="doc-base-override">
                  Remuneração Base (R$) — Automática ou Editada
                </label>
                <input
                  id="doc-base-override"
                  type="number"
                  step="0.01"
                  min={0}
                  placeholder={resultado.remuneracaoBaseAutomatica.toFixed(2)}
                  value={overrideBaseStr}
                  onChange={(e) => setOverrideBaseStr(e.target.value)}
                />
                <span className="field-hint">
                  Deixe em branco p/ usar{" "}
                  <strong className="mono">{formatCurrency(resultado.remuneracaoBaseAutomatica)}</strong>{" "}
                  ou digite outro valor.
                </span>
              </div>

              <div className="field">
                <label htmlFor="doc-media-var">Média 12m Verbas Variáveis (Art. 65 — R$)</label>
                <input
                  id="doc-media-var"
                  type="number"
                  step="0.01"
                  min={0}
                  value={mediaVariaveisArt65}
                  onChange={(e) => setMediaVariaveisArt65(Number(e.target.value || 0))}
                />
                <span className="field-hint">Ex.: média de horas extras / gratificações variáveis.</span>
              </div>

              <div className="field">
                <label htmlFor="doc-irrf-modo">IRRF (Férias)</label>
                <select
                  id="doc-irrf-modo"
                  value={modoIrrf}
                  onChange={(e) => setModoIrrf(e.target.value as ModoIrrfFerias)}
                >
                  <option value="FOLHA_MENSAL_ZERO">
                    Apurado na Folha Mensal / R$ 0,00 neste recibo
                  </option>
                  <option value="CALCULAR_SOBRE_MEIO">
                    Calcular IRRF 2026 sobre Férias 1/2 ({formatCurrency(resultado.valorIrrfAutomaticoSobreMeio)})
                  </option>
                  <option value="MANUAL">Informar valor de IRRF manualmente</option>
                </select>
                {modoIrrf === "MANUAL" && (
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    placeholder="Valor do IRRF (R$)"
                    value={overrideValorIrrfStr}
                    onChange={(e) => setOverrideValorIrrfStr(e.target.value)}
                    style={{ marginTop: "6px" }}
                  />
                )}
              </div>
            </div>

            {tipoBeneficio === "FERIAS" && (
              <div className="form-grid" style={{ marginTop: "12px" }}>
                <div className="field">
                  <label htmlFor="doc-dias-folha-ref">
                    Dias Ref. Linha Informativa (Folha Mensal)
                  </label>
                  <input
                    id="doc-dias-folha-ref"
                    type="number"
                    min={0}
                    max={30}
                    placeholder="30"
                    value={overrideDiasFolhaStr}
                    onChange={(e) => setOverrideDiasFolhaStr(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="doc-dias-meio-ref">
                    Dias Ref. Férias 1/2 (auto: {diasNestePedidoGozo + diasVendidosAbono}d)
                  </label>
                  <input
                    id="doc-dias-meio-ref"
                    type="number"
                    min={0}
                    max={30}
                    placeholder={String(diasNestePedidoGozo + diasVendidosAbono)}
                    value={overrideDiasRefMeioStr}
                    onChange={(e) => setOverrideDiasRefMeioStr(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="doc-val-meio-ov">
                    Valor Férias 1/2 (auto: {formatCurrency(resultado.valorFeriasMeioAutomatico)})
                  </label>
                  <input
                    id="doc-val-meio-ov"
                    type="number"
                    step="0.01"
                    min={0}
                    placeholder={resultado.valorFeriasMeioAutomatico.toFixed(2)}
                    value={overrideValorMeioStr}
                    onChange={(e) => setOverrideValorMeioStr(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="doc-val-abono-ov">
                    Valor Abono Pecuniário (auto: {formatCurrency(resultado.valorAbonoPecuniarioAutomatico)})
                  </label>
                  <input
                    id="doc-val-abono-ov"
                    type="number"
                    step="0.01"
                    min={0}
                    placeholder={resultado.valorAbonoPecuniarioAutomatico.toFixed(2)}
                    value={overrideValorAbonoStr}
                    onChange={(e) => setOverrideValorAbonoStr(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "18px",
                marginTop: "12px",
                alignItems: "center",
              }}
            >
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={incluirFgNaBase}
                  onChange={(e) => setIncluirFgNaBase(e.target.checked)}
                />
                Incluir Função Gratificada (FG) na Remuneração Base automática
              </label>

              {tipoBeneficio === "FERIAS" && (
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={incluirTercoSobreAbono}
                    onChange={(e) => setIncluirTercoSobreAbono(e.target.checked)}
                  />
                  Calcular 1/3 sobre o Abono Pecuniário ({formatCurrency(resultado.valorTercoAbonoAutomatico)})
                </label>
              )}

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={incluirAntecipacao13}
                  onChange={(e) => setIncluirAntecipacao13(e.target.checked)}
                />
                Incluir Adiantamento 50% do 13º Salário neste demonstrativo
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={exibirAssinaturas}
                  onChange={(e) => setExibirAssinaturas(e.target.checked)}
                />
                Exibir campos de assinatura no PDF
              </label>
            </div>

            <div className="form-grid" style={{ marginTop: "12px" }}>
              <div className="field" style={{ gridColumn: "span 2" }}>
                <label htmlFor="doc-obs-proc">Observação / Nota Explicativa no Documento</label>
                <input
                  id="doc-obs-proc"
                  type="text"
                  value={observacoesProcesso}
                  onChange={(e) => setObservacoesProcesso(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="doc-resp-rh">Identificação do Responsável RH (rodapé)</label>
                <input
                  id="doc-resp-rh"
                  type="text"
                  value={responsavelRhDoc}
                  onChange={(e) => setResponsavelRhDoc(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* PRÉ-VISUALIZAÇÃO FIEL DO DOCUMENTO OFICIAL A4 (O QUE VAI PARA O PDF) */}
      <div
        id="documento-oficial-ferias-a4"
        className="vacation-doc-sheet"
        style={{
          background: "#ffffff",
          border: "1.5px solid #1e293b",
          borderRadius: "8px",
          padding: "26px 30px",
          maxWidth: "860px",
          width: "100%",
          margin: "0 auto",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.08)",
          color: "#0f172a",
          fontSize: "12.5px",
          lineHeight: 1.4,
        }}
      >
        {/* CABEÇALHO INSTITUCIONAL COM BRASÃO DA CÂMARA */}
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            borderBottom: "2.5px solid #0f172a",
            paddingBottom: "14px",
            marginBottom: "16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <img
              src="/brasao-camara.png"
              alt="Brasão da Câmara Municipal de Itapoá"
              style={{ width: "62px", height: "62px", objectFit: "contain" }}
            />
            <div>
              <div
                style={{
                  fontSize: "10.5px",
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  color: "#475569",
                  textTransform: "uppercase",
                }}
              >
                Estado de Santa Catarina • Poder Legislativo
              </div>
              <div style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>
                CÂMARA MUNICIPAL DE ITAPOÁ
              </div>
              <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#334155" }}>
                Setor de Recursos Humanos e Folha de Pagamento
              </div>
            </div>
          </div>

          <div style={{ textAlign: "right", fontSize: "11.5px" }}>
            <div
              style={{
                display: "inline-block",
                padding: "3px 10px",
                background: "#0f172a",
                color: "#ffffff",
                fontWeight: 800,
                borderRadius: "4px",
                fontSize: "10.5px",
                letterSpacing: "0.04em",
                textTransform: "uppercase",
              }}
            >
              Instrução de Processo • RH
            </div>
            <div style={{ marginTop: "5px", color: "#334155" }}>
              Data de Emissão:{" "}
              <strong className="mono">{formatDateBr(dataEmissaoDoc)}</strong>
            </div>
            <div style={{ color: "#475569" }}>
              Ref. Salarial: <strong className="mono">{formatCompetenciaBr(competenciaBase)}</strong>
            </div>
          </div>
        </header>

        {/* TÍTULO DO DEMONSTRATIVO */}
        <div
          style={{
            textAlign: "center",
            background: "#f1f5f9",
            border: "1px solid #cbd5e1",
            borderRadius: "5px",
            padding: "8px 12px",
            marginBottom: "14px",
          }}
        >
          <div style={{ fontSize: "14px", fontWeight: 800, letterSpacing: "0.02em" }}>
            DEMONSTRATIVO DE CONTROLE E MEMÓRIA DE CÁLCULO DE{" "}
            {tipoBeneficio === "FERIAS" ? "FÉRIAS" : "LICENÇA-PRÊMIO"}
          </div>
          <div style={{ fontSize: "11px", color: "#475569", fontWeight: 600 }}>
            {tipoBeneficio === "FERIAS"
              ? "Fundamentação Legal: Arts. 60 a 68 da Lei Complementar Municipal nº 44/2014"
              : "Fundamentação Legal: Arts. 106 a 112 da Lei Complementar Municipal nº 44/2014"}
          </div>
        </div>

        {/* QUADRO 1: DADOS DO SERVIDOR E DO PERÍODO */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: "14px",
            fontSize: "12px",
          }}
        >
          <tbody>
            <tr>
              <td
                style={{
                  border: "1px solid #64748b",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  fontWeight: 700,
                  width: "24%",
                }}
              >
                Servidor(a):
              </td>
              <td
                colSpan={3}
                style={{
                  border: "1px solid #64748b",
                  padding: "6px 10px",
                  fontWeight: 800,
                  fontSize: "13px",
                }}
              >
                {nomeServidorDoc || selectedEmployee.nome}
              </td>
            </tr>

            <tr>
              <td
                style={{
                  border: "1px solid #64748b",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  fontWeight: 700,
                }}
              >
                Matrícula / Vínculo:
              </td>
              <td style={{ border: "1px solid #64748b", padding: "6px 10px" }}>
                <span className="mono" style={{ fontWeight: 700 }}>
                  {matriculaDoc}
                </span>{" "}
                • {selectedEmployee.regime === "ESTATUTARIO" ? "Efetivo (Estatutário)" : "Comissionado"}
              </td>
              <td
                style={{
                  border: "1px solid #64748b",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  fontWeight: 700,
                  width: "20%",
                }}
              >
                Cargo / Função:
              </td>
              <td style={{ border: "1px solid #64748b", padding: "6px 10px", fontWeight: 600 }}>
                {cargoServidorDoc}
              </td>
            </tr>

            <tr>
              <td
                style={{
                  border: "1px solid #64748b",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  fontWeight: 700,
                }}
              >
                Tipo de Benefício:
              </td>
              <td style={{ border: "1px solid #64748b", padding: "6px 10px", fontWeight: 700 }}>
                {tipoBeneficio === "FERIAS" ? "Férias Regulamentares" : "Licença-Prêmio por Assiduidade"}
              </td>
              <td
                style={{
                  border: "1px solid #64748b",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  fontWeight: 700,
                }}
              >
                Portaria / Ato:
              </td>
              <td style={{ border: "1px solid #64748b", padding: "6px 10px", fontWeight: 700 }}>
                {numeroPortariaDoc || "A publicar / Em instrução"}
                {numeroProcessoDoc ? ` (${numeroProcessoDoc})` : ""}
              </td>
            </tr>

            <tr>
              <td
                style={{
                  border: "1px solid #64748b",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  fontWeight: 700,
                }}
              >
                Período Aquisitivo:
              </td>
              <td
                style={{
                  border: "1px solid #64748b",
                  padding: "6px 10px",
                  fontWeight: 700,
                }}
                className="mono"
              >
                {formatDateBr(inicioAquisitivoDoc)} a {formatDateBr(fimAquisitivoDoc)}
              </td>
              <td
                style={{
                  border: "1px solid #64748b",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  fontWeight: 700,
                }}
              >
                Período de Gozo:
              </td>
              <td
                style={{ border: "1px solid #64748b", padding: "6px 10px" }}
                className="mono"
              >
                {inicioGozoDoc && fimGozoDoc
                  ? `${formatDateBr(inicioGozoDoc)} a ${formatDateBr(fimGozoDoc)}`
                  : inicioGozoDoc
                  ? `A partir de ${formatDateBr(inicioGozoDoc)}`
                  : "Conforme escala / portaria"}
              </td>
            </tr>

            <tr>
              <td
                style={{
                  border: "1px solid #64748b",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  fontWeight: 700,
                }}
              >
                Faltas Injustificadas:
              </td>
              <td style={{ border: "1px solid #64748b", padding: "6px 10px" }} className="mono">
                <strong>{faltasInjustificadas}</strong> dia(s)
              </td>
              <td
                style={{
                  border: "1px solid #64748b",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  fontWeight: 700,
                }}
              >
                Suspensões Contagem:
              </td>
              <td style={{ border: "1px solid #64748b", padding: "6px 10px" }} className="mono">
                <strong>{suspensoesContagemDias}</strong> dia(s)
              </td>
            </tr>
          </tbody>
        </table>

        {/* QUADRO 2: DEMONSTRATIVO DE APURAÇÃO DE DIAS E SALDO REMANESCENTE */}
        <div
          style={{
            fontWeight: 800,
            fontSize: "12px",
            textTransform: "uppercase",
            letterSpacing: "0.03em",
            marginBottom: "5px",
            color: "#0f172a",
          }}
        >
          1. Controle de Dias do Período Aquisitivo
        </div>

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: "16px",
            fontSize: "12px",
          }}
        >
          <tbody>
            <tr>
              <td
                style={{
                  border: "1px solid #475569",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  fontWeight: 700,
                }}
              >
                Total de Dias Adquiridos (Base legal)
              </td>
              <td
                className="mono"
                style={{
                  border: "1px solid #475569",
                  padding: "6px 10px",
                  textAlign: "right",
                  fontWeight: 800,
                  width: "95px",
                }}
              >
                {resultado.totalDiasAdquiridos}
              </td>
              <td
                style={{
                  border: "1px solid #475569",
                  background: "#f8fafc",
                  padding: "6px 10px",
                  width: "75px",
                  fontWeight: 600,
                }}
              >
                dias
              </td>
            </tr>

            <tr>
              <td style={{ border: "1px solid #475569", padding: "6px 10px", fontWeight: 600 }}>
                (-) Penalidades / Descontos (Faltas injustificadas)
              </td>
              <td
                className="mono"
                style={{
                  border: "1px solid #475569",
                  padding: "6px 10px",
                  textAlign: "right",
                  fontWeight: 700,
                  color: "#dc2626",
                }}
              >
                {resultado.penalidadesAplicadas}
              </td>
              <td style={{ border: "1px solid #475569", background: "#f8fafc", padding: "6px 10px" }}>
                dias
              </td>
            </tr>

            <tr>
              <td style={{ border: "1px solid #475569", padding: "6px 10px", fontWeight: 600 }}>
                (-) Dias Já Tirados (Soma do histórico do mesmo período)
              </td>
              <td
                className="mono"
                style={{
                  border: "1px solid #475569",
                  padding: "6px 10px",
                  textAlign: "right",
                  fontWeight: 700,
                  color: "#dc2626",
                }}
              >
                {resultado.diasJaTiradosHistorico}
              </td>
              <td style={{ border: "1px solid #475569", background: "#f8fafc", padding: "6px 10px" }}>
                dias
              </td>
            </tr>

            <tr>
              <td style={{ border: "1px solid #475569", padding: "6px 10px", fontWeight: 700 }}>
                (-) Dias Neste Pedido (Gozo)
              </td>
              <td
                className="mono"
                style={{
                  border: "1px solid #475569",
                  padding: "6px 10px",
                  textAlign: "right",
                  fontWeight: 800,
                  color: "#1d4ed8",
                }}
              >
                {resultado.diasNestePedidoGozo}
              </td>
              <td style={{ border: "1px solid #475569", background: "#f8fafc", padding: "6px 10px" }}>
                dias
              </td>
            </tr>

            <tr>
              <td style={{ border: "1px solid #475569", padding: "6px 10px", fontWeight: 700 }}>
                (-) Dias Vendidos Neste Pedido (Abono / Indenização Pecuniária)
              </td>
              <td
                className="mono"
                style={{
                  border: "1px solid #475569",
                  padding: "6px 10px",
                  textAlign: "right",
                  fontWeight: 800,
                  color: "#1d4ed8",
                }}
              >
                {resultado.diasVendidosAbono}
              </td>
              <td style={{ border: "1px solid #475569", background: "#f8fafc", padding: "6px 10px" }}>
                dias
              </td>
            </tr>

            <tr style={{ background: "#e2e8f0" }}>
              <td
                style={{
                  border: "1.5px solid #0f172a",
                  padding: "7px 10px",
                  fontWeight: 800,
                }}
              >
                (=) SALDO REMANESCENTE (Dias a Tirar)
              </td>
              <td
                className="mono"
                style={{
                  border: "1.5px solid #0f172a",
                  padding: "7px 10px",
                  textAlign: "right",
                  fontWeight: 800,
                  fontSize: "13.5px",
                  color: resultado.saldoRemanescenteDias < 0 ? "#dc2626" : "#0f172a",
                }}
              >
                {resultado.saldoRemanescenteDias}
              </td>
              <td
                style={{
                  border: "1.5px solid #0f172a",
                  padding: "7px 10px",
                  fontWeight: 800,
                }}
              >
                DIAS
              </td>
            </tr>
          </tbody>
        </table>

        {/* QUADRO 3: MEMÓRIA DE CÁLCULO FINANCEIRA */}
        <div
          style={{
            fontWeight: 800,
            fontSize: "12px",
            textTransform: "uppercase",
            letterSpacing: "0.03em",
            marginBottom: "5px",
            color: "#0f172a",
          }}
        >
          2. Memória de Cálculo Financeiro
        </div>

        {/* Base + Linha Informativa da Folha Mensal (Separada do pagamento avulso!) */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: "12px",
            fontSize: "12px",
          }}
        >
          <tbody>
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #475569",
                  background: "#f1f5f9",
                  padding: "7px 10px",
                }}
              >
                <div style={{ fontWeight: 800, color: "#7f1d1d" }}>
                  Remuneração Base de Cálculo (Art. 65, LC nº 44/2014)
                </div>
                <div style={{ fontSize: "10.5px", color: "#475569", marginTop: "2px" }}>
                  {resultado.baseFoiEditada
                    ? `Valor base informado manualmente para o processo (base automática ref. ${formatCompetenciaBr(
                        competenciaBase
                      )}: ${formatCurrency(resultado.remuneracaoBaseAutomatica)}).`
                    : `Composição automática (${formatCompetenciaBr(competenciaBase)}): ${resultado.rubricasBase
                        .map((r) => `${r.descricao} (${formatCurrency(r.valor)})`)
                        .join(" + ")}.`}
                </div>
              </td>
              <td
                className="mono"
                style={{
                  border: "1px solid #475569",
                  background: "#ffffff",
                  padding: "7px 10px",
                  textAlign: "right",
                  fontWeight: 800,
                  fontSize: "13px",
                  color: "#7f1d1d",
                  width: "145px",
                }}
              >
                {formatCurrency(resultado.remuneracaoBaseAplicada)}
              </td>
            </tr>

            <tr style={{ background: "#e2e8f0" }}>
              <td
                style={{
                  border: "1px solid #475569",
                  padding: "7px 10px",
                  color: "#991b1b",
                  fontWeight: 700,
                }}
              >
                {tipoBeneficio === "FERIAS" ? "Férias (Salário Mensal)" : "Licença-Prêmio em Gozo"} —{" "}
                <span style={{ fontWeight: 700 }}>
                  (este valor será recebido normalmente na folha mensal • não pago neste ato)
                </span>
              </td>
              <td
                className="mono"
                style={{
                  border: "1px solid #475569",
                  padding: "7px 8px",
                  textAlign: "center",
                  fontWeight: 800,
                  color: "#991b1b",
                  width: "58px",
                }}
              >
                {resultado.diasInformativoFolhaMensal}d
              </td>
              <td
                className="mono"
                style={{
                  border: "1px solid #475569",
                  padding: "7px 10px",
                  textAlign: "right",
                  fontWeight: 800,
                  color: "#991b1b",
                }}
              >
                {formatCurrency(resultado.valorInformativoFolhaMensal)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Tabela das Verbas Efetivamente Pagas neste Processo de Férias / Pecúnia */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: "14px",
            fontSize: "12px",
          }}
        >
          <thead>
            <tr style={{ background: "#0f172a", color: "#ffffff" }}>
              <th
                style={{
                  border: "1px solid #0f172a",
                  padding: "6px 10px",
                  textAlign: "left",
                  width: "26%",
                }}
              >
                Verba do Pagamento de {tipoBeneficio === "FERIAS" ? "Férias" : "Licença-Prêmio"}
              </th>
              <th style={{ border: "1px solid #0f172a", padding: "6px 10px", textAlign: "left" }}>
                Fórmula / Fundamentação Legal
              </th>
              <th
                style={{
                  border: "1px solid #0f172a",
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "58px",
                }}
              >
                Dias
              </th>
              <th
                style={{
                  border: "1px solid #0f172a",
                  padding: "6px 10px",
                  textAlign: "right",
                  width: "145px",
                }}
              >
                Valor (R$)
              </th>
            </tr>
          </thead>
          <tbody>
            {tipoBeneficio === "FERIAS" ? (
              <>
                <tr>
                  <td style={{ border: "1px solid #475569", padding: "7px 10px", fontWeight: 800 }}>
                    Férias 1/2
                  </td>
                  <td style={{ border: "1px solid #475569", padding: "7px 10px" }}>
                    50% da Remuneração Base (Art. 63, LC nº 44/2014)
                  </td>
                  <td
                    className="mono"
                    style={{
                      border: "1px solid #475569",
                      padding: "7px 8px",
                      textAlign: "center",
                      fontWeight: 700,
                    }}
                  >
                    {resultado.diasRefAdicionalMeio}
                  </td>
                  <td
                    className="mono"
                    style={{
                      border: "1px solid #475569",
                      padding: "7px 10px",
                      textAlign: "right",
                      fontWeight: 800,
                    }}
                  >
                    {formatCurrency(resultado.valorFeriasMeio)}
                  </td>
                </tr>

                <tr>
                  <td style={{ border: "1px solid #475569", padding: "7px 10px", fontWeight: 800 }}>
                    Férias Abono Pecuniário
                  </td>
                  <td style={{ border: "1px solid #475569", padding: "7px 10px" }}>
                    Remuneração Base ÷ 30 dias × {resultado.diasVendidosAbono} dia(s) vendido(s) (Art. 60, §1º)
                  </td>
                  <td
                    className="mono"
                    style={{
                      border: "1px solid #475569",
                      padding: "7px 8px",
                      textAlign: "center",
                      fontWeight: 700,
                    }}
                  >
                    {resultado.diasVendidosAbono}
                  </td>
                  <td
                    className="mono"
                    style={{
                      border: "1px solid #475569",
                      padding: "7px 10px",
                      textAlign: "right",
                      fontWeight: 800,
                    }}
                  >
                    {formatCurrency(resultado.valorAbonoPecuniario)}
                  </td>
                </tr>

                {incluirTercoSobreAbono && (
                  <tr>
                    <td style={{ border: "1px solid #475569", padding: "7px 10px", fontWeight: 800 }}>
                      1/3 Abono Pecuniário
                    </td>
                    <td style={{ border: "1px solid #475569", padding: "7px 10px" }}>
                      1/3 sobre o valor do Abono Pecuniário
                    </td>
                    <td
                      className="mono"
                      style={{
                        border: "1px solid #475569",
                        padding: "7px 8px",
                        textAlign: "center",
                        color: "#64748b",
                      }}
                    >
                      —
                    </td>
                    <td
                      className="mono"
                      style={{
                        border: "1px solid #475569",
                        padding: "7px 10px",
                        textAlign: "right",
                        fontWeight: 800,
                      }}
                    >
                      {formatCurrency(resultado.valorTercoAbono)}
                    </td>
                  </tr>
                )}
              </>
            ) : (
              <tr>
                <td style={{ border: "1px solid #475569", padding: "7px 10px", fontWeight: 800 }}>
                  Licença-Prêmio em Pecúnia
                </td>
                <td style={{ border: "1px solid #475569", padding: "7px 10px" }}>
                  Conversão indenizatória: Remuneração Base ÷ 30 dias × {resultado.diasVendidosAbono} dia(s) (Art. 110, LC 44/2014)
                </td>
                <td
                  className="mono"
                  style={{
                    border: "1px solid #475569",
                    padding: "7px 8px",
                    textAlign: "center",
                    fontWeight: 700,
                  }}
                >
                  {resultado.diasVendidosAbono}
                </td>
                <td
                  className="mono"
                  style={{
                    border: "1px solid #475569",
                    padding: "7px 10px",
                    textAlign: "right",
                    fontWeight: 800,
                  }}
                >
                  {formatCurrency(resultado.valorAbonoPecuniario)}
                </td>
              </tr>
            )}

            {incluirAntecipacao13 && (
              <tr>
                <td style={{ border: "1px solid #475569", padding: "7px 10px", fontWeight: 800 }}>
                  Adiantamento 13º (50%)
                </td>
                <td style={{ border: "1px solid #475569", padding: "7px 10px" }}>
                  Antecipação da 1ª parcela (50%) requerida junto às férias (Art. 70, LC 44/2014)
                </td>
                <td
                  className="mono"
                  style={{
                    border: "1px solid #475569",
                    padding: "7px 8px",
                    textAlign: "center",
                  }}
                >
                  50%
                </td>
                <td
                  className="mono"
                  style={{
                    border: "1px solid #475569",
                    padding: "7px 10px",
                    textAlign: "right",
                    fontWeight: 800,
                  }}
                >
                  {formatCurrency(resultado.valorAntecipacao13)}
                </td>
              </tr>
            )}

            <tr>
              <td
                style={{
                  border: "1px solid #475569",
                  padding: "7px 10px",
                  fontWeight: 800,
                  color: "#dc2626",
                }}
              >
                (-) IRRF ({tipoBeneficio === "FERIAS" ? "Férias" : "Pecúnia"})
              </td>
              <td style={{ border: "1px solid #475569", padding: "7px 10px", color: "#475569" }}>
                {modoIrrf === "FOLHA_MENSAL_ZERO"
                  ? "Apuração integrada na folha mensal / sem retenção avulsa neste demonstrativo"
                  : modoIrrf === "CALCULAR_SOBRE_MEIO"
                  ? "Retenção calculada pela tabela IRRF 2026 sobre o adicional tributável (Abono Pecuniário isento)"
                  : "Valor de retenção informado manualmente"}
              </td>
              <td
                className="mono"
                style={{
                  border: "1px solid #475569",
                  padding: "7px 8px",
                  textAlign: "center",
                  color: "#64748b",
                }}
              >
                —
              </td>
              <td
                className="mono"
                style={{
                  border: "1px solid #475569",
                  padding: "7px 10px",
                  textAlign: "right",
                  fontWeight: 700,
                  color: "#dc2626",
                }}
              >
                {resultado.valorIrrfAplicado > 0
                  ? `- ${formatCurrency(resultado.valorIrrfAplicado)}`
                  : "R$ 0,00"}
              </td>
            </tr>

            <tr style={{ background: "#ecfdf5" }}>
              <td
                colSpan={3}
                style={{
                  border: "1.5px solid #0f172a",
                  padding: "9px 10px",
                  textAlign: "right",
                  fontWeight: 800,
                  fontSize: "13px",
                  color: "#064e3b",
                }}
              >
                TOTAL LÍQUIDO A PAGAR NESTE PROCESSO DE{" "}
                {tipoBeneficio === "FERIAS" ? "FÉRIAS" : "LICENÇA-PRÊMIO"}:
              </td>
              <td
                className="mono"
                style={{
                  border: "1.5px solid #0f172a",
                  padding: "9px 10px",
                  textAlign: "right",
                  fontWeight: 800,
                  fontSize: "15px",
                  color: "#064e3b",
                }}
              >
                {formatCurrency(resultado.totalLiquidoProcesso)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* OBSERVAÇÕES DO PROCESSO */}
        {observacoesProcesso.trim() && (
          <div
            style={{
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
              borderRadius: "5px",
              padding: "8px 11px",
              fontSize: "11px",
              color: "#334155",
              marginBottom: exibirAssinaturas ? "28px" : "8px",
            }}
          >
            <strong>Observação:</strong> {observacoesProcesso}
          </div>
        )}

        {/* ASSINATURAS PARA O PROCESSO FÍSICO / DIGITAL */}
        {exibirAssinaturas && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: "22px",
              marginTop: "32px",
              paddingTop: "10px",
              textAlign: "center",
              fontSize: "11px",
            }}
          >
            <div>
              <div style={{ borderTop: "1px solid #334155", paddingTop: "6px", fontWeight: 700 }}>
                {responsavelRhDoc || "Setor de Recursos Humanos"}
              </div>
              <div style={{ color: "#64748b", fontSize: "10px" }}>
                Elaboração e Conferência • RH
              </div>
            </div>

            <div>
              <div style={{ borderTop: "1px solid #334155", paddingTop: "6px", fontWeight: 700 }}>
                {nomeServidorDoc || selectedEmployee.nome}
              </div>
              <div style={{ color: "#64748b", fontSize: "10px" }}>
                Ciência do(a) Servidor(a) • Mat. {matriculaDoc}
              </div>
            </div>

            <div>
              <div style={{ borderTop: "1px solid #334155", paddingTop: "6px", fontWeight: 700 }}>
                Presidência / Diretoria
              </div>
              <div style={{ color: "#64748b", fontSize: "10px" }}>
                Autorização e Homologação
              </div>
            </div>
          </div>
        )}

        <footer
          style={{
            marginTop: "18px",
            paddingTop: "8px",
            borderTop: "1px dashed #cbd5e1",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "10px",
            color: "#64748b",
          }}
        >
          <span>Sistema de Recursos Humanos &amp; Folha — Câmara Municipal de Itapoá/SC</span>
          <span>Itapoá/SC, {formatDateBr(dataEmissaoDoc)}</span>
        </footer>
      </div>
    </div>
  );
}
