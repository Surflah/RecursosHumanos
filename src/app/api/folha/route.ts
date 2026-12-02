import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-auth";
import {
  calcularFolhaDaCompetencia,
  ensureCompetenciaExists,
  fecharFolhaCompetencia,
  getPayrollContextTables,
  listCompetencias,
  reabrirFolhaCompetencia,
  saveLancamentoMensal,
  getEmployeeById,
  upsertEmployee,
} from "@/services/db";

export async function GET(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const competencia = req.nextUrl.searchParams.get("competencia") || "2026-11";
  const folha = calcularFolhaDaCompetencia(competencia);
  const competencias = listCompetencias();
  const tables = getPayrollContextTables();

  return NextResponse.json({
    competencias,
    meta: folha.meta,
    holerites: folha.holerites,
    resumo: folha.resumo,
    lancamentosMap: folha.lancamentosMap,
    tables,
  });
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json();
  const acao = String(body.acao || "");
  const competencia = String(body.competencia || "2026-11");

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(competencia)) {
    return NextResponse.json(
      { error: "Competência inválida. Use o formato AAAA-MM." },
      { status: 400 }
    );
  }

  if (acao === "nova_competencia") {
    ensureCompetenciaExists(competencia);
    const folha = calcularFolhaDaCompetencia(competencia);
    return NextResponse.json({
      ok: true,
      competencias: listCompetencias(),
      ...folha,
    });
  }

  if (acao === "salvar_lancamento") {
    const employeeId = String(body.employeeId || "");
    if (!employeeId) {
      return NextResponse.json({ error: "Servidor não informado." }, { status: 400 });
    }
    const meta = ensureCompetenciaExists(competencia);
    if (meta.status === "FECHADA") {
      return NextResponse.json(
        { error: "Esta competência está fechada. Reabra a folha para editar lançamentos." },
        { status: 400 }
      );
    }

    saveLancamentoMensal(competencia, employeeId, body.lancamento || {}, session.username);
    const folha = calcularFolhaDaCompetencia(competencia);
    return NextResponse.json({ ok: true, ...folha });
  }

  if (acao === "confirmar_evolucao_servidor") {
    const employeeId = String(body.employeeId || "");
    const emp = getEmployeeById(employeeId);
    if (!emp) {
      return NextResponse.json({ error: "Servidor não encontrado." }, { status: 404 });
    }
    const [anoComp] = competencia.split("-").map(Number);
    const tables = getPayrollContextTables();

    if (typeof body.novoAnuenioPct === "number") {
      emp.anuenioPct = body.novoAnuenioPct;
      emp.anoUltimoAnuenioAplicado = anoComp;
    }
    if (typeof body.novoNivelProgressao === "number") {
      emp.nivelProgressao = body.novoNivelProgressao;
      emp.anoProximaProgressao =
        body.novoNivelProgressao >= 15
          ? null
          : anoComp + tables.config.progressaoIntersticioAnos;
    }
    upsertEmployee(emp, session.username);
    const folha = calcularFolhaDaCompetencia(competencia);
    return NextResponse.json({ ok: true, ...folha });
  }

  if (acao === "fechar_folha") {
    const efetivarEvolucoes = body.efetivarEvolucoes !== false;
    const folha = fecharFolhaCompetencia(competencia, efetivarEvolucoes, session.username);
    return NextResponse.json({
      ok: true,
      competencias: listCompetencias(),
      ...folha,
    });
  }

  if (acao === "reabrir_folha") {
    reabrirFolhaCompetencia(competencia, session.username);
    const folha = calcularFolhaDaCompetencia(competencia);
    return NextResponse.json({
      ok: true,
      competencias: listCompetencias(),
      ...folha,
    });
  }

  return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
}
