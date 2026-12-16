import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-auth";
import {
  deleteProcessoParecerCat,
  getPainelParecerContabilCat,
  upsertProcessoParecerCat,
} from "@/services/db";
import { ProcessoParecerCat } from "@/core/types";
import { SEED_PROCESSO_CAT_2026_2027 } from "@/core/parecer-cat-seed";

export async function GET() {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  return NextResponse.json(getPainelParecerContabilCat());
}

export async function POST(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json();
  const acao = String(body.acao || "salvar_processo");

  if (acao === "restaurar_atas_2026") {
    const salvo = upsertProcessoParecerCat(SEED_PROCESSO_CAT_2026_2027, session.username);
    return NextResponse.json({
      ok: true,
      processo: salvo,
      ...getPainelParecerContabilCat(),
    });
  }

  const processo = body.processo as ProcessoParecerCat;
  if (!processo || !processo.titulo?.trim()) {
    return NextResponse.json(
      { error: "Informe os dados válidos do processo de capacitação/titulação." },
      { status: 400 }
    );
  }

  const salvo = upsertProcessoParecerCat(processo, session.username);
  return NextResponse.json({
    ok: true,
    processo: salvo,
    ...getPainelParecerContabilCat(),
  });
}

export async function DELETE(req: NextRequest) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ error: "ID do processo não informado." }, { status: 400 });
  }
  if (id === SEED_PROCESSO_CAT_2026_2027.id) {
    return NextResponse.json(
      { error: "O processo base 2026/2027 pode ser editado ou restaurado, mas não removido." },
      { status: 400 }
    );
  }

  deleteProcessoParecerCat(id, session.username);
  return NextResponse.json({ ok: true, ...getPainelParecerContabilCat() });
}
