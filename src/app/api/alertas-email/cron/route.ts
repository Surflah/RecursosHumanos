import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import {
  calcularFolhaDaCompetencia,
  getConfigAlertasEmail,
  getPayrollContextTables,
  listEmployees,
  listHistoricoEvolucoes,
  logAudit,
  saveConfigAlertasEmail,
  sincronizarPortariasSaplOnline,
} from "@/services/db";
import {
  gerarRelatorioAlertasPortarias,
  montarEmailHtmlETextoAlertasPortarias,
} from "@/core/portarias-alertas-email";
import { enviarEmailAlertas } from "@/services/email-sender";

function segredoValido(recebido: string | null): boolean {
  const esperado = process.env.CRON_ALERTAS_SECRET || "";
  if (!esperado || !recebido) return false;
  const a = Buffer.from(esperado, "utf8");
  const b = Buffer.from(recebido, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function dataAtualSaoPaulo(): { competencia: string; dia: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value || "2026";
  const m = parts.find((p) => p.type === "month")?.value || "12";
  const d = Number(parts.find((p) => p.type === "day")?.value || "1");
  return { competencia: `${y}-${m}`, dia: d };
}

export async function POST(req: NextRequest) {
  if (!segredoValido(req.headers.get("x-cron-secret"))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let forcar = false;
  try {
    const body = (await req.json()) as { forcar?: boolean };
    forcar = Boolean(body?.forcar);
  } catch {
    forcar = false;
  }

  const cfg = getConfigAlertasEmail();
  const { competencia, dia } = dataAtualSaoPaulo();

  if (!cfg.ativo && !forcar) {
    return NextResponse.json({ ok: true, skipped: true, motivo: "Disparo automático desativado." });
  }
  if (!forcar && dia < cfg.diaEnvioMes) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      motivo: `Aguardando dia ${cfg.diaEnvioMes} do mês (hoje é dia ${dia}).`,
    });
  }
  if (!forcar && cfg.ultimoEnvioCompetencia === competencia && cfg.ultimoEnvioStatus === "OK") {
    return NextResponse.json({
      ok: true,
      skipped: true,
      motivo: `Alerta da competência ${competencia} já foi enviado com sucesso.`,
    });
  }

  let saplSync: { ok: boolean; novasPortariasDetectadas: number; erro?: string } = {
    ok: true,
    novasPortariasDetectadas: 0,
  };
  try {
    const resSync = await sincronizarPortariasSaplOnline("cron-mensal");
    saplSync = { ok: true, novasPortariasDetectadas: resSync.novasPortariasDetectadas };
  } catch (err) {
    saplSync = {
      ok: false,
      novasPortariasDetectadas: 0,
      erro: err instanceof Error ? err.message : "Erro ao sincronizar SAPL",
    };
  }

  const tables = getPayrollContextTables();
  const folha = calcularFolhaDaCompetencia(competencia);
  const relatorio = gerarRelatorioAlertasPortarias({
    competenciaReferencia: competencia,
    employees: listEmployees(true),
    historico: listHistoricoEvolucoes(),
    config: tables.config,
    niveis: tables.niveisProgressao,
    holeritesMes: folha.holerites,
    mesesRetroativos: cfg.mesesRetroativosVerificacaoSapl,
    mesesAntecedencia: cfg.mesesAntecedencia,
    saplSincronizado: saplSync,
  });

  const totalItens =
    relatorio.pendentesAtrasadasNaoLocalizadasSapl.length +
    relatorio.confeccionarNoMes.length +
    relatorio.avisosAntecipados.length;

  if (totalItens === 0 && !cfg.enviarMesmoSemPendencias && !forcar) {
    saveConfigAlertasEmail(
      {
        ...cfg,
        ultimoEnvioCompetencia: competencia,
        ultimoEnvioEm: new Date().toISOString(),
        ultimoEnvioStatus: "OK",
        ultimoEnvioResumo: `Sem pendências ou avisos em ${competencia} (envio dispensado conforme configuração).`,
      },
      "cron-mensal"
    );
    return NextResponse.json({
      ok: true,
      skipped: true,
      motivo: `Sem pendências ou avisos em ${competencia}.`,
    });
  }

  const emailConteudo = montarEmailHtmlETextoAlertasPortarias(relatorio, cfg);
  try {
    const envio = await enviarEmailAlertas({
      fromEmail: cfg.remetenteEmail,
      fromName: cfg.remetenteNome,
      to: cfg.destinatarios,
      cc: cfg.copiaCc,
      subject: emailConteudo.assunto,
      html: emailConteudo.html,
      text: emailConteudo.texto,
    });

    const resumo = `[CRON] Enviado de ${envio.remetenteUsado} para ${cfg.destinatarios.join(", ")} • ${relatorio.pendentesAtrasadasNaoLocalizadasSapl.length} atrasada(s) não localizada(s) no SAPL, ${relatorio.confeccionarNoMes.length} do mês, ${relatorio.avisosAntecipados.length} antecipado(s).`;

    saveConfigAlertasEmail(
      {
        ...cfg,
        ultimoEnvioCompetencia: competencia,
        ultimoEnvioEm: new Date().toISOString(),
        ultimoEnvioStatus: "OK",
        ultimoEnvioResumo: resumo,
      },
      "cron-mensal"
    );
    logAudit("ALERTA_EMAIL_PORTARIAS", competencia, resumo, "cron-mensal");

    return NextResponse.json({ ok: true, enviado: true, competencia, messageId: envio.messageId, resumo });
  } catch (err) {
    const erroMsg = err instanceof Error ? err.message : "Erro ao disparar e-mail mensal.";
    saveConfigAlertasEmail(
      {
        ...cfg,
        ultimoEnvioEm: new Date().toISOString(),
        ultimoEnvioStatus: "ERRO",
        ultimoEnvioResumo: `[CRON ERRO] ${erroMsg}`,
      },
      "cron-mensal"
    );
    logAudit("ALERTA_EMAIL_PORTARIAS", competencia, `[CRON ERRO] ${erroMsg}`, "cron-mensal");
    return NextResponse.json({ ok: false, error: erroMsg }, { status: 500 });
  }
}
