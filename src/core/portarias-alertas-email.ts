import {
  ConfiguracaoAlertasEmail,
  ConfiguracaoGeralFolha,
  Employee,
  HistoricoEvolucaoVerba,
  NivelProgressao,
  ResultadoHolerite,
} from "./types";
import { avaliarEvolucaoServidorNaCompetencia, round2 } from "./payroll-engine";

export interface ItemPortariaAlertaEmail {
  employeeId: string;
  matricula: string;
  nome: string;
  cargo: string;
  categoria: "ANUENIO" | "PROGRESSAO";
  competenciaAlvo: string; // "YYYY-MM"
  valorAnterior: string;
  valorNovo: string;
  statusSapl: "NAO_LOCALIZADA_NO_SAPL" | "LOCALIZADA_NO_SAPL";
  numeroPortariaSapl: string | null;
  urlSapl: string | null;
  mensagem: string;
  mesesDiferenca: number; // <0 atrasada/passou, 0 mês atual, >0 antecipada
}

export interface RelatorioAlertasPortariasEmail {
  competenciaReferencia: string;
  geradoEmIso: string;
  saplSincronizado: {
    ok: boolean;
    novasPortariasDetectadas: number;
    erro?: string;
  };
  pendentesAtrasadasNaoLocalizadasSapl: ItemPortariaAlertaEmail[];
  confeccionarNoMes: ItemPortariaAlertaEmail[];
  avisosAntecipados: ItemPortariaAlertaEmail[];
  parcelasFinaisConsignados: Array<{ nome: string; descricao: string }>;
}

const MESES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function parseComp(comp: string): { ano: number; mes: number } {
  const [ano, mes] = comp.split("-").map(Number);
  return { ano, mes };
}

function addMonths(comp: string, delta: number): string {
  const { ano, mes } = parseComp(comp);
  const total = ano * 12 + (mes - 1) + delta;
  const nAno = Math.floor(total / 12);
  const nMes = (total % 12) + 1;
  return `${nAno}-${String(nMes).padStart(2, "0")}`;
}

function diffMeses(compA: string, compB: string): number {
  const a = parseComp(compA);
  const b = parseComp(compB);
  return (a.ano - b.ano) * 12 + (a.mes - b.mes);
}

