import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-auth";
import {
  calcularFolhaDaCompetencia,
  getConfigAlertasEmail,
  getPayrollContextTables,
  listEmployees,
  listHistoricoEvolucoes,
  listRecentAuditLogs,
  logAudit,
  saveConfigAlertasEmail,
  sincronizarPortariasSaplOnline,
} from "@/services/db";
import {
  gerarRelatorioAlertasPortarias,
  montarEmailHtmlETextoAlertasPortarias,
} from "@/core/portarias-alertas-email";
import {
  enviarEmailAlertas,
  gerarUrlAutorizacaoGmailControleInterno,
  obterStatusConexaoEmail,
  trocarCodigoOAuthPorTokenGmail,
} from "@/services/email-sender";
import { ConfiguracaoAlertasEmail } from "@/core/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function competenciaAtualBr(): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const y = fmt.find((p) => p.type === "year")?.value || "2026";
  const m = fmt.find((p) => p.type === "month")?.value || "12";
  return `${y}-${m}`;
}

function validarCompetencia(comp: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(comp);
}

function normalizarListaEmails(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
    ? raw.split(/[,;\n]+/)
    : [];
  const limpos = list
    .map((e) => String(e || "").trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set(limpos));
}

export async function GET() {
  const session = await getApiSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const config = getConfigAlertasEmail();
  const statusEmail = obterStatusConexaoEmail();
  const historicoEnvios = listRecentAuditLogs(80).filter(
    (l) => l.acao === "ALERTA_EMAIL_PORTARIAS"
  );

  return NextResponse.json({
    config,
    statusEmail,
    historicoEnvios,
    competenciaAtual: competenciaAtualBr(),
  });
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const acao = String(body.acao || "");

    if (acao === "salvar_config") {
      const atual = getConfigAlertasEmail();
      const remetenteEmail = String(body.remetenteEmail ?? atual.remetenteEmail)
        .trim()
        .toLowerCase();
      const remetenteNome = String(body.remetenteNome ?? atual.remetenteNome).trim();
      const destinatarios = normalizarListaEmails(body.destinatarios ?? atual.destinatarios);
      const copiaCc = normalizarListaEmails(body.copiaCc ?? atual.copiaCc);

      if (!EMAIL_RE.test(remetenteEmail)) {
        return NextResponse.json({ error: "E-mail remetente inválido." }, { status: 400 });
      }
      if (destinatarios.length === 0 || destinatarios.some((e) => !EMAIL_RE.test(e))) {
        return NextResponse.json(
          { error: "Informe pelo menos um e-mail destinatário válido." },
          { status: 400 }
        );
      }
      if (copiaCc.some((e) => !EMAIL_RE.test(e))) {
        return NextResponse.json(
          { error: "Um ou mais e-mails em Cópia (CC) são inválidos." },
          { status: 400 }
        );
      }

      const diaEnvioMes = Math.min(28, Math.max(1, Number(body.diaEnvioMes ?? atual.diaEnvioMes)));
      const mesesRetroativos = Math.min(
        24,
        Math.max(1, Number(body.mesesRetroativosVerificacaoSapl ?? atual.mesesRetroativosVerificacaoSapl))
      );
      const mesesAntecedencia = Math.min(
        6,
        Math.max(0, Number(body.mesesAntecedencia ?? atual.mesesAntecedencia))
      );

      const nova: ConfiguracaoAlertasEmail = {
        ...atual,
        ativo: Boolean(body.ativo ?? atual.ativo),
        remetenteEmail,
        remetenteNome: remetenteNome || atual.remetenteNome,
        destinatarios,
        copiaCc,
        diaEnvioMes,
        horaEnvio: String(body.horaEnvio ?? atual.horaEnvio).slice(0, 5) || "08:00",
        mesesRetroativosVerificacaoSapl: mesesRetroativos,
        mesesAntecedencia,
        enviarMesmoSemPendencias: Boolean(
          body.enviarMesmoSemPendencias ?? atual.enviarMesmoSemPendencias
        ),
      };

      const salva = saveConfigAlertasEmail(nova, session.username);
      return NextResponse.json({ ok: true, config: salva });
    }

    if (acao === "gerar_url_oauth") {
      const cfg = getConfigAlertasEmail();
      const loginHint = String(body.loginHint || cfg.remetenteEmail || "").trim();
      const url = gerarUrlAutorizacaoGmailControleInterno(loginHint);
      return NextResponse.json({ ok: true, url });
    }

    if (acao === "concluir_oauth") {
      const codigoOuUrl = String(body.codigoOuUrl || "");
      const res = await trocarCodigoOAuthPorTokenGmail(codigoOuUrl);
      logAudit(
        "ALERTA_EMAIL_PORTARIAS",
        "oauth_gmail",
        `Conta Gmail autorizada para envio de alertas: ${res.email || "autenticada"}.`,
        session.username
      );
      return NextResponse.json({
        ok: true,
        email: res.email,
        statusEmail: obterStatusConexaoEmail(),
      });
    }

    if (acao === "sincronizar_e_preview" || acao === "enviar_agora") {
      const compRaw = String(body.competencia || competenciaAtualBr()).trim();
      const competencia = validarCompetencia(compRaw) ? compRaw : competenciaAtualBr();
      const cfg = getConfigAlertasEmail();

      // 1. Sincroniza o SAPL ao vivo antes de auditar e enviar
      let saplSync: { ok: boolean; novasPortariasDetectadas: number; erro?: string } = {
        ok: true,
        novasPortariasDetectadas: 0,
      };
      try {
        const resSync = await sincronizarPortariasSaplOnline(session.username);
        saplSync = { ok: true, novasPortariasDetectadas: resSync.novasPortariasDetectadas };
      } catch (err) {
        saplSync = {
          ok: false,
          novasPortariasDetectadas: 0,
          erro: err instanceof Error ? err.message : "Erro ao sincronizar SAPL",
        };
      }

      // 2. Gera relatório auditado com verificação retroativa no SAPL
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

      const emailConteudo = montarEmailHtmlETextoAlertasPortarias(relatorio, cfg);

      if (acao === "sincronizar_e_preview") {
        return NextResponse.json({
          ok: true,
          competencia,
          relatorio,
          email: emailConteudo,
        });
      }

      // 3. Disparo efetivo
      const envio = await enviarEmailAlertas({
        fromEmail: cfg.remetenteEmail,
        fromName: cfg.remetenteNome,
        to: cfg.destinatarios,
        cc: cfg.copiaCc,
        subject: emailConteudo.assunto,
        html: emailConteudo.html,
        text: emailConteudo.texto,
      });

      const resumo = `Enviado de ${envio.remetenteUsado} para ${cfg.destinatarios.join(", ")} • ${relatorio.pendentesAtrasadasNaoLocalizadasSapl.length} atrasada(s) não localizada(s) no SAPL, ${relatorio.confeccionarNoMes.length} do mês, ${relatorio.avisosAntecipados.length} antecipado(s).`;

      const atualizada = saveConfigAlertasEmail(
        {
          ...cfg,
          ultimoEnvioCompetencia:
            competencia === competenciaAtualBr() ? competencia : cfg.ultimoEnvioCompetencia,
          ultimoEnvioEm: new Date().toISOString(),
          ultimoEnvioStatus: "OK",
          ultimoEnvioResumo: resumo,
        },
        session.username
      );

      logAudit("ALERTA_EMAIL_PORTARIAS", competencia, resumo, session.username);

      return NextResponse.json({
        ok: true,
        competencia,
        messageId: envio.messageId,
        remetenteUsado: envio.remetenteUsado,
        relatorio,
        email: emailConteudo,
        config: atualizada,
        historicoEnvios: listRecentAuditLogs(80).filter(
          (l) => l.acao === "ALERTA_EMAIL_PORTARIAS"
        ),
      });
    }

    return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao processar solicitação.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
