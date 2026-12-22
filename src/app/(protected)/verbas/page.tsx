"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CategoriaEvolucaoVerba,
  Employee,
  FuncaoGratificadaConfig,
  HistoricoEvolucaoVerba,
  NivelProgressao,
  PadraoVencimento,
  ResultadoHolerite,
} from "@/core/types";
import {
  formatCompetenciaBr,
  formatCurrency,
  formatDateBr,
  nomeMes,
} from "@/lib/formatters";
import { round2 } from "@/core/payroll-engine";

interface VerbaMeta {
  categoria: CategoriaEvolucaoVerba;
  codigoRubrica: string;
  titulo: string;
  subtitulo: string;
  unidade: "%" | "NIVEL" | "FG" | "SIM_NAO" | "ATO";
  padrao7Vinculado?: boolean;
}

const VERBAS_CATALOGO: VerbaMeta[] = [
  {
    categoria: "ANUENIO",
    codigoRubrica: "12",
    titulo: "Anuênio (+2% ao ano)",
    subtitulo: "Art. 84 LC 44/2014 e Art. 23 Res. 07/2014 — +2% no mês de aniversário até 35%",
    unidade: "%",
  },
  {
    categoria: "PROGRESSAO",
    codigoRubrica: "21",
    titulo: "Progressão Funcional (Classes I a XV)",
    subtitulo: "Anexo V Res. 07/2014 — subida de classe a cada 2 anos até 73,84%",
    unidade: "NIVEL",
  },
  {
    categoria: "CAPACITACAO",
    codigoRubrica: "26",
    titulo: "Adicional de Capacitação (2%/ano)",
    subtitulo: "Art. 22 §§1º–3º e Art. 23 Res. 07/2014 — 2% ao ano (mín. 80h) sobre o Padrão 7 (sem teto acumulado)",
    unidade: "%",
    padrao7Vinculado: true,
  },
  {
    categoria: "FORMACAO_GRADUACAO",
    codigoRubrica: "980",
    titulo: "Formação — Graduação",
    subtitulo: "Art. 22 §4º Classe C — máx. 2 cursos (8% dir. / 3% ind., teto 16%, exceto requisito do cargo) s/ Padrão 7",
    unidade: "%",
    padrao7Vinculado: true,
  },
  {
    categoria: "FORMACAO_POS",
    codigoRubrica: "981",
    titulo: "Formação — Pós-Graduação",
    subtitulo: "Art. 22 §4º Classe D — máx. 3 cursos e máx. 1/ano (12% dir. / 3% ind., teto 36%) s/ Padrão 7",
    unidade: "%",
    padrao7Vinculado: true,
  },
  {
    categoria: "FORMACAO_MESTRADO",
    codigoRubrica: "982",
    titulo: "Formação — Mestrado",
    subtitulo: "Art. 22 §4º Classe E — máx. 1 curso (16% dir. / 3% ind., teto 16%, pós-estágio probatório) s/ Padrão 7",
    unidade: "%",
    padrao7Vinculado: true,
  },
  {
    categoria: "FORMACAO_DOUTORADO",
    codigoRubrica: "983",
    titulo: "Formação — Doutorado",
    subtitulo: "Art. 22 §4º Classe F — máx. 1 curso (20% dir. / 3% ind., teto 20%, pós-estágio probatório) s/ Padrão 7",
    unidade: "%",
    padrao7Vinculado: true,
  },
  {
    categoria: "FORMACAO_TECNICO",
    codigoRubrica: "27",
    titulo: "Formação — Curso Técnico",
    subtitulo: "Art. 22 §4º Classe B — máx. 1 curso (3% direta ou 1% indireta, teto 3%) sobre o Padrão 7",
    unidade: "%",
    padrao7Vinculado: true,
  },
  {
    categoria: "FORMACAO_ENSINO_MEDIO",
    codigoRubrica: "121",
    titulo: "Formação — Ensino Médio",
    subtitulo: "Art. 22 §4º Classe A — percentual sobre o Padrão 7",
    unidade: "%",
    padrao7Vinculado: true,
  },
  {
    categoria: "FUNCAO_GRATIFICADA",
    codigoRubrica: "63/1106",
    titulo: "Função Gratificada (FG-01 / FG-03)",
    subtitulo: "Arts. 14–16 Res. 07/2014 + LC 76/2019 — designação de chefia de setor por Portaria",
    unidade: "FG",
  },
  {
    categoria: "ABONO_PERMANENCIA",
    codigoRubrica: "1235",
    titulo: "Abono de Permanência",
    subtitulo: "Reembolso integral da contribuição previdenciária IPESI mediante Portaria",
    unidade: "SIM_NAO",
  },
  {
    categoria: "NOMEACAO_POSSE",
    codigoRubrica: "1/2/150",
    titulo: "Posse, Exercício & Nomeações",
    subtitulo: "Portarias e Decretos Legislativos de Posse, Exercício, Nomeação e Exoneração no SAPL",
    unidade: "ATO",
  },
];

