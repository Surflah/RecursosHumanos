import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-auth";
import {
  getParametros13PorAno,
  getPayrollContextTables,
  listEmployees,
  listHistoricoEvolucoes,
  saveParametro13,
} from "@/services/db";
import { simularDecimoTerceiro } from "@/core/thirteenth-engine";
import { ParametroIndividual13 } from "@/core/types";

export async function GET(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const ano = Number(req.nextUrl.searchParams.get("ano") || "2026") || 2026;
  const employees = listEmployees(false);
  const tables = getPayrollContextTables();
  const parametrosMap = getParametros13PorAno(ano);
  const historico = listHistoricoEvolucoes();

  const simulacao = simularDecimoTerceiro(ano, employees, tables, parametrosMap, historico);

  return NextResponse.json({
    ano,
    parametrosMap,
    simulacao,
    tables,
  });
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json();
  const ano = Number(body.ano || 2026);
  const param = body.parametro as ParametroIndividual13;

  if (!param || !param.employeeId) {
    return NextResponse.json({ error: "Servidor não informado." }, { status: 400 });
  }

  saveParametro13(ano, param, session.username);

  const employees = listEmployees(false);
  const tables = getPayrollContextTables();
  const parametrosMap = getParametros13PorAno(ano);
  const historico = listHistoricoEvolucoes();
  const simulacao = simularDecimoTerceiro(ano, employees, tables, parametrosMap, historico);

  return NextResponse.json({
    ok: true,
    ano,
    parametrosMap,
    simulacao,
  });
}
