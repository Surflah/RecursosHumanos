"use client";

import React from "react";
import { ResultadoHolerite } from "@/core/types";
import { formatCompetenciaBr, formatDateBr, formatNumber } from "@/lib/formatters";

export function OfficialPayslipView({ holerite }: { holerite: ResultadoHolerite }) {
  return (
    <article className="payslip-sheet">
      <header className="payslip-top">
        <img src="/brasao-camara.png" alt="Brasão de Itapoá" />
        <div style={{ fontWeight: 800, fontSize: "14px", marginTop: "4px" }}>
          CAMARA MUNICIPAL DE VEREADORES DE ITAPOA
        </div>
        <div style={{ fontSize: "12.5px", fontWeight: 600 }}>Folha de Pagamento</div>
      </header>

      <div className="payslip-box" style={{ display: "grid", gridTemplateColumns: "1.2fr 1.6fr 0.9fr", gap: "8px" }}>
        <div>
          <div style={{ fontWeight: 700 }}>Recibo de Pagamento de</div>
          <div>Remuneração / Subsídio</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontWeight: 700 }}>CAMARA MUNICIPAL DE VEREADORES DE ITAPOA</div>
          <div className="mono">00.484.829/0001-07</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <span style={{ fontWeight: 700 }}>Tipo Folha:</span> Mensal
        </div>
      </div>

      <div className="payslip-box" style={{ display: "grid", gridTemplateColumns: "110px 1.8fr 100px 1.1fr 1.1fr 0.8fr", gap: "8px" }}>
        <div>
          <div style={{ fontSize: "10.5px", color: "#475569", fontWeight: 700 }}>Funcionário:</div>
          <div className="mono" style={{ fontWeight: 700 }}>{holerite.matricula}</div>
        </div>
        <div>
          <div style={{ fontSize: "10.5px", color: "#475569", fontWeight: 700 }}>Nome Funcionário:</div>
          <div style={{ fontWeight: 800 }}>{holerite.nome}</div>
        </div>
        <div>
          <div style={{ fontSize: "10.5px", color: "#475569", fontWeight: 700 }}>Período Folha:</div>
          <div className="mono">{formatCompetenciaBr(holerite.competencia)}</div>
        </div>
        <div>
          <div style={{ fontSize: "10.5px", color: "#475569", fontWeight: 700 }}>Banco:</div>
          <div>{holerite.banco || ""}</div>
        </div>
        <div>
          <div style={{ fontSize: "10.5px", color: "#475569", fontWeight: 700 }}>Agência:</div>
          <div>{holerite.agencia || ""}</div>
        </div>
        <div>
          <div style={{ fontSize: "10.5px", color: "#475569", fontWeight: 700 }}>Conta:</div>
          <div className="mono">{holerite.conta || ""}</div>
        </div>
      </div>

      <div className="payslip-box" style={{ display: "grid", gridTemplateColumns: "1.3fr 0.9fr 1.8fr 0.9fr", gap: "8px" }}>
        <div>
          <div style={{ fontSize: "10.5px", color: "#475569", fontWeight: 700 }}>Cargo:</div>
          <div>{holerite.cargo}</div>
        </div>
        <div>
          <div style={{ fontSize: "10.5px", color: "#475569", fontWeight: 700 }}>Centro de Custo:</div>
          <div className="mono">{holerite.centroCusto}</div>
        </div>
        <div>
          <div style={{ fontSize: "10.5px", color: "#475569", fontWeight: 700 }}>Local Trabalho:</div>
          <div>{holerite.gabineteOuSetor}</div>
        </div>
        <div>
          <div style={{ fontSize: "10.5px", color: "#475569", fontWeight: 700 }}>Data Admissão:</div>
          <div className="mono">{formatDateBr(holerite.dataAdmissao)}</div>
        </div>
      </div>

      <table className="payslip-table">
        <thead>
          <tr>
            <th style={{ width: "74px", textAlign: "center" }}>Cód. Verba</th>
            <th style={{ textAlign: "left" }}>Descrição</th>
            <th style={{ width: "95px", textAlign: "right" }}>Referência</th>
            <th style={{ width: "115px", textAlign: "right" }}>Vencimentos</th>
            <th style={{ width: "115px", textAlign: "right", borderRight: "none" }}>Descontos</th>
          </tr>
        </thead>
        <tbody>
          {holerite.linhas.map((l, idx) => (
            <tr key={`${l.codigo}-${idx}`}>
              <td className="mono" style={{ textAlign: "center" }}>{l.codigo}</td>
              <td>{l.descricao}</td>
              <td className="mono" style={{ textAlign: "right" }}>{formatNumber(l.referencia)}</td>
              <td className="mono" style={{ textAlign: "right" }}>
                {l.tipo === "PROVENTO" ? formatNumber(l.valor) : ""}
              </td>
              <td className="mono" style={{ textAlign: "right", borderRight: "none" }}>
                {l.tipo === "DESCONTO" ? formatNumber(l.valor) : ""}
              </td>
            </tr>
          ))}
          <tr style={{ borderTop: "1px solid #334155", fontWeight: 700, background: "#f8fafc" }}>
            <td colSpan={3} style={{ textAlign: "right" }}>Totais (R$):</td>
            <td className="mono" style={{ textAlign: "right" }}>{formatNumber(holerite.totalProventos)}</td>
            <td className="mono" style={{ textAlign: "right", borderRight: "none" }}>
              {formatNumber(holerite.totalDescontos)}
            </td>
          </tr>
        </tbody>
      </table>

      <div
        className="payslip-box"
        style={{
          marginTop: "8px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontWeight: 800,
          background: "#f8fafc",
        }}
      >
        <span>Aviso:</span>
        <div>
          <span style={{ marginRight: "18px" }}>Salário Líquido</span>
          <span className="mono" style={{ fontSize: "13.5px" }}>
            R$ {formatNumber(holerite.salarioLiquido)}
          </span>
        </div>
      </div>

      <div
        className="payslip-box"
        style={{ display: "flex", gap: "42px", fontSize: "11.5px", fontWeight: 600 }}
      >
        <div>
          Base IRRF:{" "}
          <span className="mono">
            {holerite.regime === "ESTAGIARIO" ? "" : formatNumber(holerite.baseIrrf)}
          </span>
        </div>
        <div>
          Salário Base da Previdência:{" "}
          <span className="mono">{formatNumber(holerite.salarioBasePrevidencia)}</span>
        </div>
      </div>

      <div className="payslip-box" style={{ fontSize: "10px", textAlign: "justify", marginBottom: 0 }}>
        Obs: Processo digital para expedição de recibos de pagamentos, nos termos do artigo 5º e dos §§ 1º e 2º do artigo 11 da Portaria nº 255/2021 e do inciso V do artigo 2º e artigos 12, 14 e 15, da Resolução Legislativa nº 14/2016, que trata dos processos administrativos digitais no âmbito da Câmara Municipal de Itapoá/SC. Os pagamentos das remunerações ocorrem com o depósito bancário informado no presente recibo e do vínculo ao CPF do titular beneficiário do respectivo provento. A comprovação se dá com o comprovante de pagamento expedido pelo Banco do Brasil, em que atesta os depósitos efetivados pela Casa em favor do beneficiário.
      </div>
    </article>
  );
}