function VerbasPortariasContent() {
  const searchParams = useSearchParams();
  const initialCat =
    (searchParams.get("cat") as CategoriaEvolucaoVerba | null) || "ANUENIO";
  const initialEmp = searchParams.get("emp") || "";

  const [categoriaAtiva, setCategoriaAtiva] =
    useState<CategoriaEvolucaoVerba>(initialCat);
  const [selectedEmpId, setSelectedEmpId] = useState<string>(initialEmp);
  const [competenciaBase, setCompetenciaBase] = useState("2026-11");

  const [historico, setHistorico] = useState<HistoricoEvolucaoVerba[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [padroes, setPadroes] = useState<PadraoVencimento[]>([]);
  const [niveis, setNiveis] = useState<NivelProgressao[]>([]);
  const [fgs, setFgs] = useState<FuncaoGratificadaConfig[]>([]);
  const [holerites, setHolerites] = useState<ResultadoHolerite[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingSapl, setSyncingSapl] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const modalRef = useRef<HTMLDialogElement>(null);
  const [formHist, setFormHist] = useState<HistoricoEvolucaoVerba>({
    id: "",
    employeeId: "",
    categoria: "ANUENIO",
    competenciaVigencia: "2026-11",
    dataAto: new Date().toISOString().slice(0, 10),
    numeroPortaria: "",
    processoOuCurso: "",
    referenciaAnterior: 0,
    referenciaNova: 2,
    codigoAuxiliar: null,
    status: "VIGENTE",
    observacoes: "",
  });

  async function carregar(comp = competenciaBase) {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/evolucoes?competencia=${encodeURIComponent(comp)}`
      );
      const data = await res.json();
      if (res.ok) {
        setHistorico(data.historico || []);
        const emps: Employee[] = data.employees || [];
        setEmployees(emps);
        setPadroes(data.tables?.padroes || []);
        setNiveis(data.tables?.niveisProgressao || []);
        setFgs(data.tables?.funcoesGratificadas || []);
        setHolerites(data.holeritesAtuais || []);

        if (!selectedEmpId) {
          const primeiroEfetivo = emps.find((e) => e.regime === "ESTATUTARIO" && e.ativo);
          if (primeiroEfetivo) setSelectedEmpId(primeiroEfetivo.id);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregar(competenciaBase);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competenciaBase]);

  const verbaInfo = useMemo(
    () =>
      VERBAS_CATALOGO.find((v) => v.categoria === categoriaAtiva) ||
      VERBAS_CATALOGO[0],
    [categoriaAtiva]
  );

  const valorPadrao7 = useMemo(
    () => padroes.find((p) => p.codigo === "7")?.valorBase || 13075.6,
    [padroes]
  );

  const servidoresEfetivos = useMemo(
    () =>
      categoriaAtiva === "NOMEACAO_POSSE"
        ? employees.filter((e) => e.ativo)
        : employees.filter((e) => e.regime === "ESTATUTARIO" && e.ativo),
    [employees, categoriaAtiva]
  );

  const selectedEmp = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) || null,
    [employees, selectedEmpId]
  );

  const historicoDoServidorNaVerba = useMemo(
    () =>
      historico
        .filter(
          (h) => h.employeeId === selectedEmpId && h.categoria === categoriaAtiva
        )
        .sort((a, b) => {
          if (b.competenciaVigencia !== a.competenciaVigencia) {
            return b.competenciaVigencia.localeCompare(a.competenciaVigencia);
          }
          return (b.dataAto || "").localeCompare(a.dataAto || "");
        }),
    [historico, selectedEmpId, categoriaAtiva]
  );

  function obterReferenciaAtualServidor(emp: Employee, cat: CategoriaEvolucaoVerba): string {
    switch (cat) {
      case "NOMEACAO_POSSE":
        return `Admissão ${formatDateBr(emp.dataAdmissao)}`;
      case "ANUENIO":
        return `${emp.anuenioPct.toFixed(2)}%`;
      case "PROGRESSAO": {
        const n = niveis.find((x) => x.nivel === emp.nivelProgressao);
        return n ? `Nível ${n.romano} / Classe ${n.classeLetra} (+${n.percentual}%)` : `Nível ${emp.nivelProgressao}`;
      }
      case "CAPACITACAO":
        return `${emp.capacitacaoPct.toFixed(2)}%`;
      case "FORMACAO_GRADUACAO":
        return `${emp.formacaoGraduacaoPct.toFixed(2)}%`;
      case "FORMACAO_POS":
        return `${emp.formacaoPosPct.toFixed(2)}%`;
      case "FORMACAO_MESTRADO":
        return `${emp.formacaoMestradoPct.toFixed(2)}%`;
      case "FORMACAO_DOUTORADO":
        return `${emp.formacaoDoutoradoPct.toFixed(2)}%`;
      case "FORMACAO_TECNICO":
        return `${emp.formacaoTecnicoPct.toFixed(2)}%`;
      case "FORMACAO_ENSINO_MEDIO":
        return `${emp.formacaoEnsinoMedioPct.toFixed(2)}%`;
      case "FUNCAO_GRATIFICADA":
        return emp.funcaoGratificadaCodigo || "Sem FG";
      case "ABONO_PERMANENCIA":
        return emp.abonoPermanencia ? "Ativo (100% IPESI)" : "Não";
      default:
        return "—";
    }
  }

  function obterValorAtualVerbaNoHolerite(
    empId: string,
    cat: CategoriaEvolucaoVerba
  ): number {
    const hol = holerites.find((h) => h.employeeId === empId);
    if (!hol) return 0;
    const mapCod: Record<string, string[]> = {
      ANUENIO: ["12"],
      PROGRESSAO: ["21"],
      CAPACITACAO: ["26"],
      FORMACAO_GRADUACAO: ["980"],
      FORMACAO_POS: ["981"],
      FORMACAO_MESTRADO: ["982"],
      FORMACAO_DOUTORADO: ["983"],
      FORMACAO_TECNICO: ["27"],
      FORMACAO_ENSINO_MEDIO: ["121"],
      FUNCAO_GRATIFICADA: ["63", "62", "1106"],
      ABONO_PERMANENCIA: ["1235"],
      NOMEACAO_POSSE: ["1", "2", "150", "979"],
    };
    const cods = mapCod[cat] || [];
    return round2(
      hol.linhas
        .filter((l) => l.tipo === "PROVENTO" && cods.includes(l.codigo))
        .reduce((s, l) => s + l.valor, 0)
    );
  }

  function abrirNovoRegistro(emp: Employee) {
    let refAnt = 0;
    let refNova = 2;
    let codAux: string | null = null;
    let sugestaoDetalhe = "";

    if (categoriaAtiva === "ANUENIO") {
      refAnt = emp.anuenioPct;
      refNova = Math.min(35, emp.anuenioPct + 2);
      sugestaoDetalhe = `Anuênio por Tempo de Serviço (+2% — Mês ${nomeMes(emp.mesAniversarioAnuenio)})`;
    } else if (categoriaAtiva === "PROGRESSAO") {
      refAnt = emp.nivelProgressao;
      refNova = Math.min(15, emp.nivelProgressao + 1);
      const prox = niveis.find((n) => n.nivel === refNova);
      sugestaoDetalhe = `Progressão Funcional para Nível ${prox?.romano} / Classe ${prox?.classeLetra} (+${prox?.percentual}%)`;
    } else if (categoriaAtiva === "CAPACITACAO") {
      refAnt = emp.capacitacaoPct;
      refNova = Math.min(25, emp.capacitacaoPct + 2);
      sugestaoDetalhe = "Curso de Capacitação 80h (+2% sobre Padrão 7)";
    } else if (categoriaAtiva === "FORMACAO_GRADUACAO") {
      refAnt = emp.formacaoGraduacaoPct;
      refNova = Math.min(16, emp.formacaoGraduacaoPct + 8);
      sugestaoDetalhe = "Curso de Graduação Superior (+8% sobre Padrão 7)";
    } else if (categoriaAtiva === "FORMACAO_POS") {
      refAnt = emp.formacaoPosPct;
      refNova = Math.min(36, emp.formacaoPosPct + 12);
      sugestaoDetalhe = "Especialização / Pós-Graduação Lato Sensu (+12% sobre Padrão 7)";
    } else if (categoriaAtiva === "FORMACAO_MESTRADO") {
      refAnt = emp.formacaoMestradoPct;
      refNova = 16;
      sugestaoDetalhe = "Mestrado Stricto Sensu (+16% sobre Padrão 7)";
    } else if (categoriaAtiva === "FORMACAO_DOUTORADO") {
      refAnt = emp.formacaoDoutoradoPct;
      refNova = 20;
      sugestaoDetalhe = "Doutorado Stricto Sensu (+20% sobre Padrão 7)";
    } else if (categoriaAtiva === "FORMACAO_TECNICO") {
      refAnt = emp.formacaoTecnicoPct;
      refNova = 3;
      sugestaoDetalhe = "Curso Técnico Oficial (+3% sobre Padrão 7)";
    } else if (categoriaAtiva === "FORMACAO_ENSINO_MEDIO") {
      refAnt = emp.formacaoEnsinoMedioPct;
      refNova = 3;
      sugestaoDetalhe = "Ensino Médio (+3% sobre Padrão 7)";
    } else if (categoriaAtiva === "FUNCAO_GRATIFICADA") {
      codAux = emp.funcaoGratificadaCodigo || "FG-03";
      const fgItem = fgs.find((f) => f.codigo === codAux);
      refNova = fgItem?.valor || 1919.36;
      sugestaoDetalhe = `Designação para ${codAux}`;
    } else if (categoriaAtiva === "ABONO_PERMANENCIA") {
      refAnt = emp.abonoPermanencia ? 14 : 0;
      refNova = 14;
      sugestaoDetalhe = "Concessão de Abono de Permanência";
    } else if (categoriaAtiva === "NOMEACAO_POSSE") {
      refAnt = 0;
      refNova = 1;
      sugestaoDetalhe = `Nomeação / Posse no cargo de ${emp.cargo}`;
    }

    setSelectedEmpId(emp.id);
    setFormHist({
      id: "",
      employeeId: emp.id,
      categoria: categoriaAtiva,
      competenciaVigencia: competenciaBase,
      dataAto: new Date().toISOString().slice(0, 10),
      numeroPortaria: "",
      processoOuCurso: sugestaoDetalhe,
      referenciaAnterior: refAnt,
      referenciaNova: refNova,
      codigoAuxiliar: codAux,
      status: "VIGENTE",
      observacoes: "",
      urlSapl: "",
      urlPdf: "",
    });
    modalRef.current?.showModal();
  }

  function abrirEdicaoRegistro(item: HistoricoEvolucaoVerba) {
    setFormHist({ ...item });
    modalRef.current?.showModal();
  }

  async function salvarRegistroHistorico(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/evolucoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item: formHist,
          competencia: competenciaBase,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setHistorico(data.historico || []);
        setEmployees(data.employees || []);
        setHolerites(data.holeritesAtuais || []);
        modalRef.current?.close();
        const holServidor = (data.holeritesAtuais as ResultadoHolerite[]).find(
          (h) => h.employeeId === formHist.employeeId
        );
        setMsg({
          tipo: "ok",
          texto: `Evolução/Portaria salva e recalculada! ${
            holServidor
              ? `Novo Bruto de ${holServidor.nome} em ${formatCompetenciaBr(
                  competenciaBase
                )}: ${formatCurrency(holServidor.totalProventos)} (Líquido: ${formatCurrency(
                  holServidor.salarioLiquido
                )})`
              : ""
          }`,
        });
      } else {
        setMsg({ tipo: "erro", texto: data.error || "Erro ao salvar histórico." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function excluirRegistro(id: string) {
    if (
      !window.confirm(
        "Deseja remover este registro do histórico? O nível/percentual do servidor será recalculado automaticamente."
      )
    ) {
      return;
    }
    const res = await fetch(
      `/api/evolucoes?id=${encodeURIComponent(id)}&competencia=${encodeURIComponent(
        competenciaBase
      )}`,
      { method: "DELETE" }
    );
    const data = await res.json();
    if (res.ok) {
      setHistorico(data.historico || []);
      setEmployees(data.employees || []);
      setHolerites(data.holeritesAtuais || []);
      setMsg({
        tipo: "ok",
        texto: "Registro histórico removido e folha recalculada automaticamente.",
      });
    }
  }

  async function reanalisarIa(registroId?: string) {
    setSyncingSapl(true);
    setMsg(null);
    try {
      const payload = registroId
        ? { acao: "reanalisar_ia", registroId, competencia: competenciaBase }
        : { acao: "reanalisar_ia", aPartirDe: "2026-10-01", competencia: competenciaBase };
      const res = await fetch("/api/evolucoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setHistorico(data.historico || []);
        setEmployees(data.employees || []);
        setHolerites(data.holeritesAtuais || []);
        const lista = (data.resultados || []) as Array<{ mudou: boolean; origem: string }>;
        const ajustadas = lista.filter((r) => r.mudou).length;
        const viaIa = lista.filter((r) => r.origem === "GEMINI_IA").length;
        setMsg({
          tipo: "ok",
          texto: `Leitura por IA concluída: ${lista.length} portaria(s) verificada(s) (${viaIa} via Gemini), ${ajustadas} atualizada(s) com vigência/valores extraídos do PDF.`,
        });
      } else {
        setMsg({ tipo: "erro", texto: data.error || "Erro ao ler portarias com IA." });
      }
    } finally {
      setSyncingSapl(false);
    }
  }

  async function sincronizarComSapl() {
    setSyncingSapl(true);
    setMsg(null);
    try {
      const res = await fetch("/api/evolucoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "sincronizar_sapl",
          competencia: competenciaBase,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setHistorico(data.historico || []);
        setEmployees(data.employees || []);
        setHolerites(data.holeritesAtuais || []);
        setMsg({
          tipo: "ok",
          texto: `Dados abertos do SAPL sincronizados com sucesso! (${data.syncInfo?.totalAcervoCurado ?? 0} registros históricos oficiais validados e ${data.syncInfo?.novasPortariasDetectadas ?? 0} novas portarias importadas).`,
        });
      } else {
        setMsg({ tipo: "erro", texto: data.error || "Erro ao consultar o SAPL." });
      }
    } finally {
      setSyncingSapl(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Gestão por Verba &amp; Histórico de Portarias</h1>
          <p className="page-subtitle">
            Controle individual da evolução de cada verba por servidor, integrado aos Dados Abertos do{" "}
            <strong>SAPL da Câmara de Itapoá</strong> (Base Padrão 7:{" "}
            <strong className="mono">{formatCurrency(valorPadrao7)}</strong>)
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-emerald"
            disabled={syncingSapl}
            onClick={sincronizarComSapl}
          >
            {syncingSapl ? "🔄 Lendo SAPL c/ IA..." : "🔄 Sincronizar SAPL (c/ IA)"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={syncingSapl}
            onClick={() => void reanalisarIa()}
          >
            🤖 Reanalisar Recentes c/ IA
          </button>
          <label htmlFor="comp-verba-ref" style={{ fontSize: "0.82rem", fontWeight: 700 }}>
            Conferir impacto na competência:
          </label>
          <input
            id="comp-verba-ref"
            type="month"
            value={competenciaBase}
            onChange={(e) => setCompetenciaBase(e.target.value)}
            style={{
              padding: "8px 12px",
              borderRadius: "9px",
              border: "1px solid #cbd5e1",
              fontWeight: 700,
              background: "#ffffff",
            }}
          />
          {selectedEmp && (
            <Link
              href={`/dossie?emp=${selectedEmp.id}&competencia=${competenciaBase}`}
              className="btn btn-secondary"
            >
              🔍 Abrir Dossiê Completo de {selectedEmp.nome.split(" ")[0]}
            </Link>
          )}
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

      {/* Seletor de Verba */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(205px, 1fr))",
          gap: "10px",
          marginBottom: "20px",
        }}
      >
        {VERBAS_CATALOGO.map((v) => {
          const ativo = v.categoria === categoriaAtiva;
          return (
            <button
              key={v.categoria}
              type="button"
              onClick={() => setCategoriaAtiva(v.categoria)}
              style={{
                textAlign: "left",
                padding: "12px 14px",
                borderRadius: "12px",
                border: ativo ? "2px solid #2563eb" : "1px solid #cbd5e1",
                background: ativo ? "#eff6ff" : "#ffffff",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="badge badge-slate mono">Cód. {v.codigoRubrica}</span>
                {v.padrao7Vinculado && (
                  <span className="badge badge-amber" style={{ fontSize: "0.68rem" }}>
                    % Padrão 7
                  </span>
                )}
              </div>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: "0.88rem",
                  color: ativo ? "#1d4ed8" : "#0f172a",
                  marginTop: "6px",
                }}
              >
                {v.titulo}
              </div>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="card" style={{ padding: "36px", textAlign: "center" }}>
          Carregando registros e portarias...
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(460px, 1fr))",
            gap: "20px",
            alignItems: "start",
          }}
        >
          {/* Coluna Esquerda: Todos os Servidores na Verba Selecionada */}
          <section className="card">
            <div style={{ marginBottom: "14px" }}>
              <h2 style={{ fontSize: "1.08rem", fontWeight: 800 }}>{verbaInfo.titulo}</h2>
              <p style={{ fontSize: "0.82rem", color: "#64748b" }}>{verbaInfo.subtitulo}</p>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label={`Quadro de servidores em ${verbaInfo.titulo}`}
              className="table-wrapper"
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Servidor Efetivo</th>
                    <th>Nível / Ref. Atual</th>
                    <th className="text-right">Valor ({formatCompetenciaBr(competenciaBase)})</th>
                    <th>Última Portaria / Próx.</th>
                    <th className="text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {servidoresEfetivos.map((emp) => {
                    const isSelected = emp.id === selectedEmpId;
                    const valorVerba = obterValorAtualVerbaNoHolerite(
                      emp.id,
                      categoriaAtiva
                    );
                    const regsEmp = historico
                      .filter(
                        (h) =>
                          h.employeeId === emp.id && h.categoria === categoriaAtiva
                      )
                      .sort((a, b) =>
                        b.competenciaVigencia.localeCompare(a.competenciaVigencia)
                      );
                    const ultimaPortaria = regsEmp[0]?.numeroPortaria || "";

                    return (
                      <tr
                        key={emp.id}
                        onClick={() => setSelectedEmpId(emp.id)}
                        style={{
                          cursor: "pointer",
                          background: isSelected ? "#eff6ff" : undefined,
                        }}
                      >
                        <th style={{ background: isSelected ? "#eff6ff" : undefined }}>
                          <div style={{ fontWeight: 700 }}>{emp.nome}</div>
                          <div style={{ fontSize: "0.74rem", color: "#64748b" }}>
                            {emp.cargo}
                          </div>
                        </th>
                        <td className="mono" style={{ fontWeight: 700, fontSize: "0.82rem" }}>
                          {obterReferenciaAtualServidor(emp, categoriaAtiva)}
                        </td>
                        <td
                          className="mono text-right"
                          style={{
                            fontWeight: 700,
                            color: valorVerba > 0 ? "#047857" : "#94a3b8",
                          }}
                        >
                          {formatCurrency(valorVerba)}
                        </td>
                        <td style={{ fontSize: "0.78rem" }}>
                          {ultimaPortaria ? (
                            <span className="badge badge-emerald">{ultimaPortaria}</span>
                          ) : regsEmp.length > 0 ? (
                            <span className="badge badge-amber">Sem nº portaria</span>
                          ) : (
                            <span style={{ color: "#94a3b8" }}>Sem registro</span>
                          )}
                          {categoriaAtiva === "ANUENIO" && emp.mesAniversarioAnuenio && (
                            <div style={{ color: "#475569", marginTop: "3px" }}>
                              Mês aumento: <strong>{nomeMes(emp.mesAniversarioAnuenio)}</strong>
                            </div>
                          )}
                          {categoriaAtiva === "PROGRESSAO" && emp.anoProximaProgressao && (
                            <div style={{ color: "#475569", marginTop: "3px" }}>
                              Próx: <strong>{nomeMes(emp.mesProgressao)}/{emp.anoProximaProgressao}</strong>
                            </div>
                          )}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              abrirNovoRegistro(emp);
                            }}
                          >
                            + Evolução
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Coluna Direita: Linha do Tempo & Portarias do Servidor Escolhido */}
          <section className="card" style={{ border: "2px solid #cbd5e1" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "12px",
                flexWrap: "wrap",
                paddingBottom: "14px",
                marginBottom: "16px",
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <div style={{ flex: 1, minWidth: "240px" }}>
                <label
                  htmlFor="sel-emp-hist"
                  style={{ fontSize: "0.76rem", fontWeight: 800, color: "#2563eb", textTransform: "uppercase" }}
                >
                  Servidor Selecionado para Histórico de {verbaInfo.titulo}
                </label>
                <select
                  id="sel-emp-hist"
                  value={selectedEmpId}
                  onChange={(e) => setSelectedEmpId(e.target.value)}
                  style={{
                    width: "100%",
                    marginTop: "4px",
                    padding: "9px 12px",
                    borderRadius: "9px",
                    border: "1px solid #94a3b8",
                    fontWeight: 800,
                    fontSize: "0.95rem",
                  }}
                >
                  {servidoresEfetivos.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nome} ({e.matricula}) — {obterReferenciaAtualServidor(e, categoriaAtiva)}
                    </option>
                  ))}
                </select>
              </div>

              {selectedEmp && (
                <button
                  type="button"
                  className="btn btn-emerald"
                  onClick={() => abrirNovoRegistro(selectedEmp)}
                >
                  + Registrar Portaria / Evolução
                </button>
              )}
            </div>

            {selectedEmp && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "10px",
                  padding: "12px 14px",
                  borderRadius: "10px",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  marginBottom: "16px",
                  fontSize: "0.84rem",
                }}
              >
                <div>
                  Posição Atual:{" "}
                  <strong className="mono" style={{ color: "#1d4ed8" }}>
                    {obterReferenciaAtualServidor(selectedEmp, categoriaAtiva)}
                  </strong>
                </div>
                <div>
                  Valor Computado ({formatCompetenciaBr(competenciaBase)}):{" "}
                  <strong className="mono" style={{ color: "#047857" }}>
                    {formatCurrency(
                      obterValorAtualVerbaNoHolerite(selectedEmp.id, categoriaAtiva)
                    )}
                  </strong>
                </div>
                <div>
                  Admissão: <strong className="mono">{formatDateBr(selectedEmp.dataAdmissao)}</strong>
                </div>
              </div>
            )}

            {historicoDoServidorNaVerba.length === 0 ? (
              <div
                style={{
                  padding: "28px",
                  textAlign: "center",
                  color: "#64748b",
                  border: "1px dashed #cbd5e1",
                  borderRadius: "10px",
                }}
              >
                Nenhuma portaria ou evolução cadastrada nesta verba para este servidor. Clique em{" "}
                <strong>+ Registrar Portaria / Evolução</strong> para incluir.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {historicoDoServidorNaVerba.map((item) => {
                  const nivAnt = niveis.find((n) => n.nivel === item.referenciaAnterior);
                  const nivNov = niveis.find((n) => n.nivel === item.referenciaNova);

                  return (
                    <article
                      key={item.id}
                      style={{
                        padding: "14px 16px",
                        borderRadius: "12px",
                        border:
                          item.status === "VIGENTE"
                            ? "1.5px solid #2563eb"
                            : "1px solid #e2e8f0",
                        background: item.status === "VIGENTE" ? "#f8fbff" : "#ffffff",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "8px",
                          marginBottom: "6px",
                        }}
                      >
                        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                          <span className="badge badge-blue mono">
                            Vigência: {formatCompetenciaBr(item.competenciaVigencia)}
                          </span>
                          {item.numeroPortaria ? (
                            <span className="badge badge-emerald">
                              📜 {item.numeroPortaria}
                            </span>
                          ) : (
                            <span className="badge badge-amber">
                              ⚠️ Portaria não informada
                            </span>
                          )}
                          {item.urlSapl && (
                            <a
                              href={item.urlSapl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Abrir ${item.numeroPortaria || "ato"} no SAPL`}
                              className="badge badge-slate"
                              style={{ textDecoration: "none", fontWeight: 700, color: "#1d4ed8" }}
                            >
                              SAPL ↗
                            </a>
                          )}
                          {item.urlPdf && (
                            <a
                              href={item.urlPdf}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Abrir PDF oficial de ${item.numeroPortaria || "ato"}`}
                              className="badge badge-slate"
                              style={{ textDecoration: "none", fontWeight: 700, color: "#047857" }}
                            >
                              📄 PDF Oficial
                            </a>
                          )}
                          <span className="badge badge-slate">{item.status}</span>
                        </div>

                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          {item.urlPdf && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={syncingSapl}
                              onClick={() => void reanalisarIa(item.id)}
                              title="Baixar PDF oficial do SAPL e reler vigência/valores com IA"
                            >
                              🤖 IA
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => abrirEdicaoRegistro(item)}
                          >
                            ✏️ Editar / Portaria
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => excluirRegistro(item.id)}
                          >
                            Excluir
                          </button>
                        </div>
                      </div>

                      <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "#0f172a" }}>
                        {item.processoOuCurso || verbaInfo.titulo}
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "16px",
                          marginTop: "6px",
                          fontSize: "0.82rem",
                          color: "#334155",
                        }}
                      >
                        <span className="mono">
                          <strong>Evolução:</strong>{" "}
                          {verbaInfo.unidade === "NIVEL"
                            ? `Nível ${nivAnt?.romano || item.referenciaAnterior} → Nível ${
                                nivNov?.romano || item.referenciaNova
                              } (+${nivNov?.percentual ?? 0}%)`
                            : verbaInfo.unidade === "FG"
                            ? `${item.codigoAuxiliar || "Dispensa FG"} (${formatCurrency(
                                item.referenciaNova
                              )})`
                            : verbaInfo.unidade === "ATO"
                            ? "Ato Funcional Oficial"
                            : `${item.referenciaAnterior}% → ${item.referenciaNova}%`}
                        </span>
                        <span>
                          <strong>Data do Ato:</strong> {formatDateBr(item.dataAto)}
                        </span>
                      </div>

                      {item.observacoes && (
                        <div
                          style={{
                            marginTop: "6px",
                            fontSize: "0.78rem",
                            color: "#64748b",
                          }}
                        >
                          Obs: {item.observacoes}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal Adicionar / Editar Registro de Evolução e Portaria */}
      <dialog
        ref={modalRef}
        className="app-modal"
        aria-labelledby="modal-hist-title"
        style={{ maxWidth: "660px" }}
      >
        <form onSubmit={salvarRegistroHistorico}>
          <div className="modal-header">
            <div>
              <h2 id="modal-hist-title" style={{ fontSize: "1.08rem", fontWeight: 800 }}>
                {formHist.id ? "Editar Evolução / Portaria" : "Registrar Nova Evolução / Portaria"}
              </h2>
              <div style={{ fontSize: "0.8rem", color: "#64748b" }}>
                Qualquer alteração já atualiza imediatamente a ficha e o cálculo da folha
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
                <label htmlFor="h-comp">Competência de Vigência (Efeito Financeiro)</label>
                <input
                  id="h-comp"
                  type="month"
                  required
                  value={formHist.competenciaVigencia}
                  onChange={(e) =>
                    setFormHist({ ...formHist, competenciaVigencia: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="h-data">Data da Portaria / Homologação</label>
                <input
                  id="h-data"
                  type="date"
                  value={formHist.dataAto}
                  onChange={(e) => setFormHist({ ...formHist, dataAto: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="h-port">Número da Portaria / Ato Legal</label>
                <input
                  id="h-port"
                  type="text"
                  placeholder="Ex: Portaria nº 142/2026"
                  value={formHist.numeroPortaria}
                  onChange={(e) =>
                    setFormHist({ ...formHist, numeroPortaria: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="h-status">Situação do Registro</label>
                <select
                  id="h-status"
                  value={formHist.status}
                  onChange={(e) =>
                    setFormHist({
                      ...formHist,
                      status: e.target.value as HistoricoEvolucaoVerba["status"],
                    })
                  }
                >
                  <option value="VIGENTE">VIGENTE (Ativo no cálculo)</option>
                  <option value="HISTORICO">HISTÓRICO (Marco anterior)</option>
                  <option value="AGENDADO">AGENDADO (Vigência futura)</option>
                  <option value="SUSPENSO">SUSPENSO (Ignorar no cálculo)</option>
                </select>
              </div>

              <div className="field" style={{ gridColumn: "span 2" }}>
                <label htmlFor="h-curso">
                  Descrição do Curso / Título / Interstício / Processo
                </label>
                <input
                  id="h-curso"
                  type="text"
                  required
                  placeholder="Ex: Pós-Graduação em Gestão Legislativa (360h) — Proc. Digital nº 88/2026"
                  value={formHist.processoOuCurso}
                  onChange={(e) =>
                    setFormHist({ ...formHist, processoOuCurso: e.target.value })
                  }
                />
              </div>

              {verbaInfo.unidade === "NIVEL" ? (
                <>
                  <div className="field">
                    <label htmlFor="h-niv-ant">Nível Anterior</label>
                    <select
                      id="h-niv-ant"
                      value={formHist.referenciaAnterior}
                      onChange={(e) =>
                        setFormHist({
                          ...formHist,
                          referenciaAnterior: Number(e.target.value),
                        })
                      }
                    >
                      {niveis.map((n) => (
                        <option key={n.nivel} value={n.nivel}>
                          Nível {n.romano} / Classe {n.classeLetra} (+{n.percentual}%)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="h-niv-nov">Novo Nível Concedido</label>
                    <select
                      id="h-niv-nov"
                      value={formHist.referenciaNova}
                      onChange={(e) =>
                        setFormHist({
                          ...formHist,
                          referenciaNova: Number(e.target.value),
                        })
                      }
                    >
                      {niveis.map((n) => (
                        <option key={n.nivel} value={n.nivel}>
                          Nível {n.romano} / Classe {n.classeLetra} (+{n.percentual}%)
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : verbaInfo.unidade === "FG" ? (
                <>
                  <div className="field">
                    <label htmlFor="h-fg-cod">Função Gratificada Designada</label>
                    <select
                      id="h-fg-cod"
                      value={formHist.codigoAuxiliar || ""}
                      onChange={(e) => {
                        const cod = e.target.value;
                        const fgObj = fgs.find((f) => f.codigo === cod);
                        setFormHist({
                          ...formHist,
                          codigoAuxiliar: cod || null,
                          referenciaNova: cod ? fgObj?.valor || 1 : 0,
                        });
                      }}
                    >
                      <option value="">Dispensa de FG (Sem FG)</option>
                      {fgs.map((f) => (
                        <option key={f.codigo} value={f.codigo}>
                          {f.codigo} — {f.descricao} ({formatCurrency(f.valor)})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div className="field">
                    <label htmlFor="h-ref-ant">Percentual Anterior (%)</label>
                    <input
                      id="h-ref-ant"
                      type="number"
                      step="0.5"
                      value={formHist.referenciaAnterior}
                      onChange={(e) =>
                        setFormHist({
                          ...formHist,
                          referenciaAnterior: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="h-ref-nov">
                      Novo Percentual Acumulado (%)
                      {verbaInfo.padrao7Vinculado && (
                        <span style={{ color: "#047857", marginLeft: "6px" }}>
                          ={" "}
                          {formatCurrency(
                            round2(valorPadrao7 * (formHist.referenciaNova / 100))
                          )}
                        </span>
                      )}
                    </label>
                    <input
                      id="h-ref-nov"
                      type="number"
                      step="0.5"
                      required
                      value={formHist.referenciaNova}
                      onChange={(e) =>
                        setFormHist({
                          ...formHist,
                          referenciaNova: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                </>
              )}

              <div className="field">
                <label htmlFor="h-sapl">Link da Norma no SAPL (Opcional)</label>
                <input
                  id="h-sapl"
                  type="url"
                  placeholder="https://sapl.itapoa.sc.leg.br/norma/..."
                  value={formHist.urlSapl || ""}
                  onChange={(e) =>
                    setFormHist({ ...formHist, urlSapl: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="h-pdf">Link do PDF Assinado no SAPL (Opcional)</label>
                <input
                  id="h-pdf"
                  type="url"
                  placeholder="https://sapl.itapoa.sc.leg.br/media/..."
                  value={formHist.urlPdf || ""}
                  onChange={(e) =>
                    setFormHist({ ...formHist, urlPdf: e.target.value })
                  }
                />
              </div>

              <div className="field" style={{ gridColumn: "span 2" }}>
                <label htmlFor="h-obs">
                  Observações (DOM/SC, Certidões, Contagem de Interstício, Licenças Art. 30)
                </label>
                <textarea
                  id="h-obs"
                  rows={2}
                  value={formHist.observacoes}
                  onChange={(e) =>
                    setFormHist({ ...formHist, observacoes: e.target.value })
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
              {saving ? "Salvando e Recalculando..." : "💾 Salvar Portaria e Aplicar no Cálculo"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export default function VerbasPage() {
  return (
    <Suspense fallback={<div className="card" style={{ padding: "32px" }}>Carregando central de verbas...</div>}>
      <VerbasPortariasContent />
    </Suspense>
  );
}
