"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ConfiguracaoGeralFolha,
  Employee,
  FuncaoGratificadaConfig,
  HistoricoEvolucaoVerba,
  LinhaHolerite,
  NivelProgressao,
  PadraoVencimento,
  RegimeFuncional,
  ResultadoHolerite,
} from "@/core/types";
import {
  formatCompetenciaBr,
  formatCurrency,
  formatDateBr,
  formatNumber,
  nomeMes,
} from "@/lib/formatters";
import { round2 } from "@/core/payroll-engine";
import ImportadorConferenciaIpm from "@/components/ImportadorConferenciaIpm";

function explicarFormulaRubrica(
  linha: LinhaHolerite,
  emp: Employee,
  hol: ResultadoHolerite,
  padroes: PadraoVencimento[],
  niveis: NivelProgressao[],
  fgs: FuncaoGratificadaConfig[],
  config: ConfiguracaoGeralFolha | null
): string {
  const padServ = padroes.find((p) => p.codigo === emp.padraoCodigo);
  const pad7 = padroes.find((p) => p.codigo === (config?.capacitacaoPadraoBaseCodigo || "7"));
  const valP7 = pad7?.valorBase || 13075.6;
  const niv = niveis.find((n) => n.nivel === hol.nivelProgressao);
  const horasVenc =
    hol.linhas.find((l) => l.codigo === "21" || l.codigo === "3" || l.codigo === "1238")
      ?.referencia ?? 180;

  switch (linha.codigo) {
    case "3":
      return `Subsídio Padrão (${formatCurrency(padServ?.valorBase || 0)}) × ${horasVenc}/180h`;
    case "21": {
      const mult =
        padServ && padServ.cargaHorariaSemanalRef > 0
          ? emp.cargaHorariaSemanal / padServ.cargaHorariaSemanalRef
          : 1;
      if (emp.regime === "ESTATUTARIO") {
        return `Padrão ${emp.padraoCodigo} (${formatCurrency(
          padServ?.valorBase || 0
        )}) + Classe ${niv?.romano || "I"} (+${niv?.percentual || 0}%)${
          mult !== 1 ? ` × ${mult}x carga` : ""
        } × ${horasVenc}/180h`;
      }
      return `Padrão ${emp.padraoCodigo} (${formatCurrency(
        padServ?.valorBase || 0
      )}) × ${horasVenc}/180h`;
    }
    case "12": {
      const vencPago = hol.linhas.find((l) => l.codigo === "21")?.valor || 0;
      return `${linha.referencia.toFixed(2)}% de Anuênio sobre Vencimento (${formatCurrency(
        vencPago
      )})`;
    }
    case "26":
      return `${linha.referencia.toFixed(2)}% (${Math.round(
        linha.referencia / 2
      )} curso[s]) sobre Padrão 7 (${formatCurrency(valP7)})${
        horasVenc < 180 ? ` × ${horasVenc}/180h` : ""
      }`;
    case "27":
    case "121":
    case "980":
    case "981":
    case "982":
    case "983":
      return `${linha.referencia.toFixed(2)}% de Formação sobre Padrão 7 (${formatCurrency(
        valP7
      )})${horasVenc < 180 ? ` × ${horasVenc}/180h` : ""}`;
    case "63":
    case "62":
    case "1106": {
      const fg = fgs.find((f) => f.codigoRubrica === linha.codigo);
      return `Tabela LC 76/2019 — ${fg?.codigo || "FG"} (sem incidência IPESI, incide IRRF)`;
    }
    case "258":
      return `${config?.auxilioAlimentacaoPercentual ?? 14}% sobre Padrão 7 (${formatCurrency(
        valP7
      )}) = ${formatCurrency(round2(valP7 * ((config?.auxilioAlimentacaoPercentual ?? 14) / 100)))}${
        linha.valor < round2(valP7 * 0.14) ? " (proporcional às horas)" : " (integral)"
      }`;
    case "187":
      return emp.auxilioSaudeModo === "FAIXA_50PCT"
        ? `50% do plano (${formatCurrency(emp.auxilioSaudeValorPlanoMensal)}) limitado ao teto da faixa etária Anexo II`
        : `Valor fixo configurado (${formatCurrency(emp.auxilioSaudeValorPlanoMensal)})`;
    case "1086":
      return `${linha.referencia} ata(s) × ${config?.comissaoUpmPorAta ?? 40} UPM (R$ ${(
        config?.comissaoValorUpm ?? 4.747
      ).toFixed(3)}) = ${formatCurrency(
        round2((config?.comissaoUpmPorAta ?? 40) * (config?.comissaoValorUpm ?? 4.747))
      )}/ata`;
    case "1235":
      return `Reembolso integral da contribuição Previdência Municipal (Cód. 564)`;
    case "564":
      return `Base IPESI (${formatCurrency(hol.salarioBasePrevidencia)}) × ${
        config?.ipesiAliquotaServidorPct ?? 14
      }% (truncado em 2 casas)`;
    case "528":
      return `Tabela Progressiva RGPS 2026 sobre Base (${formatCurrency(
        hol.salarioBasePrevidencia
      )}) — alíq. efetiva ${linha.referencia.toFixed(2)}%${
        emp.outroVinculoBaseInss > 0 ? " [c/ múltiplo vínculo]" : ""
      }`;
    case "531":
      return `Base IRRF (${formatCurrency(hol.baseIrrf)}) • ${emp.dependentesIrrf} dep. • Tabela 27,5% + Redutor 2026 (Lei 15.270/2025)${
        emp.irrfComplementarFixo > 0
          ? ` + Compl. ${formatCurrency(emp.irrfComplementarFixo)}`
          : ""
      }`;
    default:
      if (linha.origem === "EMPRESTIMO") return "Parcela automática de empréstimo consignado";
      return linha.tipo === "PROVENTO" ? "Provento parametrizado" : "Desconto parametrizado";
  }
}

