"use client";

import React from "react";
import { ProcessoParecerCat } from "@/core/types";
import { ResultadoParecerContabilCat } from "@/core/parecer-cat-engine";
import { formatCurrency, formatNumber } from "@/lib/formatters";

interface ParecerContabilDocumentViewProps {
  processo: ProcessoParecerCat;
  resultado: ResultadoParecerContabilCat;
  exibirQuadroNominalAnexoI: boolean;
}

const MESES_EXTENSO = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function formatarDataExtensoPtBr(iso: string): string {
  if (!iso || iso.length < 10) return "Itapoá (SC)";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const nomeMes = MESES_EXTENSO[(m || 1) - 1] || "janeiro";
  return `${d} de ${nomeMes} de ${y}`;
}

function fmtPct(val: number): string {
  return `${formatNumber(val)}%`;
}

export function ParecerContabilDocumentView({
  processo,
  resultado,
  exibirQuadroNominalAnexoI,
}: ParecerContabilDocumentViewProps) {
  const { parametros } = processo;
  const { ano1, ano2, ano3 } = resultado;
  const anoBase = parametros.anoBaseRealizado;

  const thStyle: React.CSSProperties = {
    border: "1px solid #334155",
    background: "#e2e8f0",
    padding: "6px 10px",
    fontWeight: 800,
    textAlign: "left",
    fontSize: "11.5px",
  };

  const tdStyle: React.CSSProperties = {
    border: "1px solid #475569",
    padding: "6px 10px",
    fontSize: "11.5px",
  };

  return (
    <div
      id="parecer-contabil-oficial-a4"
      className="vacation-doc-sheet"
      style={{
        background: "#ffffff",
        border: "1.5px solid #1e293b",
        borderRadius: "8px",
        padding: "32px 38px",
        maxWidth: "880px",
        width: "100%",
        margin: "0 auto",
        boxShadow: "0 12px 32px rgba(15, 23, 42, 0.08)",
        color: "#0f172a",
        fontSize: "12.5px",
        lineHeight: 1.58,
      }}
    >
      {/* CABEÇALHO INSTITUCIONAL DA CÂMARA MUNICIPAL DE ITAPOÁ */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
          borderBottom: "2.5px solid #0f172a",
          paddingBottom: "14px",
          marginBottom: "20px",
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
              Estado de Santa Catarina • Poder Legislativo Municipal
            </div>
            <div style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>
              CÂMARA MUNICIPAL DE ITAPOÁ
            </div>
            <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#334155" }}>
              Setor de Contabilidade e Controle Orçamentário-Financeiro
            </div>
          </div>
        </div>

        <div style={{ textAlign: "right", fontSize: "11px", color: "#334155" }}>
          <div
            style={{
              display: "inline-block",
              padding: "3px 10px",
              background: resultado.parecerFavoravel ? "#064e3b" : "#991b1b",
              color: "#ffffff",
              fontWeight: 800,
              borderRadius: "4px",
              fontSize: "10px",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            LRF Arts. 16, 17 e 20 • CRFB Art. 29-A
          </div>
          <div style={{ marginTop: "4px", fontWeight: 700 }}>
            Parecer nº {parametros.numeroParecer}
          </div>
        </div>
      </header>

      {/* TÍTULO OFICIAL DO PARECER CONTÁBIL LEGISLATIVO */}
      <div style={{ textAlign: "center", marginBottom: "20px" }}>
        <div style={{ fontSize: "14.5px", fontWeight: 800, letterSpacing: "0.02em" }}>
          PARECER CONTÁBIL LEGISLATIVO Nº {parametros.numeroParecer}
        </div>
        <div style={{ fontSize: "13px", fontWeight: 800, color: "#1e293b" }}>
          IMPACTO ORÇAMENTÁRIO-FINANCEIRO
        </div>
        <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#334155" }}>
          CAPACITAÇÃO E TITULAÇÃO PARA O ANO {ano1}
        </div>
      </div>

      {/* CORPO TÉCNICO DO PARECER (FIEL AO MODELO OFICIAL DA CÂMARA) */}
      <div style={{ textAlign: "justify", display: "flex", flexDirection: "column", gap: "11px" }}>
        <p style={{ margin: 0 }}>
          Nos termos do inciso II, do art. 16 da Lei Complementar n. 101/2000 (Lei de Responsabilidade
          Fiscal), referindo-se ao impacto orçamentário-financeiro, as despesas decorrentes da Tabela de
          Requerimentos de cursos de capacitação e titulação do Poder Legislativo, encaminhada pela
          Comissão de Avaliação de Titulação ({parametros.referenciaProcessoCat}),{" "}
          {resultado.parecerFavoravel
            ? "encontram adequação orçamentária e financeira em compatibilidade com o "
            : "foram submetidas à verificação de compatibilidade com o "}
          <strong>{parametros.leiPpa}</strong>, <strong>{parametros.leiLdo}</strong> e{" "}
          <strong>{parametros.leiLoa}</strong>. A origem dos recursos, conforme estabelece o § 1º do
          art. 17 da LC nº 101/2000, está prevista no orçamento do Poder Legislativo nas dotações{" "}
          <strong>{parametros.dotacoesOrcamentarias}</strong>.
        </p>

        <p style={{ margin: 0, fontWeight: 700 }}>O Parecer tem as seguintes considerações:</p>

        <p style={{ margin: 0 }}>
          <strong>1.</strong> O impacto orçamentário-financeiro para suprir o aumento das despesas
          relativas à concessão de adicionais sobre a remuneração dos servidores efetivos, referente aos
          cursos de capacitações e titulações deferidos (observadas as regras e os limites de acumulação
          de formação acadêmica do art. 22, § 4º, e o disposto no art. 23 da Resolução Legislativa nº
          07/2014), estimado no valor anualizado de{" "}
          <strong>{formatCurrency(resultado.impactoAnualCatFolha)}</strong>, auferirá um aumento de{" "}
          <strong>{fmtPct(resultado.pctImpactoCatSobreFolhaAnoBase)}</strong> sobre os gastos com folha de
          pagamento realizados no exercício de {anoBase}, no valor de{" "}
          <strong>{formatCurrency(resultado.gastosFolhaAnoBase)}</strong>. Considerando o índice projetado
          de revisão geral anual de <strong>{fmtPct(parametros.indiceRevisaoAno1Pct)}</strong> para {ano1}{" "}
          ({parametros.normaIndiceAno1}), de <strong>{fmtPct(parametros.indiceRevisaoAno2Pct)}</strong>{" "}
          para {ano2} ({parametros.normaIndiceAno2}) e de{" "}
          <strong>{fmtPct(parametros.indiceRevisaoAno3Pct)}</strong> para {ano3} (
          {parametros.normaIndiceAno3}), conforme metodologia de cálculo apresentada no{" "}
          <strong>Anexo I</strong>, apuram-se os seguintes valores de evolução em folha nos exercícios de{" "}
          {ano1}, {ano2} e {ano3}:
        </p>

        <p style={{ margin: 0, paddingLeft: "14px" }}>
          • No ano de <strong>{ano1}</strong>, aferiu-se um aumento estimado com gastos em folha de
          pagamento no valor de <strong>{formatCurrency(resultado.aumentoTotalFolhaAno1)}</strong>, em
          relação à folha apurada entre janeiro e dezembro de {anoBase} (
          <strong>{formatCurrency(resultado.gastosFolhaAnoBase)}</strong>). Esta estimativa divide-se em{" "}
          <strong>{formatCurrency(parametros.aumentoRevisaoGeralAno1)}</strong> com a revisão geral anual
          (índice de {fmtPct(parametros.indiceRevisaoAno1Pct)}), em{" "}
          <strong>{formatCurrency(resultado.impactoAnualCatFolha)}</strong> relativos às novas concessões
          de capacitações e titulações para {ano1}, em{" "}
          <strong>{formatCurrency(resultado.somaProgressoesFeriasVencidasELpAno1)}</strong> referentes ao
          cálculo das progressões e anuênios a incorporar aos vencimentos dos servidores efetivos, férias e
          licenças-prêmio previstas no exercício
          {parametros.novasVagasValorAno1 > 0 ? (
            <>
              , e em <strong>{formatCurrency(parametros.novasVagasValorAno1)}</strong> relativos a{" "}
              {parametros.novasVagasDescricaoAno1}
            </>
          ) : null}
          , totalizando a previsão de folha no valor de{" "}
          <strong>{formatCurrency(resultado.previsaoFolhaAno1)}</strong>;
        </p>

        <p style={{ margin: 0, paddingLeft: "14px" }}>
          • No ano de <strong>{ano2}</strong>, aferiu-se um aumento por revisão geral no valor de{" "}
          <strong>{formatCurrency(resultado.aumentoRevisaoAno2)}</strong> sobre a base recorrente de{" "}
          {ano1} (<strong>{formatCurrency(resultado.baseRecorrenteFolhaParaAno2)}</strong>, excluídas as
          parcelas não recorrentes de férias vencidas e indenizações de licença-prêmio já estimadas no
          exercício anterior), totalizando a previsão de folha de{" "}
          <strong>{formatCurrency(resultado.previsaoFolhaAno2)}</strong>;
        </p>

        <p style={{ margin: 0, paddingLeft: "14px" }}>
          • No ano de <strong>{ano3}</strong>, aferiu-se um aumento no valor de{" "}
          <strong>{formatCurrency(resultado.aumentoRevisaoAno3)}</strong> em relação ao exercício de{" "}
          {ano2} (<strong>{formatCurrency(resultado.previsaoFolhaAno2)}</strong>), totalizando a previsão
          de folha de <strong>{formatCurrency(resultado.previsaoFolhaAno3)}</strong>;
        </p>

        <p style={{ margin: 0 }}>
          <strong>2.</strong> Quanto ao cumprimento do limite legal determinado no art. 20, inciso III,
          alínea “a”, da Lei Complementar nº 101/2000 (LRF), a despesa total com pessoal (incluídos os
          encargos patronais) <strong>{resultado.dentroLimiteLrf6 ? "não ultrapassará" : "ultrapassaria"}</strong>{" "}
          o teto máximo de <strong>6,00%</strong> da Receita Corrente Líquida (RCL) do Município prevista
          para o exercício de {ano1}, situando-se em{" "}
          <strong>{fmtPct(resultado.impactoRclAno1Pct)}</strong> sobre o valor estimado da Receita Corrente
          Líquida do Município de <strong>{formatCurrency(resultado.rclAno1)}</strong> (e em{" "}
          <strong>{fmtPct(resultado.impactoRclAno2Pct)}</strong> em {ano2} e{" "}
          <strong>{fmtPct(resultado.impactoRclAno3Pct)}</strong> em {ano3}), conforme demonstrativo do{" "}
          <strong>Anexo III</strong>;
        </p>

        <p style={{ margin: 0 }}>
          <strong>3.</strong> O Poder Legislativo não poderá exceder o limite constitucional de{" "}
          <strong>70,00%</strong> sobre o valor total do repasse do duodécimo recebido no ano em relação à
          folha de pagamento de seus servidores e agentes políticos, conforme disposto no inciso I e § 1º
          do art. 29-A da Constituição da República Federativa do Brasil (CRFB). Conforme apurado no{" "}
          <strong>Anexo II</strong>:
        </p>

        <p style={{ margin: 0, paddingLeft: "14px" }}>
          • No ano de <strong>{ano1}</strong>, o valor estimado com os gastos em folha de pagamento (
          <strong>{formatCurrency(resultado.previsaoFolhaAno1)}</strong>), incluindo a concessão dos
          adicionais nos vencimentos dos servidores efetivos, representará sobre o total previsto do
          repasse do duodécimo de <strong>{formatCurrency(resultado.duodecimoAno1)}</strong> o índice de{" "}
          <strong>{fmtPct(resultado.impactoDuodecimoAno1Pct)}</strong>, o qual{" "}
          {resultado.impactoDuodecimoAno1Pct <= 70
            ? "está dentro do limite constitucional;"
            : "excede o limite constitucional de 70%;"}
        </p>

        <p style={{ margin: 0, paddingLeft: "14px" }}>
          • Para os exercícios de <strong>{ano2}</strong> e <strong>{ano3}</strong>, estimando-se o
          montante do duodécimo em <strong>{formatCurrency(resultado.duodecimoAno2)}</strong> para {ano2} e
          em <strong>{formatCurrency(resultado.duodecimoAno3)}</strong> para {ano3}, o índice de
          comprometimento da folha de pagamento ficará em{" "}
          <strong>{fmtPct(resultado.impactoDuodecimoAno2Pct)}</strong> no ano de {ano2} e em{" "}
          <strong>{fmtPct(resultado.impactoDuodecimoAno3Pct)}</strong> no ano de {ano3},{" "}
          {resultado.dentroLimiteDuodecimo70
            ? "permanecendo integralmente dentro do limite legal."
            : "exigindo adequação para observância do limite constitucional."}
        </p>

        {parametros.notaComplementarParecer.trim() && (
          <p style={{ margin: 0 }}>
            <strong>4.</strong> {parametros.notaComplementarParecer.trim()}
          </p>
        )}

        <p
          style={{
            margin: "8px 0 0",
            fontWeight: 800,
            color: resultado.parecerFavoravel ? "#064e3b" : "#991b1b",
          }}
        >
          {resultado.parecerFavoravel
            ? `Diante do exposto, o parecer contábil e financeiro é FAVORÁVEL à concessão e pagamento dos adicionais de capacitação e titulação deferidos para vigência no exercício de ${ano1}.`
            : `ATENÇÃO: Com os parâmetros orçamentários atualmente informados, há extrapolação dos limites legais (70% Duodécimo ou 6% RCL), razão pela qual o parecer NÃO É FAVORÁVEL sem prévia adequação orçamentária/financeira.`}
        </p>
      </div>

      {/* DATA E ASSINATURA DIGITAL CONTÁBIL (PADRÃO ICP-BRASIL DA CÂMARA) */}
      <div style={{ marginTop: "28px", textAlign: "right", fontWeight: 500 }}>
        Câmara Municipal de Itapoá/SC, {formatarDataExtensoPtBr(parametros.dataEmissao)}.
      </div>

      <div style={{ marginTop: "42px", textAlign: "center", lineHeight: 1.45 }}>
        <div style={{ display: "inline-block", minWidth: "300px" }}>
          {parametros.signatarioNome.trim() ? (
            <>
              <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a" }}>
                {parametros.signatarioNome}
              </div>
              {parametros.signatarioCargo.trim() && (
                <div style={{ fontSize: "12px", color: "#1e293b" }}>
                  {parametros.signatarioCargo}
                </div>
              )}
              {parametros.signatarioRegistro.trim() && (
                <div style={{ fontSize: "11.5px", color: "#334155" }}>
                  {parametros.signatarioRegistro}
                </div>
              )}
            </>
          ) : (
            <>
              <div style={{ fontWeight: 700, fontSize: "12.5px", color: "#1e293b" }}>
                {parametros.signatarioCargo.trim() || "Contador(a) Responsável"}
              </div>
              {parametros.signatarioRegistro.trim() && (
                <div style={{ fontSize: "11.5px", color: "#334155" }}>
                  {parametros.signatarioRegistro}
                </div>
              )}
            </>
          )}
          <div style={{ fontSize: "10.5px", color: "#334155", marginTop: "2px" }}>
            [assinado digitalmente]
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: "32px",
          paddingTop: "10px",
          borderTop: "1px solid #cbd5e1",
          fontSize: "10px",
          color: "#334155",
          lineHeight: 1.45,
          textAlign: "justify",
        }}
      >
        Documento assinado digitalmente pelo(s) autor(es), em conformidade com o art. 45, §3º e §4º,
        da Lei Orgânica de Itapoá, Resolução nº 14/2016, e conforme as regras da Infraestrutura de
        Chaves Públicas Brasileira (ICP-Brasil). Para consultar a autenticidade e integridade do
        documento, pode-se consultar o site http://camaraitapoa.sc.gov.br/verificador
      </div>

      {/* ========================================================================
          QUEBRA DE PÁGINA PARA ANEXO I — METODOLOGIA DE CÁLCULOS
         ======================================================================== */}
      <div className="print-page-break" style={{ marginTop: "28px" }} />

      <div style={{ paddingTop: "12px" }}>
        <div style={{ textAlign: "center", marginBottom: "14px" }}>
          <div style={{ fontSize: "14px", fontWeight: 800 }}>ANEXO I</div>
          <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#1e293b" }}>
            METODOLOGIA DE CÁLCULOS — DESPESAS REALIZADAS ENTRE JAN–DEZ/{anoBase} E PROJEÇÕES{" "}
            {ano1}–{ano3}
          </div>
          <div style={{ fontSize: "10.5px", color: "#475569", marginTop: "2px" }}>
            LRF Art. 18, § 2º — A despesa total com pessoal é apurada adotando-se o regime de competência.
          </div>
        </div>

        {/* Tabela 1: Realizado no Ano Base */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: "16px",
          }}
        >
          <thead>
            <tr>
              <th colSpan={2} style={thStyle}>
                GASTOS TOTAIS JANEIRO A DEZEMBRO / {anoBase} — Demonstrativo de Despesa com Pessoal
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ ...tdStyle, fontWeight: 700 }}>GASTOS FOLHA DE PAGAMENTO</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800, width: "180px" }}>
                {formatCurrency(resultado.gastosFolhaAnoBase)}
              </td>
            </tr>
            <tr>
              <td style={{ ...tdStyle, fontWeight: 700 }}>* GASTO PATRONAL TOTAL (INSS + IPESI)</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 700 }}>
                {formatCurrency(resultado.gastoPatronalTotalAnoBase)}
              </td>
            </tr>
            <tr>
              <td style={{ ...tdStyle, paddingLeft: "24px", color: "#475569" }}>• Encargo Patronal INSS (RGPS)</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", color: "#475569" }}>
                {formatCurrency(resultado.gastoPatronalInssAnoBase)}
              </td>
            </tr>
            <tr>
              <td style={{ ...tdStyle, paddingLeft: "24px", color: "#475569" }}>• Encargo Patronal IPESI (RPPS)</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", color: "#475569" }}>
                {formatCurrency(resultado.gastoPatronalIpesiAnoBase)}
              </td>
            </tr>
            <tr style={{ background: "#f1f5f9" }}>
              <td style={{ ...tdStyle, fontWeight: 800 }}>TOTAL DE GASTOS COM PESSOAL ({anoBase})</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>
                {formatCurrency(resultado.totalDespesaPessoalAnoBase)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Tabela 2: Impacto das Capacitações e Titulações por Categoria sobre o Padrão 7 */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: "16px",
          }}
        >
          <thead>
            <tr>
              <th colSpan={4} style={thStyle}>
                AUMENTO PREVISTO EM FOLHA PARA O ANO DE {ano1} EM RELAÇÃO AO ANO {anoBase} • BASE DE
                CÁLCULO PADRÃO 7 — {formatCurrency(resultado.valorPadrao7Base)}
              </th>
            </tr>
            <tr style={{ background: "#f8fafc" }}>
              <th style={thStyle}>Categoria de Gastos</th>
              <th style={{ ...thStyle, textAlign: "center", width: "110px" }}>Qnt. c/ Acréscimo</th>
              <th style={{ ...thStyle, textAlign: "right", width: "145px" }}>Impacto Mensal</th>
              <th style={{ ...thStyle, textAlign: "right", width: "165px" }}>Total Anualizado {ano1}</th>
            </tr>
          </thead>
          <tbody>
            {resultado.resumoCategoriasAnexoI.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ ...tdStyle, textAlign: "center", color: "#64748b" }}>
                  Nenhum item com acréscimo financeiro novo selecionado neste processo.
                </td>
              </tr>
            ) : (
              resultado.resumoCategoriasAnexoI.map((cat) => (
                <tr key={cat.tipo}>
                  <td style={{ ...tdStyle, fontWeight: 700 }}>
                    {cat.categoriaLabel}
                    {cat.quantidadeManutencaoTeto > 0 && (
                      <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 500 }}>
                        {" "}
                        (+{cat.quantidadeManutencaoTeto} pedido[s] limitado[s] pelo teto de formação do Art. 22 §4º — R$ 0,00 novo)
                      </span>
                    )}
                  </td>
                  <td className="mono" style={{ ...tdStyle, textAlign: "center", fontWeight: 800 }}>
                    {cat.quantidadeComImpacto}
                  </td>
                  <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                    {formatCurrency(cat.impactoMensalTotal)}
                  </td>
                  <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>
                    {formatCurrency(cat.impactoAnualTotal)}
                  </td>
                </tr>
              ))
            )}
            <tr style={{ background: "#ecfdf5" }}>
              <td colSpan={2} style={{ ...tdStyle, fontWeight: 800, color: "#064e3b" }}>
                TOTAL IMPACTO CAPACITAÇÕES E TITULAÇÕES ({ano1})
              </td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800, color: "#064e3b" }}>
                {formatCurrency(resultado.impactoMensalInicialCat)}/mês
              </td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800, fontSize: "12.5px", color: "#064e3b" }}>
                {formatCurrency(resultado.impactoAnualCatFolha)}
              </td>
            </tr>
          </tbody>
        </table>
        <div style={{ fontSize: "10.5px", color: "#475569", marginTop: "-10px", marginBottom: "14px" }}>
          * Já acrescidos na estimativa anualizada (fator {resultado.fatorAnualizacao.toFixed(4)}x) a
          revisão geral prevista de {fmtPct(parametros.indiceRevisaoAno1Pct)} a partir do{" "}
          {resultado.mesesAntesRevisao + 1}º mês, reflexo de férias a vencer e 13º salário. Reflexo
          patronal IPESI estimado ({tables.ipesiNote ?? "15,39%"}):{" "}
          <strong>{formatCurrency(resultado.impactoAnualCatPatronalIpesi)}</strong>.
          {parametros.incluirEmDiligenciaNaEstimativa && (
            <strong> (Inclui prudencialmente os requerimentos atualmente em diligência/prazo de recurso).</strong>
          )}
        </div>

        {/* Quadro Nominal Individualizado dos Adicionais com Impacto Financeiro */}
        {exibirQuadroNominalAnexoI && (
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              marginBottom: "16px",
            }}
          >
            <thead>
              <tr>
                <th colSpan={5} style={thStyle}>
                  DEMONSTRATIVO NOMINAL DOS ADICIONAIS COM IMPACTO FINANCEIRO —{" "}
                  {parametros.referenciaProcessoCat.toUpperCase()}
                </th>
              </tr>
              <tr style={{ background: "#f8fafc" }}>
                <th style={thStyle}>Servidor Efetivo</th>
                <th style={thStyle}>Solicitação / Ata</th>
                <th style={{ ...thStyle, textAlign: "center", width: "115px" }}>Atual → Novo</th>
                <th style={{ ...thStyle, textAlign: "center", width: "95px" }}>Situação</th>
                <th style={{ ...thStyle, textAlign: "right", width: "125px" }}>Impacto {ano1}</th>
              </tr>
            </thead>
            <tbody>
              {resultado.linhasItens
                .filter((l) => l.consideradoNaEstimativaFinanceira)
                .map((l) => (
                <tr key={l.item.id}>
                  <td style={{ ...tdStyle, fontWeight: 700 }}>
                    {l.nomeServidor}
                    <div style={{ fontSize: "10px", color: "#64748b", fontWeight: 500 }}>
                      Mat. {l.matricula} • {l.cargoServidor}
                    </div>
                  </td>
                  <td style={tdStyle}>
                    <div style={{ fontWeight: 700 }}>{l.tipoLabel}</div>
                    <div style={{ fontSize: "10px", color: "#475569" }}>
                      {l.item.referenciaAtaProtocolo}
                    </div>
                  </td>
                  <td className="mono" style={{ ...tdStyle, textAlign: "center" }}>
                    {l.item.tipo === "RESERVA_DIREITO_FUTURO" ? (
                      <span style={{ fontSize: "10px", color: "#64748b" }}>Após conclusão</span>
                    ) : l.atingiuOuMantemTetoSemAumento ? (
                      <span title={l.motivoBloqueioLimite || "Limite legal atingido (Art. 22 §4º Res. 07/2014)"}>
                        {l.percentualAtual}% → {l.percentualNovoComTeto}% (Limite)
                      </span>
                    ) : (
                      <strong>
                        {l.percentualAtual}% → {l.percentualNovoComTeto}%
                      </strong>
                    )}
                  </td>
                  <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700, fontSize: "10.5px" }}>
                    {l.item.situacao === "DEFERIDO"
                      ? "Deferido"
                      : l.item.situacao === "EM_DILIGENCIA"
                      ? "Em Diligência"
                      : "Indeferido"}
                  </td>
                  <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 700 }}>
                    {l.consideradoNaEstimativaFinanceira
                      ? formatCurrency(l.impactoAnualizadoTotal)
                      : "R$ 0,00"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Tabelas de Estimativa Trienal: Ano 1, Ano 2 e Ano 3 */}
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "14px" }}>
          <thead>
            <tr>
              <th colSpan={2} style={thStyle}>
                ESTIMATIVA DE CÁLCULOS PARA O EXERCÍCIO DE {ano1} (JAN–DEZ/{ano1})
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={tdStyle}>TOTAL FOLHA DE PAGAMENTO REALIZADA JAN–DEZ/{anoBase}</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", width: "180px", fontWeight: 700 }}>
                {formatCurrency(resultado.gastosFolhaAnoBase)}
              </td>
            </tr>
            <tr>
              <td style={tdStyle}>
                (+) AUMENTO DESPESA COM FOLHA — REVISÃO GERAL ({fmtPct(parametros.indiceRevisaoAno1Pct)})
              </td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                {formatCurrency(parametros.aumentoRevisaoGeralAno1)}
              </td>
            </tr>
            <tr>
              <td style={{ ...tdStyle, fontWeight: 700 }}>
                (+) IMPACTO CAPACITAÇÕES E TITULAÇÕES ({ano1})
              </td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 700 }}>
                {formatCurrency(resultado.impactoAnualCatFolha)}
              </td>
            </tr>
            <tr>
              <td style={tdStyle}>(+) Progressões, Anuênios e Férias Regulamentares do Exercício</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                {formatCurrency(parametros.progressoesAnueniosAno1)}
              </td>
            </tr>
            <tr>
              <td style={tdStyle}>(+) Férias Vencidas de Exercícios Anteriores</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                {formatCurrency(parametros.feriasVencidasExerciciosAnterioresAno1)}
              </td>
            </tr>
            <tr>
              <td style={tdStyle}>(+) Licença-Prêmio Prevista / A Vencer em {ano1}</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                {formatCurrency(parametros.licencaPremioAVencerAno1)}
              </td>
            </tr>
            {parametros.novasVagasValorAno1 > 0 && (
              <tr>
                <td style={tdStyle}>(+) {parametros.novasVagasDescricaoAno1}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                  {formatCurrency(parametros.novasVagasValorAno1)}
                </td>
              </tr>
            )}
            <tr style={{ background: "#f8fafc" }}>
              <td style={{ ...tdStyle, fontWeight: 800 }}>PREVISÃO COM FOLHA {ano1}</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>
                {formatCurrency(resultado.previsaoFolhaAno1)}
              </td>
            </tr>
            <tr>
              <td style={tdStyle}>(+) ESTIMATIVA PATRONAL {ano1} — INSS / IPESI</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                {formatCurrency(resultado.estimativaPatronalAno1)}
              </td>
            </tr>
            <tr style={{ background: "#e2e8f0" }}>
              <td style={{ ...tdStyle, fontWeight: 800 }}>TOTAL DE GASTOS COM PESSOAL ANO {ano1}</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>
                {formatCurrency(resultado.totalGastosPessoalAno1)}
              </td>
            </tr>
          </tbody>
        </table>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "18px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th colSpan={2} style={thStyle}>
                  ESTIMATIVA PARA O ANO DE {ano2}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={tdStyle}>Base Recorrente Folha {ano1}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                  {formatCurrency(resultado.baseRecorrenteFolhaParaAno2)}
                </td>
              </tr>
              <tr>
                <td style={tdStyle}>Revisão {fmtPct(parametros.indiceRevisaoAno2Pct)}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                  {formatCurrency(resultado.aumentoRevisaoAno2)}
                </td>
              </tr>
              <tr style={{ background: "#f8fafc" }}>
                <td style={{ ...tdStyle, fontWeight: 800 }}>PREVISÃO FOLHA {ano2}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>
                  {formatCurrency(resultado.previsaoFolhaAno2)}
                </td>
              </tr>
              <tr>
                <td style={tdStyle}>Estimativa Patronal {ano2}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                  {formatCurrency(resultado.estimativaPatronalAno2)}
                </td>
              </tr>
              <tr style={{ background: "#e2e8f0" }}>
                <td style={{ ...tdStyle, fontWeight: 800 }}>TOTAL PESSOAL {ano2}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>
                  {formatCurrency(resultado.totalGastosPessoalAno2)}
                </td>
              </tr>
            </tbody>
          </table>

          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th colSpan={2} style={thStyle}>
                  ESTIMATIVA PARA O ANO DE {ano3}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={tdStyle}>Estimativa Folha {ano2}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                  {formatCurrency(resultado.previsaoFolhaAno2)}
                </td>
              </tr>
              <tr>
                <td style={tdStyle}>Revisão {fmtPct(parametros.indiceRevisaoAno3Pct)}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                  {formatCurrency(resultado.aumentoRevisaoAno3)}
                </td>
              </tr>
              <tr style={{ background: "#f8fafc" }}>
                <td style={{ ...tdStyle, fontWeight: 800 }}>PREVISÃO FOLHA {ano3}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>
                  {formatCurrency(resultado.previsaoFolhaAno3)}
                </td>
              </tr>
              <tr>
                <td style={tdStyle}>Estimativa Patronal {ano3}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                  {formatCurrency(resultado.estimativaPatronalAno3)}
                </td>
              </tr>
              <tr style={{ background: "#e2e8f0" }}>
                <td style={{ ...tdStyle, fontWeight: 800 }}>TOTAL PESSOAL {ano3}</td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>
                  {formatCurrency(resultado.totalGastosPessoalAno3)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================
          QUEBRA DE PÁGINA PARA ANEXOS II (DUODÉCIMO 70%) E III (LRF 6% RCL)
         ======================================================================== */}
      <div className="print-page-break" style={{ marginTop: "24px" }} />

      <div style={{ paddingTop: "12px" }}>
        {/* ANEXO II — CRFB Art. 29-A §1º */}
        <div style={{ textAlign: "center", marginBottom: "12px" }}>
          <div style={{ fontSize: "14px", fontWeight: 800 }}>ANEXO II</div>
          <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#1e293b" }}>
            IMPACTO ORÇAMENTÁRIO E FINANCEIRO — LIMITE CONSTITUCIONAL DO DUODÉCIMO (70%)
          </div>
          <div style={{ fontSize: "10.5px", color: "#475569", marginTop: "2px" }}>
            CRFB Art. 29-A, § 1º — A Câmara Municipal não gastará mais de setenta por cento de sua
            receita com folha de pagamento, incluído o gasto com o subsídio de seus Vereadores.
          </div>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "24px" }}>
          <thead>
            <tr>
              <th style={thStyle}>Exercício</th>
              <th style={{ ...thStyle, textAlign: "right" }}>Orçamento / Repasse Duodécimo</th>
              <th style={{ ...thStyle, textAlign: "right" }}>Previsão de Gastos c/ Folha</th>
              <th style={{ ...thStyle, textAlign: "right" }}>Impacto Apurado</th>
              <th style={{ ...thStyle, textAlign: "center" }}>Limite Art. 29-A (70%)</th>
            </tr>
          </thead>
          <tbody>
            {[
              {
                ano: ano1,
                duo: resultado.duodecimoAno1,
                folha: resultado.previsaoFolhaAno1,
                pct: resultado.impactoDuodecimoAno1Pct,
              },
              {
                ano: ano2,
                duo: resultado.duodecimoAno2,
                folha: resultado.previsaoFolhaAno2,
                pct: resultado.impactoDuodecimoAno2Pct,
              },
              {
                ano: ano3,
                duo: resultado.duodecimoAno3,
                folha: resultado.previsaoFolhaAno3,
                pct: resultado.impactoDuodecimoAno3Pct,
              },
            ].map((r) => (
              <tr key={r.ano}>
                <td className="mono" style={{ ...tdStyle, fontWeight: 800 }}>
                  ANO {r.ano}
                </td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                  {formatCurrency(r.duo)}
                </td>
                <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 700 }}>
                  {formatCurrency(r.folha)}
                </td>
                <td
                  className="mono"
                  style={{
                    ...tdStyle,
                    textAlign: "right",
                    fontWeight: 800,
                    color: r.pct <= 70 ? "#064e3b" : "#dc2626",
                  }}
                >
                  {fmtPct(r.pct)}
                </td>
                <td
                  style={{
                    ...tdStyle,
                    textAlign: "center",
                    fontWeight: 800,
                    color: r.pct <= 70 ? "#064e3b" : "#dc2626",
                  }}
                >
                  {r.pct <= 70 ? "DENTRO DO LIMITE (≤ 70%)" : "EXCEDE LIMITE (> 70%)"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* ANEXO III — LRF Art. 19 e Art. 20, III, "a" */}
        <div style={{ textAlign: "center", marginBottom: "12px" }}>
          <div style={{ fontSize: "14px", fontWeight: 800 }}>ANEXO III</div>
          <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#1e293b" }}>
            DEMONSTRATIVO DE CUMPRIMENTO DO LIMITE DA LRF — RECEITA CORRENTE LÍQUIDA (6%)
          </div>
          <div style={{ fontSize: "10.5px", color: "#475569", marginTop: "2px" }}>
            LC nº 101/2000 (LRF), Art. 19 e Art. 20, inciso III, alínea “a” — Na esfera municipal, a
            despesa total com pessoal do Legislativo não poderá exceder 6,00% da Receita Corrente Líquida
            (RCL).
          </div>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "18px" }}>
          <thead>
            <tr>
              <th colSpan={2} style={thStyle}>
                PREVISÃO DE GASTOS TOTAIS COM PESSOAL — JANEIRO A DEZEMBRO / {ano1} ({parametros.leiLoa})
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={tdStyle}>PREVISÃO FOLHA DE PAGAMENTO {ano1}</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", width: "190px", fontWeight: 700 }}>
                {formatCurrency(resultado.previsaoFolhaAno1)}
              </td>
            </tr>
            <tr>
              <td style={tdStyle}>(+) ENCARGOS PATRONAIS PREVISTOS (INSS / IPESI)</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right" }}>
                {formatCurrency(resultado.estimativaPatronalAno1)}
              </td>
            </tr>
            <tr style={{ background: "#f8fafc" }}>
              <td style={{ ...tdStyle, fontWeight: 800 }}>TOTAL DE GASTOS COM PESSOAL ({ano1})</td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>
                {formatCurrency(resultado.totalGastosPessoalAno1)}
              </td>
            </tr>
            <tr>
              <td style={{ ...tdStyle, fontWeight: 700 }}>
                PREVISÃO DA RECEITA CORRENTE LÍQUIDA DO MUNICÍPIO (RCL — {parametros.leiLoa})
              </td>
              <td className="mono" style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>
                {formatCurrency(resultado.rclAno1)}
              </td>
            </tr>
            <tr style={{ background: resultado.dentroLimiteLrf6 ? "#ecfdf5" : "#fef2f2" }}>
              <td
                style={{
                  ...tdStyle,
                  fontWeight: 800,
                  color: resultado.dentroLimiteLrf6 ? "#064e3b" : "#991b1b",
                }}
              >
                ÍNDICE APURADO SOBRE A RCL (Limite Alerta: 5,40% • Prudencial: 5,70% • Máximo Legal:
                6,00%)
              </td>
              <td
                className="mono"
                style={{
                  ...tdStyle,
                  textAlign: "right",
                  fontWeight: 800,
                  fontSize: "14px",
                  color: resultado.dentroLimiteLrf6 ? "#064e3b" : "#991b1b",
                }}
              >
                {fmtPct(resultado.impactoRclAno1Pct)}
              </td>
            </tr>
          </tbody>
        </table>

        <footer
          style={{
            marginTop: "26px",
            paddingTop: "10px",
            borderTop: "1px solid #cbd5e1",
            fontSize: "10px",
            color: "#334155",
            lineHeight: 1.45,
          }}
        >
          <div style={{ textAlign: "justify", marginBottom: "6px" }}>
            Documento assinado digitalmente pelo(s) autor(es), em conformidade com o art. 45, §3º e
            §4º, da Lei Orgânica de Itapoá, Resolução nº 14/2016, e conforme as regras da
            Infraestrutura de Chaves Públicas Brasileira (ICP-Brasil). Para consultar a autenticidade
            e integridade do documento, pode-se consultar o site http://camaraitapoa.sc.gov.br/verificador
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              color: "#64748b",
              borderTop: "1px dashed #cbd5e1",
              paddingTop: "6px",
            }}
          >
            <span>
              Parecer Contábil Legislativo nº {parametros.numeroParecer} — Câmara Municipal de Itapoá/SC
            </span>
            <span>
              {parametros.signatarioNome.trim()
                ? `Emitido por ${parametros.signatarioNome} em ${formatarDataExtensoPtBr(parametros.dataEmissao)}`
                : `Emitido em ${formatarDataExtensoPtBr(parametros.dataEmissao)}`}
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}

// Auxiliar de nota p/ evitar hardcode
const tables = { ipesiNote: "15,39%" };
