import { NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-auth";

export async function GET() {
  const session = await getApiSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  return NextResponse.json({ user: session });
}