function fmtCompBr(comp: string): string {
  const { ano, mes } = parseComp(comp);
  return `${String(mes).padStart(2, "0")}/${ano}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buscarPortariaComTolerancia(
  historicoEmp: HistoricoEvolucaoVerba[],
  categoria: "ANUENIO" | "PROGRESSAO",
  competenciaAlvo: string,
  toleranciaMeses = 1
): HistoricoEvolucaoVerba | null {
  const candidatos = historicoEmp.filter(
    (h) =>
      h.categoria === categoria &&
      h.status !== "SUSPENSO" &&
      Boolean(h.numeroPortaria?.trim())
  );

  let melhor: HistoricoEvolucaoVerba | null = null;
  let menorDist = Infinity;

  for (const h of candidatos) {
    const dist = Math.abs(diffMeses(h.competenciaVigencia, competenciaAlvo));
    if (dist <= toleranciaMeses && dist < menorDist) {
      menorDist = dist;
      melhor = h;
    }
  }
  return melhor;
}

export function gerarRelatorioAlertasPortarias(params: {
  competenciaReferencia: string;
  employees: Employee[];
  historico: HistoricoEvolucaoVerba[];
  config: ConfiguracaoGeralFolha;
  niveis: NivelProgressao[];
  holeritesMes?: ResultadoHolerite[];
  mesesRetroativos?: number;
  mesesAntecedencia?: number;
  saplSincronizado?: { ok: boolean; novasPortariasDetectadas: number; erro?: string };
}): RelatorioAlertasPortariasEmail {
  const {
    competenciaReferencia,
    employees,
    historico,
    config,
    niveis,
    holeritesMes = [],
    mesesRetroativos = 6,
    mesesAntecedencia = 2,
    saplSincronizado = { ok: true, novasPortariasDetectadas: 0 },
  } = params;

  const configComAntec: ConfiguracaoGeralFolha = {
    ...config,
    mesesAntecedenciaAlertaPortaria: mesesAntecedencia,
  };

  const pendentesAtrasadasNaoLocalizadasSapl: ItemPortariaAlertaEmail[] = [];
  const confeccionarNoMes: ItemPortariaAlertaEmail[] = [];
  const avisosAntecipados: ItemPortariaAlertaEmail[] = [];

  const estatutarios = employees
    .filter((e) => e.ativo && e.regime === "ESTATUTARIO")
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const chavesVistas = new Set<string>();
  const floorComp = "2026-01";

  for (const emp of estatutarios) {
    const histEmp = historico.filter((h) => h.employeeId === emp.id);
    const admComp = emp.dataAdmissao ? emp.dataAdmissao.slice(0, 7) : "2020-01";

    // 1. Verificação retroativa de meses anteriores (detecta portarias que passaram e NÃO foram localizadas no SAPL)
    for (let m = -mesesRetroativos; m <= -1; m++) {
      const compPassada = addMonths(competenciaReferencia, m);
      if (compPassada < floorComp || compPassada <= admComp) continue;
      const { ano: anoPass, mes: mesPass } = parseComp(compPassada);

      // 1A. Anuênio em mês anterior
      if (emp.mesAniversarioAnuenio === mesPass) {
        // Ignora quem já havia atingido o teto em ano anterior
        const jaNoTetoAntes =
          emp.anuenioPct >= config.anuenioTetoPct &&
          emp.anoUltimoAnuenioAplicado !== null &&
          emp.anoUltimoAnuenioAplicado < anoPass;

        if (!jaNoTetoAntes) {
          const port = buscarPortariaComTolerancia(histEmp, "ANUENIO", compPassada, 1);
          if (!port) {
            const chave = `${emp.id}|ANUENIO|${compPassada}`;
            if (!chavesVistas.has(chave)) {
              chavesVistas.add(chave);
              const pctAtual = Math.min(config.anuenioTetoPct, round2(emp.anuenioPct));
              const pctAnt = Math.max(
                0,
                round2(pctAtual - config.anuenioIncrementoAnualPct)
              );
              pendentesAtrasadasNaoLocalizadasSapl.push({
                employeeId: emp.id,
                matricula: emp.matricula,
                nome: emp.nome,
                cargo: emp.cargo,
                categoria: "ANUENIO",
                competenciaAlvo: compPassada,
                valorAnterior: `${pctAnt.toFixed(2)}%`,
                valorNovo: `${pctAtual.toFixed(2)}%`,
                statusSapl: "NAO_LOCALIZADA_NO_SAPL",
                numeroPortariaSapl: null,
                urlSapl: null,
                mensagem: `Não localizada no SAPL — apesar do alerta de Anuênio referente a ${MESES_PT[mesPass - 1]}/${anoPass}, a portaria não foi encontrada no SAPL.`,
                mesesDiferenca: m,
              });
            }
          }
        }
      }

      // 1B. Progressão Funcional prevista em mês anterior (ainda não efetivada no cadastro / sem portaria no SAPL)
      if (
        emp.mesProgressao === mesPass &&
        emp.anoProximaProgressao === anoPass &&
        emp.nivelProgressao < 15
      ) {
        const port = buscarPortariaComTolerancia(histEmp, "PROGRESSAO", compPassada, 1);
        if (!port) {
          const chave = `${emp.id}|PROGRESSAO|${compPassada}`;
          if (!chavesVistas.has(chave)) {
            chavesVistas.add(chave);
            const nivAtual = niveis.find((n) => n.nivel === emp.nivelProgressao);
            const nivNovo = niveis.find((n) => n.nivel === emp.nivelProgressao + 1);
            pendentesAtrasadasNaoLocalizadasSapl.push({
              employeeId: emp.id,
              matricula: emp.matricula,
              nome: emp.nome,
              cargo: emp.cargo,
              categoria: "PROGRESSAO",
              competenciaAlvo: compPassada,
              valorAnterior: nivAtual
                ? `${nivAtual.romano} (${nivAtual.percentual}%)`
                : `Nível ${emp.nivelProgressao}`,
              valorNovo: nivNovo
                ? `${nivNovo.romano} (${nivNovo.percentual}%)`
                : `Nível ${emp.nivelProgressao + 1}`,
              statusSapl: "NAO_LOCALIZADA_NO_SAPL",
              numeroPortariaSapl: null,
              urlSapl: null,
              mensagem: `Não localizada no SAPL — apesar do alerta de Progressão Funcional referente a ${MESES_PT[mesPass - 1]}/${anoPass}, a portaria não foi encontrada no SAPL.`,
              mesesDiferenca: m,
            });
          }
        }
      }
    }

    // 2. Alertas do mês atual e antecipados (mesma regra exata do painel da Folha)
    const { alertas } = avaliarEvolucaoServidorNaCompetencia(
      emp,
      competenciaReferencia,
      configComAntec,
      niveis,
      histEmp
    );

    for (const al of alertas) {
      if (al.tipo === "ANUENIO" || al.tipo === "PROGRESSAO") {
        const compAlvo = al.competenciaAlvo || competenciaReferencia;
        const port = buscarPortariaComTolerancia(histEmp, al.tipo, compAlvo, 1);
        const chave = `${emp.id}|${al.tipo}|${compAlvo}`;
        if (chavesVistas.has(chave)) continue;
        chavesVistas.add(chave);

        const diff = diffMeses(compAlvo, competenciaReferencia);
        const isPassada = diff < 0;
        const item: ItemPortariaAlertaEmail = {
          employeeId: emp.id,
          matricula: emp.matricula,
          nome: emp.nome,
          cargo: emp.cargo,
          categoria: al.tipo,
          competenciaAlvo: compAlvo,
          valorAnterior: al.valorAnterior || `${emp.anuenioPct.toFixed(2)}%`,
          valorNovo: al.valorNovo || al.valorAnterior || "",
          statusSapl: port ? "LOCALIZADA_NO_SAPL" : "NAO_LOCALIZADA_NO_SAPL",
          numeroPortariaSapl: port?.numeroPortaria || null,
          urlSapl: port?.urlSapl || null,
          mensagem: port
            ? `Localizada no SAPL: ${port.numeroPortaria}.`
            : isPassada
            ? `Não localizada no SAPL — apesar do alerta de ${
                al.tipo === "ANUENIO" ? "Anuênio" : "Progressão Funcional"
              } referente a ${fmtCompBr(compAlvo)}, a portaria não foi encontrada no SAPL.`
            : `Não localizada no SAPL — confeccionar e publicar a portaria de ${
                al.tipo === "ANUENIO" ? "Anuênio" : "Progressão Funcional"
              } referente a ${fmtCompBr(compAlvo)}.`,
          mesesDiferenca: diff,
        };

        if (isPassada && !port) {
          pendentesAtrasadasNaoLocalizadasSapl.push(item);
        } else {
          confeccionarNoMes.push(item);
        }
      } else if (al.tipo === "ALERTA_PORTARIA_PREVIA") {
        const compAlvo = al.competenciaAlvo || competenciaReferencia;
        const cat: "ANUENIO" | "PROGRESSAO" = al.descricao.toLowerCase().includes("progress")
          ? "PROGRESSAO"
          : "ANUENIO";
        const port = buscarPortariaComTolerancia(histEmp, cat, compAlvo, 1);
        const chave = `${emp.id}|${cat}|${compAlvo}`;
        if (chavesVistas.has(chave)) continue;
        chavesVistas.add(chave);

        const diff = diffMeses(compAlvo, competenciaReferencia);
        avisosAntecipados.push({
          employeeId: emp.id,
          matricula: emp.matricula,
          nome: emp.nome,
          cargo: emp.cargo,
          categoria: cat,
          competenciaAlvo: compAlvo,
          valorAnterior: al.valorAnterior || "",
          valorNovo: al.valorNovo || "",
          statusSapl: port ? "LOCALIZADA_NO_SAPL" : "NAO_LOCALIZADA_NO_SAPL",
          numeroPortariaSapl: port?.numeroPortaria || null,
          urlSapl: port?.urlSapl || null,
          mensagem: port
            ? `Já localizada no SAPL: ${port.numeroPortaria}.`
            : `Não localizada no SAPL — preparar portaria com antecedência (vigência em ${fmtCompBr(
                compAlvo
              )}, daqui a ${diff} ${diff === 1 ? "mês" : "meses"}).`,
          mesesDiferenca: diff,
        });
      }
    }
  }

  // 3. Parcelas finais de empréstimos consignados do mês (informativo)
  const parcelasFinaisConsignados: Array<{ nome: string; descricao: string }> = [];
  for (const h of holeritesMes) {
    for (const a of h.alertasMes || []) {
      if (a.tipo === "PARCELA_FINAL_EMPRESTIMO") {
        parcelasFinaisConsignados.push({ nome: h.nome, descricao: a.descricao });
      }
    }
  }

  const ordenar = (arr: ItemPortariaAlertaEmail[]) =>
    arr.sort((a, b) => {
      const c = a.competenciaAlvo.localeCompare(b.competenciaAlvo);
      if (c !== 0) return c;
      return a.nome.localeCompare(b.nome, "pt-BR");
    });

  return {
    competenciaReferencia,
    geradoEmIso: new Date().toISOString(),
    saplSincronizado,
    pendentesAtrasadasNaoLocalizadasSapl: ordenar(pendentesAtrasadasNaoLocalizadasSapl),
    confeccionarNoMes: ordenar(confeccionarNoMes),
    avisosAntecipados: ordenar(avisosAntecipados),
    parcelasFinaisConsignados,
  };
}

function renderTabelaItensHtml(
  itens: ItemPortariaAlertaEmail[],
  corBadgePendente: string,
  bgBadgePendente: string
): string {
  const rows = itens
    .map((it) => {
      const tipoLabel = it.categoria === "ANUENIO" ? "Anuênio" : "Progressão Funcional";
      const evolucao =
        it.valorAnterior && it.valorNovo
          ? `${escapeHtml(it.valorAnterior)} → ${escapeHtml(it.valorNovo)}`
          : escapeHtml(it.valorNovo || it.valorAnterior || "—");
      const badgeStatus =
        it.statusSapl === "LOCALIZADA_NO_SAPL"
          ? `<span style="display:inline-block;padding:3px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#dcfce7;color:#166534;">Localizada: ${escapeHtml(
              it.numeroPortariaSapl || "SAPL"
            )}</span>`
          : `<span style="display:inline-block;padding:3px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${bgBadgePendente};color:${corBadgePendente};">Não localizada no SAPL</span>`;
      const linkSapl = it.urlSapl
        ? `<br><a href="${escapeHtml(it.urlSapl)}" style="font-size:11px;color:#1d4ed8;text-decoration:none;">Abrir no SAPL ↗</a>`
        : "";

      return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">
            <strong>${escapeHtml(it.nome)}</strong><br>
            <span style="font-size:11px;color:#64748b;">Mat. ${escapeHtml(it.matricula)} • ${escapeHtml(it.cargo)}</span>
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#334155;">
            <strong>${tipoLabel}</strong><br>
            <span style="font-size:11px;color:#64748b;font-family:monospace;">Vigência: ${fmtCompBr(it.competenciaAlvo)}</span>
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#0f172a;font-family:monospace;">
            ${evolucao}
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#334155;">
            ${badgeStatus}${linkSapl}
            <div style="font-size:11px;color:#475569;margin-top:4px;">${escapeHtml(it.mensagem)}</div>
          </td>
        </tr>`;
    })
    .join("");

  return `
    <table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;background:#ffffff;">
      <thead>
        <tr style="background:#f8fafc;">
          <th style="text-align:left;padding:9px 12px;border-bottom:1px solid #e2e8f0;font-size:11px;text-transform:uppercase;color:#475569;letter-spacing:0.04em;">Servidor</th>
          <th style="text-align:left;padding:9px 12px;border-bottom:1px solid #e2e8f0;font-size:11px;text-transform:uppercase;color:#475569;letter-spacing:0.04em;">Portaria / Mês</th>
          <th style="text-align:left;padding:9px 12px;border-bottom:1px solid #e2e8f0;font-size:11px;text-transform:uppercase;color:#475569;letter-spacing:0.04em;">Evolução</th>
          <th style="text-align:left;padding:9px 12px;border-bottom:1px solid #e2e8f0;font-size:11px;text-transform:uppercase;color:#475569;letter-spacing:0.04em;">Situação no SAPL</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

export function montarEmailHtmlETextoAlertasPortarias(
  rel: RelatorioAlertasPortariasEmail,
  cfg: ConfiguracaoAlertasEmail
): { assunto: string; html: string; texto: string } {
  const compBr = fmtCompBr(rel.competenciaReferencia);
  const qtdAtrasadas = rel.pendentesAtrasadasNaoLocalizadasSapl.length;
  const qtdMes = rel.confeccionarNoMes.length;
  const qtdMesPendentes = rel.confeccionarNoMes.filter(
    (i) => i.statusSapl === "NAO_LOCALIZADA_NO_SAPL"
  ).length;
  const qtdAntec = rel.avisosAntecipados.length;

  const assuntoParts = [`[RH / Portarias ${compBr}]`];
  if (qtdAtrasadas > 0) {
    assuntoParts.push(`${qtdAtrasadas} atrasada(s) não localizada(s) no SAPL`);
  }
  assuntoParts.push(`${qtdMes} do mês`);
  if (qtdAntec > 0) {
    assuntoParts.push(`${qtdAntec} aviso(s) antecipado(s)`);
  }
  const assunto = assuntoParts.join(" — ");

  const blocoSaplSync = rel.saplSincronizado.ok
    ? `Sincronização prévia com o SAPL concluída em ${new Date(rel.geradoEmIso).toLocaleString(
        "pt-BR",
        { timeZone: "America/Sao_Paulo" }
      )} (${rel.saplSincronizado.novasPortariasDetectadas} nova(s) portaria(s) importada(s)).`
    : `Atenção: não foi possível consultar o SAPL ao vivo neste momento (${
        rel.saplSincronizado.erro || "indisponível"
      }). Conferência realizada com o acervo local sincronizado anteriormente.`;

  const blocoAtrasadasHtml =
    qtdAtrasadas > 0
      ? `
      <div style="margin:22px 0;">
        <h2 style="font-size:15px;color:#991b1b;margin:0 0 8px 0;">
          🚨 Portarias de Meses Anteriores Não Localizadas no SAPL (${qtdAtrasadas})
        </h2>
        <p style="font-size:13px;color:#7f1d1d;margin:0 0 10px 0;">
          Apesar dos alertas anteriores, as portarias abaixo <strong>não foram localizadas no SAPL</strong>.
          Favor verificar se já foram confeccionadas/publicadas ou providenciar sua regularização:
        </p>
        ${renderTabelaItensHtml(rel.pendentesAtrasadasNaoLocalizadasSapl, "#991b1b", "#fee2e2")}
      </div>`
      : "";

  const blocoMesHtml = `
    <div style="margin:22px 0;">
      <h2 style="font-size:15px;color:#0f172a;margin:0 0 8px 0;">
        📋 Portarias a Confeccionar / Conferir em ${compBr} (${qtdMes}${
          qtdMesPendentes > 0 ? ` — ${qtdMesPendentes} não localizada(s) no SAPL` : ""
        })
      </h2>
      ${
        qtdMes > 0
          ? renderTabelaItensHtml(rel.confeccionarNoMes, "#92400e", "#fef3c7")
          : `<div style="padding:12px 14px;border-radius:8px;background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;font-size:13px;">Nenhuma portaria de Anuênio ou Progressão Funcional prevista para ${compBr}.</div>`
      }
    </div>`;

  const blocoAntecHtml =
    qtdAntec > 0
      ? `
      <div style="margin:22px 0;">
        <h2 style="font-size:15px;color:#1e3a8a;margin:0 0 8px 0;">
          ⏰ Avisos Antecipados para os Próximos Meses (${qtdAntec})
        </h2>
        <p style="font-size:13px;color:#334155;margin:0 0 10px 0;">
          Evoluções próximas para que o RH possa preparar e publicar as portarias em tempo hábil:
        </p>
        ${renderTabelaItensHtml(rel.avisosAntecipados, "#1e40af", "#dbeafe")}
      </div>`
      : "";

  const blocoConsigHtml =
    rel.parcelasFinaisConsignados.length > 0
      ? `
      <div style="margin:22px 0;padding:12px 14px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;">
        <h3 style="font-size:13px;color:#334155;margin:0 0 6px 0;">Informativo — Últimas Parcelas de Consignados em ${compBr}</h3>
        <ul style="margin:0;padding-left:18px;font-size:12px;color:#475569;">
          ${rel.parcelasFinaisConsignados
            .map((p) => `<li><strong>${escapeHtml(p.nome)}:</strong> ${escapeHtml(p.descricao)}</li>`)
            .join("")}
        </ul>
      </div>`
      : "";

  const html = `<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="max-width:740px;margin:20px auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:#071326;padding:22px 26px;color:#ffffff;">
      <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#93c5fd;font-weight:700;">
        Câmara Municipal de Itapoá-SC • ${escapeHtml(cfg.remetenteNome)}
      </div>
      <h1 style="margin:6px 0 4px 0;font-size:20px;font-weight:800;">
        Alerta Mensal de Portarias do RH — ${compBr}
      </h1>
      <p style="margin:0;font-size:12px;color:#cbd5e1;">
        ${escapeHtml(blocoSaplSync)}
      </p>
    </div>

    <div style="padding:22px 26px;">
      <p style="font-size:14px;color:#1e293b;margin:0 0 14px 0;line-height:1.5;">
        Prezadas, segue o levantamento automático das portarias de <strong>Anuênio</strong> e
        <strong>Progressão Funcional</strong> para conferência e confecção pelo setor de Recursos Humanos:
      </p>

      ${blocoAtrasadasHtml}
      ${blocoMesHtml}
      ${blocoAntecHtml}
      ${blocoConsigHtml}

      <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:12px;color:#475569;">
        <a href="https://recursoshumanos.camaraitapoa.sc.gov.br/verbas" style="display:inline-block;padding:9px 14px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;margin-right:8px;">
          Abrir Central de Verbas &amp; Portarias
        </a>
        <a href="https://sapl.itapoa.sc.leg.br/norma/pesquisar" style="display:inline-block;padding:9px 14px;background:#f1f5f9;color:#0f172a;text-decoration:none;border-radius:8px;font-weight:700;border:1px solid #cbd5e1;">
          Pesquisar no SAPL
        </a>
        <p style="margin:14px 0 0 0;font-size:11px;color:#64748b;">
          E-mail automático enviado pelo Sistema de Recursos Humanos &amp; Folha de Pagamento da Câmara Municipal de Itapoá-SC.
        </p>
      </div>
    </div>
  </div>
