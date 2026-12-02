import { NextRequest, NextResponse } from "next/server";
import { getDb, logAudit } from "@/services/db";
import { verifyPassword } from "@/lib/password";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session-token";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Informe usuário e senha para continuar." },
        { status: 400 }
      );
    }

    const db = getDb();
    const user = db
      .prepare(
        "SELECT id, username, nome, password_hash, role, ativo FROM users WHERE LOWER(username) = LOWER(?)"
      )
      .get(username) as
      | {
          id: string;
          username: string;
          nome: string;
          password_hash: string;
          role: "ADMIN" | "RH";
          ativo: number;
        }
      | undefined;

    if (!user || !user.ativo || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Usuário ou senha inválidos." },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      sub: user.id,
      username: user.username,
      nome: user.nome,
      role: user.role,
    });

    logAudit("LOGIN", user.username, `Acesso realizado por ${user.nome}.`, user.username);

    const res = NextResponse.json({
      ok: true,
      user: { username: user.username, nome: user.nome, role: user.role },
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Erro interno ao autenticar." }, { status: 500 });
  }
}
