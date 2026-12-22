import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-auth";
import {
  calcularFolhaDaCompetencia,
  deleteHistoricoEvolucao,
  getPayrollContextTables,
  listCompetencias,
  listEmployees,
  listHistoricoEvolucoes,
  reanalisarEvolucoesSaplComIA,
  sincronizarPortariasSaplOnline,
  upsertHistoricoEvolucao,
} from "@/services/db";
import { CategoriaEvolucaoVerba, HistoricoEvolucaoVerba } from "@/core/types";

export async function GET(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const employeeId = req.nextUrl.searchParams.get("employeeId") || undefined;
  const categoria =
    (req.nextUrl.searchParams.get("categoria") as CategoriaEvolucaoVerba | null) ||
    undefined;
  const competencia = req.nextUrl.searchParams.get("competencia") || "2026-11";

  const folha = calcularFolhaDaCompetencia(competencia);

  return NextResponse.json({
    historico: listHistoricoEvolucoes(employeeId, categoria),
    employees: listEmployees(true),
    tables: getPayrollContextTables(),
    competencias: listCompetencias(),
    holeritesAtuais: folha.holerites,
    resumoAtual: folha.resumo,
  });
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json();
  const competencia = String(body.competencia || "2026-11");

  if (body.acao === "sincronizar_sapl") {
    const syncInfo = await sincronizarPortariasSaplOnline(session.username);
    const folha = calcularFolhaDaCompetencia(competencia);
    return NextResponse.json({
      ok: true,
      syncInfo,
      historico: listHistoricoEvolucoes(),
      employees: listEmployees(true),
      holeritesAtuais: folha.holerites,
      resumoAtual: folha.resumo,
    });
  }

  if (body.acao === "reanalisar_ia") {
    const registroId = body.registroId ? String(body.registroId) : undefined;
    const aPartirDe = body.aPartirDe ? String(body.aPartirDe) : undefined;
    const resultados = await reanalisarEvolucoesSaplComIA(session.username, {
      registroId,
      aPartirDe,
    });
    const folha = calcularFolhaDaCompetencia(competencia);
    return NextResponse.json({
      ok: true,
      resultados,
      historico: listHistoricoEvolucoes(),
      employees: listEmployees(true),
      holeritesAtuais: folha.holerites,
      resumoAtual: folha.resumo,
    });
  }

  const item = body.item as HistoricoEvolucaoVerba;

  if (!item || !item.employeeId || !item.categoria || !item.competenciaVigencia) {
    return NextResponse.json(
      { error: "Servidor, categoria da verba e competência de vigência são obrigatórios." },
      { status: 400 }
    );
  }

  const saved = upsertHistoricoEvolucao(item, session.username);
  const folha = calcularFolhaDaCompetencia(competencia);

  return NextResponse.json({
    ok: true,
    saved,
    historico: listHistoricoEvolucoes(),
    employees: listEmployees(true),
    holeritesAtuais: folha.holerites,
    resumoAtual: folha.resumo,
  });
}

export async function DELETE(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id") || "";
  const competencia = req.nextUrl.searchParams.get("competencia") || "2026-11";
  if (!id) return NextResponse.json({ error: "ID não informado." }, { status: 400 });

  deleteHistoricoEvolucao(id, session.username);
  const folha = calcularFolhaDaCompetencia(competencia);

  return NextResponse.json({
    ok: true,
    historico: listHistoricoEvolucoes(),
    employees: listEmployees(true),
    holeritesAtuais: folha.holerites,
    resumoAtual: folha.resumo,
  });
}