</body>
</html>`;

  const textoLines: string[] = [
    `ALERTA MENSAL DE PORTARIAS DO RH — ${compBr}`,
    `Câmara Municipal de Itapoá-SC (${cfg.remetenteNome})`,
    blocoSaplSync,
    "",
  ];

  if (qtdAtrasadas > 0) {
    textoLines.push(`=== PORTARIAS DE MESES ANTERIORES NÃO LOCALIZADAS NO SAPL (${qtdAtrasadas}) ===`);
    for (const i of rel.pendentesAtrasadasNaoLocalizadasSapl) {
      textoLines.push(
        `- ${i.nome} (${i.matricula}) | ${i.categoria === "ANUENIO" ? "Anuênio" : "Progressão Funcional"} | Ref. ${fmtCompBr(
          i.competenciaAlvo
        )} | ${i.valorAnterior} -> ${i.valorNovo} | ${i.mensagem}`
      );
    }
    textoLines.push("");
  }

  textoLines.push(`=== PORTARIAS DO MÊS ${compBr} (${qtdMes}) ===`);
  if (qtdMes === 0) {
    textoLines.push("Nenhuma portaria prevista para este mês.");
  } else {
    for (const i of rel.confeccionarNoMes) {
      textoLines.push(
        `- ${i.nome} (${i.matricula}) | ${i.categoria === "ANUENIO" ? "Anuênio" : "Progressão Funcional"} | Ref. ${fmtCompBr(
          i.competenciaAlvo
        )} | ${i.valorAnterior} -> ${i.valorNovo} | ${i.mensagem}`
      );
    }
  }
  textoLines.push("");

  if (qtdAntec > 0) {
    textoLines.push(`=== AVISOS ANTECIPADOS (${qtdAntec}) ===`);
    for (const i of rel.avisosAntecipados) {
      textoLines.push(
        `- ${i.nome} (${i.matricula}) | ${i.categoria === "ANUENIO" ? "Anuênio" : "Progressão Funcional"} | Vigência ${fmtCompBr(
          i.competenciaAlvo
        )} | ${i.valorAnterior} -> ${i.valorNovo} | ${i.mensagem}`
      );
    }
    textoLines.push("");
  }

  textoLines.push("Sistema RH & Folha: https://recursoshumanos.camaraitapoa.sc.gov.br/verbas");
  textoLines.push("SAPL Itapoá: https://sapl.itapoa.sc.leg.br/norma/pesquisar");

  return {
    assunto,
    html,
    texto: textoLines.join("\n"),
  };
}
