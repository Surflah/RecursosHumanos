import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-auth";
import {
  getPayrollContextTables,
  listRecentAuditLogs,
  saveSettingJson,
} from "@/services/db";

export async function GET() {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  return NextResponse.json({
    tables: getPayrollContextTables(),
    auditLogs: listRecentAuditLogs(50),
  });
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json();
  const secao = String(body.secao || "config_geral");

  const permitidas = new Set([
    "config_geral",
    "funcoes_gratificadas",
    "faixas_auxilio_saude",
    "faixas_inss",
    "faixas_irrf",
    "niveis_progressao",
  ]);

  if (!permitidas.has(secao)) {
    return NextResponse.json({ error: "Seção de configuração inválida." }, { status: 400 });
  }

  saveSettingJson(secao, body.dados, session.username);

  return NextResponse.json({
    ok: true,
    tables: getPayrollContextTables(),
    auditLogs: listRecentAuditLogs(50),
  });
}