function DossieConferenciaContent() {
  const searchParams = useSearchParams();
  const initialEmp = searchParams.get("emp") || "";
  const initialComp = searchParams.get("competencia") || "2026-11";

  const [competencia, setCompetencia] = useState(initialComp);
  const [abaAtiva, setAbaAtiva] = useState<"PDF_IPM" | "RAIO_X">("PDF_IPM");
  const [filtroRegime, setFiltroRegime] = useState<"TODOS" | RegimeFuncional>("TODOS");
  const [selectedEmpId, setSelectedEmpId] = useState(initialEmp);
  const [reloadKey, setReloadKey] = useState(0);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [holerites, setHolerites] = useState<ResultadoHolerite[]>([]);
  const [historico, setHistorico] = useState<HistoricoEvolucaoVerba[]>([]);
  const [padroes, setPadroes] = useState<PadraoVencimento[]>([]);
  const [niveis, setNiveis] = useState<NivelProgressao[]>([]);
  const [fgs, setFgs] = useState<FuncaoGratificadaConfig[]>([]);
  const [config, setConfig] = useState<ConfiguracaoGeralFolha | null>(null);
  const [loading, setLoading] = useState(true);

  // Valores digitados pelo usuário para bater lado a lado com o IPM
  const [valoresIpmDigitados, setValoresIpmDigitados] = useState<Record<string, string>>({});

  useEffect(() => {
    setLoading(true);
    fetch(`/api/evolucoes?competencia=${encodeURIComponent(competencia)}`)
      .then((r) => r.json())
      .then((data) => {
        const emps: Employee[] = (data.employees || []).filter((e: Employee) => e.ativo);
        setEmployees(emps);
        setHolerites(data.holeritesAtuais || []);
        setHistorico(data.historico || []);
        setPadroes(data.tables?.padroes || []);
        setNiveis(data.tables?.niveisProgressao || []);
        setFgs(data.tables?.funcoesGratificadas || []);
        setConfig(data.tables?.config || null);

        if (!selectedEmpId && emps.length > 0) {
          const fl = emps.find((e) => e.id === "emp-12") || emps[0];
          setSelectedEmpId(fl.id);
        }
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competencia, reloadKey]);

  const listaNavegacao = useMemo(
    () =>
      employees.filter((e) =>
        filtroRegime === "TODOS" ? true : e.regime === filtroRegime
      ),
    [employees, filtroRegime]
  );

  const indiceAtual = useMemo(
    () => listaNavegacao.findIndex((e) => e.id === selectedEmpId),
    [listaNavegacao, selectedEmpId]
  );

  const selectedEmp = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) || listaNavegacao[0] || null,
    [employees, selectedEmpId, listaNavegacao]
  );

  const selectedHolerite = useMemo(
    () =>
      selectedEmp
        ? holerites.find((h) => h.employeeId === selectedEmp.id) || null
        : null,
    [holerites, selectedEmp]
  );

  const historicoServidor = useMemo(
    () =>
      selectedEmp
        ? historico
            .filter((h) => h.employeeId === selectedEmp.id)
            .sort((a, b) => b.competenciaVigencia.localeCompare(a.competenciaVigencia))
        : [],
    [historico, selectedEmp]
  );

  function navegarServidor(delta: number) {
    if (listaNavegacao.length === 0) return;
    const baseIdx = indiceAtual >= 0 ? indiceAtual : 0;
    const novoIdx = (baseIdx + delta + listaNavegacao.length) % listaNavegacao.length;
    setSelectedEmpId(listaNavegacao[novoIdx].id);
    setValoresIpmDigitados({});
  }

  function preencherIpmIgualSistema() {
    if (!selectedHolerite) return;
    const mapa: Record<string, string> = {};
    selectedHolerite.linhas.forEach((l, idx) => {
      mapa[`${l.codigo}-${idx}`] = l.valor.toFixed(2);
    });
    mapa["TOTAL_PROV"] = selectedHolerite.totalProventos.toFixed(2);
    mapa["TOTAL_DESC"] = selectedHolerite.totalDescontos.toFixed(2);
    mapa["TOTAL_LIQ"] = selectedHolerite.salarioLiquido.toFixed(2);
    setValoresIpmDigitados(mapa);
  }

  const valorPadrao7 = padroes.find((p) => p.codigo === "7")?.valorBase || 13075.6;
  const nivAtual = selectedEmp
    ? niveis.find((n) => n.nivel === (selectedHolerite?.nivelProgressao || selectedEmp.nivelProgressao))
    : null;
  const padAtual = selectedEmp
    ? padroes.find((p) => p.codigo === selectedEmp.padraoCodigo)
    : null;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Raio-X do Servidor &amp; Conferência IPM</h1>
          <p className="page-subtitle">
            Visualize o nível atual de cada verba de evolução, a fórmula matemática aberta de cada
            item e confira os centavos lado a lado com o sistema IPM da Câmara
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="month"
            aria-label="Competência"
            value={competencia}
            onChange={(e) => setCompetencia(e.target.value)}
            style={{
              padding: "8px 12px",
              borderRadius: "9px",
              border: "1px solid #cbd5e1",
              fontWeight: 700,
              background: "#ffffff",
            }}
          />
          {selectedEmp && (
            <>
              <Link
                href={`/verbas?emp=${selectedEmp.id}`}
                className="btn btn-secondary"
              >
                📜 Editar Portarias / Evoluções
              </Link>
              {(selectedEmp.regime === "ESTATUTARIO" ||
                selectedEmp.regime === "COMISSIONADO") && (
                <Link
                  href={`/ferias-licencas?employeeId=${selectedEmp.id}`}
                  className="btn btn-secondary"
                >
                  🏖️ Férias &amp; Licença-Prêmio
                </Link>
              )}
              <Link
                href={`/imprimir?competencia=${competencia}&modo=holerites&emp=${selectedEmp.id}`}
                target="_blank"
                className="btn btn-primary"
              >
                🖨️ Imprimir Holerite A4
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Alternador de Abas: Importador PDF IPM vs Raio-X Individual */}
      <div
        role="tablist"
        aria-label="Modos de conferência IPM"
        style={{
          display: "flex",
          gap: "8px",
          flexWrap: "wrap",
          marginBottom: "18px",
          background: "#e2e8f0",
          padding: "5px",
          borderRadius: "12px",
          width: "fit-content",
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === "PDF_IPM"}
          className={`btn btn-sm ${abaAtiva === "PDF_IPM" ? "btn-primary" : "btn-secondary"}`}
          style={{
            border: "none",
            background: abaAtiva === "PDF_IPM" ? undefined : "transparent",
          }}
          onClick={() => setAbaAtiva("PDF_IPM")}
        >
          📄 Conferência por PDF da IPM
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === "RAIO_X"}
          className={`btn btn-sm ${abaAtiva === "RAIO_X" ? "btn-primary" : "btn-secondary"}`}
          style={{
            border: "none",
            background: abaAtiva === "RAIO_X" ? undefined : "transparent",
          }}
          onClick={() => setAbaAtiva("RAIO_X")}
        >
          🔍 Raio-X Individual &amp; Conferência Manual
        </button>
      </div>

      {abaAtiva === "PDF_IPM" ? (
        <ImportadorConferenciaIpm
          competencia={competencia}
          onChangeCompetencia={(novaComp) => setCompetencia(novaComp)}
          onAjustesAplicados={() => setReloadKey((k) => k + 1)}
          onAbrirServidorNoRaioX={(empId) => {
            setSelectedEmpId(empId);
            setValoresIpmDigitados({});
            setAbaAtiva("RAIO_X");
          }}
        />
      ) : (
        <>
      {/* Barra de Seleção e Navegação Rápida (Anterior / Próximo) */}
      <section className="card" style={{ marginBottom: "20px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {(
              [
                { v: "TODOS", l: "Todos" },
                { v: "ESTATUTARIO", l: "Efetivos" },
                { v: "COMISSIONADO", l: "Comissionados" },
                { v: "AGENTE_POLITICO", l: "Vereadores" },
                { v: "ESTAGIARIO", l: "Estagiários" },
              ] as const
            ).map((f) => (
              <button
                key={f.v}
                type="button"
                className={`btn btn-sm ${
                  filtroRegime === f.v ? "btn-primary" : "btn-secondary"
                }`}
                onClick={() => {
                  setFiltroRegime(f.v);
                  const sub = employees.filter((e) =>
                    f.v === "TODOS" ? true : e.regime === f.v
                  );
                  if (sub.length > 0) setSelectedEmpId(sub[0].id);
                }}
              >
                {f.l}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center", flex: 1, maxWidth: "620px" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navegarServidor(-1)}
            >
              ← Anterior
            </button>
            <select
              aria-label="Escolher funcionário para conferência"
              value={selectedEmp?.id || ""}
              onChange={(e) => {
                setSelectedEmpId(e.target.value);
                setValoresIpmDigitados({});
              }}
              style={{
                flex: 1,
                padding: "9px 12px",
                borderRadius: "9px",
                border: "1px solid #94a3b8",
                fontWeight: 800,
              }}
            >
              {listaNavegacao.map((e, i) => (
                <option key={e.id} value={e.id}>
                  {i + 1}/{listaNavegacao.length} — {e.nome} ({e.matricula} • {e.cargo})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navegarServidor(1)}
            >
              Próximo →
            </button>
          </div>
        </div>
      </section>

      {loading || !selectedEmp || !selectedHolerite ? (
        <div className="card" style={{ padding: "36px", textAlign: "center" }}>
          Carregando dossiê de conferência...
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Cards de Posição Atual nas Verbas de Evolução */}
          <section className="kpi-grid">
            <div className="kpi-card">
              <span className="kpi-label">Padrão &amp; Classe Atual</span>
              <span className="kpi-value" style={{ fontSize: "1.15rem", color: "#1d4ed8" }}>
                Padrão {selectedEmp.padraoCodigo}{" "}
                {selectedEmp.regime === "ESTATUTARIO" && nivAtual
                  ? `• Nível ${nivAtual.romano}/${nivAtual.classeLetra} (+${nivAtual.percentual}%)`
                  : ""}
              </span>
              <span className="kpi-meta">
                Base Padrão: {formatCurrency(padAtual?.valorBase || 0)} • Adm:{" "}
                {formatDateBr(selectedEmp.dataAdmissao)}
                {selectedEmp.anoProximaProgressao
                  ? ` • Próx. Prog: ${nomeMes(selectedEmp.mesProgressao)}/${selectedEmp.anoProximaProgressao}`
                  : ""}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Anuênio (Cód. 12)</span>
              <span className="kpi-value" style={{ fontSize: "1.15rem", color: "#047857" }}>
                {selectedEmp.regime === "ESTATUTARIO"
                  ? `${selectedHolerite.anuenioPctAplicado.toFixed(2)}% (Teto 35%)`
                  : "Não aplicável"}
              </span>
              <span className="kpi-meta">
                {selectedEmp.regime === "ESTATUTARIO"
                  ? `Mês de aumento (+2%): ${nomeMes(selectedEmp.mesAniversarioAnuenio)}`
                  : "Exclusivo de servidores efetivos"}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Capacitação &amp; Formações (Padrão 7)</span>
              <span className="kpi-value" style={{ fontSize: "1.15rem", color: "#7c3aed" }}>
                {selectedEmp.regime === "ESTATUTARIO"
                  ? `Cap. ${selectedEmp.capacitacaoPct}% + Form. ${
                      selectedEmp.formacaoEnsinoMedioPct +
                      selectedEmp.formacaoTecnicoPct +
                      selectedEmp.formacaoGraduacaoPct +
                      selectedEmp.formacaoPosPct +
                      selectedEmp.formacaoMestradoPct +
                      selectedEmp.formacaoDoutoradoPct
                    }%`
                  : "Não aplicável"}
              </span>
              <span className="kpi-meta">
                Calculados sobre Padrão 7 ({formatCurrency(valorPadrao7)})
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">FG &amp; Auxílio Alimentação (14% P7)</span>
              <span className="kpi-value" style={{ fontSize: "1.15rem", color: "#b45309" }}>
                {selectedEmp.funcaoGratificadaCodigo || "Sem FG"} •{" "}
                {selectedEmp.recebeAuxilioAlimentacao
                  ? formatCurrency(round2(valorPadrao7 * 0.14))
                  : "Sem Aux. Alim."}
              </span>
              <span className="kpi-meta">
                Dependentes IRRF: {selectedEmp.dependentesIrrf} • Margem usada:{" "}
                {formatCurrency(selectedHolerite.margemConsignavelUsada)}
              </span>
            </div>
          </section>

          {/* Tabela de Memória de Cálculo Explicada + Conferidor Lado a Lado IPM */}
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
                  Memória de Cálculo Aberta &amp; Conferência Lado a Lado com IPM (
                  {formatCompetenciaBr(competencia)})
                </h2>
                <p style={{ fontSize: "0.83rem", color: "#64748b" }}>
                  Digite opcionalmente na coluna &ldquo;Valor no IPM&rdquo; para validar cada verba ao
                  centavo ou clique em Preencher p/ Conferência Rápida.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={preencherIpmIgualSistema}
              >
                ✓ Preencher Espelho p/ Checklist
              </button>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Memória de cálculo e conferência com IPM"
              className="table-wrapper"
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Cód.</th>
                    <th>Rubrica / Verba</th>
                    <th>Como Chegou ao Valor (Fórmula Legal)</th>
                    <th className="text-right">Ref.</th>
                    <th className="text-right">Calculado Sistema</th>
                    <th className="text-right">Valor no IPM (R$)</th>
                    <th className="text-right">Conferência</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedHolerite.linhas.map((l, idx) => {
                    const chave = `${l.codigo}-${idx}`;
                    const digitadoRaw = valoresIpmDigitados[chave] ?? "";
                    const digitadoNum =
                      digitadoRaw.trim() !== ""
                        ? Number(digitadoRaw.replace(",", "."))
                        : null;
                    const diff =
                      digitadoNum !== null && !isNaN(digitadoNum)
                        ? round2(l.valor - digitadoNum)
                        : null;

                    return (
                      <tr key={chave}>
                        <td className="mono" style={{ fontWeight: 700 }}>
                          {l.codigo}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              l.tipo === "PROVENTO" ? "badge-emerald" : "badge-rose"
                            }`}
                            style={{ marginRight: "6px" }}
                          >
                            {l.tipo === "PROVENTO" ? "+" : "-"}
                          </span>
                          <strong>{l.descricao}</strong>
                        </td>
                        <td style={{ fontSize: "0.8rem", color: "#475569" }}>
                          {explicarFormulaRubrica(
                            l,
                            selectedEmp,
                            selectedHolerite,
                            padroes,
                            niveis,
                            fgs,
                            config
                          )}
                        </td>
                        <td className="mono text-right">{formatNumber(l.referencia)}</td>
                        <td
                          className="mono text-right"
                          style={{
                            fontWeight: 800,
                            color: l.tipo === "PROVENTO" ? "#1d4ed8" : "#be123c",
                          }}
                        >
                          {formatCurrency(l.valor)}
                        </td>
                        <td className="text-right">
                          <input
                            type="number"
                            step="0.01"
                            placeholder={l.valor.toFixed(2)}
                            aria-label={`Valor IPM da verba ${l.descricao}`}
                            value={digitadoRaw}
                            onChange={(e) =>
                              setValoresIpmDigitados({
                                ...valoresIpmDigitados,
                                [chave]: e.target.value,
                              })
                            }
                            style={{
                              width: "115px",
                              padding: "5px 8px",
                              borderRadius: "6px",
                              border: "1px solid #cbd5e1",
                              textAlign: "right",
                              fontFamily: "JetBrains Mono, monospace",
                            }}
                          />
                        </td>
                        <td className="mono text-right">
                          {diff === null ? (
                            <span style={{ color: "#94a3b8" }}>—</span>
                          ) : diff === 0 ? (
                            <span className="badge badge-emerald">✅ R$ 0,00</span>
                          ) : (
                            <span className="badge badge-rose">
                              ⚠️ {diff > 0 ? "+" : ""}
                              {formatCurrency(diff)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {/* Totais de Conferência */}
                  <tr style={{ background: "#f8fafc", fontWeight: 800 }}>
                    <td colSpan={4} className="text-right">
                      TOTAL PROVENTOS (BRUTO):
                    </td>
                    <td className="mono text-right" style={{ color: "#1d4ed8" }}>
                      {formatCurrency(selectedHolerite.totalProventos)}
                    </td>
                    <td colSpan={2} className="mono text-right">
                      Base Prev.: {formatCurrency(selectedHolerite.salarioBasePrevidencia)}
                    </td>
                  </tr>
                  <tr style={{ background: "#f8fafc", fontWeight: 800 }}>
                    <td colSpan={4} className="text-right">
                      TOTAL DESCONTOS:
                    </td>
                    <td className="mono text-right" style={{ color: "#be123c" }}>
                      {formatCurrency(selectedHolerite.totalDescontos)}
                    </td>
                    <td colSpan={2} className="mono text-right">
                      Base IRRF: {formatCurrency(selectedHolerite.baseIrrf)}
                    </td>
                  </tr>
                  <tr style={{ background: "#ecfdf5", fontWeight: 800, fontSize: "0.96rem" }}>
                    <td colSpan={4} className="text-right">
                      SALÁRIO LÍQUIDO FINAL:
                    </td>
                    <td className="mono text-right" style={{ color: "#047857" }}>
                      {formatCurrency(selectedHolerite.salarioLiquido)}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Histórico Unificado de Portarias e Evoluções deste Servidor */}
          {(selectedEmp.regime === "ESTATUTARIO" || historicoServidor.length > 0) && (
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
                    Histórico Consolidado de Portarias no SAPL — {selectedEmp.nome}
                  </h2>
                  <p style={{ fontSize: "0.82rem", color: "#64748b" }}>
                    Portarias e Decretos Legislativos de Posse, Nomeação, Anuênio, Progressão,
                    Capacitação, Titulação e Função Gratificada ({historicoServidor.length}{" "}
                    registros oficiais)
                  </p>
                </div>
                <Link
                  href={`/verbas?emp=${selectedEmp.id}`}
                  className="btn btn-primary btn-sm"
                >
                  + Adicionar / Editar Portarias
                </Link>
              </div>

              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Vigência</th>
                      <th scope="col">Verba / Ato</th>
                      <th scope="col">Portaria / SAPL</th>
                      <th scope="col">Descrição / Curso / Interstício</th>
                      <th scope="col">Evolução</th>
                      <th scope="col">Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historicoServidor.map((h) => (
                      <tr key={h.id}>
                        <td className="mono" style={{ fontWeight: 700 }}>
                          {formatCompetenciaBr(h.competenciaVigencia)}
                        </td>
                        <td>
                          <Link
                            href={`/verbas?emp=${selectedEmp.id}&cat=${h.categoria}`}
                            style={{ color: "#1d4ed8", fontWeight: 700, textDecoration: "none" }}
                          >
                            {h.categoria}
                          </Link>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                            {h.numeroPortaria ? (
                              <span className="badge badge-emerald">{h.numeroPortaria}</span>
                            ) : (
                              <span className="badge badge-amber">Sem nº portaria</span>
                            )}
                            {h.urlSapl && (
                              <a
                                href={h.urlSapl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Abrir ${h.numeroPortaria || "ato"} no SAPL`}
                                className="badge badge-slate"
                                style={{ textDecoration: "none", color: "#1d4ed8", fontWeight: 700 }}
                              >
                                SAPL ↗
                              </a>
                            )}
                            {h.urlPdf && (
                              <a
                                href={h.urlPdf}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Abrir PDF oficial de ${h.numeroPortaria || "ato"}`}
                                className="badge badge-slate"
                                style={{ textDecoration: "none", color: "#047857", fontWeight: 700 }}
                              >
                                📄 PDF
                              </a>
                            )}
                          </div>
                        </td>
                        <td>
                          <div>{h.processoOuCurso}</div>
                          {h.observacoes && (
                            <div style={{ fontSize: "0.74rem", color: "#64748b", marginTop: "2px" }}>
                              {h.observacoes}
                            </div>
                          )}
                        </td>
                        <td className="mono">
                          {h.categoria === "PROGRESSAO"
                            ? `Nível ${h.referenciaAnterior} → ${h.referenciaNova}`
                            : h.categoria === "FUNCAO_GRATIFICADA"
                            ? `${h.codigoAuxiliar || "Dispensa FG"}`
                            : h.categoria === "NOMEACAO_POSSE"
                            ? formatDateBr(h.dataAto)
                            : `${h.referenciaAnterior}% → ${h.referenciaNova}%`}
                        </td>
                        <td>
                          <span className="badge badge-slate">{h.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
}

export default function DossiePage() {
  return (
    <Suspense fallback={<div className="card" style={{ padding: "32px" }}>Carregando dossiê...</div>}>
      <DossieConferenciaContent />
    </Suspense>
  );
}
