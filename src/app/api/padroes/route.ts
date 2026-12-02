import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-auth";
import {
  deletePadrao,
  getPayrollContextTables,
  listPadroes,
  logAudit,
  saveSettingJson,
  upsertPadrao,
} from "@/services/db";
import { NivelProgressao, PadraoVencimento } from "@/core/types";
import { round2 } from "@/core/payroll-engine";

export async function GET() {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const tables = getPayrollContextTables();
  return NextResponse.json({
    padroes: tables.padroes,
    niveisProgressao: tables.niveisProgressao,
    funcoesGratificadas: tables.funcoesGratificadas,
    config: tables.config,
  });
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json();
  const acao = String(body.acao || "salvar_padrao");

  if (acao === "salvar_padrao") {
    const padrao = body.padrao as PadraoVencimento;
    if (!padrao || !padrao.codigo?.trim() || !padrao.nome?.trim()) {
      return NextResponse.json(
        { error: "Informe o código e a descrição do padrão." },
        { status: 400 }
      );
    }
    upsertPadrao(padrao, session.username);
    return NextResponse.json({ ok: true, padroes: listPadroes() });
  }

  if (acao === "salvar_niveis_progressao") {
    const niveis = body.niveisProgressao as NivelProgressao[];
    if (!Array.isArray(niveis) || niveis.length === 0) {
      return NextResponse.json({ error: "Tabela de progressão inválida." }, { status: 400 });
    }
    saveSettingJson("niveis_progressao", niveis, session.username);
    return NextResponse.json({ ok: true, niveisProgressao: niveis });
  }

  if (acao === "aplicar_reajuste_rga") {
    const percentual = Number(body.percentual || 0);
    const incluirFgs = Boolean(body.incluirFgs);
    const incluirSubsidios = Boolean(body.incluirSubsidios);
    const incluirAuxAlimentacao = Boolean(body.incluirAuxAlimentacao);

    if (!percentual || isNaN(percentual)) {
      return NextResponse.json(
        { error: "Informe um percentual válido diferente de zero." },
        { status: 400 }
      );
    }

    const fator = 1 + percentual / 100;
    const padroesAtuais = listPadroes();
    for (const p of padroesAtuais) {
      if (p.categoria === "ESTAGIO") continue;
      if (p.categoria === "POLITICO" && !incluirSubsidios) continue;
      upsertPadrao(
        {
          ...p,
          valorBase: round2(p.valorBase * fator),
        },
        session.username
      );
    }

    const tables = getPayrollContextTables();
    if (incluirFgs) {
      const novasFgs = tables.funcoesGratificadas.map((fg) => ({
        ...fg,
        valor: round2(fg.valor * fator),
      }));
      saveSettingJson("funcoes_gratificadas", novasFgs, session.username);
    }

    if (incluirAuxAlimentacao) {
      const novaCfg = {
        ...tables.config,
        auxilioAlimentacaoValor: round2(tables.config.auxilioAlimentacaoValor * fator),
      };
      saveSettingJson("config_geral", novaCfg, session.username);
    }

    logAudit(
      "REAJUSTE_GERAL_RGA",
      `+${percentual}%`,
      `Aplicado reajuste de ${percentual}% (FGs=${incluirFgs}, Subsídios=${incluirSubsidios}, Alimentação=${incluirAuxAlimentacao}).`,
      session.username
    );

    const updated = getPayrollContextTables();
    return NextResponse.json({
      ok: true,
      padroes: updated.padroes,
      funcoesGratificadas: updated.funcoesGratificadas,
      config: updated.config,
    });
  }

  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "ID não informado." }, { status: 400 });

  deletePadrao(id, session.username);
  return NextResponse.json({ ok: true, padroes: listPadroes() });
}
