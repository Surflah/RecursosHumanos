import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-auth";
import {
  deletePeriodoFeriasLicenca,
  deletePortariaFeriasLicenca,
  getPainelFeriasLicencas,
  reanalisarPortariasFeriasComIA,
  salvarAnotacaoLimitePeriodo,
  sincronizarFeriasLicencasSaplOnline,
  upsertPeriodoFeriasLicenca,
  upsertPortariaFeriasLicenca,
} from "@/services/db";
import {
  PeriodoControleFeriasLicenca,
  RegistroPortariaFeriasLicenca,
  TipoControleFeriasLicenca,
} from "@/core/types";

export async function GET(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const employeeId = req.nextUrl.searchParams.get("employeeId") || undefined;
  const painel = getPainelFeriasLicencas(employeeId);
  return NextResponse.json(painel);
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json();
  const acao = String(body.acao || "");

  if (acao === "salvar_anotacao_periodo") {
    const periodoId = String(body.periodoId || "");
    if (!periodoId) {
      return NextResponse.json({ error: "Informe o ID do período." }, { status: 400 });
    }
    const dataLimiteAnotadaRh =
      body.dataLimiteAnotadaRh && String(body.dataLimiteAnotadaRh).trim()
        ? String(body.dataLimiteAnotadaRh).trim()
        : null;
    const anotacaoLimite = String(body.anotacaoLimite || "");

    const salvo = salvarAnotacaoLimitePeriodo(
      periodoId,
      dataLimiteAnotadaRh,
      anotacaoLimite,
      session.username
    );
    if (!salvo) {
      return NextResponse.json({ error: "Período não encontrado." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, periodo: salvo, ...getPainelFeriasLicencas() });
  }

  if (acao === "salvar_periodo") {
    const p = body.periodo as Partial<PeriodoControleFeriasLicenca> & {
      employeeId?: string;
      tipo?: TipoControleFeriasLicenca;
      inicioAquisitivo?: string;
    };
    if (!p?.employeeId || !p?.tipo || !p?.inicioAquisitivo) {
      return NextResponse.json(
        { error: "Servidor, tipo e início do período aquisitivo são obrigatórios." },
        { status: 400 }
      );
    }
    const salvo = upsertPeriodoFeriasLicenca(
      {
        ...p,
        employeeId: p.employeeId,
        tipo: p.tipo,
        inicioAquisitivo: p.inicioAquisitivo,
      },
      session.username
    );
    return NextResponse.json({ ok: true, periodo: salvo, ...getPainelFeriasLicencas() });
  }

  if (acao === "salvar_portaria") {
    const port = body.portaria as RegistroPortariaFeriasLicenca;
    if (!port?.employeeId || !port?.tipo || !port?.numeroPortaria?.trim()) {
      return NextResponse.json(
        { error: "Servidor, tipo e número da portaria são obrigatórios." },
        { status: 400 }
      );
    }
    const salvo = upsertPortariaFeriasLicenca(port, session.username);
    return NextResponse.json({ ok: true, portaria: salvo, ...getPainelFeriasLicencas() });
  }

  if (acao === "sincronizar_sapl") {
    const syncRes = await sincronizarFeriasLicencasSaplOnline(session.username);
    return NextResponse.json({
      ok: true,
      sync: syncRes,
      ...getPainelFeriasLicencas(),
    });
  }

  if (acao === "reanalisar_ia") {
    const portariaId = body.portariaId ? String(body.portariaId) : undefined;
    const aPartirDe = body.aPartirDe ? String(body.aPartirDe) : undefined;
    const apenasMecanicas =
      typeof body.apenasMecanicas === "boolean" ? body.apenasMecanicas : undefined;

    const resultados = await reanalisarPortariasFeriasComIA(session.username, {
      portariaId,
      aPartirDe,
      apenasMecanicas,
    });
    return NextResponse.json({
      ok: true,
      resultados,
      ...getPainelFeriasLicencas(),
    });
  }

  return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id") || "";
  const tipoRegistro = req.nextUrl.searchParams.get("tipoRegistro") || "portaria";

  if (!id) {
    return NextResponse.json({ error: "ID não informado." }, { status: 400 });
  }

  if (tipoRegistro === "periodo") {
    deletePeriodoFeriasLicenca(id, session.username);
  } else {
    deletePortariaFeriasLicenca(id, session.username);
  }

  return NextResponse.json({ ok: true, ...getPainelFeriasLicencas() });
}
